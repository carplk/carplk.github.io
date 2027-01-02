@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
title Blender Cycles Animation Render
set "RENDER_SELF=%~f0"
set "RENDER_INPUT=%~1"
powershell.exe -NoLogo -NoProfile -Command "$raw=[IO.File]::ReadAllText($env:RENDER_SELF,[Text.Encoding]::UTF8); $p=$raw -split '(?m)^#===POWERSHELL===\r?$',2; if($p.Count -ne 2){exit 2}; $s=$p[1] -split '(?m)^#===PYTHON===\r?$',2; if($s.Count -ne 2){exit 2}; & ([ScriptBlock]::Create($s[0])) $s[1]"
set "RC=%ERRORLEVEL%"
if /i "%~1"=="--check" exit /b %RC%
echo.
if "%RC%"=="0" (echo Done.) else (echo Render stopped or failed. Check the messages above.)
pause
exit /b %RC%
#===POWERSHELL===
param([string]$PythonCode)
$ErrorActionPreference = 'Stop'
try {
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    $blender = $null
    $preferred = 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
    if (Test-Path -LiteralPath $preferred -PathType Leaf) { $blender = $preferred }
    if (-not $blender) {
        $base = Join-Path $env:ProgramFiles 'Blender Foundation'
        if (Test-Path -LiteralPath $base -PathType Container) {
            $versions = @(Get-ChildItem -LiteralPath $base -Directory | Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'blender.exe') -PathType Leaf } | Sort-Object Name -Descending)
            if ($versions.Count -gt 0) { $blender = Join-Path $versions[0].FullName 'blender.exe' }
        }
        if (-not $blender) { $cmd = Get-Command blender.exe -ErrorAction SilentlyContinue; if ($cmd) { $blender = $cmd.Source } }
    }
    if (-not $blender) { throw 'Blender не найден. Установите Blender или добавьте его в PATH.' }
    if ($env:RENDER_INPUT -eq '--check') {
        Write-Host "OK: Blender найден: $blender"
        Write-Host "OK: Python-код извлечён ($($PythonCode.Length) символов). Рендер не запущен."
        exit 0
    }

    Write-Host '===============================================' -ForegroundColor Cyan
    Write-Host ' BLENDER | Cycles CUDA • 480p (854x480) • 25 FPS' -ForegroundColor Cyan
    Write-Host ' 12 сэмплов + шумоподавление • MP4 и PNG кадры'
    Write-Host '===============================================' -ForegroundColor Cyan
    $rawPath = $env:RENDER_INPUT
    while ($true) {
        if ([string]::IsNullOrWhiteSpace($rawPath)) {
            $rawPath = Read-Host 'Вставь полный путь к .blend (можно перетащить файл сюда)'
        }
        $candidate = $rawPath.Trim().Trim('"').Trim("'")
        if ([string]::IsNullOrWhiteSpace($candidate)) { Write-Host 'Укажите файл.' -ForegroundColor Yellow; $rawPath = ''; continue }
        $blend = Get-Item -LiteralPath $candidate -ErrorAction SilentlyContinue
        if ($blend -and -not $blend.PSIsContainer -and $blend.Extension -ieq '.blend') { break }
        Write-Host 'Файл не найден или это не .blend. Попробуй ещё раз.' -ForegroundColor Yellow
        $rawPath = ''
    }
    $stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss-fff'
    $name = [IO.Path]::GetFileNameWithoutExtension($blend.Name)
    $out = Join-Path $blend.DirectoryName ($name + '_Cycles_' + $stamp)
    if (Test-Path -LiteralPath $out) { throw 'Папка результата уже существует. Запустите ещё раз.' }
    [IO.Directory]::CreateDirectory($out) | Out-Null
    $frameDir = Join-Path $out 'Frames'
    [IO.Directory]::CreateDirectory($frameDir) | Out-Null
    $helper = Join-Path $out 'render_settings.py'
    [IO.File]::WriteAllText($helper, $PythonCode, [Text.UTF8Encoding]::new($false))
    $log = Join-Path $out 'render.log'
    Write-Host "Вход: $($blend.FullName)"
    Write-Host "Результат: $out" -ForegroundColor Green
    Write-Host 'Не закрывай окно до завершения. Для остановки — Ctrl+C.'
    Write-Host 'Исходный .blend не перезаписывается.'
    Write-Host ''
    $a = @('--background', $blend.FullName, '--disable-autoexec', '--python-exit-code', '1', '--python', $helper, '--', $out)
    $ErrorActionPreference = 'Continue'
    & $blender @a 2>&1 | Tee-Object -FilePath $log
    $code = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    if ($code -ne 0) {
        Write-Host "Рендер остановлен/ошибка (код $code). PNG и лог: $out" -ForegroundColor Yellow
        exit $code
    }
    Write-Host "Готово: $out" -ForegroundColor Green
    exit 0
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
#===PYTHON===
import bpy
import sys
import os
import math
from pathlib import Path
from mathutils import Vector

def main():
    args = sys.argv[sys.argv.index("--") + 1:]
    if len(args) != 1:
        raise RuntimeError("Output directory argument missing.")
    out = Path(args[0]).resolve()
    frames = out / "Frames"
    assert out.is_dir() and frames.is_dir(), "Output directory missing."
    scene = bpy.context.scene
    render = scene.render
    if not scene.camera:
        raise RuntimeError("Selected scene has no active camera.")
    if scene.frame_end < scene.frame_start:
        raise RuntimeError("Invalid animation frame range.")

    original_engine = render.engine
    render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "CUDA"
        if hasattr(prefs, "get_devices_for_type"):
            devices = prefs.get_devices_for_type("CUDA")
        else:
            prefs.get_devices()
            devices = prefs.devices
        gpus = [d for d in devices if d.type == "CUDA"]
        if not gpus:
            raise RuntimeError("CUDA GPU not found.")
        for d in prefs.devices:
            d.use = d.type == "CUDA"
        for d in gpus:
            d.use = True
        print("CUDA GPU:", ", ".join(d.name for d in gpus), flush=True)
    except Exception as exc:
        raise RuntimeError("CUDA is unavailable; render cancelled instead of silently using CPU.") from exc

    cycles = scene.cycles
    cycles.device = "GPU"
    cycles.samples = 12
    cycles.max_bounces = 3
    cycles.glossy_bounces = 2
    cycles.diffuse_bounces = 2
    cycles.use_denoising = True
    cycles.denoiser = "OPENIMAGEDENOISE"
    cycles.use_adaptive_sampling = True
    cycles.adaptive_threshold = 0.055
    cycles.use_animated_seed = False
    cycles.sample_clamp_indirect = 3.0
    render.use_persistent_data = True
    if hasattr(render, "use_motion_blur"):
        if not render.use_motion_blur:
            render.motion_blur_shutter = 0.24
        render.use_motion_blur = True
    elif hasattr(scene, "eevee") and hasattr(scene.eevee, "use_motion_blur"):
        scene.eevee.use_motion_blur = True

    # Respect the project camera, animation frame range, materials, lights and grade.
    # Workbench without any actual lighting receives a soft daylight fallback.
    if original_engine == "BLENDER_WORKBENCH" and not any(o.type == "LIGHT" for o in scene.objects):
        world = scene.world
        complex_world = bool(world and world.use_nodes and world.node_tree and any(
            n.type in {"TEX_ENVIRONMENT", "TEX_SKY"} for n in world.node_tree.nodes
        ))
        if not complex_world:
            world = bpy.data.worlds.new("Cycles render | soft overcast")
            world.use_nodes = True
            scene.world = world
            bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
            bg.inputs["Color"].default_value = (0.32, 0.37, 0.45, 1)
            bg.inputs["Strength"].default_value = 1.0
            key = bpy.data.lights.new("Soft overcast key", "SUN")
            key.energy = 1.65
            key.angle = math.radians(27)
            light = bpy.data.objects.new("Soft overcast key", key)
            scene.collection.objects.link(light)
            light.rotation_euler = Vector((-0.56, 0.34, -1)).to_track_quat("-Z", "Y").to_euler()
            print("Workbench scene: soft lighting added in memory.", flush=True)

    render.resolution_x = 854
    render.resolution_y = 480
    render.resolution_percentage = 100
    render.fps = 25
    render.fps_base = 1.0
    scene.frame_step = 1
    render.film_transparent = False
    render.use_file_extension = True

    # Connect a new frame archive to the existing final composite when available.
    # Remove old File Output nodes only from this temporary in-memory session, so
    # a project's pre-existing output paths cannot be overwritten by this render.
    def remove_file_outputs(tree, seen=None):
        if seen is None:
            seen = set()
        if tree is None or tree.as_pointer() in seen:
            return
        seen.add(tree.as_pointer())
        for n in list(tree.nodes):
            if n.type == "OUTPUT_FILE":
                tree.nodes.remove(n)
            elif n.type == "GROUP" and n.node_tree:
                remove_file_outputs(n.node_tree, seen)

    modern = hasattr(scene, "compositing_node_group")
    if modern:
        tree = scene.compositing_node_group if render.use_compositing else None
        if tree is None:
            tree = bpy.data.node_groups.new("Cycles render | Output", "CompositorNodeTree")
            scene.compositing_node_group = tree
            tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        remove_file_outputs(tree)
        outputs = [n for n in tree.nodes if n.type == "GROUP_OUTPUT"]
        final = next((n for n in outputs if getattr(n, "is_active_output", False)), outputs[0] if outputs else None)
        if final is None:
            final = tree.nodes.new("NodeGroupOutput")
        slot = final.inputs.get("Image")
        if slot is None:
            slot = next((i for i in final.inputs if i.type == "RGBA"), None)
        if slot is None:
            tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
            slot = final.inputs.get("Image")
        if slot.is_linked:
            result = slot.links[0].from_socket
        else:
            layers = tree.nodes.new("CompositorNodeRLayers")
            result = layers.outputs["Image"]
            tree.links.new(result, slot)
        archive = tree.nodes.new("CompositorNodeOutputFile")
        archive.format.media_type = "IMAGE"
        archive.format.file_format = "PNG"
        archive.format.color_mode = "RGB"
        archive.format.color_depth = "8"
        archive.format.compression = 11
        archive.file_output_items.clear()
        archive.file_output_items.new("RGBA", "Frame")
        archive.directory = str(frames) + os.sep
        archive.file_name = "Frame_####"
        archive.save_as_render = True
        tree.links.new(result, archive.inputs[0])
    else:
        enabled = render.use_compositing and scene.use_nodes and scene.node_tree is not None
        scene.use_nodes = True
        tree = scene.node_tree
        if not enabled:
            tree.nodes.clear()
        remove_file_outputs(tree)
        finals = [n for n in tree.nodes if n.type == "COMPOSITE"]
        final = finals[0] if finals else tree.nodes.new("CompositorNodeComposite")
        if final.inputs["Image"].is_linked:
            result = final.inputs["Image"].links[0].from_socket
        else:
            layers = tree.nodes.new("CompositorNodeRLayers")
            result = layers.outputs["Image"]
            tree.links.new(result, final.inputs["Image"])
        archive = tree.nodes.new("CompositorNodeOutputFile")
        archive.base_path = str(frames)
        archive.format.file_format = "PNG"
        archive.format.color_mode = "RGB"
        archive.format.color_depth = "8"
        archive.format.compression = 11
        archive.file_slots[0].path = "Frame_"
        tree.links.new(result, archive.inputs[0])

    render.use_compositing = True
    # Keep the original frame range; render the selected scene through Cycles.
    render.use_sequencer = False
    if hasattr(render.image_settings, "media_type"):
        render.image_settings.media_type = "VIDEO"
    render.image_settings.file_format = "FFMPEG"
    render.ffmpeg.format = "MPEG4"
    render.ffmpeg.codec = "H264"
    render.ffmpeg.constant_rate_factor = "HIGH"
    render.ffmpeg.gopsize = 12
    render.ffmpeg.audio_codec = "NONE"
    render.filepath = str(out / "Animation_")
    scene.frame_set(scene.frame_start)
    print("Scene:", scene.name, "Camera:", scene.camera.name, flush=True)
    print("Frames:", scene.frame_start, "-", scene.frame_end, "at 25 FPS", flush=True)
    print("Output:", render.frame_path(), flush=True)
    print("PNG archive:", frames, flush=True)
    result = bpy.ops.render.render(animation=True)
    if "FINISHED" not in result:
        raise RuntimeError("Animation rendering did not finish: " + str(result))
    print("RENDER COMPLETE", flush=True)

if __name__ == "__main__":
    main()

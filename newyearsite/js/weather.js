(() => {
  const sky = document.getElementById('sky');
  const ctx = sky.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const slow = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4;
  const random = Math.random,
    turn = Math.PI * 2;
  let w,
    h,
    small,
    flakes,
    twinkles,
    loop,
    last = 0;
  function resize() {
    w = sky.clientWidth;
    h = sky.clientHeight;
    small = slow || w < 700;
    const dpr = Math.min(small ? 1.35 : 1.75, devicePixelRatio || 1);
    sky.width = w * dpr;
    sky.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(small ? 60 : 180, Math.floor((w * h) / 6700));
    flakes = Array.from({ length: count }, () => {
      const depth = random() ** 2;
      return {
        x: w * random(),
        y: h * random(),
        radius: 0.8 + 2.55 * depth,
        phase: turn * random(),
        speed: 10 + 22 * depth,
      };
    });
    twinkles = Array.from({ length: small ? 11 : 27 }, (_, i) => ({
      x: w * (0.01 + 0.98 * random()),
      y: h * (0.04 + random() * 0.72),
      size: random() * 5 + (i % 4 ? 2 : 6),
      phase: random() * turn,
    }));
    last = 0;
    restart();
  }
  function dot(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, turn);
    ctx.fill();
  }
  function snow(t, dt) {
    ctx.fillStyle = '#fffee9';
    for (const f of flakes) {
      f.x += dt * (4 + Math.sin(t * 0.00065 + f.phase) * 10);
      f.y += dt * f.speed;
      if (f.y > h + 3) {
        f.y = -3;
        f.x = random() * w;
      }
      if (f.x > w + 3) f.x = -3;
      ctx.globalAlpha = 0.54 + 0.29 * Math.sin(t * 0.0011 + f.phase);
      dot(f.x, f.y, f.radius);
      if (f.radius > 2.3) {
        ctx.globalAlpha *= 0.25;
        dot(f.x, f.y, f.radius * 1.6);
      }
    }
    for (const s of twinkles) {
      const size = s.size * (0.87 + 0.28 * Math.sin(t * 0.0015 + s.phase));
      ctx.globalAlpha = 0.6 + 0.32 * Math.sin(t * 0.0015 + s.phase);
      ctx.beginPath();
      for (let j = 0; j < 8; j++) {
        const a = (j * turn) / 8,
          r = j % 2 ? size * 0.19 : size;
        ctx.lineTo(s.x + Math.sin(a) * r * 0.74, s.y + Math.cos(a) * r);
      }
      ctx.fill();
    }
  }
  // Все события привязаны к московской полуночи. Перезагрузка не продлевает шоу.
  const duration = 60;
  const palette = ['#ffb247', '#ff5468', '#64dcff', '#e28aff', '#55e6b8', '#fff1ba'];
  const blooms = palette.map((color) => {
    const c = document.createElement('canvas');
    c.width = c.height = 80;
    const brush = c.getContext('2d');
    const g = brush.createRadialGradient(40, 40, 0, 40, 40, 40);
    g.addColorStop(0, '#fffff8');
    g.addColorStop(0.1, '#ffffda');
    g.addColorStop(0.22, color + 'ca');
    g.addColorStop(0.49, color + '44');
    g.addColorStop(1, color + '00');
    brush.fillStyle = g;
    brush.fillRect(0, 0, 80, 80);
    return c;
  });
  function glow(x, y, r, tint) {
    ctx.drawImage(blooms[tint], x - r, y - r, r * 2, r * 2);
  }
  // Эмалевые шары с отражением заката. Текстура создаётся один раз.
  const balloons = ['#d81636', '#f9b535', '#298b83', '#d96d76'].map((color, i) => {
    const c = document.createElement('canvas');
    c.width = 200;
    c.height = 260;
    const b = c.getContext('2d');
    b.translate(100, 120);
    b.beginPath();
    b.moveTo(0, 119);
    b.bezierCurveTo(-106, 81, -153, -110, 0, -114);
    b.bezierCurveTo(153, -110, 106, 81, 0, 119);
    b.fillStyle = color;
    b.fill();
    b.save();
    b.clip();
    const light = b.createRadialGradient(-26, -45, 0, -1, -14, 121);
    for (const [p, tone] of [
      [0, '#fff6d393'],
      [0.32, '#fff4de23'],
      [0.6, '#48062119'],
      [0.79, '#37032688'],
      [0.91, '#ffe5aa5c'],
      [1, '#fff7cbcb'],
    ])
      light.addColorStop(p, tone);
    b.fillStyle = light;
    b.fillRect(-100, -120, 200, 240);
    b.fillStyle = '#fff7cdab';
    b.beginPath();
    b.ellipse(-48, -65, 11, 27, 0.8, 0, turn);
    b.fill();
    b.fillStyle = '#fffaee8a';
    b.beginPath();
    b.ellipse(57, 27, 6, 22, 0.38, 0, turn);
    b.fill();
    if (i % 2 === 0) {
      b.fillStyle = '#ffe2a5';
      for (const [x, y, r] of [
        [-7, -3, 24],
        [27, -26, 8],
        [19, 24, 6],
        [-35, 32, 8],
      ]) {
        b.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * turn) / 8,
            d = k % 2 ? r * 0.24 : r;
          b.lineTo(x + Math.sin(a) * d * 0.74, y + Math.cos(a) * d);
        }
        b.fill();
      }
    }
    b.restore();
    b.fillStyle = color;
    b.beginPath();
    b.moveTo(0, 112);
    b.lineTo(10, 133);
    b.lineTo(-10, 133);
    b.fill();
    return c;
  });
  const clamp = (n) => Math.min(1, Math.max(0, n));
  function parade(t) {
    if (reduced.matches) return;
    const portrait = w / h < 1.1;
    for (let wave = 0; wave < 5; wave++) {
      for (let i = 0; i < (small ? 4 : 7); i++) {
        const p = (t - wave * 11.2 - i * 0.56) / (10.4 + i * 0.37);
        if (p < 0 || p > 1) continue;
        const j = (i + wave) % 3;
        const side = portrait ? [0.054, 0.94, 0.1] : [0.047, 0.555, 0.948];
        const size = Math.min(38, Math.max(15, w * 0.021)) * (0.73 + 0.28 * Math.cos(i * 2.7));
        const x = side[j] * w + size * (0.81 * Math.sin(i * 4 + p * 7) + 0.5 * Math.cos(j * 3 + p * 12));
        const y = h * (1.09 - 1.37 * p);
        const opacity = portrait && y < h * 0.47 ? 0.38 : 1;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(0.13 * Math.sin(i + p * 10));
        ctx.globalAlpha = opacity * clamp((duration - t) * 1.7);
        ctx.strokeStyle = '#ffefd8a8';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(0, size * 1.18);
        const bend = Math.sin(t * 1.8 + i) * size * 0.8;
        ctx.bezierCurveTo(bend, size * 2.32, -bend, size * 2.9, bend * 0.6, size * 4.35);
        ctx.stroke();
        ctx.drawImage(balloons[(i + wave) % 4], -size, -size * 1.2, 2 * size, 2.6 * size);
        ctx.restore();
      }
    }
  }

  // Время, положение в небе, радиус, рисунок и цвет каждого залпа.
  const cues = [];
  function cue(time, x, y, r, style, color) {
    cues.push({ time, x, y, r, style, color });
  }
  cue(0, 0.49, 0.24, 0.28, 'crown', 0);
  cue(0.29, 0.135, 0.25, 0.182, 'ring', 1);
  cue(0.53, 0.88, 0.29, 0.215, 'willow', 2);
  const shapes = ['willow', 'heart', 'crown', 'ring', 'peony'];
  for (let k = 0, time = 2.65; time < 49; time += 1.63 + random() * 1.45, k++) {
    const x = [0.126, 0.52, 0.9, 0.38, 0.19, 0.58][k % 6];
    cue(time, x, 0.155 + random() * 0.16, 0.14 + random() * 0.09, shapes[k % 5], (k + 2) % 6);
    if (k % 3 === 2) cue(time + 0.47, x > 0.55 ? 0.18 : 0.886, 0.25, 0.157, 'peony', k % 5);
  }
  for (let j = 0; j < 5; j++)
    cue(50 + j * 0.44, 0.1 + 0.2 * j, 0.35 - 0.15 * Math.sin((j * Math.PI) / 4), 0.138, 'ring', j);
  cue(53.3, 0.28, 0.24, 0.211, 'heart', 1);
  cue(54.5, 0.85, 0.26, 0.188, 'peony', 2);
  cue(55.28, 0.52, 0.27, 0.155, 'crown', 3);
  cue(56.7, 0.115, 0.255, 0.21, 'willow', 0);
  cue(56.99, 0.887, 0.255, 0.21, 'willow', 0);
  cue(57.35, 0.445, 0.218, 0.279, 'crown', 0);
  function horizontal(c) {
    // На высоком экране оставляем центр для текста и звезды.
    if (w / h < 1.1) return c.x < 0.5 ? 0.085 + 0.29 * c.x : 0.625 + 0.29 * c.x;
    return c.x;
  }
  function sound(c, launch) {
    window.dispatchEvent(
      new CustomEvent('salute', {
        detail: {
          x: horizontal(c),
          power: c.r / 0.28,
          launch,
          crackle: c.style !== 'ring',
          secondsLeft: duration - c.time,
        },
      }),
    );
  }
  function particles(c) {
    const count = reduced.matches ? 19 : Math.floor((small ? 64 : 112) * (0.57 + 2.3 * c.r));
    return Array.from({ length: count }, (_, i) => {
      const a = (i * turn) / count,
        core = i % 4 === 1;
      let radius = core ? 0.32 + random() * 0.17 : Math.sqrt(0.38 + 0.62 * random());
      if (c.style === 'ring') radius = (core ? 0.53 : 0.96) + random() * 0.04;
      if (c.style === 'willow') radius = 0.42 + random() * 0.6;
      const dx = Math.sin(a),
        dy = Math.cos(a);
      let x = radius * dx,
        y = radius * dy;
      if (c.style === 'heart') {
        const ratio = core ? 0.64 : 1;
        x = dx ** 3 * ratio;
        y = (-(13 * dy - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16) * ratio;
      }
      return {
        x,
        y,
        tint: core ? (c.color === 0 ? 5 : 0) : c.color,
        life: 1.5 + random() * 0.83 + (c.style === 'willow' ? 0.55 : 0),
        twist: random() * turn,
      };
    });
  }
  function rocket(c, x, y, age, scale) {
    const p = clamp(1 + age / 0.86),
      startX = x + w * (c.x < 0.5 ? 0.1 : -0.1);
    const point = (q) => [startX + (x - startX) * q, y + (h * 0.86 - y) * (1 - q) ** 1.65];
    for (let j = 0; j < 21; j++) {
      const q = p - 0.012 * j;
      if (q < 0) break;
      const [px, py] = point(q);
      ctx.globalAlpha = (1 - j / 21) ** 1.6 * clamp(p * 6);
      glow(px + Math.sin(7.5 * j) * j * 0.13, py, j ? 4 : scale * 0.014, 0);
    }
  }
  // Экспоненциальное торможение и свободное падение искр.
  function shell(c, age, x, y, r, scale) {
    const willow = c.style === 'willow';
    const fall = willow ? 0.106 : 0.041,
      drag = willow ? 1.68 : 2.29;
    const gravity = reduced.matches ? 0 : scale * fall;
    const t = reduced.matches ? 0.69 : age;
    const tail = reduced.matches ? 0 : willow ? 6 : small ? 3 : 5;
    const fade = clamp((duration - c.time - age) * 1.45);
    const positions = [];
    for (let j = 0; j <= tail; j++) {
      const s = Math.max(0, t - j * (willow ? 0.126 : small ? 0.146 : 0.102));
      positions.push([r * (1 - Math.exp(-drag * s)), gravity * s * s]);
    }
    ctx.globalAlpha = fade * 0.31 * Math.exp(-t * 3);
    glow(x, y, r * 2.7, c.color);
    ctx.globalAlpha = fade * 0.73 * Math.exp(-t * 6);
    glow(x, y, r * 0.67, 0);
    for (const particle of c.particles) {
      if (age > particle.life) continue;
      const { tint, twist } = particle;
      const opacity = fade * clamp((particle.life - age) * 1.26) * clamp(0.2 + age * 3.1);
      const size = clamp(scale / 830) * 1.42 + 0.59;
      const px = x + positions[0][0] * particle.x;
      const py = y + positions[0][0] * particle.y + positions[0][1];
      let prevX = px,
        prevY = py;
      ctx.strokeStyle = palette[tint];
      for (let j = 1; j <= tail; j++) {
        const [displacement, drop] = positions[j];
        const bx = x + displacement * particle.x,
          by = y + displacement * particle.y + drop;
        ctx.globalAlpha = opacity * (1 - j / (tail + 1)) ** 1.26;
        ctx.lineWidth = size * (1 - (0.66 * j) / tail);
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(bx, by);
        ctx.stroke();
        if ((willow || c.style === 'crown') && j % 2 && Math.cos(twist + 8 * t + j) > 0.15) {
          ctx.fillStyle = '#ffe5a1';
          dot(bx + Math.sin(twist * j) * 4, by + 2 * j, size * 0.74);
        }
        prevX = bx;
        prevY = by;
        if (!displacement) break;
      }
      ctx.globalAlpha = opacity * (0.81 + 0.19 * Math.sin(13 * t + twist));
      glow(px, py, size * (4.6 + 1.8 * Math.sin(twist)), tint);
    }
  }
  function fireworks(t) {
    const scale = Math.min(w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const c of cues) {
      const age = t - c.time;
      if (age < -0.86 || age > 2.9) {
        c.particles = null;
        continue;
      }
      if (reduced.matches && (c.r < 0.175 || age < 0)) continue;
      const x = horizontal(c) * w;
      const portrait = w / h < 1.1;
      const y = portrait ? h * (0.46 + c.y * 0.54) : c.y * h;
      if (age < 0) {
        if (c.time < 1) continue;
        if (!c.launching) {
          c.launching = true;
          if (age < -0.62) sound(c, true);
        }
        rocket(c, x, y, age, scale);
      } else {
        if (!c.particles) {
          c.particles = particles(c);
          if (age < 0.28) sound(c, false);
        }
        shell(c, age, x, y, scale * c.r * (portrait ? 0.78 : 1), scale);
      }
    }
    ctx.restore();
  }
  let wasLive = false;
  function draw(now) {
    const elapsed = window.showElapsed?.() / 1000;
    const live = elapsed >= 0 && elapsed < duration;
    if (live !== wasLive || !last || now - last >= (reduced.matches ? 85 : small ? 38 : 29)) {
      ctx.clearRect(0, 0, w, h);
      snow(now, reduced.matches ? 0 : Math.min(0.075, (now - last) / 1000));
      if (live) {
        fireworks(elapsed);
        parade(elapsed);
      }
      wasLive = live;
      last = now;
    }
    if (!reduced.matches || live) loop = requestAnimationFrame(draw);
  }
  function restart() {
    cancelAnimationFrame(loop);
    if (!document.hidden) {
      last = 0;
      loop = requestAnimationFrame(draw);
    }
  }
  window.addEventListener('holiday', () => {
    for (const c of cues) {
      c.launching = false;
      c.particles = null;
    }
    restart();
  });
  document.addEventListener('visibilitychange', restart);
  window.addEventListener('resize', resize);
  reduced.addEventListener('change', restart);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(sky);
  resize();
})();

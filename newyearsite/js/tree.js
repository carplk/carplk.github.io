// Координаты в единицах сцены, ось Y направлена вверх, Z — к зрителю.
(() => {
  const panel = document.querySelector('.tree');
  const control = document.querySelector('#switch');
  const hint = document.querySelector('#mode');
  const modes = [
    'Постоянное свечение',
    'Мягкое мерцание',
    'Световая волна',
    'Поочерёдное мигание групп',
    'Выключено',
  ];
  const colors = [0x8ab56a, 0xffd47a, 0x779dcb, 0xd96b55];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lite = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4 || innerWidth < 650;
  let mode = 0,
    hiddenTimer,
    clicked = -500,
    frame,
    last = -500,
    dirty = true;
  try {
    mode = Number(localStorage.getItem('fir-mode')) || 0;
  } catch {}
  if (!modes[mode]) mode = 0;
  function label() {
    const name = 'Гирлянда. ' + modes[mode] + '. Включить следующий режим';
    control.title = control.ariaLabel = name;
  }
  label();
  // Клавиша остаётся утопленной, пока пользователь держит палец на ней.
  let held = false;
  control.onpointerdown = (e) => {
    if (e.button !== 0) return;
    control.setPointerCapture(e.pointerId);
    held = true;
    refresh();
  };
  control.onlostpointercapture = () => {
    held = false;
    refresh();
  };
  // Интервал автоматической смены рисунка в миллисекундах.
  const interval = 15000;
  let autoTimer,
    previous = mode,
    transition = -Infinity;
  function schedule() {
    clearTimeout(autoTimer);
    if (mode === 4 || document.hidden) return;
    autoTimer = setTimeout(() => {
      if (held) return schedule();
      previous = mode;
      mode = (mode + 1) % 4;
      transition = performance.now();
      label();
      refresh();
      schedule();
    }, interval);
  }
  document.addEventListener('visibilitychange', schedule);
  schedule();
  control.onclick = () => {
    mode = (mode + 1) % modes.length;
    transition = -Infinity;
    schedule();
    try {
      localStorage.setItem('fir-mode', mode);
    } catch {}
    label();
    hint.textContent = modes[mode];
    hint.classList.add('visible');
    clearTimeout(hiddenTimer);
    hiddenTimer = setTimeout(() => hint.classList.remove('visible'), 2300);
    clicked = performance.now();
    refresh();
  };
  function level(i, t) {
    const blend = Math.max(0, Math.min(1, (t - transition) / 1400));
    if (blend >= 1) return brightness(mode, i, t);
    const f = blend * blend * (3 - 2 * blend);
    return brightness(previous, i, t) * (1 - f) + brightness(mode, i, t) * f;
  }
  function brightness(mode, i, t) {
    t *= reduced.matches ? 0.00036 : 0.001;
    if (mode === 0) return 1;
    if (mode === 1) return 0.65 + 0.33 * Math.sin(i * 42 + t * (1.9 + Math.cos(i * 3)));
    if (mode === 2) return 0.53 + 0.47 * Math.cos(i * 0.49 - t * 3.1);
    if (mode === 3) return Math.pow(Math.max(0, Math.cos((i * Math.PI) / 2 - t * 1.95)), 1.2);
    return 0;
  }

  // Длина дуги между лампами приблизительно постоянна даже на верхушке.
  const pi = Math.PI,
    turn = 2 * pi,
    turns = 5.3,
    end = 1.33;
  function spiral(u) {
    const a = end + turn * turns * (u - 1);
    const y = 7.72 - 6.42 * u - 0.32 * Math.cos(a) + 0.074 * Math.sin(a * 3 + u * 5);
    const r = 0.37 + (7.94 - y) * 0.46 + 0.05 * Math.cos(a * 4);
    return [Math.sin(a) * r, y, Math.cos(a) * r, a];
  }
  const points = [],
    lamps = [];
  let distance = 0.19;
  for (let k = 0; k <= 800; k++) {
    const p = spiral(k / 800);
    if (k) distance += Math.hypot(...p.slice(0, 3).map((v, i) => v - points[k - 1][i]));
    points.push(p);
    if (distance > 0.4) {
      distance -= 0.4;
      lamps.push(p);
    }
  }
  // Неподвижный запасной рендер модели дополнен огнями и нажимаемой клавишей.
  const fallback = panel.querySelector('.fallback');
  function flat(t, press) {
    fallback.style.setProperty('--press', press);
    if (!fallback.firstChild)
      lamps.forEach(([x, y, z, a], i) => {
        if (z < -0.02) return;
        const light = document.createElement('i');
        light.style.cssText =
          'left:' +
          (50 + (x + Math.sin(a) * 0.09) * 10) +
          '%;top:' +
          (92.5 - (y - 0.16 - z * 0.094) * 10) +
          '%;color:#' +
          colors[i % 4].toString(16);
        light.dataset.i = i;
        fallback.append(light);
      });
    for (const light of fallback.children) light.style.opacity = level(+light.dataset.i, t);
  }
  let render = flat;
  function refresh() {
    dirty = true;
    if (!frame && !document.hidden) frame = requestAnimationFrame(animate);
  }
  function animate(t) {
    frame = null;
    if (document.hidden) return;
    const age = t - clicked;
    if (dirty || (age < 300 && t - last > 28) || t - last > (reduced.matches ? 125 : lite ? 62 : 40)) {
      const press = held ? 1 : age >= 0 && age < 210 ? Math.cos((pi * age) / 420) : 0;
      render(t, press);
      last = t;
      dirty = false;
    }
    if (age < 300 || t - transition < 1600 || (mode > 0 && mode < 4)) frame = requestAnimationFrame(animate);
  }
  document.addEventListener('visibilitychange', refresh);
  refresh();

  function build(T, gl) {
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const scene = new T.Scene(),
      live = new T.Scene();
    const camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 80);
    camera.position.set(0, 6.14, 20);
    camera.lookAt(0, 4.25, 0);
    const gpu = new T.WebGLRenderer({ canvas: gl.canvas, context: gl, alpha: true, antialias: !lite });
    gpu.autoClear = false;
    gpu.setClearColor(0x000000, 0);
    for (const s of [scene, live]) {
      s.add(new T.HemisphereLight(0xfff6dd, 0x966075, 1.56));
      const key = new T.DirectionalLight(0xffe6c6, 2.0);
      key.position.set(-5, 8, 4);
      const rim = new T.DirectionalLight(0xffdeb4, 2.2);
      rim.position.set(4, 4, -3);
      s.add(key, rim);
    }
    const mesh = (geometry, material, x, y, z, parent = scene) => {
      const obj = new T.Mesh(geometry, material);
      obj.position.set(x, y, z);
      parent.add(obj);
      return obj;
    };
    const mat = (color, shine = 20) =>
      new T.MeshPhongMaterial({ color, shininess: shine, specular: 0x49312b });
    const basic = (color) => new T.MeshBasicMaterial({ color });
    const wire = mat(0x15251d),
      brass = mat(0xc89340),
      ivory = mat(0xf1d1a2),
      dark = mat(0x4c3021);
    const pipe = (path, radius, material, parent = scene) => {
      const curve = new T.CatmullRomCurve3(path.map((p) => V(...p)));
      return mesh(
        new T.TubeGeometry(curve, Math.max(20, (path.length * 1.25) | 0), radius, 8),
        material,
        0,
        0,
        0,
        parent,
      );
    };
    const ball = new T.SphereGeometry(1, 24, 16);
    function sphere(r, m, x, y, z, parent) {
      const obj = mesh(ball, m, x, y, z, parent);
      obj.scale.setScalar(r);
      return obj;
    }
    // Закруглённые литые корпуса и коробки с фаской.
    function box(w, h, d, r, m, x, y, z, parent) {
      const a = w / 2 - r,
        b = h / 2 - r;
      const shape = new T.Shape();
      shape.moveTo(-a, -b);
      shape.lineTo(a, -b);
      shape.lineTo(a, b);
      shape.lineTo(-a, b);
      shape.closePath();
      const geo = new T.ExtrudeGeometry(shape, {
        depth: d - 2 * r,
        bevelSegments: 4,
        bevelSize: r,
        bevelThickness: r,
      });
      geo.center();
      return mesh(geo, m, x, y, z, parent);
    }
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = glowCanvas.height = 128;
    const pen = glowCanvas.getContext('2d');
    const grad = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    [1, 0.62, 0.34, 0.19, 0.11, 0.06, 0.03, 0.01, 0].forEach((alpha, i) =>
      grad.addColorStop(i / 8, 'rgba(255,255,255,' + alpha + ')'),
    );
    pen.fillStyle = grad;
    pen.fillRect(0, 0, 128, 128);
    const haze = new T.CanvasTexture(glowCanvas);
    function soft(x, y, z, w, h, color, opacity, add = false, parent) {
      const o = mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({
          map: haze,
          color,
          opacity,
          transparent: true,
          depthWrite: false,
          blending: add ? T.AdditiveBlending : T.NormalBlending,
        }),
        x,
        y,
        z,
        parent,
      );
      return o;
    }
    function shadow(x, z, width, depth) {
      const o = soft(x, 0.005, z, width, depth, 0x512638, 0.69);
      o.rotation.x = -pi * 0.41;
    }
    shadow(0, 1.6, 10, 6);
    shadow(0, 0, 4, 2.1);
    mesh(new T.CylinderGeometry(0.13, 0.25, 7.92, 16), mat(0x69341d), 0, 3.98, 0);
    let seed = 339;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    // Сосновые лапы. Иголки собраны в один буфер, с более тёмными тенями у ствола.
    const positions = [],
      hues = [];
    const pine = [0x083029, 0x103d2c, 0x194835, 0x23553b, 0x396848, 0x557852].map((c) => new T.Color(c));
    const snow = [0x9cabb2, 0xc3cfd0, 0xf6e6d9, 0xfff5e1].map((c) => new T.Color(c));
    function needle(x, y, z, dx, dy, dz, w, shade, light) {
      positions.push(x - w, y, z, x + w, y + w * 0.65, z, x + dx, y + dy, z + dz);
      const r = shade.r * light,
        g = shade.g * light,
        b = shade.b * light;
      hues.push(r * 0.45, g * 0.45, b * 0.45, r * 0.63, g * 0.63, b * 0.63, r * 1.42, g * 1.42, b * 1.42);
    }
    function shoot(x, y, z, a, span, slope, light, frost) {
      const sx = Math.sin(a),
        sz = Math.cos(a);
      const N = lite ? 19 : 31;
      const tone = rand() * 2;
      for (let j = 0; j < N; j++) {
        const f = j / N,
          m = (1 - f * 0.68) * span;
        const px = x + sx * f * span,
          py = y + (slope * f + 0.21 * f * f) * span,
          pz = z + sz * f * span;
        const side = j % 2 ? 1 : -1;
        const angle = a + side * rand() * 1.58;
        const len = (0.08 + rand() * 0.16) * (0.58 + m);
        const dy = (rand() * 0.98 - 0.28 + slope * 0.5 + 0.4 * f) * len;
        const shade = pine[Math.min(5, Math.floor(tone + rand() * 2.9 + f))];
        needle(
          px,
          py,
          pz,
          Math.sin(angle) * len,
          dy,
          Math.cos(angle) * len,
          (lite ? 0.047 : 0.031) * (1.3 - f * 0.53),
          shade,
          light,
        );
        if (frost && j % 2 && f > 0.23) {
          needle(
            px,
            py + 0.028,
            pz + 0.06,
            Math.sin(angle) * len * 0.87,
            Math.max(0.07, dy * 1.14),
            Math.cos(angle) * len,
            0.05,
            snow[(rand() * 4) | 0],
            0.84,
          );
        }
      }
    }
    for (let row = 0; row < 17; row++) {
      const u = row / 16;
      const length = 3.12 - 2.95 * u;
      const count = Math.floor(24 - 16 * u);
      for (let k = 0; k < count; k++) {
        const a = turn * (k / count + row * 0.358) + rand() * 0.18;
        const sx = Math.sin(a),
          sz = Math.cos(a);
        const h = 1.61 + u * 6.37 + rand() * 0.28;
        const reach = length * (0.92 + 0.19 * rand());
        const drop = 0.38 + rand() * 0.69;
        const frost = rand() < 0.48;
        const density = lite ? 4 : 6;
        for (let l = 0; l <= reach * density + 1; l++) {
          const f = l / (Math.floor(reach * density) + 1);
          const base = reach * f;
          const y = h - drop * f * (1.25 - 0.36 * f) * (1 - u * 0.97);
          const light = (0.24 + 0.78 * f) * (0.95 - 0.23 * sx + rand() * 0.3);
          for (let side = -1; side <= 1; side++) {
            const angle = a + side * (0.4 + rand() * 0.9) * (1 - f * 0.26);
            const size = (0.26 + 0.26 * rand() + 0.32 * (1 - f)) * (1 - u * 0.64);
            const up = side === 0 ? 0.16 + u * 0.48 : -0.81 + rand() * 0.47 + u * 0.65;
            shoot(sx * base, y, sz * base, angle, size, up, light, frost && side === 0 && f > 0.57);
          }
        }
      }
    }
    const needles = new T.BufferGeometry();
    needles.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    needles.setAttribute('color', new T.Float32BufferAttribute(hues, 3));
    mesh(needles, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), 0, 0, 0);
    positions.length = hues.length = 0;

    // Зеркальные шары с тёплым отражением горизонта, окна и мягкой каймой.
    function enamel(hex) {
      return new T.ShaderMaterial({
        uniforms: { tint: { value: new T.Color(hex) } },
        vertexShader: `varying vec3 n;
        void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 n; uniform vec3 tint;
        void main(){
          vec3 N=normalize(n);float h=N.y;
          vec3 key=normalize(vec3(-.5,.65,.59));
          float d=max(dot(N,key),0.);
          float rim=pow(1.-max(N.z,0.),2.);
          vec3 col=tint*(.16+1.24*d+.56*smoothstep(-.25,-.87,h));
          col+=vec3(1.,.61,.3)*(.39*rim+.38*pow(d,16.)+2.*pow(d,160.));
          col+=vec3(1.,.86,.65)*.64*pow(max(dot(N,normalize(vec3(.56,.4,.7))),0.),90.);
          col+=tint*.45*exp(-abs(h+.56)*9.);
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`,
      });
    }
    const red = enamel(0xdd1220),
      gold = enamel(0xffad27),
      pearl = enamel(0xffe8c1);
    const baubles = [red, gold, red, pearl, gold];
    const baublePos = [];
    for (let j = 0; j < 1400 && baublePos.length < 86; j++) {
      const y = 1.23 + rand() * 6.48,
        a = (rand() - 0.5) * 3.02;
      const r = 0.34 + (8.08 - y) * 0.447;
      const x = Math.sin(a) * r,
        z = Math.cos(a) * r;
      const size = (0.112 + 0.123 * rand()) * Math.min(1, (8.62 - y) * 0.74);
      if (
        baublePos.some(([bx, by, bsize]) => Math.hypot(x - bx, y - by) < size + bsize + 0.25) ||
        lamps.some(([lx, ly, lz]) => lz > 0 && Math.hypot(x - lx, y - ly + 0.13) < size + 0.144)
      )
        continue;
      baublePos.push([x, y, size]);
      const bead = sphere(size, baubles[baublePos.length % 5], x, y, z);
      bead.scale.y *= 1.02;
      mesh(new T.CylinderGeometry(size * 0.24, size * 0.31, 0.076, 12), brass, x, y + size, z);
      pipe(
        [
          [x, y + size, z],
          [x, y + size + 0.11, z - 0.01],
          [x * 0.96, y + size + 0.18, z * 0.89],
        ],
        0.008,
        brass,
      );
    }

    // Нити мелких золотых бус между ярусами.
    const beads = new T.InstancedMesh(new T.SphereGeometry(0.037, 8, 6), brass, 1000);
    const beadPose = new T.Matrix4();
    let b = 0;
    for (let i = 0; i < 5; i++) {
      const high = 6.88 - i * 1.155;
      for (let a = -1.65; a < 1.65; a += 0.08 / (0.52 + i * 0.538)) {
        const y = high + 0.25 * Math.sin(a * 3.6 + i * 0.67);
        const r = 0.39 + (7.9 - y) * 0.455;
        beadPose.makeTranslation(Math.sin(a) * r, y, Math.cos(a) * r);
        beads.setMatrixAt(b++, beadPose);
      }
    }
    beads.count = b;
    scene.add(beads);

    // Гранёная пятиконечная звезда с рельефным центром.
    const star = [],
      starColors = [];
    for (let i = 0; i < 10; i++) {
      const point = (k) => [
        Math.sin((k * pi) / 5) * (k % 2 ? 0.274 : 0.616),
        Math.cos((k * pi) / 5) * (k % 2 ? 0.274 : 0.616),
        0,
      ];
      star.push(0, 0, 0.24, ...point(i), ...point(i + 1));
      for (const shade of i % 2 ? [0xffed94, 0xffae26, 0xfff7a9] : [0xffd041, 0xffc549, 0xbd5e0e]) {
        starColors.push(...new T.Color(shade).toArray());
      }
      pipe([point(i), point(i + 1)], 0.014, basic(0xffdf75)).position.y = 8.54;
    }
    const gem = new T.BufferGeometry();
    gem.setAttribute('position', new T.Float32BufferAttribute(star, 3));
    gem.setAttribute('color', new T.Float32BufferAttribute(starColors, 3));
    mesh(gem, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), 0, 8.54, 0);
    soft(0, 8.54, -0.15, 1.58, 1.58, 0xffd058, 0.95);
    soft(0, 8.54, 0.3, 1.21, 1.21, 0xffcc48, 0.58, true);
    soft(0, 8.54, 0.35, 0.34, 0.34, 0xfff5bb, 0.9, true);

    // Подарки у основания. Ленты проходят под крышкой и завязаны объёмными петлями.
    function gift(x, z, w, h, ang, color, ribbon) {
      const group = new T.Group();
      scene.add(group);
      group.position.set(x, 0, z);
      group.rotation.y = ang;
      shadow(x, z, w * 2.7, w * 1.91);
      const d = w * 0.85,
        paper = mat(color),
        band = mat(ribbon, 54);
      const wrap = box(w, h, d, 0.018, paper, 0, h / 2, 0, group);
      const positions = wrap.geometry.attributes.position,
        tints = [];
      paper.vertexColors = true;
      for (let j = 0; j < positions.count; j++) {
        const yy = positions.getY(j) / h;
        const fade = 0.78 + 0.19 * Math.cos(yy * 4 + 0.04);
        tints.push(fade, fade, fade);
      }
      wrap.geometry.setAttribute('color', new T.Float32BufferAttribute(tints, 3));
      box(w + 0.05, 0.14, d + 0.05, 0.026, mat(color), 0, h - 0.038, 0, group);
      box(w * 0.16, h + 0.045, d + 0.063, 0.014, band, 0, h / 2, 0, group);
      box(w + 0.063, h + 0.045, w * 0.16, 0.014, band, 0, h / 2, 0, group);
      const rose = new T.Group();
      rose.position.y = h + 0.04;
      rose.rotation.x = 0.32;
      rose.rotation.y = -0.22;
      rose.scale.setScalar(w);
      group.add(rose);
      for (const side of [-1, 1]) {
        const path = new T.CatmullRomCurve3(
          [
            [0, 0.035],
            [0.15, 0.22],
            [0.32, 0.19],
            [0.3, 0.072],
            [0.17, 0.03],
            [0, 0.04],
          ].map(([u, v]) => V(u * side, v, 0)),
        );
        const edge = path.getPoints(26),
          pos = [];
        for (let i = 1; i < edge.length; i++) {
          const a = edge[i - 1],
            b = edge[i];
          pos.push(
            a.x,
            a.y,
            -0.072,
            a.x,
            a.y,
            0.072,
            b.x,
            b.y,
            0.072,
            b.x,
            b.y,
            0.072,
            b.x,
            b.y,
            -0.072,
            a.x,
            a.y,
            -0.072,
          );
        }
        const loop = new T.BufferGeometry();
        loop.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        loop.computeVertexNormals();
        band.side = T.DoubleSide;
        mesh(loop, band, 0, 0, 0, rose);
      }
      box(0.135, 0.138, 0.17, 0.029, band, 0, 0.072, 0, rose);
    }
    gift(-2.56, 2.1, 1.24, 0.98, 0.18, 0x9d1122, 0xf5b548);
    gift(-1.54, 3.06, 0.92, 0.78, -0.19, 0xffd69a, 0xb2192b);
    gift(-2.93, 3.48, 0.82, 0.59, -0.34, 0x23614b, 0xf8c774);
    gift(0.98, 2.58, 1.15, 0.74, -0.32, 0xad1126, 0xffc770);
    gift(1.95, 3.2, 0.74, 0.87, 0.16, 0xffe3af, 0xb42326);
    gift(0.33, 3.57, 0.75, 0.51, 0.21, 0xd58432, 0xffe1ae);
    // Отдельный шнур, бакелитовая розетка с вилкой и клавишей.
    pipe(points, 0.022, wire);
    const socket = new T.Group();
    scene.add(socket);
    socket.position.set(4.05, 0.46, 2.4);
    socket.rotation.y = -0.23;
    shadow(4.05, 2.45, 2, 0.97);
    box(0.85, 0.89, 0.34, 0.079, ivory, 0, 0, 0, socket);
    box(0.78, 0.82, 0.055, 0.022, mat(0xffe6c6), 0, 0, 0.19, socket);
    sphere(0.292, dark, 0, 0, 0.212, socket).scale.z = 0.02;
    sphere(0.263, ivory, 0, 0, 0.222, socket).scale.z = 0.02;
    const plug = mat(0x302a25);
    for (const dy of [-0.336, 0.336]) sphere(0.028, brass, 0, dy, 0.23, socket);
    for (const dx of [-0.097, 0.097]) {
      const pin = mesh(new T.CylinderGeometry(0.033, 0.033, 0.24, 10), brass, dx, 0, 0.303, socket);
      pin.rotation.x = pi / 2;
    }
    const cap = mesh(new T.CylinderGeometry(0.173, 0.218, 0.248, 24), plug, 0, 0, 0.467, socket);
    cap.rotation.x = pi / 2;
    sphere(0.146, plug, 0, 0, 0.56, socket);
    const sw = new T.Group();
    scene.add(sw);
    sw.position.set(3.52, 1.23, 2.85);
    sw.rotation.z = 0.21;
    sw.rotation.y = -0.12;
    box(0.61, 0.92, 0.27, 0.078, mat(0xc69e70), 0, 0, 0, sw);
    box(0.613, 0.917, 0.065, 0.028, mat(0x815439), 0, 0, 0.059, sw);
    box(0.618, 0.927, 0.17, 0.061, ivory, 0, 0, 0.15, sw);
    box(0.392, 0.483, 0.052, 0.025, brass, 0, -0.045, 0.24, sw);
    box(0.336, 0.437, 0.048, 0.019, dark, 0, -0.045, 0.264, sw);
    for (const sign of [-1, 1]) {
      mesh(new T.CylinderGeometry(0.068, 0.068, 0.15, 12), plug, 0, 0.49 * sign, 0, sw);
      sphere(0.023, dark, sign * 0.204, -0.354, 0.235, sw);
    }
    const keyGroup = new T.Group();
    live.add(keyGroup);
    keyGroup.position.copy(sw.position);
    keyGroup.rotation.copy(sw.rotation);
    const key = box(0.287, 0.369, 0.136, 0.038, mat(0xbc181c), 0, -0.05, 0.337, keyGroup);
    const pilot = sphere(0.048, basic(0xffb03f), 0, 0.298, 0.243, keyGroup);
    soft(0, 0.298, 0.316, 0.232, 0.232, 0xff9834, 0.62, true, keyGroup);
    const cableStart = points.at(-1);
    pipe([cableStart, [3.56, 1.54, 1.06], [3.34, 1.99, 2.26], [3.42, 1.65, 2.85]], 0.041, wire);
    pipe(
      [
        [3.61, 0.8, 2.85],
        [3.55, 0.52, 2.85],
        [3.62, 0.132, 3.2],
        [3.92, 0.1, 3.39],
        [4.02, 0.37, 3.31],
        [3.91, 0.46, 2.94],
      ],
      0.043,
      wire,
    );

    // Колбы, патроны и ореолы отрисовываются тремя инстансированными сетками.
    const sockets = new T.InstancedMesh(new T.CylinderGeometry(0.044, 0.059, 0.108, 12), wire, lamps.length);
    const rims = new T.InstancedMesh(new T.CylinderGeometry(0.06, 0.06, 0.029, 12), brass, lamps.length);
    const bulbShape = new T.LatheGeometry(
      [
        [0, -0.121],
        [0.037, -0.111],
        [0.065, -0.076],
        [0.076, -0.023],
        [0.071, 0.019],
        [0.046, 0.077],
        [0.042, 0.105],
        [0, 0.105],
      ].map((p) => new T.Vector2(...p)),
      16,
    );
    const glass = new T.MeshPhongMaterial({ color: 0xbba79f, shininess: 50, specular: 0xfff8ea });
    glass.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
        totalEmissiveRadiance = diffuseColor.rgb * (0.59 + 1.48*pow(max(normal.z,0.),6.));
        totalEmissiveRadiance += vec3(.59,.45,.22)*pow(max(normal.z,0.),15.)*max(diffuseColor.r,diffuseColor.g);
      `,
      );
    };
    const bulbs = new T.InstancedMesh(bulbShape, glass, lamps.length);
    const halos = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map: haze,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
      lamps.length,
    );
    const off = colors.map((c) => new T.Color(c)),
      temp = new T.Color(),
      dummy = new T.Object3D();
    function place(batch, i, x, y, z, angle = 0, tilt = 0) {
      dummy.position.set(x, y, z);
      dummy.rotation.set(tilt, 0, angle);
      dummy.updateMatrix();
      batch.setMatrixAt(i, dummy.matrix);
    }
    lamps.forEach(([x, y, z, a], i) => {
      const twist = 0.43 * Math.sin(a) + 0.31 * Math.sin(i * 37);
      const tilt = -0.42 * Math.cos(a);
      function along(batch, f) {
        place(
          batch,
          i,
          x + Math.sin(twist) * f,
          y - Math.cos(twist) * f,
          z - Math.sin(tilt) * f,
          twist,
          tilt,
        );
      }
      along(sockets, 0.04);
      along(rims, 0.082);
      along(bulbs, 0.177);
      place(halos, i, dummy.position.x, dummy.position.y, dummy.position.z + 0.104);
    });
    scene.add(sockets, rims);
    live.add(bulbs, halos);
    // Кэшируем глубину вместе с цветом хвои. Дальние лампы остаются за ветками.
    const base = new T.Scene();
    const cache = new T.WebGLRenderTarget(1, 1, {
      depthTexture: new T.DepthTexture(1, 1),
      samples: lite ? 0 : 4,
    });
    cache.texture.colorSpace = T.SRGBColorSpace;
    const quad = new T.ShaderMaterial({
      uniforms: { albedo: { value: cache.texture }, depth: { value: cache.depthTexture } },
      vertexShader: `varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 coord;uniform sampler2D albedo;uniform sampler2D depth;
      void main(){
        gl_FragDepth=texture2D(depth,coord).x;
        gl_FragColor=texture2D(albedo,coord);
        #include <colorspace_fragment>
        gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(gl_FragColor.a));
      }`,
    });
    mesh(new T.PlaneGeometry(2, 2), quad, 0, 0, 0, base).frustumCulled = false;
    let size = 0;
    // На слабых устройствах для анимации оставляем качественный исходный
    // буфер, но уменьшаем разрешение динамической отрисовки.
    let outputSize = 0;
    function resize() {
      const target = Math.min(
        lite ? 1024 : 1800,
        Math.ceil(panel.clientWidth * Math.max(1.35, Math.min(devicePixelRatio, 2))),
      );
      if (target === size || !target) return;
      outputSize = 0;
      cache.setSize(target, target);
      gpu.setRenderTarget(cache);
      gpu.clear();
      gpu.render(scene, camera);
      gpu.setRenderTarget(null);
      size = target;
      refresh();
    }
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 160);
    });
    new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 160);
    }).observe(panel);

    resize();
    return (t, press) => {
      if (!size) return;
      const resolution = lite && mode > 0 && mode < 4 ? Math.min(size, 640) : size;
      if (outputSize !== resolution) {
        gpu.setSize(resolution, resolution, false);
        outputSize = resolution;
      }
      key.position.z = 0.347 - press * 0.103;
      key.position.y = -0.05 - 0.027 * press;
      key.rotation.x = 0.21 - 0.34 * press;
      key.scale.set(1 - 0.09 * press, 1 - 0.13 * press, 1);
      key.material.color.setHex(0xbc181c).multiplyScalar(1 - 0.53 * press);
      pilot.material.color.setHex(mode === 4 ? 0x713620 : 0xffae33);
      for (let i = 0; i < lamps.length; i++) {
        const bright = level(i, t);
        temp.copy(off[i % 4]).multiplyScalar(0.015 + 0.57 * bright);
        bulbs.setColorAt(i, temp);
        temp.copy(off[i % 4]).multiplyScalar(bright * 0.89);
        halos.setColorAt(i, temp);
      }
      bulbs.instanceColor.needsUpdate = halos.instanceColor.needsUpdate = true;
      gpu.clear();
      gpu.render(base, camera);
      gpu.render(live, camera);
      panel.classList.add('ready');
    };
  }
  function start() {
    if (!window.THREE || !window.WebGL2RenderingContext || !window.ResizeObserver) return;
    const canvas = panel.querySelector('canvas');
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: !lite, powerPreference: 'low-power' });
    if (!gl) return;
    canvas.addEventListener('webglcontextlost', () => {
      render = flat;
      panel.classList.remove('ready');
      refresh();
    });
    try {
      render = build(THREE, gl);
    } catch {
      render = flat;
    }
    refresh();
  }
  requestAnimationFrame(() => setTimeout(start, 30));
})();

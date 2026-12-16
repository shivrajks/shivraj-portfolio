/* Shared WebGL stage. All models, labels and surface details are built locally. */
(() => {
  const T = window.THREE,
    canvas = document.querySelector("#studio");
  const fallback = () => {
    document.body.classList.add("no-render");
  };
  if (!T) {
    fallback();
    return;
  }
  let renderer;
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch {
    fallback();
    return;
  }
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.setClearColor(0, 0);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
  camera.position.z = 36;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia(
    "(max-width:520px),(max-width:760px) and (orientation:portrait),(max-aspect-ratio:9/10)",
  );
  const PI = Math.PI,
    TAU = PI * 2,
    clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const makeGroup = (parent, x = 0, y = 0, z = 0) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const add = (p, geo, mat, x = 0, y = 0, z = 0) => {
    let a = new T.Mesh(geo, mat);
    p.add(a);
    a.position.set(x, y, z);
    return a;
  };
  const paint = (color, roughness = 0.57, metalness = 0.02, props = {}) =>
    new T.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      envMapIntensity: metalness > 0.5 ? 0.78 : 0.24,
      ...props,
    });
  const basic = (color) => new T.MeshBasicMaterial({ color });
  function texture(w, h, draw) {
    const source = document.createElement("canvas");
    source.width = w;
    source.height = h;
    draw(source.getContext("2d"), w, h);
    const map = new T.CanvasTexture(source);
    map.encoding = T.sRGBEncoding;
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return map;
  }
  const surface = texture(1024, 512, (c, w, h) => {
    const gradient = c.createLinearGradient(0, 0, 0, h);
    [
      [0, "#f8f9ff"],
      [0.46, "#e4d9d2"],
      [0.49, "#aca39b"],
      [0.51, "#2a2625"],
      [0.68, "#6c6560"],
      [1, "#dad3c8"],
    ].forEach(([v, col]) => gradient.addColorStop(v, col));
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
    for (const [x, y, width, height, color] of [
      [50, 25, 280, 230, "white"],
      [355, 10, 52, 330, "#161612"],
      [630, 120, 280, 170, "white"],
      [522, 110, 100, 235, "#181817"],
      [850, 30, 34, 440, "white"],
    ]) {
      c.fillStyle = color;
      c.fillRect(x, y, width, height);
    }
  });
  surface.mapping = T.EquirectangularReflectionMapping;
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(surface).texture;
  pmrem.dispose();
  surface.dispose();
  scene.add(new T.HemisphereLight(0xfffcf8, 0xdfd1c5, 0.32));
  const sun = new T.DirectionalLight(0xfff9f2, 0.66);
  sun.position.set(-5, 8, 7);
  scene.add(sun);
  const fill = new T.DirectionalLight(0xf3f6ff, 0.115);
  fill.position.set(4, 2, 4);
  scene.add(fill);
  const ink = paint(0x171514),
    dark = paint(0x262322),
    silver = paint(0xd0c9c2, 0.28, 0.94),
    ivory = paint(0xd1c5b6, 0.56),
    keycap = paint(0xeee3d7, 0.51),
    orange = paint(0xed3d00, 0.55),
    grooved = paint(0x79736c, 0.47, 0.8);
  const geoCache = new Map();
  function slab(p, w, h, d, r, mat, x = 0, y = 0, z = 0, bevel = 0.025) {
    const k = [w, h, d, r, bevel].join("-");
    if (!geoCache.has(k)) {
      const a = w / 2 - bevel,
        b = h / 2 - bevel,
        rr = Math.max(0.001, Math.min(r - bevel, a, b));
      const s = new T.Shape();
      s.moveTo(-a + rr, -b);
      s.lineTo(a - rr, -b);
      s.quadraticCurveTo(a, -b, a, -b + rr);
      s.lineTo(a, b - rr);
      s.quadraticCurveTo(a, b, a - rr, b);
      s.lineTo(-a + rr, b);
      s.quadraticCurveTo(-a, b, -a, b - rr);
      s.lineTo(-a, -b + rr);
      s.quadraticCurveTo(-a, -b, -a + rr, -b);
      const geometry = new T.ExtrudeGeometry(s, {
        depth: Math.max(0.001, d - 2 * bevel),
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 4,
        curveSegments: 10,
      });
      geometry.center();
      geoCache.set(k, geometry);
    }
    return add(p, geoCache.get(k), mat, x, y, z);
  }
  function bar(p, w, h, d, mat, x, y, z) {
    return add(p, new T.BoxGeometry(w, h, d), mat, x, y, z);
  }
  function cylinder(p, r, d, mat, x, y, z, segments = 72) {
    const m = add(p, new T.CylinderGeometry(r, r, d, segments), mat, x, y, z);
    m.rotation.x = PI / 2;
    return m;
  }
  function line(p, points, r, mat) {
    const curve = new T.CatmullRomCurve3(
      points.map((v) => new T.Vector3(...v)),
    );
    return add(
      p,
      new T.TubeGeometry(curve, Math.max(24, points.length * 8), r, 10, false),
      mat,
    );
  }
  function plate(p, map, w, h, x, y, z, lit = false) {
    const mat = lit
      ? paint(0xffffff, 0.6, 0.015, { map, transparent: true })
      : new T.MeshBasicMaterial({ map, transparent: true });
    return add(p, new T.PlaneGeometry(w, h), mat, x, y, z);
  }
  function label(p, text, w, h, x, y, z, weight = 700, col = "#161514") {
    const map = texture(768, 128, (c, W, H) => {
      c.font = weight + " 96px Inter, Arial";
      c.fillStyle = col;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(text, W / 2, H / 2, W * 0.98);
    });
    return plate(p, map, w, h, x, y, z);
  }
  const shadowMap = texture(512, 512, (c, w, h) => {
    c.filter = "blur(30px)";
    c.fillStyle = "#1b1008";
    c.beginPath();
    c.roundRect(64, 64, 384, 384, 45);
    c.fill();
  });
  function shadow(p, w, h, x, y, z, opacity = 0.5) {
    const m = plate(p, shadowMap, w * 1.32, h * 1.32, x, y, z);
    m.material.opacity = opacity;
    m.material.depthWrite = false;
    m.renderOrder = -2;
    return m;
  }
  const bench = makeGroup(scene),
    model = makeGroup(bench),
    objects = [],
    keys = [],
    knobs = [],
    archive = makeGroup(scene);
  function interactive(m, index, kind = "key") {
    m.traverse((o) => {
      if (o.isMesh) {
        o.userData.hit = { kind, index };
        objects.push(o);
      }
    });
  }
  // The enclosure is built in its own XY plane, with +Z facing the visitor.
  const cast = shadow(bench, 7.18, 4.48, 0.49, -0.76, -4, 0.47);
  cast.rotation.z = -0.225;
  const contact = shadow(bench, 6.91, 4.23, 0.13, -0.53, -3.96, 0.52);
  contact.rotation.z = -0.225;
  slab(model, 7.2, 5.3, 0.95, 0.32, ivory, 0, 0, -0.31, 0.125);
  slab(model, 7.12, 5.23, 0.1, 0.28, grooved, 0, 0, 0.115, 0.02);
  slab(model, 7.21, 5.32, 0.3, 0.32, ivory, 0, 0, 0.25, 0.073);
  slab(model, 6.89, 2.54, 0.025, 0.21, paint(0xbdafa1), 0, -1.18, 0.405, 0.007);
  slab(model, 6.865, 2.51, 0.03, 0.21, paint(0xd6cabe), 0, -1.18, 0.41, 0.006);
  for (const x of [-3.27, 3.27])
    for (const y of [-2.32, 2.32]) {
      cylinder(model, 0.13, 0.035, grooved, x, y, 0.42);
      cylinder(model, 0.109, 0.048, silver, x, y, 0.433);
      for (let j = 0; j < 2; j++)
        bar(model, 0.15, 0.028, 0.008, ink, x, y, 0.46).rotation.z =
          0.22 + (j * PI) / 2;
    }
  const screen = makeGroup(model, -0.49, 1.265, 0.41);
  slab(screen, 5.13, 2.245, 0.12, 0.24, paint(0x3a342f), 0, 0, 0.02, 0.045);
  slab(
    screen,
    5.07,
    2.19,
    0.105,
    0.225,
    paint(0x100f0f, 0.21),
    0,
    0,
    0.062,
    0.035,
  );
  const monitorMap = texture(1024, 410, () => {});
  monitorMap.generateMipmaps = false;
  monitorMap.minFilter = T.LinearFilter;
  const monitor = plate(screen, monitorMap, 4.8, 1.915, 0, 0, 0.119);
  interactive(monitor, 0, "open");
  const display = monitorMap.image.getContext("2d");
  let lastScreen = -1000,
    selected = 0,
    screenIndex = -1,
    frequency = 1,
    amplitude = 1;
  let screenLabel = "Projects";
  function trace(t) {
    const c = display;
    c.fillStyle = "#11100f";
    c.fillRect(0, 0, 1024, 410);
    const glass = c.createLinearGradient(0, 0, 850, 300);
    glass.addColorStop(0, "#282624");
    glass.addColorStop(0.6, "#101010");
    glass.addColorStop(1, "#141312");
    c.fillStyle = glass;
    c.fillRect(0, 0, 1024, 410);
    c.fillStyle = "#fff8e9";
    c.font = "bold 52px Mono, monospace";
    c.fillText(screenLabel, 32, 77, 912);
    c.lineWidth = 1.3;
    c.strokeStyle = "#653315";
    c.setLineDash([3, 6]);
    c.beginPath();
    for (let x = 43; x <= 982; x += 52) {
      c.moveTo(x, 117);
      c.lineTo(x, 372);
    }
    for (let y = 120; y <= 372; y += 50) {
      c.moveTo(43, y);
      c.lineTo(980, y);
    }
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = "#e97825";
    c.lineWidth = 3;
    c.beginPath();
    for (const x of [43, 980]) {
      c.moveTo(x, 119);
      c.lineTo(x, 370);
      for (let y = 120; y <= 370; y += 50) {
        c.moveTo(x - 9, y);
        c.lineTo(x + 9, y);
      }
    }
    c.stroke();
    c.strokeStyle = "#ff7c1b";
    c.lineWidth = 5;
    c.shadowColor = "#ff6500";
    c.shadowBlur = 12;
    c.beginPath();
    for (let x = 44; x <= 980; x += 2) {
      const a = (x - 44) * 0.04 * frequency - t * 0.0021;
      const v =
        selected === 0
          ? Math.sin(a) * 0.86 + 0.12 * Math.sin(a * 2)
          : selected === 1
            ? Math.tanh(Math.sin(a * 0.75) * 5) * 0.74
            : Math.sin(a) * Math.cos(a * 0.35);
      c.lineTo(x, 245 - v * 106 * amplitude);
    }
    c.stroke();
    c.shadowBlur = 0;
    monitorMap.needsUpdate = true;
    lastScreen = t;
    screenIndex = selected;
  }
  for (let j = 0; j < 6; j++) {
    slab(
      model,
      0.97,
      0.099,
      0.027,
      0.05,
      grooved,
      2.79,
      1.96 - j * 0.226,
      0.408,
      0.009,
    );
    slab(
      model,
      0.915,
      0.067,
      0.02,
      0.033,
      ink,
      2.79,
      1.963 - j * 0.226,
      0.426,
      0.005,
    );
  }
  for (let j = 0; j < 5; j++) {
    const vent = slab(
      model,
      0.42,
      0.1,
      0.018,
      0.046,
      ink,
      3.6,
      -1.8 + j * 0.41,
      -0.305,
      0.004,
    );
    vent.rotation.y = PI / 2;
  }
  slab(model, 2.91, 2.04, 0.04, 0.13, ink, -1.69, -1.02, 0.431, 0.014);
  for (let i = 0; i < 3; i++) {
    const k = makeGroup(model, -2.64 + i * 0.95, -1.015, 0.489);
    slab(k, 0.86, 1.84, 0.52, 0.12, paint(0xcdbca7), 0, 0, 0.24, 0.05);
    slab(k, 0.852, 1.83, 0.19, 0.13, keycap, 0, 0, 0.48, 0.055);
    const tex = texture(256, 256, (c) => {
      c.font = "600 84px Mono,monospace";
      c.textAlign = "center";
      c.fillStyle = "#17130f";
      c.fillText("0" + (i + 1), 128, 157);
    });
    plate(k, tex, 0.66, 0.66, 0, 0.5, 0.579);
    keys.push(k);
    interactive(k, i);
  }
  const trigger = makeGroup(model, 0.425, -0.54, 0.45);
  slab(trigger, 1.055, 0.79, 0.08, 0.095, dark, 0, 0, 0.02, 0.02);
  slab(trigger, 0.976, 0.715, 0.255, 0.095, orange, 0, 0, 0.14, 0.047);
  interactive(trigger, 0, "open");
  const lamp = basic(0xff5900);
  slab(model, 0.26, 0.075, 0.032, 0.03, lamp, 0.425, -1.092, 0.445, 0.008);
  const brushed = texture(512, 512, (c, w, h) => {
    const g = c.createConicGradient(0.4, 256, 256);
    [
      "#a8a29d",
      "#eee9e4",
      "#b0aaa4",
      "#e0dcd6",
      "#878380",
      "#f1efea",
      "#b2afac",
      "#dad8d4",
      "#a8a29d",
    ].forEach((v, i) => g.addColorStop(i / 8, v));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let r = 2; r < 256; r += 2) {
      c.strokeStyle = r % 4 ? "#fff1" : "#0001";
      c.beginPath();
      c.arc(256, 256, r, 0, TAU);
      c.stroke();
    }
  });
  function dial(x, y, r, idx) {
    const g = makeGroup(model, x, y, 0.45);
    shadow(model, r * 2.32, r * 2.32, x + 0.104, y - 0.142, 0.436, 0.49);
    cylinder(g, r * 1.075, 0.048, grooved, 0, 0, 0);
    const height = r * 0.61 + 0.18;
    cylinder(g, r, height, silver, 0, 0, height / 2);
    const n = idx === 2 ? 108 : 60;
    const gripping = new T.InstancedMesh(
      new T.BoxGeometry(0.022, 0.022, height * 0.78),
      grooved,
      n,
    );
    const node = new T.Object3D();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      node.position.set(r * Math.cos(a), r * Math.sin(a), height * 0.47);
      node.rotation.z = a;
      node.updateMatrix();
      gripping.setMatrixAt(i, node.matrix);
    }
    g.add(gripping);
    add(
      g,
      new T.CircleGeometry(r * 0.99, 84),
      new T.MeshBasicMaterial({ map: brushed }),
      0,
      0,
      height + 0.003,
    );
    bar(g, 0.035, r * 0.44, 0.012, ink, 0, r * 0.79, height + 0.011);
    for (let i = -9; i <= 9; i++) {
      const a = i * 0.29;
      bar(
        model,
        0.018,
        i % 3 === 0 ? 0.118 : 0.068,
        0.008,
        dark,
        x + Math.sin(a) * (r + 0.16),
        y + Math.cos(a) * (r + 0.16),
        0.438,
      ).rotation.z = -a;
    }
    knobs.push(g);
    interactive(g, idx, "dial");
  }
  dial(0.16, -1.815, 0.36, 0);
  dial(1.605, -1.815, 0.36, 1);
  dial(2.44, -0.544, 0.74, 2);
  const front = makeGroup(model, 0, -2.654, -0.27);
  front.rotation.x = PI / 2;
  const badge = texture(1024, 96, (c) => {
    c.font = "bold 58px Mono,monospace";
    c.fillStyle = "#282019";
    c.fillText("ANALOG SOFTWARE TEST BENCH", 4, 67, 1000);
  });
  plate(front, badge, 3.52, 0.34, -0.81, 0, 0.002);
  for (let i = 0; i < 5; i++)
    slab(
      front,
      0.106,
      0.39,
      0.02,
      0.05,
      ink,
      1.66 + i * 0.221,
      0,
      0.007,
      0.004,
    );
  for (const x of [-2.9, 2.9])
    bar(front, 0.014, 0.72, 0.01, grooved, x, 0, 0.008);
  const jack = makeGroup(model, 1.93, 2.65, -0.095);
  for (const [r, d, mat, y] of [
    [0.32, 0.178, silver, 0.08],
    [0.258, 0.45, dark, 0.38],
    [0.196, 0.4, ink, 0.754],
  ])
    cylinder(jack, r, d, mat, 0, y, 0).rotation.x = 0;
  line(
    jack,
    [
      [0, 0.9, 0],
      [0.08, 1.62, 0.17],
      [0.55, 2.38, 0.32],
      [1.46, 2.44, 0.25],
      [3.35, 1.3, -0.02],
      [5.3, 1.55, -0.2],
      [7.8, 3.4, -0.7],
    ],
    0.107,
    paint(0x181715, 0.4),
  );
  // The archive is a second set of meshes with the same project IDs.
  const paper = paint(0xeee6d4, 0.82),
    gold = paint(0xf7bd38, 0.3, 0.62);
  const dossier = makeGroup(archive),
    card = makeGroup(archive),
    calc = makeGroup(archive);
  const items = [dossier, card, calc];
  function stock(c, w, h, color) {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    let s = 131;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    for (let i = 0; i < 30000; i++) {
      c.fillStyle = i % 2 ? "#130b0020" : "#ffffff50";
      c.fillRect(rand() * w, rand() * h, rand() * 2, rand() * 2);
    }
  }
  const cover = texture(1024, 1170, (c, w, h) => {
    stock(c, w, h, "#f0eadd");
    c.fillStyle = "#11100f";
    c.font = "bold 27px Inter,Arial";
    c.fillText("PROJECT", 65, 82);
    c.fillText("DOSSIER", 65, 115);
    c.fillText("01 / 03", 252, 85);
    c.textAlign = "right";
    c.fillText("JAVA · SPRING BOOT", 959, 82);
    c.fillText("POSTGRESQL", 959, 115);
    c.textAlign = "left";
    c.font = "800 140px Inter,Arial";
    c.fillText("AI Job", 55, 361);
    c.fillText("Copilot", 55, 493);
    c.beginPath();
    c.moveTo(646, 352);
    c.bezierCurveTo(669, 646, 715, 683, 1002, 710);
    c.bezierCurveTo(700, 737, 675, 808, 646, 1088);
    c.bezierCurveTo(626, 803, 569, 733, 289, 710);
    c.bezierCurveTo(570, 680, 623, 632, 646, 352);
    c.fill();
    c.font = "600 25px Mono,monospace";
    ["TYPE     PLATFORM", "ROLE     FULL STACK", "STACK    JAVA 21"].forEach(
      (s, i) => {
        c.fillText(s, 66, 934 + i * 68);
        c.fillRect(66, 954 + i * 68, 340, 1);
      },
    );
  });
  for (let i = 0; i < 9; i++)
    slab(
      dossier,
      4.11,
      4.71,
      0.043,
      0.034,
      i === 0 ? ivory : paper,
      (i % 3) * 0.007,
      0,
      -0.25 + i * 0.056,
      0.008,
    );
  slab(dossier, 4.12, 4.72, 0.048, 0.028, paper, 0, 0, 0.236, 0.009);
  plate(dossier, cover, 4.098, 4.699, 0, 0, 0.262);
  slab(dossier, 0.46, 1.06, 0.052, 0.09, orange, 2.03, 1.13, 0.05, 0.012);
  slab(dossier, 0.79, 0.37, 0.68, 0.052, ink, 0, 2.25, 0, 0.04);
  bar(dossier, 0.8, 0.034, 0.055, silver, 0, 2.066, 0.353);
  line(
    dossier,
    [
      [-0.24, 2.08, 0.38],
      [-0.19, 2.43, 0.41],
      [-0.12, 2.61, 0.42],
      [-0.21, 2.8, 0.39],
      [-0.14, 2.945, 0.34],
      [0, 2.98, 0.34],
      [0.14, 2.945, 0.34],
      [0.21, 2.8, 0.39],
      [0.12, 2.61, 0.42],
      [0.19, 2.43, 0.41],
      [0.24, 2.08, 0.38],
    ],
    0.026,
    silver,
  );
  const yellow = paint(0xf4c000, 0.49);
  slab(card, 3.46, 2.13, 0.095, 0.17, yellow, 0, 0, 0, 0.027);
  for (let i = 0; i < 3; i++) {
    add(
      card,
      new T.TorusGeometry(0.54, 0.021, 10, 76),
      gold,
      0.825 + i * 0.09,
      -0.34 + i * 0.4,
      0.053,
    );
  }
  slab(card, 0.51, 0.39, 0.027, 0.07, gold, -1.125, 0.152, 0.061, 0.006);
  for (let i = -1; i <= 1; i++)
    bar(card, 0.435, 0.01, 0.008, grooved, -1.125, 0.152 + i * 0.086, 0.079);
  for (let i of [-1, 1])
    bar(card, 0.012, 0.35, 0.008, grooved, -1.125 + i * 0.09, 0.152, 0.08);
  label(card, "Payments", 2.55, 0.38, -0.73, -0.697, 0.053, 800);
  const machine = makeGroup(calc, 0, -1.04, 0);
  machine.rotation.x = -0.49;
  slab(machine, 2.65, 2.28, 0.36, 0.22, silver, 0, 0, 0, 0.098);
  slab(
    machine,
    2.54,
    2.16,
    0.04,
    0.18,
    paint(0xcec8c1, 0.33, 0.7),
    0,
    0,
    0.175,
    0.014,
  );
  slab(machine, 2.17, 0.29, 0.055, 0.086, ink, 0, 0.821, 0.2, 0.013);
  const caps = texture(1024, 712, (c, w, h) => {
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "600 72px Inter,Arial";
    "789÷456×123−.0=+".split("").forEach((s, i) => {
      const x = ((i % 4) + 0.5) * 256,
        y = (Math.floor(i / 4) + 0.5) * 178;
      c.fillStyle = "#191919";
      c.beginPath();
      c.roundRect(x - 107, y - 74, 214, 148, 22);
      c.fill();
      c.fillStyle = "#fff";
      c.fillText(s, x, y);
    });
  });
  plate(machine, caps, 2.34, 1.59, 0, -0.21, 0.214);
  const receipt = texture(700, 1750, (c, w, h) => {
    stock(c, w, h, "#fffdf7");
    c.fillStyle = "#161616";
    c.font = "800 81px Inter,Arial";
    c.fillText("Finance", 48, 470);
    c.fillText("Tracker", 48, 548);
    c.fillRect(48, 601, 602, 3);
    [30, 52, 64, 82, 119, 191, 233, 307].forEach((a, i) =>
      c.fillRect(53 + i * 75, 965 - a, 50, a),
    );
    c.font = "bold 30px Mono,monospace";
    c.fillText("MONTHLY REPORT", 48, 1044);
    c.font = "36px Mono,monospace";
    [
      "Income      ₹75,200",
      "Expenses    ₹48,900",
      "Balance     ₹26,300",
    ].forEach((s, i) => c.fillText(s, 48, 1154 + i * 82));
    c.fillRect(48, 1415, 600, 2);
    c.fillText("ORACLE SQL / PL/SQL", 48, 1505);
  });
  const curl = new T.CatmullRomCurve3(
    [
      [0, -0.196, -0.24],
      [0, 0.5, -0.13],
      [0.01, 1.5, -0.34],
      [0.13, 2.18, -0.99],
      [0.38, 2.43, -1.28],
      [0.76, 1.81, -1.6],
      [1.12, 1.2, -1.78],
      [1.46, 1.43, -1.98],
    ].map((v) => new T.Vector3(...v)),
  );
  const verts = [],
    uvs = [],
    faces = [];
  for (let i = 0; i <= 90; i++) {
    const v = i / 90,
      q = curl.getPointAt(v);
    for (let j = 0; j < 2; j++) {
      verts.push(q.x + (j - 0.5) * 1.88, q.y, q.z + (j - 0.5) * v * 0.47);
      uvs.push(j, Math.min(1, v * 1.7));
    }
    const k = i * 2;
    if (i) faces.push(k - 2, k - 1, k, k, k - 1, k + 1);
  }
  const sheet = new T.BufferGeometry();
  sheet.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  sheet.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  sheet.setIndex(faces);
  sheet.computeVertexNormals();
  add(
    calc,
    sheet,
    paint(0xffffff, 0.85, 0, { map: receipt, side: T.DoubleSide }),
  );
  const itemShadows = items.map((item, i) => {
    interactive(item, i, "case");
    return shadow(
      archive,
      [4.3, 3.3, 2.8][i],
      [1.25, 0.76, 0.86][i],
      0,
      0,
      -4,
      0.46,
    );
  });
  const ray = new T.Raycaster(),
    pointer = new T.Vector2(),
    target = new T.Vector2(),
    easeMouse = new T.Vector2();
  let w = 0,
    h = 0,
    isArchive = false,
    progress = 0,
    hover = null,
    pressed = -1,
    pressUntil = 0,
    triggerUntil = 0,
    active = true,
    frame = 0,
    dirty = true,
    drag = null;
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(
      Math.min(devicePixelRatio || 1, narrow.matches ? 1.55 : 1.75),
    );
    renderer.setSize(w, h, false);
    camera.left = -w / 2;
    camera.right = w / 2;
    camera.top = h / 2;
    camera.bottom = -h / 2;
    camera.near = 0.01;
    camera.far = 10000;
    camera.position.z = 3500;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  const rot = [
    [0.05, -0.18, 0.194],
    [-0.22, 0.35, 0.3],
    [0.02, -0.32, -0.155],
  ];
  function place(t) {
    const small = narrow.matches,
      move = reduced.matches ? 0 : 1,
      enter = smooth(progress);
    easeMouse.lerp(target, 0.09);
    const mx = easeMouse.x * move,
      my = easeMouse.y * move;
    const spinning = progress * Math.PI * 2;
    if (!isArchive) {
      const ratio = small
        ? Math.min(w * 0.109, h * 0.063)
        : Math.min(w * 0.0685, h * 0.125);
      bench.scale.setScalar(ratio * (1 - enter * (small ? 0 : 0.115)));
      bench.position.set(
        (small ? 0.02 : 0.186) * w + (small ? 0 : enter * 0.025 * w),
        h * (small ? -0.202 - enter * 0.024 : 0.005) +
          Math.sin(spinning) * 12 * move,
        0,
      );
      model.rotation.set(
        -0.695 + 0.047 * my + 0.08 * Math.sin(spinning) * move,
        -0.135 + 0.06 * mx + enter * 0.125,
        -0.29 + 0.028 * mx + enter * 0.04,
        "ZXY",
      );
      for (let i = 0; i < keys.length; i++) {
        const over = hover?.kind === "key" && hover.index === i;
        const depth =
          pressed === i && t < pressUntil && move
            ? 0.23
            : i === selected
              ? 0.098
              : over
                ? -0.04
                : 0;
        keys[i].position.z +=
          (0.489 - depth - keys[i].position.z) * (move ? 0.26 : 1);
      }
      trigger.position.z = t < triggerUntil && move ? 0.34 : 0.45;
      knobs[0].rotation.z = (amplitude - 1) * 3 + 0.37;
      knobs[1].rotation.z = (frequency - 1) * 2.5 - 0.32;
      knobs[2].rotation.z +=
        (-selected * 1.3 + 0.3 - knobs[2].rotation.z) * (move ? 0.16 : 1);
      if (
        screenIndex !== selected ||
        dirty ||
        (!reduced.matches && t - lastScreen > 40)
      )
        trace(t);
    } else {
      const unit = small
        ? Math.min(w * 0.105, h * 0.067)
        : Math.min(w * 0.073, h * 0.132);
      archive.scale.setScalar(unit);
      const stageY = small ? -0.13 : -0.095;
      items.forEach((item, i) => {
        const x0 = (small ? [0, -0.307, 0.29] : [0, -0.325, 0.289])[i];
        const y0 =
          (small ? [0, -0.097, -0.084] : [0, -0.018, -0.02])[i] + stageY;
        const focus = smooth(1 - Math.abs(progress - (i + 1)));
        const zoom = (small ? 1.08 : 1.24) * (i === 2 ? 0.86 : 1);
        const x =
          x0 * (1 - enter) +
          enter * ((small ? 0 : 0.225) + (i === 1 ? -0.02 : 0)) +
          (1 - focus) *
            enter *
            (i + 1 < progress ? -1 : 1) *
            (small ? 0.53 : 0.115);
        const y =
          y0 * (1 - enter) +
          enter * (small ? -0.219 : 0) +
          (small
            ? 0
            : (1 - focus) * enter * (i + 1 < progress ? 1 : -1) * 0.49);
        const f = Math.sin(t * 0.0009 + i * 1.8) * 0.049 * move;
        const size =
          (small ? [0.865, 0.7, 0.6] : [1.02, 0.96, 0.86])[i] * (1 - enter) +
          enter * (0.02 + zoom * focus);
        item.visible = size > 0.023;
        item.position.set(
          (x * w) / unit,
          (y * h) / unit + f,
          i === 0 ? 0.8 : 0,
        );
        item.scale.setScalar(
          size * (hover?.kind === "case" && hover.index === i ? 1.045 : 1),
        );
        item.rotation.set(
          rot[i][0] + my * 0.08,
          rot[i][1] + mx * 0.13 + enter * (1 - focus) * 0.8,
          rot[i][2] + f * 0.4,
        );
        const shade = itemShadows[i];
        shade.position.set(
          item.position.x - 0.15,
          (stageY * h) / unit -
            (small ? 3.47 : 2.44) +
            (i === 0 ? 0 : 0.45) -
            enter * 0.1,
          -4,
        );
        shade.scale.set(size, size, 1);
        shade.material.opacity = 0.54 * (1 - enter);
      });
    }
    dirty = false;
  }
  function render(t) {
    frame = 0;
    if (!active || document.hidden) return;
    place(t);
    renderer.render(scene, camera);
    if (!reduced.matches) frame = requestAnimationFrame(render);
  }
  function wake() {
    dirty = true;
    if (!frame && active && !document.hidden)
      frame = requestAnimationFrame(render);
  }
  function hit(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((e.clientX - rect.left) / w) * 2 - 1,
      1 - ((e.clientY - rect.top) / h) * 2,
    );
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObjects(objects, false);
    return hits.find(
      (a) =>
        (!isArchive || items[a.object.userData.hit.index]?.visible) &&
        isArchive === (a.object.userData.hit.kind === "case"),
    )?.object.userData.hit;
  }
  const emit = (name, index) =>
    window.dispatchEvent(new CustomEvent("studio:" + name, { detail: index }));
  function adjust(i, amount) {
    if (i === 0)
      amplitude =
        amplitude >= 1.18 && amount > 0
          ? 0.46
          : clamp(amplitude + amount * 0.18, 0.25, 1.19);
    else if (i === 1)
      frequency =
        frequency >= 1.99 && amount > 0
          ? 0.5
          : clamp(frequency + amount * 0.18, 0.5, 2);
    else emit("select", (selected + (amount > 0 ? 1 : 2)) % 3);
    wake();
  }
  addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch" || reduced.matches || !active) return;
      target.set((e.clientX / w) * 2 - 1, (e.clientY / h) * 2 - 1);
    },
    { passive: true },
  );
  canvas.addEventListener("pointermove", (e) => {
    if (drag) {
      const delta = e.clientX - drag.x - (e.clientY - drag.y);
      if (Math.abs(delta) >= 22) {
        adjust(drag.i, Math.sign(delta));
        drag.x = e.clientX;
        drag.y = e.clientY;
        drag.moved = true;
      }
      return;
    }
    hover = hit(e);
    canvas.style.cursor =
      hover?.kind === "dial" ? "ew-resize" : hover ? "pointer" : "default";
  });
  canvas.addEventListener("pointerleave", () => {
    hover = null;
    target.set(0, 0);
  });
  canvas.addEventListener("pointerdown", (e) => {
    const pick = hit(e);
    if (!pick) return;
    if (pick.kind === "dial") {
      drag = { i: pick.index, x: e.clientX, y: e.clientY, moved: false };
      canvas.setPointerCapture(e.pointerId);
    }
  });
  canvas.addEventListener("pointercancel", () => {
    drag = null;
  });
  canvas.addEventListener("click", (e) => {
    if (drag) {
      if (!drag.moved) adjust(drag.i, 1);
      drag = null;
      return;
    }
    const pick = hit(e);
    if (!pick) return;
    if (pick.kind === "key") {
      pressed = pick.index;
      pressUntil = performance.now() + 200;
      emit("select", pick.index);
    } else if (pick.kind === "case") emit("open", pick.index);
    else if (pick.kind === "open") {
      triggerUntil = performance.now() + 200;
      emit("open", selected);
    }
    wake();
  });
  canvas.addEventListener("pointerup", () => {
    if (drag) {
      const released = drag;
      setTimeout(() => {
        if (drag === released) drag = null;
      }, 350);
    }
  });
  document.addEventListener("visibilitychange", wake);
  reduced.addEventListener("change", wake);
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    active = false;
    fallback();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    active = true;
    document.body.classList.remove("no-render");
    resize();
    wake();
  });
  new ResizeObserver(() => {
    resize();
    wake();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting;
    if (active) wake();
  }).observe(canvas);
  window.Studio = {
    setView(archiveMode) {
      isArchive = archiveMode;
      archive.visible = isArchive;
      bench.visible = !isArchive;
      hover = null;
      wake();
    },
    setScroll(v) {
      progress = clamp(v, 0, 3);
      if (reduced.matches) wake();
    },
    setLabel(label) {
      screenLabel = label;
      wake();
    },
    select(i) {
      selected = i;
      wake();
    },
    refresh: wake,
  };
  resize();
  window.Studio.setView(document.documentElement.dataset.view === "archive");
})();

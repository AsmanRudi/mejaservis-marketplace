// Kucing teknisi 3D. Bentuknya disusun dari kode, jadi tidak ada berkas model yang diunduh.
import {
  CanvasTexture,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';

const cream = new Color('#fff4e2');
const orange = new Color('#f59a3c');
const stripe = new Color('#d9741c');
const material = (color, roughness = 0.75, extra) => new MeshStandardMaterial({ color, roughness, ...extra });

function buildCat() {
  const fur = material('#ffffff', 0.85, { vertexColors: true });
  const white = material(cream);
  const ginger = material(orange);
  const pink = material('#f08a8a');
  const green = material('#0c6a47', 0.7);
  const darkGreen = material('#07452f', 0.7);
  const gold = material('#facc15', 0.35);
  const steel = material('#dfe8ee', 0.25, { metalness: 0.55 });
  const black = material('#15201b', 0.12);
  const add = (parent, geometry, mat, position = [0, 0, 0], scale = [1, 1, 1], rotation = [0, 0, 0]) => {
    const mesh = new Mesh(geometry, mat);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.rotation.set(...rotation);
    parent.add(mesh);
    return mesh;
  };
  const ball = (radius) => new SphereGeometry(radius, 32, 24);
  // Warna bulu dihitung per titik supaya belangnya menyatu dengan bentuk badan.
  const paint = (geometry, pick) => {
    const at = geometry.attributes.position;
    const colors = [];
    for (let i = 0; i < at.count; i++) colors.push(...pick(at.getX(i), at.getY(i), at.getZ(i)).toArray());
    return geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  };
  const limb = (parent, from, to, radius, mat) => {
    const a = new Vector3(...from);
    const b = new Vector3(...to);
    const mesh = add(parent, new CapsuleGeometry(radius, a.distanceTo(b), 8, 20), mat);
    mesh.position.copy(a).lerp(b, 0.5);
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.sub(a).normalize());
  };

  const cat = new Group();
  const profile = [[0, 0.02], [0.45, 0.04], [0.7, 0.2], [0.8, 0.5], [0.77, 0.8], [0.66, 1.15], [0.5, 1.5], [0.3, 1.75], [0, 1.85]];
  const curve = new CatmullRomCurve3(profile.map(([r, y]) => new Vector3(r, y, 0))).getPoints(60);
  const wrap = (grow, low, high, angle) =>
    new LatheGeometry(curve.filter((p) => p.y >= low && p.y <= high).map((p) => new Vector2(p.x + grow, p.y)), 48, -angle, angle * 2);
  add(cat, paint(new LatheGeometry(curve.map((p) => new Vector2(p.x, p.y)), 64), (x, y, z) => (z > 0.1 ? cream : orange)), fur);
  // Celemek kerja
  const cloth = green.clone();
  cloth.side = 2;
  add(cat, wrap(0.04, 0.22, 1.32, 1.15), cloth);
  const pocket = darkGreen.clone();
  pocket.side = 2;
  add(cat, wrap(0.075, 0.36, 0.72, 0.6), pocket);
  add(cat, new TorusGeometry(0.5, 0.05, 12, 48), gold, [0, 1.47, 0.02], [1, 1, 1], [Math.PI / 2 - 0.12, 0, 0]);
  add(cat, new CylinderGeometry(0.045, 0.045, 0.42, 16), gold, [-0.3, 0.82, 0.83], [1, 1, 1], [0, 0, 0.15]);
  add(cat, new CylinderGeometry(0.03, 0.03, 0.4, 16), steel, [-0.14, 0.82, 0.88], [1, 1, 1], [0, 0, -0.08]);
  for (const side of [-1, 1]) add(cat, ball(0.3), white, [side * 0.4, 0.16, 0.45], [1, 0.62, 1.3]);

  const tail = new Group();
  tail.position.set(0.45, 0.35, -0.45);
  const tailCurve = new CatmullRomCurve3([[0, 0, 0], [0.55, 0, -0.05], [1, 0.35, 0], [1.02, 0.9, 0.05], [0.8, 1.2, 0.05]].map((p) => new Vector3(...p)));
  add(tail, new TubeGeometry(tailCurve, 48, 0.15, 16), ginger);
  add(tail, ball(0.17), white, [0.8, 1.22, 0.05]);
  cat.add(tail);

  // Kepala
  const head = new Group();
  head.position.set(0, 2.42, 0.08);
  cat.add(head);
  const skull = new SphereGeometry(1, 96, 64);
  skull.scale(1.12, 0.92, 0.95);
  add(
    head,
    paint(skull, (x, y, z) => {
      const edge = (inside) => Math.max(0, Math.min(1, inside / 0.07 + 0.5));
      const top = z > -0.2 ? edge(y - 0.42) * Math.max(...[-0.26, 0, 0.26].map((at) => edge(0.05 - Math.abs(x - at)))) : 0;
      const side = edge(Math.abs(x) - 0.8) * Math.max(...[-0.12, 0.12].map((at) => edge(0.045 - Math.abs(y - at))));
      const face = z > 0 ? edge(0.12 + (0.42 - y) * 0.75 - Math.abs(x)) : 0;
      return orange.clone().lerp(stripe, Math.max(top, side)).lerp(cream, face);
    }),
    fur
  );
  const ears = [-1, 1].map((side) => {
    const ear = new Group();
    ear.position.set(side * 0.66, 0.68, 0);
    ear.rotation.z = -side * 0.38;
    add(ear, new ConeGeometry(0.36, 0.72, 32), ginger, [0, 0.2, 0], [1, 1, 0.5]);
    add(ear, new ConeGeometry(0.23, 0.5, 32), pink, [0, 0.16, 0.1], [1, 1, 0.42]);
    head.add(ear);
    return ear;
  });
  const eyes = [-1, 1].map((side) => {
    const eye = new Group();
    eye.position.set(side * 0.41, 0.0, 0.83);
    eye.rotation.y = side * 0.36;
    add(eye, ball(0.185), black, [0, 0, 0], [1, 1.2, 0.5]);
    const shine = material('#ffffff', 0.4, { emissive: '#ffffff', emissiveIntensity: 0.7 });
    add(eye, ball(0.055), shine, [0.06, 0.09, 0.085]);
    add(eye, ball(0.028), shine, [-0.05, -0.08, 0.09]);
    head.add(eye);
    add(head, ball(0.13), pink, [side * 0.66, -0.26, 0.66], [1, 0.6, 0.3], [0, side * 0.75, 0]);
    add(head, ball(0.2), white, [side * 0.15, -0.27, 0.84], [1, 0.78, 0.75]);
    for (const tilt of [-0.12, 0.1])
      add(head, new CylinderGeometry(0.01, 0.005, 0.62, 6), white, [side * 0.78, -0.25 + tilt * 0.8, 0.82], [1, 1, 1], [0, -side * 0.35, side * (Math.PI / 2 + tilt)]);
    return eye;
  });
  add(head, ball(0.085), pink, [0, -0.14, 0.98], [1.25, 0.8, 0.7]);
  add(head, ball(0.1), material('#b84d55'), [0, -0.42, 0.83], [1, 0.8, 0.5]);
  // Kaca pembesar teknisi di dahi
  add(head, new TorusGeometry(1, 0.055, 12, 72), darkGreen, [0, 0.43, 0], [1.0, 0.86, 1.6], [Math.PI / 2 - 0.12, 0, 0]);
  const loupe = new Group();
  loupe.position.set(0, 0.62, 0.86);
  loupe.rotation.x = -0.5;
  add(loupe, new TorusGeometry(0.22, 0.055, 16, 40), gold);
  add(loupe, new CylinderGeometry(0.21, 0.21, 0.04, 40), material('#a9ecd8', 0.05), [0, 0, -0.01], [1, 1, 1], [Math.PI / 2, 0, 0]);
  head.add(loupe);

  // Tangan yang memegang obeng
  const arm = new Group();
  arm.position.set(-0.55, 1.35, 0.15);
  limb(arm, [0, 0, 0], [-0.62, 0.12, 0.42], 0.19, ginger);
  add(arm, ball(0.25), white, [-0.7, 0.18, 0.5]);
  const driver = new Group();
  driver.position.set(-0.7, 0.2, 0.62);
  driver.rotation.z = 0.32;
  add(driver, new CapsuleGeometry(0.1, 0.36, 6, 6), gold, [0, 0.12, 0]);
  add(driver, new CylinderGeometry(0.075, 0.1, 0.1, 6), darkGreen, [0, 0.42, 0]);
  add(driver, new CylinderGeometry(0.035, 0.035, 0.62, 16), steel, [0, 0.76, 0]);
  add(driver, new CylinderGeometry(0.012, 0.045, 0.13, 4), steel, [0, 1.12, 0]);
  arm.add(driver);
  // Jari di depan gagang, supaya obengnya tampak digenggam.
  for (const at of [-0.08, 0.06]) add(arm, ball(0.095), white, [-0.7 - at * 0.35, 0.16 + at * 1.6, 0.74], [1.35, 0.8, 0.8]);
  cat.add(arm);

  // Tangan yang memegang HP
  limb(cat, [0.55, 1.32, 0.15], [0.72, 0.98, 0.72], 0.19, ginger);
  const phone = new Group();
  phone.position.set(0.56, 1.14, 1.06);
  phone.rotation.set(-0.12, -0.2, -0.16);
  const slab = (w, h, r) => {
    const s = new Shape();
    s.moveTo(-w + r, -h);
    for (const [x, y] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) s.absarc(x * (w - r), y * (h - r), r, (Math.atan2(y, x) - Math.PI / 4), Math.atan2(y, x) + Math.PI / 4);
    return s;
  };
  add(phone, new ExtrudeGeometry(slab(0.29, 0.52, 0.08), { depth: 0.05, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 3 }), black);
  const art = document.createElement('canvas');
  art.width = 128;
  art.height = 232;
  const ink = art.getContext('2d');
  ink.fillStyle = '#e4fbf0';
  ink.fillRect(0, 0, 128, 232);
  ink.fillStyle = '#0a7a4f';
  ink.beginPath();
  ink.arc(64, 92, 38, 0, 7);
  ink.fill();
  ink.fillRect(24, 160, 80, 12);
  ink.fillRect(38, 184, 52, 10);
  ink.strokeStyle = '#ffffff';
  ink.lineWidth = 10;
  ink.lineCap = ink.lineJoin = 'round';
  ink.beginPath();
  ink.moveTo(47, 93);
  ink.lineTo(60, 106);
  ink.lineTo(82, 80);
  ink.stroke();
  const map = new CanvasTexture(art);
  map.colorSpace = 'srgb';
  const glass = new ExtrudeGeometry(slab(0.255, 0.47, 0.05), { depth: 0.004, bevelEnabled: false });
  const uv = glass.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, glass.attributes.position.getX(i) / 0.51 + 0.5, glass.attributes.position.getY(i) / 0.94 + 0.5);
  add(phone, glass, material('#ffffff', 0.3, { map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.35 }), [0, 0, 0.067]);
  cat.add(phone);
  add(cat, ball(0.23), white, [0.72, 0.86, 0.98]);
  for (const y of [0.86, 1.0]) add(cat, ball(0.085), white, [0.8 - (1 - y) * 0.1, y, 1.17], [1.2, 0.8, 0.8]);

  return { cat, head, ears, eyes, tail, arm, driver };
}

export function mountCat(canvas) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(360, 432, false);
  const scene = new Scene();
  scene.add(new HemisphereLight('#ffffff', '#6fae8f', 2.1));
  for (const [color, power, ...at] of [['#fff3dc', 2.4, -3, 5, 6], ['#9ff0cc', 1.6, 4, 3, -3]]) {
    const light = new DirectionalLight(color, power);
    light.position.set(...at);
    scene.add(light);
  }
  const { cat, head, ears, eyes, tail, arm, driver } = buildCat();
  cat.rotation.y = 0.16;
  scene.add(cat);
  const camera = new PerspectiveCamera(24.5, 360 / 432, 0.1, 50);
  camera.position.set(0, 2.1, 9.4);
  camera.lookAt(-0.02, 1.76, 0);

  const look = { x: 0, y: 0 };
  function draw(ms) {
    const t = ms / 1000;
    const wave = (speed, shift = 0) => Math.sin(t * speed + shift);
    cat.scale.set(1 - wave(2) * 0.006, 1 + wave(2) * 0.01, 1);
    head.rotation.y += (look.x * 0.45 - head.rotation.y) * 0.08;
    head.rotation.x += (look.y * 0.25 - head.rotation.x) * 0.08;
    head.rotation.z = wave(0.9) * 0.045;
    tail.rotation.set(0, wave(1.7) * 0.18, wave(1.7, 0.6) * 0.12);
    arm.rotation.z = wave(1.4) * 0.07;
    // Obeng diputar beberapa kali, lalu berhenti sebentar.
    driver.rotation.y = Math.min(t % 4, 2.4) * Math.PI * 2.5;
    const blink = t % 3.8 < 0.16 && t > 1 ? 0.08 : 1;
    eyes.forEach((eye) => (eye.scale.y = blink));
    ears.forEach((ear, i) => (ear.rotation.x = t % 5 > 4.7 && i ? wave(40) * 0.12 : 0));
    renderer.render(scene, camera);
  }
  draw(0);

  const follow = (e) => {
    const box = canvas.getBoundingClientRect();
    const near = (value) => Math.max(-1, Math.min(1, value));
    look.x = near((e.clientX - box.left - box.width / 2) / 500);
    look.y = near((e.clientY - box.top - box.height * 0.35) / 400);
  };
  window.addEventListener('pointermove', follow, { passive: true });
  // Berhenti menggambar saat tidak terlihat supaya baterai HP hemat.
  const watcher = new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry.isIntersecting ? draw : null));
  watcher.observe(canvas);
  return () => {
    window.removeEventListener('pointermove', follow);
    watcher.disconnect();
    renderer.setAnimationLoop(null);
    scene.traverse(({ geometry, material: used }) => {
      geometry?.dispose();
      used?.map?.dispose();
      used?.dispose();
    });
    renderer.dispose();
  };
}

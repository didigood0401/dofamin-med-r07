import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { H, T, HALL, ENT, WALLS, BOUNDS, layout, deskX, CEIL_LIGHTS, positions, fmt, areaOf } from './data.js';
import { SHEETS, renderSheet } from './plans.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const Q = new URLSearchParams(location.search);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const state = {
  mode: 'orbit', variant: Q.get('v') || 'B', tone: Q.get('tone') || 'mix', mat: Q.get('mat') || 'suede', wStyle: Q.get('ws') || 'weave', wCombo: Q.get('wc') || 'all', logo: Q.get('logo') || 'grad', time: Q.get('time') === 'eve' ? 1 : 0,
  lit: true, ceil: false, step: 0, cut: 0.2, sheet: 'plan', blinds: [0, 0],
};

/* ---------------------------------------------------------------- рендер */
const stage = $('#stage'), canvas = $('#gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch (e) { stage.classList.add('nogl'); throw e; }
// телефоны и планшеты: касание вверх-вниз листает страницу, вбок — вращает модель
const touchUI = matchMedia('(pointer: coarse)').matches || innerWidth <= 900;
const DPR = Math.min(window.devicePixelRatio || 1, touchUI ? 1.5 : 1.75);
renderer.setPixelRatio(DPR);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 140);
camera.position.set(7.4, 6.4, 10.6);
const controls = new OrbitControls(camera, canvas);
controls.target.set(-0.55, 0.9, 0);
controls.enableDamping = true; controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI * 0.49; controls.minDistance = 2; controls.maxDistance = 40;
controls.update();
// OrbitControls ставит touch-action:none и блокирует прокрутку страницы на телефоне
const setTouchAction = () => { canvas.style.touchAction = (matchMedia('(pointer: coarse)').matches || innerWidth <= 900) ? 'pan-y' : 'none'; };
setTouchAction(); addEventListener('resize', setTouchAction);
// узкий портретный экран: отодвигаем камеру, чтобы весь план помещался по ширине
const portrait = () => camera.aspect < .9;
function fitView(pos, look, fov) {
  if (!portrait()) return { pos, fov };
  const f2 = 50, hf = Math.atan(Math.tan(f2 * Math.PI / 360) * camera.aspect), need = 6.0 / Math.tan(hf);
  const L = V3(...look), P = V3(...pos), d = P.clone().sub(L), k = Math.max(1, need / d.length());
  return { pos: L.clone().add(d.multiplyScalar(k)).toArray(), fov: f2 };
}

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.7, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------------------------------------------------------------- текстуры */
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function ctex(w, h, draw, { srgb = true, rep = [1, 1] } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8; return t;
}
const T_plaster = ctex(512, 512, (g, w, h) => {
  const r = rng(7); g.fillStyle = '#efe4d2'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14000; i++) { const x = r() * w, y = r() * h, a = r() * .07; g.fillStyle = r() > .5 ? `rgba(120,95,60,${a})` : `rgba(255,255,255,${a * 1.4})`; g.beginPath(); g.arc(x, y, .6 + r() * 2.4, 0, 7); g.fill(); }
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(255,255,255,${r() * .05})`; g.lineWidth = 6 + r() * 14; g.beginPath(); g.moveTo(r() * w, r() * h); g.lineTo(r() * w, r() * h); g.stroke(); }
});
const T_plasterBump = ctex(512, 512, (g, w, h) => {
  const r = rng(9); g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16000; i++) { const v = 100 + r() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.beginPath(); g.arc(r() * w, r() * h, .8 + r() * 2.2, 0, 7); g.fill(); }
}, { srgb: false });
const T_floor = ctex(2048, 1024, (g, w, h) => {
  const r = rng(21), rows = 6, ph = h / rows; g.fillStyle = '#b79062'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < rows; i++) {
    const off = (i % 2) * (w / 2) * (.35 + r() * .3);
    for (let k = -1; k < 3; k++) {
      const x = off + k * (w / 2), tone = 168 + r() * 34 | 0;
      g.fillStyle = `rgb(${tone + 22},${tone - 6},${tone - 52})`; g.fillRect(x, i * ph, w / 2, ph);
      for (let n = 0; n < 70; n++) { g.strokeStyle = `rgba(${r() > .5 ? '90,56,24' : '255,235,200'},${.03 + r() * .07})`; g.lineWidth = .6 + r() * 1.6; const y = i * ph + r() * ph; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + w / 6, y + (r() - .5) * 8, x + w / 3, y + (r() - .5) * 8, x + w / 2, y + (r() - .5) * 6); g.stroke(); }
      g.strokeStyle = 'rgba(55,34,14,.55)'; g.lineWidth = 2; g.strokeRect(x, i * ph, w / 2, ph);
    }
  }
});
const T_veneer = ctex(512, 512, (g, w, h) => {
  const r = rng(33); g.fillStyle = '#b57c46'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${r() > .5 ? '70,38,12' : '235,190,130'},${.05 + r() * .12})`; g.lineWidth = .6 + r() * 2.2; const x = r() * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - .5) * 18, h / 3, x + (r() - .5) * 18, 2 * h / 3, x + (r() - .5) * 8, h); g.stroke(); }
});
const T_quartz = ctex(256, 256, (g, w, h) => {
  const r = rng(5); g.fillStyle = '#f1efea'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() > .5 ? '150,150,150' : '255,255,255'},${r() * .35})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
});
const T_weave = ctex(64, 64, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { g.fillStyle = ((x + y) / 4) % 2 ? '#9a9a9a' : '#6a6a6a'; g.fillRect(x, y, 3, 3); }
}, { srgb: false, rep: [10, 10] });
const T_blob = ctex(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(.55, 'rgba(0,0,0,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const T_ground = ctex(256, 256, (g, w, h) => {
  const gr = g.createRadialGradient(128, 128, 20, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.6, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const bgC = document.createElement('canvas'); bgC.width = 4; bgC.height = 256;
const T_bg = new THREE.CanvasTexture(bgC); T_bg.colorSpace = THREE.SRGBColorSpace; scene.background = T_bg;

/* ---------------------------------------------------------------- материалы */
const std = (o) => new THREE.MeshStandardMaterial(o);
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
const M = {
  plaster: std({ color: 0xffffff, map: T_plaster, bumpMap: T_plasterBump, bumpScale: 1.4, roughness: .93 }),
  floor: phys({ color: 0xffffff, map: T_floor, roughness: .42, clearcoat: .3, clearcoatRoughness: .3 }),
  ceil: std({ color: 0xf8f6f2, roughness: .96 }),
  quartz: phys({ color: 0xffffff, map: T_quartz, roughness: .16, clearcoat: .8, clearcoatRoughness: .1 }),
  veneer: phys({ color: 0xffffff, map: T_veneer, roughness: .48, clearcoat: .2, clearcoatRoughness: .5 }),
  brass: std({ color: 0xc9a25a, metalness: 1, roughness: .28 }),
  steel: std({ color: 0xb9bec4, metalness: 1, roughness: .35 }),
  graphite: std({ color: 0x2a2e33, metalness: .6, roughness: .45 }),
  black: phys({ color: 0x0b0c0e, roughness: .2, clearcoat: 1 }),
  white: std({ color: 0xf2f0ec, roughness: .6 }),
  glass: phys({ color: 0xcfe6f2, roughness: .02, metalness: 0, transparent: true, opacity: .16, depthWrite: false, envMapIntensity: 1.6 }),
  mirror: std({ color: 0xe8eef0, metalness: 1, roughness: .04 }),
  leaf: std({ color: 0x3f7a4d, roughness: .65, side: THREE.DoubleSide }),
  pot: std({ color: 0xe4ddd0, roughness: .5 }),
  screen: std({ color: 0x101820, roughness: .25, emissive: 0x16385a, emissiveIntensity: .8 }),
  rug: std({ color: 0xd9d0ee, roughness: 1, bumpMap: T_weave, bumpScale: 2 }),
  blind: std({ color: 0xf2eee6, roughness: .95, side: THREE.DoubleSide, transparent: true, opacity: .93 }),
  cap: new THREE.MeshBasicMaterial({ color: 0x3a3f47, side: THREE.BackSide }),
  blob: new THREE.MeshBasicMaterial({ map: T_blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  ground: std({ color: 0xcfd2c8, roughness: 1, map: T_ground, transparent: true, depthWrite: false }),
  city: std({ color: 0xc3cad1, roughness: 1 }),
};
M.floor.map.anisotropy = 16;

const PAL = { sky: '#5db8e8', violet: '#8b7bd8', coral: '#e8695f', sun: '#f2b632' };
const PAL_NAME = { sky: 'Голубой', violet: 'Фиолетовый', coral: 'Коралловый', sun: 'Солнечный' };
// слоты обивки: 0 фиолетовый, 1 коралловый, 2 солнечный, 3 голубой
const TONES = {
  mix: { cols: [PAL.violet, PAL.coral, PAL.sun, PAL.sky] },
  sky: { cols: Array(4).fill(PAL.sky) }, violet: { cols: Array(4).fill(PAL.violet) },
  coral: { cols: Array(4).fill(PAL.coral) }, sun: { cols: Array(4).fill(PAL.sun) },
};
const TONE_TEXT = {
  mix: 'Микс из четырёх цветов: каждое кресло получает свой цвет. Банкетка голубая с коралловыми подушками, диван фиолетовый с солнечными.',
  sky: 'Голубой: спокойный и свежий, хорошо работает с коралловыми и солнечными волнами на стенах.',
  violet: 'Фиолетовый: глубокий акцент, красиво сочетается с солнечными и коралловыми тонами.',
  coral: 'Коралловый: тёплый и приветливый, смягчает медицинскую обстановку.',
  sun: 'Солнечный: яркий и светлый, оживляет зал ожидания.',
};
const MAT_TEXT = {
  leather: 'Кожа (экокожа): гладкая, с тонкой фактурой и мягким бликом. Легко протирается и переносит дезинфекцию, подходит для проходных мест.',
  suede: 'Замша (микровелюр): матовая, бархатистая на ощупь, цвет выглядит глубже. Уход сложнее, зато зал ожидания получается уютнее.',
};
const T_grain = ctex(256, 256, (g, w, h) => {
  const r = rng(41); g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) { const x = r() * w, y = r() * h, rad = 3 + r() * 5; const v = 60 + r() * 70 | 0; g.fillStyle = `rgba(${v},${v},${v},.55)`; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); g.strokeStyle = 'rgba(30,30,30,.45)'; g.lineWidth = 1; g.stroke(); }
}, { srgb: false, rep: [6, 6] });
const T_suede = ctex(128, 128, (g, w, h) => {
  const r = rng(43); g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 3500; i++) { const v = 90 + r() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(r() * w, r() * h, 1, 1 + r() * 2); }
}, { srgb: false, rep: [14, 14] });
const fab = [0, 1, 2, 3].map(() => phys({ color: 0xffffff, roughness: 1, sheen: 1, sheenRoughness: .3, sheenColor: new THREE.Color(0xffffff), bumpMap: T_suede, bumpScale: .5 }));

/* ---------------------------------------------------------------- построение */
const root = new THREE.Group(); scene.add(root);
const sides = {}; ['front', 'back', 'left', 'right', 'mid'].forEach(k => { sides[k] = new THREE.Group(); root.add(sides[k]); });
const caps = [], walls = [];

function mk(geo, mat, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  m.castShadow = o.cast !== false; m.receiveShadow = o.recv !== false;
  if (o.cat) m.userData.cat = o.cat; if (o.bp) m.userData.bp = o.bp;
  if (o.parent) o.parent.add(m); else root.add(m);
  return m;
}
function boxUV(g, cx, cy, cz, k) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i) + cx, Y = p.getY(i) + cy, Z = p.getZ(i) + cz, ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    if (ax > .5) uv.setXY(i, Z * k, Y * k); else if (ay > .5) uv.setXY(i, X * k, Z * k); else uv.setXY(i, X * k, Y * k);
  }
}
// ящик по границам
function bx(x0, x1, y0, y1, z0, z1, mat, o = {}) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
  const g = new THREE.BoxGeometry(w, h, d); boxUV(g, cx, cy, cz, o.k || 1 / 1.4);
  return mk(g, mat, cx, cy, cz, o);
}
const rbox = (w, h, d, r, mat, x, y, z, o = {}) => mk(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001)), mat, x, y, z, o);
const cyl = (rt_, rb, h, mat, x, y, z, o = {}, seg = 24) => mk(new THREE.CylinderGeometry(rt_, rb, h, seg), mat, x, y, z, o);
function blob(x, z, w, d, op = .8, rot = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.blob.clone()); m.material.opacity = op;
  m.rotation.set(-Math.PI / 2, 0, rot); m.position.set(x, 0.006, z); m.userData.bp = 'hide'; root.add(m); return m;
}

// стены
WALLS.forEach(w => {
  const grp = sides[w.side];
  const add = (ua, ub, ya, yb) => {
    if (ub - ua < 1e-4 || yb - ya < 1e-4) return;
    const m = w.axis === 'x' ? bx(ua, ub, ya, yb, w.a, w.b, M.plaster, { cat: 'wall', parent: grp }) : bx(w.a, w.b, ya, yb, ua, ub, M.plaster, { cat: 'wall', parent: grp });
    const cap = new THREE.Mesh(m.geometry, M.cap); cap.visible = false; cap.userData.cap = true; m.add(cap); caps.push(cap); walls.push(m);
  };
  let cur = w.u0;
  [...w.ops].sort((p, q) => p.u0 - q.u0).forEach(o => { add(cur, o.u0, 0, H); add(o.u0, o.u1, 0, o.y0); add(o.u0, o.u1, o.y1, H); cur = o.u1; });
  add(cur, w.u1, 0, H);
});

// полы и потолки
[HALL, ENT].forEach(r => {
  const w = r.x1 - r.x0, d = r.z1 - r.z0;
  const t = T_floor.clone(); t.needsUpdate = true; t.repeat.set(w / 2.4, d / 1.2); t.offset.set(r === HALL ? 0 : .37, 0);
  const fm = M.floor.clone(); fm.map = t;
  const f = mk(new THREE.PlaneGeometry(w, d), fm, (r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2, { cast: false, cat: 'floor' }); f.rotation.x = -Math.PI / 2;
});
const ceilG = new THREE.Group(); root.add(ceilG);
// подвесной потолок Армстронг: плиты 600×600, видимый Т-профиль
const T_arm = ctex(256, 256, (g, w, h) => {
  const r = rng(61); g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(120,115,105,${.06 + r() * .14})`; g.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1 + r() * 1.5); }
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(140,135,125,${r() * .12})`; g.lineWidth = 1; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + (r() - .5) * 18, y + (r() - .5) * 18); g.stroke(); }
  g.fillStyle = '#b9bcc0'; g.fillRect(0, 0, w, 6); g.fillRect(0, 0, 6, h);
  g.fillStyle = '#eceef0'; g.fillRect(0, 1, w, 3); g.fillRect(1, 0, 3, h);
  g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(6, 6, w - 6, 3); g.fillRect(6, 6, 3, h - 6);
});
const T_armBump = ctex(256, 256, (g, w, h) => {
  const r = rng(62); g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 3000; i++) { g.fillStyle = '#6a6a6a'; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, 6); g.fillRect(0, 0, 6, h);
}, { srgb: false });
[HALL, ENT].forEach(r => {
  const w = r.x1 - r.x0, d = r.z1 - r.z0;
  const t = T_arm.clone(); t.needsUpdate = true; t.repeat.set(w / .6, d / .6);
  const b = T_armBump.clone(); b.needsUpdate = true; b.repeat.set(w / .6, d / .6);
  const c = mk(new THREE.PlaneGeometry(w, d), std({ color: 0xffffff, map: t, bumpMap: b, bumpScale: 1.2, roughness: .92 }), (r.x0 + r.x1) / 2, H, (r.z0 + r.z1) / 2, { cast: true, recv: false, cat: 'wall', parent: ceilG }); c.rotation.x = Math.PI / 2;
});
// LED-панели 600×600 встроены в сетку вместо плит
const discMat = std({ color: 0xffffff, emissive: 0xfff1dc, emissiveIntensity: 1.6, roughness: .5 });
const T_prism = ctex(128, 128, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { g.fillStyle = (x + y) % 8 ? '#f2f2f2' : '#ffffff'; g.fillRect(x, y, 2, 2); }
  g.strokeStyle = '#c9ccd0'; g.lineWidth = 6; g.strokeRect(0, 0, w, h);
});
discMat.map = T_prism; discMat.emissiveMap = T_prism;
const discs = CEIL_LIGHTS.map(([x, z]) => { const m = mk(new THREE.BoxGeometry(.594, .014, .594), discMat, x, H - .007, z, { cast: false, recv: false, parent: ceilG, cat: 'furn' }); return m; });
// тень от потолка не должна затемнять сцену сверху
ceilG.visible = false;

// окна (две независимые шторы)
const blinds = [];
WALLS.filter(w => w.id === 'hallLeft')[0].ops.forEach(o => {
  const len = o.u1 - o.u0, zc = (o.u0 + o.u1) / 2, hh = o.y1 - o.y0, yc = (o.y0 + o.y1) / 2, g = sides.left;
  const ft = .05;
  bx(-5.72, -5.6, o.y0 - .02, o.y0 + ft, o.u0, o.u1, M.graphite, { parent: g }); bx(-5.72, -5.6, o.y1 - ft, o.y1 + .02, o.u0, o.u1, M.graphite, { parent: g });
  bx(-5.72, -5.6, o.y0, o.y1, o.u0, o.u0 + ft, M.graphite, { parent: g }); bx(-5.72, -5.6, o.y0, o.y1, o.u1 - ft, o.u1, M.graphite, { parent: g });
  bx(-5.68, -5.64, yc - .03, yc + .03, o.u0, o.u1, M.graphite, { parent: g }); // импост
  const gl = mk(new THREE.PlaneGeometry(len, hh), M.glass, -5.66, yc, zc, { cast: false, recv: false, parent: g, bp: 'hide' }); gl.rotation.y = Math.PI / 2;
  gl.renderOrder = 2;
  bx(-5.72, -5.46, o.y0 - .06, o.y0 - .02, o.u0 - .02, o.u1 + .02, M.white, { parent: g }); // подоконник
  // рулонная штора
  const bl = mk(new THREE.PlaneGeometry(len - .1, hh), M.blind, -5.57, o.y1, zc, { cast: true, recv: true, parent: g });
  bl.rotation.y = Math.PI / 2; bl.visible = false;
  const roll = cyl(.04, .04, len - .1, M.white, -5.55, o.y1 - .04, zc, { parent: g }); roll.rotation.x = Math.PI / 2;
  blinds[o.n] = { mesh: bl, roll, y1: o.y1, hh };
});
function setBlind(i, f) {
  state.blinds[i] = f; const b = blinds[i]; if (!b) return;
  b.mesh.visible = f > .01; b.mesh.scale.y = Math.max(f, .001); b.mesh.position.y = b.y1 - b.hh * f / 2;
}

// входная дверь
{
  const g = sides.front, z = 2.56;
  bx(2.7, 3.9, 2.16, 2.22, 2.5, 2.62, M.graphite, { parent: g }); bx(2.7, 2.76, 0, 2.2, 2.5, 2.62, M.graphite, { parent: g }); bx(3.84, 3.9, 0, 2.2, 2.5, 2.62, M.graphite, { parent: g });
  bx(3.27, 3.33, 0, 2.2, 2.52, 2.6, M.graphite, { parent: g });
  [3.0, 3.6].forEach(x => { mk(new THREE.PlaneGeometry(.57, 2.1), M.glass, x, 1.1, z, { cast: false, recv: false, parent: g, bp: 'hide' }); });
  [3.2, 3.4].forEach(x => cyl(.012, .012, .7, M.steel, x, 1.05, 2.6, { parent: g }));
  // зеркало над диваном
  rbox(1.3, 1.5, .03, .01, M.mirror, 1.2, 1.5, 2.485, { parent: g, bp: 'hide' }); rbox(1.38, 1.58, .02, .01, M.brass, 1.2, 1.5, 2.495, { parent: g });
}
// обрамление прохода
[[.3, 'a'], [1.7, 'b']].forEach(([zz]) => { bx(-.02, .14, 0, 2.3, zz - .025, zz + .025, M.brass, { cast: false }); });
bx(-.02, .14, 2.3, 2.34, .3, 1.7, M.brass, { cast: false });

// пол снаружи и город за окном
const exteriorG = new THREE.Group(); root.add(exteriorG);
const ground = new THREE.Mesh(new THREE.CircleGeometry(46, 64), M.ground); ground.rotation.x = -Math.PI / 2; ground.position.set(-.5, -.03, 0); ground.receiveShadow = true; ground.userData.bp = 'hide'; exteriorG.add(ground);
{
  const r = rng(77);
  for (let i = 0; i < 20; i++) {
    const w = 3 + r() * 5, h = 4 + r() * 10, d = 3 + r() * 5, x = -24 - r() * 16, z = -30 + i * 3.1 + r() * 1.5;
    const b = mk(new THREE.BoxGeometry(w, h, d), M.city, x, h / 2, z, { parent: exteriorG, bp: 'hide' });
  }
  for (let i = 0; i < 7; i++) {
    const x = -10.5 - r() * 3, z = -7 + i * 2.3 + r(), s = .55 + r() * .3;
    mk(new THREE.CylinderGeometry(.05, .08, 1.4 * s, 8), M.veneer, x, .7 * s, z, { parent: exteriorG, bp: 'hide' });
    mk(new THREE.IcosahedronGeometry(.9 * s, 1), M.leaf, x, 1.7 * s, z, { parent: exteriorG, bp: 'hide' });
  }
}

/* --- мебель --- */
const L0 = layout('A');
const slot = (n, a = 0) => fab[(a + n) % 4];

function armchair(s, ry = 0) {
  const g = new THREE.Group(), m = fab[s];
  rbox(.64, .16, .62, .06, m, 0, .4, 0, { parent: g });
  const back = rbox(.64, .52, .13, .06, m, 0, .72, -.28, { parent: g }); back.rotation.x = -.14;
  [-.36, .36].forEach(x => rbox(.09, .24, .6, .04, m, x, .54, 0, { parent: g }));
  [[-.25, -.24], [.25, -.24], [-.25, .24], [.25, .24]].forEach(([x, z]) => cyl(.016, .011, .3, M.brass, x, .14, z, { parent: g }, 12));
  g.rotation.y = ry; return g;
}
function sideTable(x, z) {
  const g = new THREE.Group();
  cyl(.15, .15, .03, M.quartz, 0, .5, 0, { parent: g }); cyl(.02, .02, .48, M.brass, 0, .25, 0, { parent: g }); cyl(.11, .11, .015, M.brass, 0, .01, 0, { parent: g });
  g.position.set(x, 0, z); root.add(g); return g;
}
function plant(x, z, s = 1) {
  const g = new THREE.Group();
  cyl(.17, .13, .36, M.pot, 0, .18, 0, { parent: g });
  const r = rng(Math.floor(x * 10 + 50));
  for (let i = 0; i < 12; i++) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), M.leaf); l.scale.set(.07, .34 + r() * .22, .015); l.castShadow = true;
    const a = i / 12 * Math.PI * 2; l.position.set(Math.cos(a) * .1, .7 + r() * .15, Math.sin(a) * .1); l.rotation.set(Math.sin(a) * .5, a, Math.cos(a) * .5); g.add(l);
  }
  g.scale.setScalar(s); g.position.set(x, 0, z); root.add(g); blob(x, z, .6 * s, .6 * s, .6); return g;
}

// кресла у окна
L0.chairs.forEach((c, i) => { const a = armchair(i, Math.PI / 2); a.position.set(c.x, 0, c.z); root.add(a); blob(c.x, c.z, .95, .95, .75); });
L0.tables.forEach(t => { sideTable(t.x, t.z); blob(t.x, t.z, .5, .5, .5); });
// ковёр
{ const r = mk(new THREE.CircleGeometry(L0.rug.r, 64), M.rug, L0.rug.x, .008, L0.rug.z, { cast: false, bp: 'hide' }); r.rotation.x = -Math.PI / 2;
  const ring = mk(new THREE.RingGeometry(L0.rug.r - .12, L0.rug.r - .08, 64), std({ color: 0x8b7bd8, roughness: 1 }), L0.rug.x, .01, L0.rug.z, { cast: false, bp: 'hide' }); ring.rotation.x = -Math.PI / 2; }
// диван у зеркала
{
  const g = new THREE.Group(), m = fab[0];
  rbox(1.5, .26, .62, .08, m, 0, .36, 0, { parent: g });
  const back = rbox(1.5, .5, .16, .07, m, 0, .66, .22, { parent: g }); back.rotation.x = .1;
  [-.71, .71].forEach(x => rbox(.14, .26, .64, .06, m, x, .5, 0, { parent: g }));
  [-.35, .35].forEach(x => { const c = rbox(.42, .38, .12, .05, fab[2], x, .62, .05, { parent: g }); c.rotation.x = -.15; });
  [[-.65, -.22], [.65, -.22], [-.65, .22], [.65, .22]].forEach(([x, z]) => cyl(.02, .015, .2, M.brass, x, .1, z, { parent: g }, 12));
  g.rotation.y = Math.PI; g.position.set(1.2, 0, 2.17); root.add(g); blob(1.2, 2.17, 1.9, .95, .75);
}
// банкетка и экран
{
  const g = new THREE.Group(), m = fab[3];
  rbox(2.0, .2, .5, .06, m, 0, .38, 0, { parent: g }); rbox(2.0, .34, .42, .05, M.graphite, 0, .17, 0, { parent: g });
  const back = rbox(2.0, .46, .13, .06, m, 0, .72, -.19, { parent: g });
  [-.62, 0, .62].forEach((x, i) => { const c = rbox(.4, .34, .1, .05, fab[1], x, .64, -.06, { parent: g }); c.rotation.x = -.18; c.rotation.z = (i - 1) * .05; });
  g.position.set(-1.7, 0, -2.18); root.add(g); blob(-1.7, -2.1, 2.5, .95, .8);
  rbox(1.3, .76, .045, .01, M.black, -1.7, 1.55, -2.47);
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.24, .7), M.screen); sc.position.set(-1.7, 1.55, -2.445); root.add(sc); sc.userData.bp = 'hide';
}
// кофейная стойка
{
  const bar = layout('A').bar, cx = (bar.x0 + bar.x1) / 2, cz = -2.18;
  bx(bar.x0 + .05, bar.x1 - .05, 0, .92, bar.z0, bar.z1 - .02, M.veneer, { k: 1 });
  bx(bar.x0 - .05, bar.x1 + .05, .92, .96, bar.z0 - .02, bar.z1 + .06, M.quartz, { k: 1 });
  bx(bar.x0 + .05, bar.x1 - .05, .06, .1, bar.z1 - .02, bar.z1, M.brass, { cast: false });
  bx(bar.x0 - .1, bar.x1 + .1, .96, 2.0, -2.5, -2.48, M.veneer, { k: 1 });
  [1.4, 1.75].forEach(y => bx(bar.x0 + .1, bar.x1 - .1, y, y + .03, -2.5, -2.28, M.brass, { cast: false }));
  // кофемашина
  rbox(.4, .44, .44, .03, M.steel, -4.95, 1.18, -2.22); rbox(.3, .2, .02, .01, M.black, -4.95, 1.2, -2.0);
  cyl(.03, .03, .08, M.white, -4.95, .99, -2.0, {}, 12);
  // стеклянная витрина
  rbox(.9, .55, .42, .01, M.glass, -3.85, 1.24, -2.2, { cast: false, bp: 'hide' }).renderOrder = 2;
  bx(-4.3, -3.4, .96, .99, -2.4, -2.0, M.brass, { cast: false });
  for (let i = 0; i < 5; i++) cyl(.07, .07, .03, std({ color: i % 2 ? 0xd8a25a : 0xf1e0c4, roughness: .7 }), -4.1 + i * .17, 1.02, -2.2, {}, 16);
  // подвесы
  [-4.9, -4.35, -3.8].forEach(x => { cyl(.004, .004, 1.1, M.graphite, x, 2.4, -2.05, { cast: false }, 6); const s = mk(new THREE.SphereGeometry(.11, 20, 16), std({ color: 0xffffff, emissive: 0xffe2b0, emissiveIntensity: 1.4 }), x, 1.84, -2.05, { cast: false }); s.userData.lamp = true; });
  blob(cx, -2.1, 2.7, 1.0, .8);
}
// гардероб
{
  const w = layout('A').ward; const x0 = w.x0, x1 = w.x1, z0 = w.z0, z1 = w.z1;
  bx(x1 - .03, x1, 0, 1.95, z0, z1, M.veneer, { k: 1 }); bx(x0, x1, 1.92, 1.97, z0, z1, M.veneer, { k: 1 });
  bx(x0, x1, 0, .12, z0, z1, M.veneer, { k: 1 }); bx(x0, x1, .35, .38, z0, z1, M.veneer, { k: 1 });
  bx(x0, x1, 0, 1.97, z0, z0 + .03, M.veneer, { k: 1 }); bx(x0, x1, 0, 1.97, z1 - .03, z1, M.veneer, { k: 1 });
  const rod = cyl(.012, .012, z1 - z0 - .06, M.brass, (x0 + x1) / 2 - .02, 1.75, (z0 + z1) / 2, {}, 10); rod.rotation.x = Math.PI / 2;
  const cols = [0x6a7a8c, 0xb1553f, 0x3d4852, 0xc9b99a, 0x7a6a8c, 0x2f5d50];
  cols.forEach((c, i) => { const z = z0 + .25 + i * .28; const k = rbox(.07, .95, .38, .03, std({ color: c, roughness: .95 }), (x0 + x1) / 2 - .02, 1.22, z, {}); k.rotation.y = .1; cyl(.004, .004, .1, M.steel, (x0 + x1) / 2 - .02, 1.73, z, {}, 6); });
  blob(-.3, -1.5, .9, 2.4, .6);
}
plant(4.15, 2.08, 1.1); plant(-5.2, 2.15, 1.25);

/* --- стойка регистрации, арка, вывеска (двигаются при смене варианта) --- */
const deskG = new THREE.Group(); root.add(deskG);
const archG = new THREE.Group(); deskG.add(archG);
function archShape(w, h) {
  const r = w / 2, s = new THREE.Shape(); s.moveTo(-r, 0); s.lineTo(-r, h - r); s.absarc(0, h - r, r, Math.PI, 0, true); s.lineTo(r, 0); s.lineTo(-r, 0); return s;
}
const archMat = std({ color: 0xfff1d6, emissive: 0xffd392, emissiveIntensity: 2.4, roughness: .6 });
{
  const outer = archShape(2.8, 2.8), inner = archShape(2.6, 2.7);
  outer.holes.push(new THREE.Path(inner.getPoints(48).reverse()));
  const fr = mk(new THREE.ExtrudeGeometry(outer, { depth: .12, bevelEnabled: false, curveSegments: 48 }), archMat, 0, 0, -1.5, { parent: archG, cast: false, recv: false });
  fr.userData.glow = true;
}
// роспись «волны»: цвета переплетаются между собой
const CK = ['sky', 'violet', 'coral', 'sun'];
const COMBOS = (() => {
  const out = [{ id: 'walls', name: 'По стенам', cols: CK }, { id: 'all', name: 'все 4 цвета', cols: CK }];
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) out.push({ id: `${CK[i]}-${CK[j]}`, cols: [CK[i], CK[j]] });
  for (let i = 3; i >= 0; i--) { const c = CK.filter((_, k) => k !== i); out.push({ id: c.join('-'), cols: c }); }
  out.forEach(o => { if (o.id !== 'walls' && o.id !== 'all') o.name = o.cols.map(c => PAL_NAME[c].toLowerCase()).join(' + '); });
  return out;
})();
// «По стенам»: у соседних стен общий цвет, а вместе — все четыре
const WALL_MIX = { arch: ['violet', 'coral'], right: ['coral', 'sun'], front: ['sun', 'sky'], hall: ['sky', 'violet'] };
const WALL_ORDER = { arch: 0, hall: 1, right: 2, front: 3 };
const STYLE_TEXT = {
  weave: 'Переплетение: цветные ленты проходят то над, то под соседней, как нити в плетении.',
  layers: 'Слои: полупрозрачные волны пересекаются, и на пересечениях появляются смешанные оттенки.',
  flow: 'Перелив: каждая волна плавно перетекает из одного цвета в другой.',
  none: 'Без волн: ровные кремовые стены. Цвет остаётся в мебели и логотипе.',
};
const waveP = {};
function wavePanel(id, w, h, geo, parent, pos, rotY, maxFrac, seed) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = mk(geo, std({ map: t, roughness: .86 }), pos[0], pos[1], pos[2], { parent, cast: false });
  m.rotation.y = rotY;
  return (waveP[id] = { c, t, m, maxFrac, seed, extra: [] });
}
const tint = (c, k) => '#' + new THREE.Color(PAL[c]).lerp(new THREE.Color(k > 0 ? 0xffffff : 0x000000), Math.abs(k)).getHexString();
function waveFn(r, w, base, A) {
  const a = A * (.75 + r() * .5), f = (.8 + r() * 1.1) * Math.PI * 2 / w, ph = r() * 6.28, a2 = a * .3, f2 = f * 2.1, ph2 = r() * 6.28;
  return x => base + a * Math.sin(x * f + ph) + a2 * Math.sin(x * f2 + ph2);
}
function paintWaves(p, cols, style) {
  const g = p.c.getContext('2d'), w = p.c.width, h = p.c.height, r = rng(p.seed * 31 + cols.length);
  g.save(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#f4ecde'); bg.addColorStop(1, '#ebdfca'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const top = h * (1 - p.maxFrac), bot = h * .97, span = bot - top, edgeW = Math.max(2, h * .004);
  const line = (fy, x0 = 0, x1 = w) => { g.beginPath(); g.moveTo(x0, fy(x0)); for (let x = x0 + 6; x <= x1 + 6; x += 6) g.lineTo(x, fy(x)); };
  const ribbon = (R, x0 = 0, x1 = w) => {
    const up = x => R.y(x) - R.th / 2 * (1 + .28 * Math.sin(x * .007 + R.tw)), dn = x => R.y(x) + R.th / 2 * (1 + .28 * Math.sin(x * .007 + R.tw));
    g.beginPath(); g.moveTo(x0, up(x0)); for (let x = x0 + 6; x <= x1 + 6; x += 6) g.lineTo(x, up(x));
    for (let x = x1 + 6; x >= x0 - 6; x -= 6) g.lineTo(x, dn(x)); g.closePath();
    g.globalAlpha = R.alpha; g.fillStyle = R.fill; g.fill(); g.globalAlpha = 1;
    // блик по центру ленты и светлые кромки
    line(R.y, x0, x1); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = R.th * .28; g.stroke();
    line(up, x0, x1); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = edgeW; g.stroke();
    line(dn, x0, x1); g.strokeStyle = 'rgba(0,0,0,.10)'; g.lineWidth = edgeW; g.stroke();
  };
  if (style === 'weave' || style === 'layers') {
    const n = style === 'weave' ? (cols.length === 2 ? 4 : cols.length + 1) : Math.max(5, cols.length * 2);
    const R = [];
    for (let k = 0; k < n; k++) {
      const col = cols[k % cols.length], base = top + span * (.16 + .68 * (k + .5) / n);
      R.push({ col, y: waveFn(r, w, base, span * .15), th: span * (style === 'weave' ? .15 + r() * .06 : .2 + r() * .08), tw: r() * 6.28, alpha: style === 'weave' ? 1 : .62, fill: PAL[col] });
    }
    R.forEach(x => ribbon(x));
    if (style === 'weave') {
      // в каждой второй точке пересечения верхняя лента уходит вниз
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const cr = []; let prev = R[i].y(0) - R[j].y(0);
        for (let x = 4; x <= w; x += 4) { const d = R[i].y(x) - R[j].y(x); if (Math.sign(d) !== Math.sign(prev)) cr.push(x); prev = d; }
        cr.forEach((c, m) => {
          if (m % 2 === (i + j) % 2) return;
          const a = m === 0 ? 0 : (cr[m - 1] + c) / 2, b = m === cr.length - 1 ? w : (c + cr[m + 1]) / 2;
          g.save(); g.beginPath(); g.rect(a, 0, b - a, h); g.clip(); ribbon(R[i], Math.max(0, a - 6), Math.min(w, b + 6)); g.restore();
        });
      }
    }
  } else {
    // перелив: полосы до низа стены, цвет перетекает по горизонтали
    const n = Math.max(4, cols.length + 2);
    for (let k = 0; k < n; k++) {
      const a = cols[k % cols.length], b = cols[(k + 1) % cols.length], base = top + span * (.08 + .8 * k / n);
      const y = waveFn(r, w, base, span * .07);
      line(y); g.lineTo(w, h); g.lineTo(0, h); g.closePath();
      const gr = g.createLinearGradient(0, 0, w, 0);
      if (k % 2) { gr.addColorStop(0, tint(b, .1)); gr.addColorStop(.5, tint(a, .1)); gr.addColorStop(1, tint(b, .1)); }
      else { gr.addColorStop(0, tint(a, .1)); gr.addColorStop(.55, tint(b, .1)); gr.addColorStop(1, tint(a, .1)); }
      g.fillStyle = gr; g.fill();
      const sh = g.createLinearGradient(0, base - span * .1, 0, base + span * .25); sh.addColorStop(0, 'rgba(255,255,255,.28)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
      line(y); g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fillStyle = sh; g.fill();
      line(y); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = edgeW; g.stroke();
    }
  }
  g.restore();
  p.t.needsUpdate = true;
}
{
  const a = wavePanel('arch', 2.6, 2.7, new THREE.ShapeGeometry(archShape(2.6, 2.7), 48), archG, [0, 0, -1.49], 0, .58, 3);
  a.t.repeat.set(1 / 2.6, 1 / 2.7); a.t.offset.set(.5, 0);
  wavePanel('hall', 2.4, 2.9, new THREE.PlaneGeometry(2.4, 2.9), sides.back, [-1.8, 1.5, -2.495], 0, .8, 5);
  wavePanel('right', 2.8, 2.9, new THREE.PlaneGeometry(2.8, 2.9), sides.right, [4.515, 1.5, .1], -Math.PI / 2, .76, 7);
  wavePanel('front', 2.8, 2.9, new THREE.PlaneGeometry(2.8, 2.9), sides.front, [-3.0, 1.5, 2.495], Math.PI, .8, 9);
  // латунные кромки по краям прямоугольных панелей
  const edge = (id, a0, a1, b0, b1) => waveP[id].extra.push(bx(a0, a1, .05, 2.95, b0, b1, M.brass, { cast: false, parent: waveP[id].m.parent }));
  edge('hall', -3.01, -2.995, -2.5, -2.49); edge('hall', -.605, -.59, -2.5, -2.49);
  edge('right', 4.51, 4.52, -1.31, -1.295); edge('right', 4.51, 4.52, 1.495, 1.51);
  edge('front', -4.41, -4.395, 2.49, 2.5); edge('front', -1.605, -1.59, 2.49, 2.5);
}
function applyWaves() {
  const st = state.wStyle, on = st !== 'none', combo = COMBOS.find(c => c.id === state.wCombo) || COMBOS[1];
  state.wCombo = combo.id;
  Object.entries(waveP).forEach(([id, p]) => {
    p.m.visible = on; p.extra.forEach(e => { e.visible = on; });
    if (!on) return;
    let cols = combo.id === 'walls' ? WALL_MIX[id] : combo.cols;
    const k = WALL_ORDER[id] % cols.length; cols = cols.slice(k).concat(cols.slice(0, k));
    paintWaves(p, cols, st);
  });
  $$('[data-ws]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ws === st));
  $$('#combos button').forEach(b => b.setAttribute('aria-pressed', b.dataset.wc === combo.id));
  $('#combos').classList.toggle('off', !on);
  const how = combo.id === 'walls'
    ? 'По стенам: в арке фиолетовый с коралловым, справа коралловый с солнечным, у входа в зал солнечный с голубым, за банкеткой голубой с фиолетовым. У соседних стен общий цвет, вместе получаются все четыре.'
    : `Сочетание: ${combo.name}. На каждой стене цвета идут в своём порядке.`;
  $('#waveText').textContent = STYLE_TEXT[st] + (on ? ' ' + how : '');
}
// логотип: все четыре цвета в любом варианте
const LOGO = 'ДофаминМед';
const LOGO_TEXT = {
  grad: 'Перелив: буквы плавно переходят из голубого в фиолетовый, коралловый и солнечный.',
  letters: 'По буквам: четыре цвета чередуются в ритме волн на стенах.',
  wave: 'Волна: буквы прорезаны волнами тех же четырёх цветов.',
};
function drawLogo(g, cx, cy, px, mode) {
  g.save(); g.font = `800 ${px}px "Segoe UI", Arial, sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'left';
  const tw = g.measureText(LOGO).width, x0 = cx - tw / 2;
  if (mode === 'letters') {
    let x = x0; [...LOGO].forEach((ch, i) => { g.fillStyle = PAL[CK[i % 4]]; g.fillText(ch, x, cy); x += g.measureText(ch).width; });
  } else if (mode === 'wave') {
    g.fillStyle = PAL.sky; g.fillText(LOGO, x0, cy); g.globalCompositeOperation = 'source-atop';
    ['violet', 'coral', 'sun'].forEach((c, k) => {
      const base = cy - px * .5 + px * (.3 + k * .22);
      g.beginPath(); g.moveTo(x0 - 10, base);
      for (let x = x0 - 10; x <= x0 + tw + 10; x += 6) g.lineTo(x, base + px * .08 * Math.sin((x - x0) / tw * Math.PI * 4 + k * 1.3));
      g.lineTo(x0 + tw + 10, cy + px); g.lineTo(x0 - 10, cy + px); g.closePath(); g.fillStyle = PAL[c]; g.fill();
    });
  } else {
    const gr = g.createLinearGradient(x0, 0, x0 + tw, 0); CK.forEach((c, i) => gr.addColorStop(i / 3, PAL[c])); g.fillStyle = gr; g.fillText(LOGO, x0, cy);
  }
  g.restore();
}
// вывеска: объёмные буквы из слоёв и ореол
const signC = document.createElement('canvas'); signC.width = 2048; signC.height = 256;
const T_sign = new THREE.CanvasTexture(signC); T_sign.colorSpace = THREE.SRGBColorSpace; T_sign.anisotropy = 8;
const haloC = document.createElement('canvas'); haloC.width = 1024; haloC.height = 160;
const T_halo = new THREE.CanvasTexture(haloC); T_halo.colorSpace = THREE.SRGBColorSpace;
function paintSign() {
  const g = signC.getContext('2d'); g.clearRect(0, 0, 2048, 256); drawLogo(g, 1024, 134, 188, state.logo); T_sign.needsUpdate = true;
  const h = haloC.getContext('2d'); h.clearRect(0, 0, 1024, 160); h.filter = 'blur(12px)';
  drawLogo(h, 512, 82, 94, state.logo); drawLogo(h, 512, 82, 94, state.logo); h.filter = 'none'; T_halo.needsUpdate = true;
}
const signG = new THREE.Group(); signG.position.set(0, 1.88, -1.47); deskG.add(signG);
const letterMats = [], SIGN_W = 2.0, SIGN_H = SIGN_W / 8;
for (let i = 0; i < 8; i++) {
  const mat = std({ map: T_sign, alphaTest: .5, roughness: .4, side: THREE.DoubleSide, emissiveMap: T_sign });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(SIGN_W, SIGN_H), mat); p.position.z = i * .003; p.castShadow = i === 7; signG.add(p); letterMats.push(mat);
}
const haloMat = new THREE.MeshBasicMaterial({ map: T_halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .8 });
const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7 * 160 / 1024), haloMat); halo.position.z = -.012; halo.userData.bp = 'hide'; signG.add(halo);
function setSign() {
  paintSign();
  letterMats.forEach((m, i) => { m.color.setScalar(i === 7 ? .85 : .32); m.emissive.setScalar(1); m.emissiveIntensity = state.lit ? (i === 7 ? .42 : .12) : 0; });
  haloMat.opacity = state.lit ? .45 : 0; haloMat.visible = state.lit;
  $$('#logoMode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.logo === state.logo));
  $$('#signLit button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.l === '1') === state.lit));
  $('#logoText').textContent = LOGO_TEXT[state.logo];
}
// корпус стойки
{
  const g = deskG;
  const frontPanel = rbox(2.3, .62, .06, .02, fab[3], 0, .4, -.74, { parent: g });
  rbox(2.4, .08, .72, .01, M.veneer, 0, .04, -1.08, { parent: g, k: 1 });
  bx(-1.2, 1.2, .08, .77, -1.45, -.77, M.veneer, { parent: g, k: 1 });
  rbox(2.52, .045, .82, .015, M.quartz, 0, .79, -1.07, { parent: g, k: 1 });
  rbox(2.4, .3, .05, .015, M.veneer, 0, 1.0, -.74, { parent: g, k: 1 });
  rbox(2.46, .015, .1, .005, M.brass, 0, 1.17, -.74, { parent: g });
  [-.6, .6].forEach(x => {
    cyl(.1, .11, .015, M.graphite, x, .83, -1.2, { parent: g }, 24); bx(x - .015, x + .015, .83, 1.0, -1.22, -1.19, M.graphite, { parent: g });
    const s = rbox(.52, .32, .02, .008, M.black, x, 1.08, -1.2, { parent: g }); s.rotation.x = -.06;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(.5, .3), M.screen); f.position.set(x, 1.08, -1.188); f.rotation.x = -.06; f.userData.bp = 'hide'; g.add(f);
  });
  rbox(.34, .02, .24, .008, M.white, -.1, .82, -.95, { parent: g }); cyl(.04, .04, .09, M.white, .5, .88, -.9, { parent: g }, 16); // принадлежности
  bx(-1.28, 1.28, -.0, .012, -1.5, -.6, M.graphite, { parent: g, cast: false });
  [[0, -1.0, 3.2, 1.1]].forEach(([x, z, w, d]) => { const b = blob(x, z, w, d, .9); deskG.add(b); b.position.set(x, .006, z); });
}
function applyVariant(v, instant) {
  state.variant = v; deskTarget = deskX(v); if (instant) deskG.position.x = deskTarget;
  $$('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  $('#choice').textContent = v === 'A'
    ? 'Стойка по центру. Арка симметрична входу, а проход в зал остаётся свободным слева.'
    : 'Стойка сдвинута влево. Освобождается пространство справа от входа и расширяется проход к кабинетам.';
  drawSheet();
}
let deskTarget = deskX(state.variant);

function refreshFab() {
  const cols = TONES[state.tone].cols, white = new THREE.Color(0xffffff), leather = state.mat === 'leather';
  fab.forEach((m, i) => {
    m.color.set(cols[i]);
    if (leather) {
      Object.assign(m, { roughness: .42, clearcoat: .35, clearcoatRoughness: .4, sheen: .15, sheenRoughness: .6, bumpMap: T_grain, bumpScale: 1.4 });
      m.sheenColor.set(0xffffff);
    } else {
      Object.assign(m, { roughness: 1, clearcoat: 0, sheen: 1, sheenRoughness: .32, bumpMap: T_suede, bumpScale: .6 });
      m.sheenColor.copy(m.color).lerp(white, .45);
    }
    m.needsUpdate = true;
  });
}
function applyTone(t) {
  state.tone = t; refreshFab();
  $$('[data-tone]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tone === t));
  $('#toneText').textContent = TONE_TEXT[t];
}
function applyMat(k) {
  state.mat = k; refreshFab();
  $$('[data-mat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mat === k));
  $('#matText').textContent = MAT_TEXT[k];
}

/* ---------------------------------------------------------------- свет */
const hemi = new THREE.HemisphereLight(0xe8f0ff, 0xcdbfa8, .35); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 3.4);
sun.position.set(-15, 8, 3.5); sun.target.position.set(-2, 0, 0.2); scene.add(sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(touchUI ? 1024 : 2048, touchUI ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
const moon = new THREE.DirectionalLight(0x8fa8d8, 0); moon.position.set(-10, 9, -6); scene.add(moon);
const lampPos = [[1.62, -.3], [3.42, 1.2], [-4.1, -1.0], [-2.3, 1.4], [-.5, -1.0], [-4.1, 1.4]];
const lamps = lampPos.map(([x, z]) => { const l = new THREE.PointLight(0xffe6c8, 0, 0, 2); l.position.set(x, 2.55, z); scene.add(l); return l; });
const archLight = new THREE.PointLight(0xffd392, 0, 0, 2); archLight.position.set(0, 1.25, -.25); deskG.add(archLight);
const signLight = new THREE.PointLight(0xffffff, 0, 0, 2); signLight.position.set(0, 1.9, -1.1); deskG.add(signLight);
const barLight = new THREE.PointLight(0xffd8a8, 0, 0, 2); barLight.position.set(-4.35, 1.9, -1.9); scene.add(barLight);

let tod = state.time, todTarget = state.time;
const SKY = { day: ['#a9cdea', '#eef4f7'], eve: ['#16213f', '#e59a63'] };
const mixc = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
function paintSky(t) {
  const g = bgC.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, mixc(SKY.day[0], SKY.eve[0], t)); gr.addColorStop(.62, mixc('#d6e6f2', '#4b4467', t)); gr.addColorStop(1, mixc(SKY.day[1], SKY.eve[1], t));
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256); T_bg.needsUpdate = true;
}
function applyTime() {
  const t = tod, dayK = 1 - t;
  sun.intensity = 2.6 * dayK; sun.visible = dayK > .02; moon.intensity = .5 * t;
  hemi.intensity = lerp(.2, .06, t);
  scene.environmentIntensity = lerp(.36, .1, t);
  bloom.threshold = lerp(1.15, .85, t);
  const base = lerp(2.2, 3.6, t);
  lamps.forEach(l => { l.intensity = base; }); barLight.intensity = lerp(1, 2.4, t);
  archLight.intensity = lerp(.5, 1.1, t); signLight.intensity = 0;
  discMat.emissiveIntensity = lerp(.4, 1.6, t); archMat.emissiveIntensity = lerp(1.2, 1.9, t);
  renderer.toneMappingExposure = lerp(.82, 1.0, t);
  bloom.strength = state.mode === 'blue' ? 0 : lerp(.2, .28, t);
  M.ground.color.set(mixc('#c4c2b6', '#232a3b', t)); M.city.color.set(mixc('#bfc9d2', '#262c44', t));
  paintSky(t);
  $$('[data-time]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.time === 'eve') === (todTarget > .5)));
}
function setTime(v) { todTarget = v; applyTime(); }

/* ---------------------------------------------------------------- режимы */
let flyS = null;
function quatLook(p, l) { const m = new THREE.Matrix4().lookAt(p, l, V3(0, 1, 0)); return new THREE.Quaternion().setFromRotationMatrix(m); }
function fly(pos, look, fov = 38, dur = 1.5, done) {
  const p1 = Array.isArray(pos) ? V3(...pos) : pos, l1 = Array.isArray(look) ? V3(...look) : look;
  flyS = { p0: camera.position.clone(), q0: camera.quaternion.clone(), f0: camera.fov, p1, q1: quatLook(p1, l1), f1: fov, t: 0, dur, done, look: l1 };
  controls.enabled = false;
}
const tourView = { yaw: 0, pitch: 0, dy: 0, dp: 0 };
const TOUR = [
  { t: 'Вход', pos: [3.3, 1.62, 2.2], look: () => [deskX(state.variant) - .2, 1.3, -1.2], mark: [3.3, 1.25, 2.1], txt: 'Первое, что видит гость: световая арка отмечает место регистрации, а слева открывается проход в зал ожидания.' },
  { t: 'Ресепшен', pos: [2.3, 1.55, .9], look: () => [deskX(state.variant), 1.0, -1.3], mark: null, txt: 'Стойка с кварцевой столешницей. Фасад обит материалом выбранного цвета, над ним шпон и латунный кант.' },
  { t: 'Арка и вывеска', pos: [2.1, 1.25, -.1], look: () => [deskX(state.variant), 1.95, -1.5], mark: null, txt: 'Объёмные буквы закреплены над мониторами. Свет направлен назад и даёт мягкий ореол по краям, лицевая сторона сохраняет цвет.' },
  { t: 'Проход в зал', pos: [1.0, 1.6, 1.0], look: () => [-3.2, 1.2, .5], mark: [.06, 1.5, 1.0], txt: 'Проход шириной 1,4 м связывает входную группу с залом. Латунная окантовка проёма повторяет цвет кантов мебели.' },
  { t: 'Окно и кресла', pos: [-1.8, 1.55, -1.7], look: () => [-5.3, 1.0, .4], mark: [-5.0, 1.2, 0], txt: 'Четыре кресла у окна и две независимые рулонные шторы. В режиме «Микс» кресла голубое, солнечное, коралловое и фиолетовое; кожу или замшу можно сравнить в настройках.' },
  { t: 'Кофейная стойка', pos: [-2.0, 1.6, 1.7], look: () => [-4.35, 1.0, -2.2], mark: [-4.35, 1.5, -2.2], txt: 'Тёплый шпон, кофемашина и закрытая витрина на одной столешнице. Три подвеса дают тёплый свет над стойкой.' },
  { t: 'Банкетка и волны', pos: [-3.4, 1.6, 1.6], look: () => [-1.3, 1.1, -2.3], mark: [-1.7, 1.55, -2.4], txt: 'Банкетка на фоне росписи «волны». Над ней экран 55″, справа открытый гардероб. Сочетание цветов на стенах можно менять в настройках.' },
  { t: 'Потолок Армстронг', pos: [-3.6, 1.45, 1.9], look: () => [-2.0, 2.96, -.6], mark: [-2.3, 2.7, 1.4], txt: 'Подвесной потолок Армстронг: плиты 600×600 на белом Т-профиле, LED-панели 600×600 встроены в сетку. Доступ к коммуникациям без разборки отделки.' },
];
function tourTarget(i) { const s = TOUR[i]; return { pos: V3(...s.pos), look: V3(...s.look()) }; }
function gotoStep(i, dur = 1.6) {
  state.step = (i + TOUR.length) % TOUR.length; const { pos, look } = tourTarget(state.step);
  fly(pos, look, portrait() ? 80 : 62, dur, () => { setTourView(pos, look); controls.enabled = false; });
  $('#tourTitle').textContent = `${state.step + 1} / ${TOUR.length} · ${TOUR[state.step].t}`; $('#tourText').textContent = TOUR[state.step].txt;
  $$('#tourDots button').forEach((b, k) => b.setAttribute('aria-current', k === state.step));
}
function setTourView(pos, look) {
  const d = look.clone().sub(pos); tourView.yaw = Math.atan2(-d.x, -d.z); tourView.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); tourView.dy = tourView.dp = 0;
}

const labelsEl = $('#labels'); let labels = [];
function setLabels(list) {
  labelsEl.innerHTML = ''; labels = list.map(l => { const e = document.createElement(l.click ? 'button' : 'div'); e.className = l.cls || 'tag'; e.innerHTML = l.html; if (l.click) { e.onclick = l.click; e.setAttribute('aria-label', l.aria || ''); } labelsEl.appendChild(e); return { e, p: l.p, hideNear: l.hideNear }; });
}
const dimsG = new THREE.Group(); root.add(dimsG); dimsG.visible = false;
const grid = new THREE.GridHelper(70, 140, 0x4a86c5, 0x2a67aa); grid.position.y = -.02; grid.visible = false; scene.add(grid);
function buildDims() {
  const mat = new THREE.LineBasicMaterial({ color: 0xdff1ff }); const pts = [], list = [];
  const add = (a, b, off, text, vertical) => {
    const A = V3(...a), B = V3(...b), O = V3(...off), a2 = A.clone().add(O), b2 = B.clone().add(O);
    const ext = O.clone().normalize().multiplyScalar(.12);
    pts.push(A, a2.clone().add(ext), B, b2.clone().add(ext), a2, b2);
    const dir = B.clone().sub(A).normalize(), nrm = V3(-dir.z, 0, dir.x).multiplyScalar(.1);
    [a2, b2].forEach(P => { const u = dir.clone().multiplyScalar(.1); pts.push(P.clone().add(u).add(nrm), P.clone().sub(u).sub(nrm)); });
    list.push({ html: text, p: a2.clone().add(b2).multiplyScalar(.5).add(V3(0, vertical ? 0 : .02, 0)), cls: 'dim' });
  };
  const y = .03, f = BOUNDS.z1 + .65;
  add([HALL.x0, y, BOUNDS.z1], [HALL.x1, y, BOUNDS.z1], [0, 0, .65], '5600');
  add([ENT.x0, y, BOUNDS.z1], [ENT.x1, y, BOUNDS.z1], [0, 0, .65], '4400');
  add([2.7, y, BOUNDS.z1], [3.9, y, BOUNDS.z1], [0, 0, 1.25], 'дверь 1200');
  add([BOUNDS.x0, y, HALL.z0], [BOUNDS.x0, y, HALL.z1], [-.7, 0, 0], '5000');
  add([BOUNDS.x1, y, ENT.z0], [BOUNDS.x1, y, ENT.z1], [.7, 0, 0], '4000');
  add([BOUNDS.x0, 0, BOUNDS.z1], [BOUNDS.x0, H, BOUNDS.z1], [-.6, 0, .6], 'h 2960', true);
  const g = new THREE.BufferGeometry().setFromPoints(pts); dimsG.add(new THREE.LineSegments(g, mat));
  return list;
}
const DIMS = buildDims();

// чертёжный вид: плоская «синька» с контурами
const bpMats = { wall: new THREE.MeshBasicMaterial({ color: 0x1c5ca3, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), floor: new THREE.MeshBasicMaterial({ color: 0x114a8a, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), furn: new THREE.MeshBasicMaterial({ color: 0x2b72bd, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }) };
const edgeMat = new THREE.LineBasicMaterial({ color: 0xe6f4ff, transparent: true, opacity: .9 });
function toBlue(on) {
  root.traverse(o => {
    if (!o.isMesh || o.userData.cap) return;
    if (on) {
      o.userData._m = o.material; o.userData._v = o.visible;
      if (o.userData.bp === 'hide') { o.visible = false; return; }
      o.material = bpMats[o.userData.cat] || bpMats.furn;
      if (!o.userData.edges && o.geometry.attributes.position.count < 4000) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 32), edgeMat); e.userData.edge = true; o.add(e); o.userData.edges = e; }
      if (o.userData.edges) o.userData.edges.visible = true;
    } else {
      if (o.userData._m) o.material = o.userData._m; if (o.userData._v !== undefined) o.visible = o.userData._v;
      if (o.userData.edges) o.userData.edges.visible = false;
    }
  });
  exteriorG.visible = !on; grid.visible = on; dimsG.visible = on;
}
let blueOn = false;

function setMode(m, opts = {}) {
  const prev = state.mode; state.mode = m;
  $$('#dock [data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
  stage.dataset.mode = m;
  const wasBlue = blueOn; blueOn = m === 'blue'; if (wasBlue !== blueOn) toBlue(blueOn);
  scene.background = blueOn ? new THREE.Color(0x0b3a6e) : T_bg;
  const secOn = m === 'section'; caps.forEach(c => { c.visible = secOn; });
  renderer.clippingPlanes = secOn ? [cutPlane] : [];
  walls.forEach(w => { w.material.clipShadows = true; });
  state.ceil = m === 'tour'; ceilG.visible = state.ceil;
  Object.values(sides).forEach(g => { g.visible = true; });
  controls.enableRotate = m !== 'plan'; $('#sectionBox').hidden = !secOn; $('#tourcard').hidden = m !== 'tour';
  $('#blindBox').hidden = false;
  applyTime();
  const doneOrbit = look => () => { controls.target.copy(look); controls.enabled = true; controls.update(); };
  const go = (pos, look, fov, dur) => { const v = fitView(pos, look, fov), l = V3(...look); fly(v.pos, l, v.fov, opts.instant ? .01 : (opts.dur || dur), doneOrbit(l)); };
  if (m === 'orbit') { go([7.4, 6.4, 10.6], [-.55, .9, 0], 38, 1.6); setLabels(markers()); }
  if (m === 'tour') { setLabels([]); gotoStep(state.step, opts.instant ? .01 : 1.8); }
  if (m === 'plan') {
    // на портретном экране план поворачивается длинной стороной вдоль экрана
    if (portrait()) { const l = V3(-.55, 0, 0), hf = Math.atan(Math.tan(50 * Math.PI / 360) * camera.aspect), h = H + Math.max(6.4 / Math.tan(25 * Math.PI / 180), 3.1 / Math.tan(hf)); fly([-.53, h, 0], l, 50, opts.instant ? .01 : 1.6, doneOrbit(l)); }
    else go([-.55, 17.5, .02], [-.55, 0, .01], 30, 1.6);
    setLabels(planLabels());
  }
  if (m === 'section') { go([-.55, 2.2, 11.2], [-.55, 1.35, 0], 38, 1.6); setLabels([]); }
  if (m === 'blue') { go([8.5, 11.5, 9.5], [-.55, 0, .2], 36, 1.6); setLabels(DIMS); }
  $('#modeNote').textContent = { orbit: 'Вращайте сцену мышью. Цифры — точки обхода.', tour: 'Перетаскивайте, чтобы оглядеться. Колесо — масштаб.', plan: 'Вид сверху, потолок убран. Номера соответствуют экспликации.', section: 'Сдвигайте ползунок, чтобы пройти сечением через помещения.', blue: 'Чертёжный вид: контуры и габариты из тех же размеров.' }[m];
}
function markers() {
  return TOUR.map((s, i) => s.mark ? { html: String(i + 1), p: V3(...s.mark), cls: 'pin', click: () => { setMode('tour'); gotoStep(i); }, aria: s.t } : null).filter(Boolean);
}
function planLabels() {
  const P = positions(state.variant);
  const a = { 1: [deskX(state.variant), 0, -1.0], 2: [deskX(state.variant) - 1.55, 0, -1.45], 3: [1.2, 0, 2.17], 4: [-5.0, 0, 0], 5: [-1.7, 0, -2.2], 6: [-4.35, 0, -2.17], 7: [-.27, 0, -1.5], 8: [-2.75, 0, -2.3] };
  const out = P.map(p => ({ html: String(p.n), p: V3(...a[p.n]).add(V3(0, 1.2, 0)), cls: 'pin plain' }));
  out.push({ html: `Входная группа<br><b>${fmt(areaOf(ENT))} м²</b>`, p: V3(2.5, .05, .4), cls: 'room' }, { html: `Зал ожидания<br><b>${fmt(areaOf(HALL))} м²</b>`, p: V3(-2.9, .05, 0.35), cls: 'room' });
  return out;
}
const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), state.cut);
function setCut(v) { state.cut = v; cutPlane.constant = v; $('#cutVal').textContent = `z = ${fmt(v, 2)} м`; }

/* ---------------------------------------------------------------- интерфейс */
function buildUI() {
  $$('[data-v]').forEach(b => b.onclick = () => { applyVariant(b.dataset.v); if (state.mode === 'plan') setLabels(planLabels()); if (state.mode === 'tour') gotoStep(state.step, 1.0); });
  $$('[data-tone]').forEach(b => {
    const t = b.dataset.tone;
    if (t === 'mix') b.style.background = `conic-gradient(${PAL.violet} 0 25%, ${PAL.coral} 0 50%, ${PAL.sun} 0 75%, ${PAL.sky} 0)`; else b.style.setProperty('--c', PAL[t]);
    b.onclick = () => applyTone(t);
  });
  $$('[data-mat]').forEach(b => b.onclick = () => applyMat(b.dataset.mat));
  $$('[data-ws]').forEach(b => b.onclick = () => { state.wStyle = b.dataset.ws; applyWaves(); });
  const cb = $('#combos');
  COMBOS.forEach(c => {
    const b = document.createElement('button'); b.dataset.wc = c.id; b.title = c.name; b.setAttribute('aria-label', c.name);
    const n = c.cols.length;
    b.style.background = c.id === 'walls' ? `conic-gradient(${PAL.violet} 0 25%, ${PAL.coral} 0 50%, ${PAL.sun} 0 75%, ${PAL.sky} 0)` : `linear-gradient(135deg, ${c.cols.map((k, i) => `${PAL[k]} ${i / n * 100}% ${(i + 1) / n * 100}%`).join(', ')})`;
    if (c.id === 'walls' || c.id === 'all') { b.className = 'wide'; b.textContent = c.id === 'walls' ? 'По стенам' : 'Все 4'; }
    b.onclick = () => { state.wCombo = c.id; if (state.wStyle === 'none') state.wStyle = 'weave'; applyWaves(); };
    cb.appendChild(b);
  });
  $$('#logoMode button').forEach(b => b.onclick = () => { state.logo = b.dataset.logo; setSign(); });
  $$('#signLit button').forEach(b => b.onclick = () => { state.lit = b.dataset.l === '1'; setSign(); applyTime(); });
  $$('[data-time]').forEach(b => b.onclick = () => setTime(b.dataset.time === 'eve' ? 1 : 0));
  $$('#dock [data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
  [0, 1].forEach(i => { const r = $(`#blind${i}`); r.oninput = () => setBlind(i, r.value / 100); });
  $('#cut').oninput = e => setCut(parseFloat(e.target.value));
  const dots = $('#tourDots'); TOUR.forEach((s, i) => { const b = document.createElement('button'); b.setAttribute('aria-label', s.t); b.onclick = () => gotoStep(i); dots.appendChild(b); });
  $('#tourPrev').onclick = () => gotoStep(state.step - 1); $('#tourNext').onclick = () => gotoStep(state.step + 1);
  $('#shot').onclick = () => { composer.render(); canvas.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'dofamin-med-3d.png'; a.click(); }); };
  $('#full').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen?.(); };
  const panel = $('#panel'), scrim = $('#scrim');
  const openPanel = o => { panel.classList.toggle('open', o); scrim.classList.toggle('on', o); $('#panelToggle').setAttribute('aria-expanded', o); };
  $('#panelToggle').onclick = () => openPanel(!panel.classList.contains('open'));
  $('#panelClose').onclick = () => openPanel(false); scrim.onclick = () => openPanel(false);
  addEventListener('keydown', e => { if (e.key === 'Escape') { openPanel(false); menu(false); } });
  // свайп шторки вниз закрывает её
  let sy0 = null;
  panel.addEventListener('touchstart', e => { sy0 = panel.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  panel.addEventListener('touchmove', e => { if (sy0 !== null && e.touches[0].clientY - sy0 > 70) { openPanel(false); sy0 = null; } }, { passive: true });
  // меню разделов на телефоне
  const nav = $('#topnav'), mb = $('#menuBtn');
  const menu = o => { nav.classList.toggle('open', o); mb.setAttribute('aria-expanded', o); };
  mb.onclick = () => menu(!nav.classList.contains('open'));
  $$('#topnav a').forEach(a => a.addEventListener('click', () => menu(false)));
  if (!document.fullscreenEnabled) $('#full').hidden = true;
  // обзор в туре: перетаскивание
  let drag = null;
  canvas.addEventListener('pointerdown', e => { if (state.mode === 'tour' && !flyS) { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); } });
  canvas.addEventListener('pointermove', e => { if (!drag) return; tourView.dy = Math.max(-1.1, Math.min(1.1, tourView.dy + (e.clientX - drag.x) * .0035)); tourView.dp = Math.max(-.6, Math.min(.6, tourView.dp + (e.clientY - drag.y) * .0035)); drag = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('wheel', e => { if (state.mode === 'tour') { e.preventDefault(); camera.fov = Math.max(34, Math.min(75, camera.fov + e.deltaY * .02)); camera.updateProjectionMatrix(); } }, { passive: false });
  // чертежи
  const tabs = $('#sheetTabs'); SHEETS.forEach(s => { const b = document.createElement('button'); b.textContent = s.label; b.dataset.s = s.id; b.onclick = () => { state.sheet = s.id; drawSheet(); }; tabs.appendChild(b); });
  $('#sheetDl').onclick = () => { const svg = renderSheet(state.sheet, state.variant); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['<?xml version="1.0" encoding="UTF-8"?>' + svg], { type: 'image/svg+xml' })); a.download = `dofamin-${state.sheet}-${state.variant}.svg`; a.click(); };
  $('#sheetPrint').onclick = () => { document.body.classList.add('printing'); window.print(); setTimeout(() => document.body.classList.remove('printing'), 500); };
  $('#sheetBox').onclick = () => { $('#zoomBody').innerHTML = renderSheet(state.sheet, state.variant); $('#zoom').showModal(); };
  $('#zoomClose').onclick = () => $('#zoom').close();
}
function drawSheet() {
  const box = $('#sheetBox'); if (!box) return;
  box.innerHTML = renderSheet(state.sheet, state.variant);
  $$('#sheetTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === state.sheet));
}

/* ---------------------------------------------------------------- цикл */
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); composer.setPixelRatio(DPR); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  bloom.resolution.set(w / 2, h / 2);
}
new ResizeObserver(resize).observe(stage);
let visible = true; new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0 }).observe(stage);

const clock = new THREE.Clock(), vp = new THREE.Vector3();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), .05);
  if (!visible && !Q.has('shot')) return;
  // стойка
  deskG.position.x += (deskTarget - deskG.position.x) * Math.min(1, dt * 5);
  if (Math.abs(todTarget - tod) > .002) { tod += Math.sign(todTarget - tod) * Math.min(Math.abs(todTarget - tod), dt * 1.4); applyTime(); } else if (tod !== todTarget) { tod = todTarget; applyTime(); }
  // полёт камеры
  if (flyS) {
    flyS.t += dt / flyS.dur; const e = ease(Math.min(flyS.t, 1));
    camera.position.lerpVectors(flyS.p0, flyS.p1, e); camera.quaternion.slerpQuaternions(flyS.q0, flyS.q1, e);
    camera.fov = lerp(flyS.f0, flyS.f1, e); camera.updateProjectionMatrix();
    if (flyS.t >= 1) { const d = flyS.done; flyS = null; d && d(); }
  } else if (state.mode === 'tour') {
    camera.rotation.order = 'YXZ'; camera.rotation.set(tourView.pitch + tourView.dp, tourView.yaw + tourView.dy, 0);
  } else controls.update();
  // «кукольный дом»: скрываем стену, за которой находится камера
  if (state.mode === 'orbit' || state.mode === 'blue') {
    const c = camera.position;
    sides.front.visible = !(c.z > BOUNDS.z1 + .05); sides.back.visible = !(c.z < BOUNDS.z0 - .05);
    sides.left.visible = !(c.x < BOUNDS.x0 - .05); sides.right.visible = !(c.x > BOUNDS.x1 + .05);
  }
  // подписи
  const w = stage.clientWidth, h = stage.clientHeight;
  labels.forEach(l => {
    vp.copy(l.p).project(camera); const on = vp.z < 1 && Math.abs(vp.x) < 1.05 && Math.abs(vp.y) < 1.05;
    l.e.style.display = on ? '' : 'none'; if (on) l.e.style.transform = `translate(${((vp.x * .5 + .5) * w).toFixed(1)}px,${((-vp.y * .5 + .5) * h).toFixed(1)}px) translate(-50%,-50%)`;
  });
  composer.render();
}

/* ---------------------------------------------------------------- старт */
buildUI();
applyVariant(state.variant, true); applyTone(state.tone); applyMat(state.mat); applyWaves(); setSign(); applyTime();
setBlind(0, 0); setBlind(1, 0); setCut(state.cut);
resize();
const startMode = Q.get('m') || 'orbit';
state.step = parseInt(Q.get('p') || '0', 10) || 0;
if (Q.has('b0')) { setBlind(0, +Q.get('b0')); $('#blind0').value = +Q.get('b0') * 100; }
if (Q.has('cut')) { setCut(+Q.get('cut')); $('#cut').value = Q.get('cut'); }
if (startMode === 'orbit' && !Q.has('shot')) {
  // вступительный облёт камеры
  camera.position.set(-9, 13, 19); camera.lookAt(-.55, .9, 0); setMode('orbit', { dur: 2.6 });
} else setMode(startMode, { instant: true });
if (touchUI && !Q.has('shot') && !localStorage.getItem('dm-hint')) {
  const h = $('#hint'); h.hidden = false; localStorage.setItem('dm-hint', '1');
  const hide = () => { h.classList.add('out'); setTimeout(() => { h.hidden = true; }, 500); };
  setTimeout(hide, 4200); canvas.addEventListener('pointerdown', hide, { once: true });
}
if (Q.has('panel')) $('#panelToggle').click();
if (Q.has('zoom')) $('#sheetBox').click();
// самопроверка для тестов: ?probe=1 — все видимые кнопки должны принимать касание
if (Q.has('probe')) setTimeout(() => {
  const bad = [];
  $$('button, a').forEach(b => {
    const r = b.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(b).visibility === 'hidden') return;
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return;
    const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    const hit = document.elementFromPoint(x, y);
    if (!hit || !(b === hit || b.contains(hit))) bad.push((b.id || b.textContent.trim().slice(0, 18) || b.getAttribute('aria-label')) + ' -> ' + (hit ? (hit.id || hit.className || hit.tagName) : 'null'));
    if (touchUI && (r.width < 30 || r.height < 30) && !b.closest('#tourDots')) bad.push('small: ' + (b.id || b.textContent.trim().slice(0, 18)) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  });
  const res = { w: innerWidth, h: innerHeight, scroll: document.documentElement.scrollHeight, touch: canvas.style.touchAction, bad };
  document.body.setAttribute('data-probe', JSON.stringify(res));
}, 2500);
frame();
$('#loader').classList.add('done');
window.__app = { state, camera, setMode, renderer, scene };

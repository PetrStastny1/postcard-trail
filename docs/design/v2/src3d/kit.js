import * as THREE from 'three';
import { toCreasedNormals, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE };
export const PX = 2; // output px per css px
const SS = 2;        // supersampling
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setClearColor(0, 0);
export { renderer };
// Environment described as softboxes: {p:[x,y,z], s:[w,h], c:'#hex', i:intensity}
export function makeEnv(sky, ground, boxes) {
  const s = new THREE.Scene();
  const g = new THREE.SphereGeometry(50, 64, 32);
  const col = new Float32Array(g.attributes.position.count * 3), a = new THREE.Color(sky), b = new THREE.Color(ground);
  for (let i = 0; i < g.attributes.position.count; i++) { const t = g.attributes.position.getY(i) / 50 * .5 + .5; const c = b.clone().lerp(a, t); col.set([c.r, c.g, c.b], i * 3) }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  for (const q of boxes) { const m = new THREE.Mesh(new THREE.PlaneGeometry(...q.s), new THREE.MeshBasicMaterial({ color: new THREE.Color(q.c).multiplyScalar(q.i), side: 2 })); m.position.set(...q.p); m.lookAt(0, 0, 0); s.add(m) }
  const pm = new THREE.PMREMGenerator(renderer); const t = pm.fromScene(s, .015).texture; pm.dispose(); return t;
}
function corner(kind, n) { return kind === 'round' ? n : 1 }
// Outline of a (w,h) rect inset by d. kind: round | chamfer | notch(concave)
function ring(w, h, r, d, kind, n = 14) {
  const W = w / 2 - d, H = h / 2 - d, out = [];
  let rr = kind === 'chamfer' ? Math.max(r - d * .586, .01) : kind === 'notch' ? r + d : Math.max(r - d, .01);
  rr = Math.min(rr, W, H);
  const q = [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]];
  for (const [sx, sy, k] of q) {
    if (kind === 'chamfer') { const A = [sx * W, sy * (H - rr)], B = [sx * (W - rr), sy * H]; (k % 2 === 0) ? out.push(A, B) : out.push(B, A) }
    else if (kind === 'notch') { // concave quarter circle with centre in the outer corner
      const ox = sx * w / 2, oy = sy * h / 2; const a0 = [-Math.PI / 2, Math.PI, Math.PI / 2, 0][k];
      // centre (ox,oy); sweep inside
      const lim = Math.asin(Math.min(1, d / rr));
      for (let i = 0; i <= n; i++) { const t = i / n; const a = a0 - lim - t * (Math.PI / 2 - 2 * lim); out.push([ox + Math.cos(a) * rr, oy + Math.sin(a) * rr]) }
    } else { for (let i = 0; i <= n; i++) { const a = k * Math.PI / 2 + i / n * Math.PI / 2; out.push([sx * (W - rr) + Math.cos(a) * rr, sy * (H - rr) + Math.sin(a) * rr]) } }
  }
  return out;
}
// profile: [[inset, z], ...] from outside in
export function sweep(w, h, r, kind, profile, mat, crease = .55) {
  const rings = profile.map(([d, z]) => ring(w, h, r, d, kind).map(p => [p[0], p[1], z]));
  const pos = [], N = rings[0].length;
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) {
    const a = rings[j][i], b = rings[j][(i + 1) % N], c = rings[j + 1][(i + 1) % N], d = rings[j + 1][i];
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g = toCreasedNormals(g, crease); return new THREE.Mesh(g, mat);
}
export function cap(w, h, r, kind, d, z, mat) {
  const p = ring(w, h, r, d, kind), s = new THREE.Shape(p.map(q => new THREE.Vector2(q[0], q[1])));
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat); m.position.z = z; return m;
}
// smooth arc profile helper: bead from inset a to b rising to height top
export function bead(a, b, z0, top, n = 10) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n; o.push([a + (b - a) * (.5 - .5 * Math.cos(Math.PI * t)), z0 + (top - z0) * Math.sin(Math.PI * t)]) } return o }
export function ramp(a, b, z0, z1, n = 8) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n; o.push([a + (b - a) * t, z0 + (z1 - z0) * Math.sin(Math.PI / 2 * t)]) } return o }
export const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, side: 2, ...o });
// Ortho top-down bake; w,h in css px; pad keeps soft edges
export function bake(objs, w, h, { env, lights = [], px = PX, exposure = 1, tilt = 0 } = {}) {
  const s = new THREE.Scene(); s.environment = env; s.add(...objs, ...lights);
  const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, .1, 2000); cam.position.z = 600;
  renderer.toneMappingExposure = exposure; renderer.setPixelRatio(1); renderer.setSize(w * px * SS, h * px * SS, false); renderer.render(s, cam);
  return down(renderer.domElement, w * px, h * px);
}
export function down(src, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); return c }
export const out = {};
export function save(name, canvas, q = .9) { out[name] = canvas.toDataURL('image/webp', q); const i = new Image(); i.src = out[name]; i.title = name; i.style.cssText = 'margin:8px;max-width:900px'; document.body.append(i) }
export function noise(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), d = x.createImageData(w, h); for (let i = 0; i < w * h; i++) { const v = f(i % w, i / w | 0); d.data.set([v, v, v, 255], i * 4) } x.putImageData(d, 0, 0); return c }
let seed = 7; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function tex(c, o = {}) { const t = new THREE.CanvasTexture(c); t.colorSpace = o.data ? '' : THREE.SRGBColorSpace; t.anisotropy = 8; Object.assign(t, o.set || {}); return t }

import { THREE, makeEnv, sweep, cap, bead, ramp, mat, bake, save, out, renderer, down, tex, rnd } from './kit.js';
// Night room: cool sky, warm lamp top-left
const env = makeEnv('#2a3c66', '#141a2c', [
  { p: [-14, 26, 22], s: [26, 8], c: '#ffdca8', i: 14 }, { p: [10, 30, 10], s: [50, 5], c: '#fff0d8', i: 8 },
  { p: [26, -4, 14], s: [6, 30], c: '#4f7fe0', i: 5 }, { p: [-28, 2, 12], s: [6, 26], c: '#ffbf70', i: 4 },
  { p: [0, -26, 16], s: [40, 5], c: '#3a5cb0', i: 3 }, { p: [4, 8, 40], s: [16, 12], c: '#ffe8c4', i: 2.6 },
]);
const gold = mat('#dcab52', { metalness: 1, roughness: .3 });
const goldDark = mat('#8a6022', { metalness: 1, roughness: .42 });
const lac = (c, r = .32) => mat(c, { metalness: .0, roughness: r, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: .55 });
const O = { env, exposure: 1.05 };
// 1) picture frame, 34 css px wide, chamfer corners
{ const s = 260, w = s - 4;
  const p1 = [[0, 0], [0, 6], ...ramp(0, 3, 6, 12), ...bead(3, 8, 12, 15.5), [8.5, 10]];
  const p2 = [[8.5, 10], ...ramp(8.5, 12, 10, 8), ...ramp(12, 24, 8, 7.2)];
  const p3 = [[24, 7.2], ...bead(24, 28, 7.2, 11), ...ramp(28, 33, 9, 2), [34, -3]];
  const c = bake([sweep(w, w, 22, 'chamfer', p1, gold), sweep(w, w, 22, 'chamfer', p2, lac('#12295a')), sweep(w, w, 22, 'chamfer', p3, gold)], s, s, O);
  const x = c.getContext('2d'); save('a-frame', c, .93) }
function plate(name, r, g, colour, dome, o = {}) {
  const s = 120, w = s - 2; const P = [[0, 0], [0, 2], ...ramp(0, g * .5, 2, 5), ...ramp(g * .5, g, 5, 3.2).reverse().map((q, i, a) => a[a.length - 1 - i])];
  const D = [[g, 2.2], ...ramp(g, g + dome, 1.4, 1.4 + dome * .34, 14)];
  const m = o.mat || lac(colour);
  save(name, bake([sweep(w, w, r, 'chamfer', P, o.edge || gold), sweep(w, w, r, 'chamfer', D, m), cap(w, w, r, 'chamfer', g + dome, 1.4 + dome * .34, m)], s, s, O)) }
plate('a-plate', 14, 4, '#0a2a6a', 5);
plate('a-btn', 12, 3, '#1f55b4', 10);
plate('a-btn2', 12, 2.4, '#163a7c', 8);
plate('a-gold', 12, 3, '#d9a648', 14, { mat: mat('#f6c65c', { metalness: .7, roughness: .42, envMapIntensity: 1.6 }), edge: goldDark });
// medallions
function lathe(pts, m) { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 128); g.rotateX(Math.PI / 2); return new THREE.Mesh(g, m) }
function medal(name, size, inner, rim = .12, m2) { const R = size / 2 - 1;
  const q = [], a = R, b = R * (1 - rim); for (let i = 0; i <= 16; i++) { const t = i / 16; q.push([a + (b - a) * (.5 - .5 * Math.cos(Math.PI * t)), R * .13 * Math.sin(Math.PI * t)]) }
  const d = []; for (let i = 0; i <= 12; i++) { const t = i / 12; d.push([b * (1 - t), R * .02 + R * .07 * Math.sin(Math.PI / 2 * Math.min(1, t * 2.2))]) }
  save(name, bake([lathe(q, m2 || gold), lathe(d, inner)], size, size, { ...O, px: 3 })) }
medal('a-medal', 64, lac('#16305f'));
medal('a-medal-gold', 64, mat('#dba94e', { metalness: 1, roughness: .34 }), .12, goldDark);
medal('a-ok', 48, lac('#1d7a4c'));
medal('a-no', 48, lac('#a8322f'));
// star
const sl = new THREE.DirectionalLight('#ffe9c0', 2.6); sl.position.set(-200, 300, 260);
function star(name, m, me) { const s = new THREE.Shape(), R = 50, r = 22; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k) } s.closePath();
  // faceted star: apex at centre
  const pos = [], P = [...Array(10)].map((_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r : R; return [Math.cos(a) * k, Math.sin(a) * k] });
  const rim = P.map(p => [p[0], p[1], 0]), inn = P.map(p => [p[0] * .86, p[1] * .86, 4]), in2 = P.map(p => [p[0] * .78, p[1] * .78, 2]);
  const quad = (A, B) => { for (let i = 0; i < 10; i++) { const a = A[i], b = A[(i + 1) % 10], c = B[(i + 1) % 10], d = B[i]; pos.push(...a, ...b, ...c, ...a, ...c, ...d) } };
  quad(rim, inn); quad(inn, in2);
  const g1 = new THREE.BufferGeometry(); g1.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g1.computeVertexNormals();
  const p2 = []; for (let i = 0; i < 10; i++) p2.push(...in2[i], ...in2[(i + 1) % 10], 0, 0, 15); const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); g2.computeVertexNormals();
  save(name, bake([new THREE.Mesh(g1, me), new THREE.Mesh(g2, m)], 104, 104, { ...O, px: 3, lights: [sl, new THREE.HemisphereLight('#fff0d0', '#b07830', 1.1)] })) }
star('a-star', mat('#ffc550', { metalness: .75, roughness: .38, envMapIntensity: 1.7 }), mat('#ffd98a', { metalness: 1, roughness: .28, envMapIntensity: 1.5 }));
star('a-star0', lac('#1b3870'), mat('#8593b3', { metalness: 1, roughness: .4 }));
{ const m = mat('#f0bd52', { metalness: .9, roughness: .36, envMapIntensity: 1.3 }), R = 31, q = [], d = [];
  for (let i = 0; i <= 16; i++) { const k = i / 16; q.push([R - 4.5 * (.5 - .5 * Math.cos(Math.PI * k)), 4.5 * Math.sin(Math.PI * k)]) }
  d.push([26.5, 1], [0, 1]);
  const pos = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, L = i % 2 ? 11 : 21, P = [Math.sin(a) * L, Math.cos(a) * L, 1]; for (const sg of [-1, 1]) { const b = a + sg * Math.PI / 8, Q = [Math.sin(b) * 7.5, Math.cos(b) * 7.5, 1.5]; pos.push(...P, ...Q, 0, 0, 7) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  save('a-coin', bake([lathe(q, mat('#d89a34', { metalness: 1, roughness: .3, envMapIntensity: 1.3 })), lathe(d, m), new THREE.Mesh(g, mat('#ffd98c', { metalness: .8, roughness: .35, flatShading: true }))], 64, 64, { ...O, px: 3, lights: [sl.clone()] })) }
// compass: static body, needle separately
{ const S = 220, R = 108;
  const q = []; const pr = [[108, 0], [108, 6], [105, 13], [100, 17], [95, 16], [92, 12], [90, 11], [88, 13], [85, 13], [83, 9], [82, 3]]; 
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const x = cv.getContext('2d'); x.translate(512, 512);
  const gr = x.createRadialGradient(0, -120, 60, 0, 0, 512); gr.addColorStop(0, '#1d3f7d'); gr.addColorStop(1, '#071228'); x.fillStyle = gr; x.fillRect(-512, -512, 1024, 1024);
  x.strokeStyle = x.fillStyle = '#e5bd6c'; for (let i = 0; i < 120; i++) { x.save(); x.rotate(i * Math.PI / 60); x.lineWidth = i % 10 ? 2.5 : 6; x.globalAlpha = i % 5 ? .55 : 1; x.beginPath(); x.moveTo(0, -490); x.lineTo(0, i % 10 ? (i % 5 ? -470 : -456) : -446); x.stroke(); x.restore() }
  x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 436, 0, 7); x.stroke();
  for (const [n, len, wd, al] of [[4, 300, 50, .55], [4, 425, 66, 1]]) for (let i = 0; i < n; i++) { x.save(); x.globalAlpha = al; x.rotate(i * Math.PI / 2 + (len < 400 ? Math.PI / 4 : 0)); x.fillStyle = '#f0cf86'; x.beginPath(); x.moveTo(0, -len); x.lineTo(wd, -wd); x.lineTo(0, 0); x.fill(); x.fillStyle = '#8a6426'; x.beginPath(); x.moveTo(0, -len); x.lineTo(-wd, -wd); x.lineTo(0, 0); x.fill(); x.restore() }
  const dial = new THREE.Mesh(new THREE.CircleGeometry(83, 96), new THREE.MeshPhysicalMaterial({ map: tex(cv), roughness: .5, clearcoat: .6, envMapIntensity: .7 }));
  dial.position.z = 2;
  const hub = lathe([[52, 2], [52, 6], [50, 9], [48, 9.5], [46.5, 7], [45, 6.4]], gold), hubIn = lathe([[45, 6], [20, 6.4], [0, 6.5]], lac('#081630', .5));
  const key = new THREE.DirectionalLight('#ffe9c8', 2.2); key.position.set(-200, 320, 300);
  save('a-compass', bake([lathe(pr, gold), dial, hub, hubIn], S, S, { ...O, px: 3, lights: [key] }), .93);
  const half = (y0, y1, xw, m, m2) => [[xw, m], [-xw, m2]].map(([q, mm]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, y1, 10, q, y0, 10, 0, y0, 15, 0, y0, 15, q, y0, 10, 0, 0, 12], 3)); g.computeVertexNormals(); return new THREE.Mesh(g, mm) });
  const M = (c, me = .25) => mat(c, { roughness: .3, metalness: me, envMapIntensity: 1.2 });
  save('a-needle', bake([...half(50, 86, 11, M('#c22a1c'), M('#ff5a40')), ...half(-50, -74, 8, M('#8f9cb8', .7), M('#dfe6f5', .7))], S, S, { ...O, px: 3, lights: [key.clone()] }));
}
// full brass frame, and white lacquer frame (shop cosmetics)
for (const [n, m] of [['a-frame-brass', mat('#e0b05a', { metalness: 1, roughness: .33 })], ['a-frame-white', lac('#e9e4d8')]]) { const s = 260, w = s - 4;
  const c = bake([sweep(w, w, 22, 'chamfer', [[0, 0], [0, 6], ...ramp(0, 3, 6, 12), ...bead(3, 8, 12, 15.5), [8.5, 10]], gold), sweep(w, w, 22, 'chamfer', [[8.5, 10], ...bead(8.5, 16, 8, 12), ...bead(16, 24, 7, 10)], m), sweep(w, w, 22, 'chamfer', [[24, 7.2], ...bead(24, 28, 7.2, 11), ...ramp(28, 33, 9, 2), [34, -3]], gold)], s, s, O);
  save(n, c, .93) }
window.__out = out; window.__done = true;

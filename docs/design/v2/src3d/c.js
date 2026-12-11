import { renderer, THREE, makeEnv, sweep, cap, bead, ramp, mat, bake, save, out, tex, rnd } from './kit.js';
const env = makeEnv('#6f86a0', '#33291f', [
  { p: [-18, 28, 16], s: [30, 8], c: '#fff6e2', i: 7 }, { p: [22, 16, 16], s: [8, 24], c: '#e6f2ff', i: 4 }, { p: [0, -26, 14], s: [40, 5], c: '#b98852', i: 1.6 }, 
]);
const al = new THREE.AmbientLight('#fff8ec', 1.35), dl = new THREE.DirectionalLight('#fff4e0', 1.25); dl.position.set(-150, 260, 420);
renderer.toneMapping = THREE.NoToneMapping;
const O = { env, exposure: 1.02, get lights() { return [al.clone(), dl.clone()] } };
const brass = mat('#cf9f4e', { metalness: 1, roughness: .28 }), wood = mat('#5f2c12', { roughness: .32, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: .7 }), rubber = mat('#15130f', { roughness: .7, envMapIntensity: .4 });
const en = (c, r = .2) => mat(c, { roughness: r, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: .35 });
// coach window: mahogany, brass bead, rubber gasket. 30 css px
function frame(n, m, b = brass) { const s = 260, w = s - 4, r = 44; save(n, bake([sweep(w, w, r, 'round', [[0, 0], [0, 5], ...bead(0, 18, 5, 12, 14)], m), sweep(w, w, r, 'round', [[18, 4], ...bead(18, 24, 5, 10)], b), sweep(w, w, r, 'round', [[24, 5], ...ramp(24, 30, 6, 1), [30, -2]], rubber)], s, s, O), .93) }
frame('c-frame', wood); frame('c-frame-brass', mat('#d8a954', { metalness: 1, roughness: .34 })); frame('c-frame-white', en('#f2ede0'));
// enamel plates: steel edge, coloured enamel with a fired contrast line
function plate(n, r, field, line, dome, h, o = {}) { const s = 140, w = s - 2, m = en(field, o.r), l = en(line), e = o.edge || mat('#8f8a80', { metalness: 1, roughness: .35 }); const k = o.lineAt ?? 5, lw = o.lw ?? 2.2, z = d => 2 + h * Math.sin(Math.PI / 2 * Math.min(1, Math.max(0, d - 1.4) / dome));
  const seg = (a, b) => { const q = []; for (let i = 0; i <= 10; i++) { const d = a + (b - a) * i / 10; q.push([d, z(d)]) } return q };
  save(n, bake([sweep(w, w, r, 'round', [[0, 0], [0, 1.5], ...ramp(0, 1.4, 1.5, 2)], e), sweep(w, w, r, 'round', seg(1.4, k), m, 1.2), sweep(w, w, r, 'round', seg(k, k + lw), l, 1.2), sweep(w, w, r, 'round', seg(k + lw, dome + 8), m, 1.2), cap(w, w, r, 'round', dome + 8, z(dome + 8), m)], s, s, O)) }
plate('c-blue', 14, '#123f94', '#f6f0e0', 14, 4.5);
plate('c-cream', 14, '#f7e9c8', '#17305e', 12, 3);
plate('c-green', 14, '#0e3d31', '#c9a55a', 12, 2.6);
plate('c-btn', 14, '#145244', '#d8b870', 13, 4);
plate('c-cta', 16, '#eeb03a', '#17305e', 14, 5);
plate('c-tile', 12, '#faf0d8', '#c9b382', 10, 2.6, { lw: 1.4 });
function lathe(pts, m) { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 128); g.rotateX(Math.PI / 2); return new THREE.Mesh(g, m) }
function disc(n, size, c, ring = '#f4efe2', px = 3) { const R = size / 2 - 1; const z = r => R * .2 * (1 - (r / R) ** 2) + 1; const seg = (a, b) => [...Array(13)].map((_, i) => { const r = R * (a + (b - a) * i / 12); return [r, z(r)] });
  save(n, bake([lathe([[R, 0], ...seg(1, .86)], en(ring)), lathe(seg(.86, 0), en(c))], size, size, { ...O, px })) }
disc('c-ok', 48, '#157a48'); disc('c-no', 48, '#b8321f'); disc('c-cur', 60, '#f2ae22', '#17305e'); disc('c-rb', 60, '#0f4034', '#d7b264'); disc('c-key', 60, '#f4efe2', '#f4efe2'); disc('c-mk', 64, '#0d3f98');
const sl = new THREE.DirectionalLight('#fff', 1.6); sl.position.set(-200, 300, 260);
function star(n, m, me) { const pos = [], P = [...Array(10)].map((_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? 23 : 50; return [Math.cos(a) * k, Math.sin(a) * k] });
  const A = P.map(p => [...p, 0]), B = P.map(p => [p[0] * .94, p[1] * .94, 6]), C = P.map(p => [p[0] * .86, p[1] * .86, 4]), p2 = [];
  const quad = (A, B) => { for (let i = 0; i < 10; i++) { const a = A[i], b = A[(i + 1) % 10], c = B[(i + 1) % 10], d = B[i]; pos.push(...a, ...b, ...c, ...a, ...c, ...d) } }; quad(A, B); quad(B, C); for (let i = 0; i < 10; i++) p2.push(...C[i], ...C[(i + 1) % 10], 0, 0, 12);
  const G = q => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); return g }; save(n, bake([new THREE.Mesh(G(pos), me), new THREE.Mesh(G(p2), m)], 104, 104, { ...O, px: 3, lights: [sl.clone()] })) }
star('c-star', en('#ffb71f'), mat('#e0a338', { metalness: .6, roughness: .3 })); star('c-star0', en('#dccfb2'), mat('#b5a784', { metalness: .2, roughness: .5 }));
{ const R = 31, q = []; for (let i = 0; i <= 16; i++) { const k = i / 16; q.push([R - 4.5 * (.5 - .5 * Math.cos(Math.PI * k)), 4.5 * Math.sin(Math.PI * k)]) }
  const tor = new THREE.Mesh(new THREE.TorusGeometry(15, 2.2, 16, 80), mat('#ffe2a4', { metalness: 1, roughness: .3 })); tor.position.z = 1.5; const bar = new THREE.Mesh(new THREE.CapsuleGeometry(2.4, 13, 8, 16), tor.material); bar.position.z = 1.5;
  save('c-coin', bake([lathe(q, mat('#eaa935', { metalness: .6, roughness: .3 })), lathe([[26.5, 1], [0, 1]], mat('#f0b445', { metalness: .35, roughness: .4 })), tor, bar], 64, 64, { ...O, px: 3, lights: [sl.clone()] })) }
// station clock
{ const S = 200, cv = document.createElement('canvas'); cv.width = cv.height = 1024; const x = cv.getContext('2d'); x.translate(512, 512); x.fillStyle = '#faf5e8'; x.fillRect(-512, -512, 1024, 1024); x.fillStyle = '#14264a'; for (let i = 0; i < 60; i++) { x.save(); x.rotate(i * Math.PI / 30); const b = i % 5 === 0; x.fillRect(b ? -9 : -3.5, -488, b ? 18 : 7, b ? 74 : 34); x.restore() }
  const dial = new THREE.Mesh(new THREE.CircleGeometry(82, 96), new THREE.MeshPhysicalMaterial({ map: tex(cv), roughness: .6, envMapIntensity: .2 })); dial.position.z = 2;
  const key = new THREE.DirectionalLight('#fff', 1.9); key.position.set(-120, 260, 400);
  save('c-clock', bake([lathe([[98, 0], [98, 5], [95, 11], [91, 13], [87, 12], [85, 9], [84, 4]], en('#17305e')), lathe([[84.5, 8], [83, 10], [81, 9], [79.5, 3]], brass), dial], S, S, { ...O, px: 3, lights: [key] }), .93);
  const h = new THREE.Shape([[-3.4, 40], [3.4, 40], [1.6, 78], [-1.6, 78]].map(p => new THREE.Vector2(...p))); const hm = new THREE.Mesh(new THREE.ExtrudeGeometry(h, { depth: 2, bevelEnabled: true, bevelSize: .5, bevelThickness: .8 }), en('#c8341f')); hm.position.z = 8;
  save('c-hand', bake([hm], S, S, { ...O, px: 3, lights: [key.clone()] })) }
// slotted brass screw
{ const g = new THREE.BoxGeometry(17, 2.4, 2); const sl0 = new THREE.Mesh(g, mat('#3a2708', { roughness: .8 })); sl0.position.z = 4.2; sl0.rotation.z = .5; save('c-screw', bake([lathe([[10, 0], [9.5, 1.6], [7, 3.4], [3, 4.4], [0, 4.6]], brass), sl0], 22, 22, { ...O, px: 3 })) }
window.__out = out; window.__done = true;

import { THREE, makeEnv, sweep, cap, bead, ramp, mat, bake, save, out, tex, rnd } from './kit.js';
const env = makeEnv('#5d6680', '#14151c', [
  { p: [0, 30, 14], s: [60, 5], c: '#ffffff', i: 9 }, { p: [-26, 10, 16], s: [5, 30], c: '#ffb27a', i: 6 }, { p: [26, 10, 16], s: [5, 30], c: '#a9b8ff', i: 4 },
  { p: [0, -28, 12], s: [50, 4], c: '#ff9a66', i: 2.4 }, { p: [0, 10, 40], s: [26, 14], c: '#ffffff', i: 1.1 },
]);
const O = { env, exposure: 1.05 };
const alu = mat('#c9ced8', { metalness: 1, roughness: .3 }), dark = mat('#3a3f4a', { metalness: 1, roughness: .38 });
const black = (c = '#15171d', r = .5) => mat(c, { roughness: r, metalness: .1, clearcoat: .5, clearcoatRoughness: .3, envMapIntensity: .6 });
const rr = 'round';
// aluminium window frame, 14 css px
function frame(n, m) { const s = 160, w = s - 4; save(n, bake([sweep(w, w, 12, rr, [[0, 0], [0, 5], ...ramp(0, 2, 5, 8), [9, 8], ...ramp(9, 11, 8, 6)], m), sweep(w, w, 12, rr, [[11, 6], [11, 1], [13.5, -2]], mat('#0c0d11', { roughness: .6 }))], s, s, O), .93) }
frame('b-frame', alu); frame('b-frame-brass', mat('#e0b25e', { metalness: 1, roughness: .28 })); frame('b-frame-white', mat('#f2f3f5', { roughness: .35, clearcoat: 1 }));
function plate(n, r, g, m, dome, h, edge = dark) { const s = 120, w = s - 2; save(n, bake([sweep(w, w, r, rr, [[0, 0], [0, 3], ...ramp(0, g * .5, 3, 5), [g, 4.6], [g + .6, 3]], edge), sweep(w, w, r, rr, [[g + .6, 3], ...ramp(g + .6, g + dome, 3, 3 + h, 12)], m), cap(w, w, r, rr, g + dome, 3 + h, m)], s, s, O)) }
plate('b-panel', 14, 4, black('#1a1d25', .55), 3, 1);
{ const s = 140, w = s - 2; save('b-board', bake([sweep(w, w, 16, rr, [[0, 0], [0, 4], ...ramp(0, 2.5, 4, 8), [6, 8], ...ramp(6, 8, 8, 5)], alu), sweep(w, w, 16, rr, [[8, 5], [8, 1], [12, 0]], mat('#0c0d11', { roughness: .6 })), cap(w, w, 16, rr, 11.5, 0, black('#14161c', .6))], s, s, O), .93) }
plate('b-row', 8, 1.6, black('#23262f', .6), 4, 1.6, mat('#555b68', { metalness: 1, roughness: .35 }));
plate('b-btn', 12, 2.5, black('#3a404d', .4), 8, 4, alu);
plate('b-cta', 12, 2.5, mat('#ffb81c', { roughness: .4, clearcoat: .8, emissive: '#ff9d00', emissiveIntensity: .28 }), 8, 3.5, mat('#ffd98a', { metalness: .8, roughness: .3 }));
plate('b-key', 8, 1.6, mat('#ffb81c', { roughness: .45, clearcoat: .6, emissive: '#ff9d00', emissiveIntensity: .3 }), 4, 2, dark);
plate('b-flap', 7, 1.2, black('#39404e', .6), 5, 2, mat('#8a92a2', { metalness: 1, roughness: .4 }));
function lathe(pts, m) { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 128); g.rotateX(Math.PI / 2); return new THREE.Mesh(g, m) }
function lamp(n, size, c, e, ei) { const R = size / 2 - 1; const q = []; for (let i = 0; i <= 14; i++) { const t = i / 14; q.push([R - R * .16 * (.5 - .5 * Math.cos(Math.PI * t)), R * .16 * Math.sin(Math.PI * t)]) }
  const d = [], b = R * .84; for (let i = 0; i <= 14; i++) { const t = i / 14; d.push([b * (1 - t), R * .03 + R * .16 * Math.sin(Math.PI / 2 * Math.min(1, t * 1.7))]) }
  save(n, bake([lathe(q, alu), lathe(d, mat(c, { roughness: .25, clearcoat: 1, emissive: e, emissiveIntensity: ei }))], size, size, { ...O, px: 3 })) }
lamp('b-ok', 48, '#0f7a4b', '#0aa862', .35); lamp('b-no', 48, '#b3261e', '#e0342b', .3); lamp('b-cur', 60, '#ffb81c', '#ff9d00', .35); lamp('b-rb', 60, '#2a2e38', '#000', 0); lamp('b-mk', 64, '#eef1f6', '#fff', .05);
const sl = new THREE.DirectionalLight('#fff', 2); sl.position.set(-200, 300, 260);
function star(n, m, me) { const pos = [], P = [...Array(10)].map((_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? 23 : 50; return [Math.cos(a) * k, Math.sin(a) * k] });
  const A = P.map(p => [...p, 0]), B = P.map(p => [p[0] * .95, p[1] * .95, 5]), C = P.map(p => [p[0] * .88, p[1] * .88, 4]), p2 = [];
  const quad = (A, B) => { for (let i = 0; i < 10; i++) { const a = A[i], b = A[(i + 1) % 10], c = B[(i + 1) % 10], d = B[i]; pos.push(...a, ...b, ...c, ...a, ...c, ...d) } }; quad(A, B); quad(B, C);
  for (let i = 0; i < 10; i++) p2.push(...C[i], ...C[(i + 1) % 10], 0, 0, 15);
  const G = q => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); return g };
  save(n, bake([new THREE.Mesh(G(pos), me), new THREE.Mesh(G(p2), m)], 104, 104, { ...O, px: 3, lights: [sl.clone()] })) }
star('b-star', mat('#ffae10', { roughness: .3, clearcoat: 1, emissive: '#ff8c00', emissiveIntensity: .3 }), alu);
star('b-star0', black('#2b2f3a'), dark);
{ const R = 31, q = []; for (let i = 0; i <= 16; i++) { const k = i / 16; q.push([R - 4.5 * (.5 - .5 * Math.cos(Math.PI * k)), 4.5 * Math.sin(Math.PI * k)]) }
  const T = new THREE.TorusGeometry(15, 2.2, 16, 80); const tor = new THREE.Mesh(T, mat('#ffe0a0', { metalness: 1, roughness: .3 })); tor.position.z = 1.5; const bar = new THREE.Mesh(new THREE.CapsuleGeometry(2.4, 13, 8, 16), mat('#ffe0a0', { metalness: 1, roughness: .3 })); bar.position.z = 1.5;
  save('b-coin', bake([lathe(q, mat('#f0b23a', { metalness: 1, roughness: .28 })), lathe([[26.5, 1], [0, 1]], mat('#f2b33c', { metalness: .9, roughness: .36 })), tor, bar], 64, 64, { ...O, px: 3, lights: [sl.clone()] })) }
window.__out = out; window.__done = true;

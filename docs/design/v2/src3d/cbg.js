import { THREE, makeEnv, sweep, bead, ramp, mat, renderer, save, out, tex, rnd } from './kit.js';
const load = u => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = u });
const far = await load('/public/scenes/REY10.webp'), near = await load('/public/scenes/BRA02.webp');
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const H2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) };
const vn = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, f = t => t * t * (3 - 2 * t), U = f(u), V = f(v); return (H2(a, b) * (1 - U) + H2(a + 1, b) * U) * (1 - V) + (H2(a, b + 1) * (1 - U) + H2(a + 1, b + 1) * U) * V };
const fbm = (x, y) => vn(x, y) * .5 + vn(x * 2, y * 2) * .25 + vn(x * 4, y * 4) * .125 + vn(x * 8, y * 8) * .0625;
function woodTex(w, h, seed, dark, light, horiz) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), d = x.createImageData(w, h); const A = new THREE.Color(dark), B = new THREE.Color(light);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = horiz ? j : i, v = horiz ? i : j; const n = fbm(u * .006 + seed, v * .0016 + seed); const ring = .5 + .5 * Math.sin((u * .035 + n * 34)); const fib = vn(u * .9 + seed, v * .02) * .6 + vn(u * .35, v * .008 + seed) * .4; const pore = vn(u * 1.1, v * .05 + seed) > .86 ? -.16 : 0; const t = Math.min(1, Math.max(0, .18 + ring * .34 + fib * .42 + n * .2 + pore)); const k = (j * w + i) * 4; d.data[k] = (A.r + (B.r - A.r) * t) ** .4545 * 255; d.data[k + 1] = (A.g + (B.g - A.g) * t) ** .4545 * 255; d.data[k + 2] = (A.b + (B.b - A.b) * t) ** .4545 * 255; d.data[k + 3] = 255 } x.putImageData(d, 0, 0); return c }
function landscape(w, h) { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); x.scale(2, 2);
  const tall = h > w, sy = tall ? 205 : 120, sh = 335 - (tall ? 0 : -85), yh = h * .74, k = Math.max(yh / sh, w / 1024), sw = Math.min(1024, w / k), sx = (1024 - sw) * .6;
  x.imageSmoothingQuality = 'high'; x.drawImage(far, sx, sy, sw, sh, 0, 0, w, sh * k);
  // trees by the track from another illustration, smeared by speed
  for (let q = 0; q < 2; q++) { const o = document.createElement('canvas'); o.width = w; o.height = h * .34; const m = o.getContext('2d'); const bw = 200 + q * 120, bh = o.height; for (let i = -1; i < w / bw + 1; i++) { m.save(); m.translate(i * bw, 0); if (i & 1) { m.translate(bw, 0); m.scale(-1, 1) } m.drawImage(near, 690, 285, 334, 100, 0, 0, bw + 1, bh); m.restore() }
    const b = document.createElement('canvas'); b.width = w; b.height = bh; const n = b.getContext('2d'), N = 28, L = 26 + q * 70; for (let i = 0; i < N; i++) { n.globalAlpha = 1 / (i + 1); n.drawImage(o, (i / N - .5) * L, 0); n.drawImage(o, (i / N - .5) * L + (i < N / 2 ? w : -w), 0) }
    // soft top edge
    n.globalAlpha = 1; n.globalCompositeOperation = 'destination-in'; const gg = n.createLinearGradient(0, 0, 0, bh); gg.addColorStop(0, 'rgba(0,0,0,0)'); gg.addColorStop(.28, '#000'); n.fillStyle = gg; n.fillRect(0, 0, w, bh); x.filter = `blur(${1 + q * 2.5}px) brightness(${1 - q * .12})`; x.drawImage(b, -6, h * (.62 + q * .17), w + 12, bh + 20) } x.filter = 'none';
  let g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,244,214,.12)'); g.addColorStop(.5, 'rgba(255,236,190,.2)'); g.addColorStop(1, 'rgba(255,220,150,.04)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  g = x.createLinearGradient(0, 0, w, h); for (const [a, b] of [[0, .3], [.2, .08], [.201, 0], [.46, 0], [.461, .14], [.56, .04], [.561, 0], [1, 0]]) g.addColorStop(a, `rgba(255,255,255,${b})`); x.fillStyle = g; x.fillRect(0, 0, w, h); return c }
function shot(name, W, H, px, wins, seatY, rails) {
  const s = new THREE.Scene(); s.environment = makeEnv('#cfe3f7', '#4a3222', [{ p: [-18, 28, 16], s: [30, 8], c: '#fff3da', i: 8 }, { p: [22, 12, 16], s: [8, 24], c: '#e6f2ff', i: 4 }]); s.environmentIntensity = .55;
  const P = (x, y) => [x - W / 2, H / 2 - y];
  const brass = mat('#cf9f4e', { metalness: 1, roughness: .28 }), glossy = { roughness: .38, clearcoat: .8, clearcoatRoughness: .2, envMapIntensity: .6 };
  const wallT = tex(woodTex(W, H, 3, '#34130a', '#83421c')); const wall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat('#ffffff', { map: wallT, ...glossy })); wall.receiveShadow = true; s.add(wall);
  const add = (m, x, y, z = 0) => { const [a, b] = P(x, y); m.position.set(a, b, z); m.castShadow = m.receiveShadow = true; s.add(m); return m };
  const railT = tex(woodTex(1024, 128, 9, '#2c1307', '#6d3a18', true));
  // rail mouldings
  for (const [y, h] of rails) { add(new THREE.Mesh(new THREE.BoxGeometry(W, h, 10), mat('#ffffff', { map: railT, ...glossy })), W / 2, y, 5); for (const d of [-1, 1]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, W, 16), brass); t.rotation.z = Math.PI / 2; add(t, W / 2, y + d * (h / 2), 11) } }
  for (const q of window.__panels || []) { const [x0, y0, x1, y1] = q; add(sweep(x1 - x0, y1 - y0, 10, 'round', [[0, 0], ...bead(0, 10, 0, 7), [10, -1], ...bead(12, 15, 0, 3)], mat('#6a3214', glossy)), (x0 + x1) / 2, (y0 + y1) / 2) }
  const inner = mat('#4a1f0b', glossy);
  for (const q of wins) { const [x0, y0, x1, y1, curtain] = q, w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; const L = new THREE.Mesh(new THREE.PlaneGeometry(w - 10, h - 10), new THREE.MeshBasicMaterial({ map: tex(landscape(w, h)), toneMapped: false })); add(L, cx, cy, 2); L.castShadow = L.receiveShadow = false;
    const f1 = sweep(w + 44, h + 44, 40, 'round', [[0, 0], [0, 8], ...bead(0, 24, 8, 22, 16)], mat('#ffffff', { map: null, color: '#5b2a11', ...glossy })); add(f1, cx, cy, 0); add(sweep(w + 44, h + 44, 40, 'round', [[24, 8], ...bead(24, 30, 10, 17)], brass), cx, cy); add(sweep(w + 44, h + 44, 40, 'round', [[30, 10], ...ramp(30, 36, 9, 2)], mat('#15130f', { roughness: .8 })), cx, cy);
    if (curtain) for (const sd of [-1, 1]) { const cw = curtain, g = new THREE.PlaneGeometry(cw, h - 20, 120, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / cw + .5, v = p.getY(i) / h + .5; p.setZ(i, 16 + Math.sin(u * 26 + Math.sin(v * 3) * .6) * 7 + Math.sin(u * 11 + 1) * 4) } g.computeVertexNormals(); add(new THREE.Mesh(g, mat('#0c4739', { roughness: .9, sheen: 1, sheenColor: '#3c8f78', sheenRoughness: .6, envMapIntensity: .5 })), sd < 0 ? x0 + cw / 2 + 4 : x1 - cw / 2 - 4, cy) } }
  // wainscot with raised panels and a brass handrail
  { const pw = W > H ? 236 : 122, n = Math.ceil(W / pw); const hh = H - seatY; for (let i = 0; i < n; i++) { const x0 = (W - n * pw) / 2 + i * pw; add(sweep(pw - 14, hh + 30, 6, 'round', [[0, 0], ...bead(0, 7, 0, 6), [7, -2], ...ramp(8, 24, -2, 8)], mat('#7a3c1a', glossy)), x0 + pw / 2, seatY + hh / 2 + 22); const cp = new THREE.Mesh(new THREE.PlaneGeometry(pw - 62, hh), mat('#ffffff', { map: railT, ...glossy })); add(cp, x0 + pw / 2, seatY + hh / 2 + 38, 8) }
    const r = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, W, 32), brass); r.rotation.z = Math.PI / 2; add(r, W / 2, seatY + 2, 34); for (let i = 0; i < n; i++) { const k = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), brass); add(k, (W - n * pw) / 2 + i * pw, seatY + 2, 34) } }
  const key = new THREE.DirectionalLight('#fff0d2', 2.7); key.position.set(-500, 800, 700); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); Object.assign(key.shadow.camera, { left: -900, right: 900, top: 700, bottom: -700, near: 1, far: 3000 }); key.shadow.radius = 6; key.shadow.bias = -.0006; s.add(key, new THREE.HemisphereLight('#fff6e6', '#5a3a22', 1.1));
  const cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 3000); cam.position.z = 1500;
  renderer.setSize(W * px * 1.5, H * px * 1.5, false); renderer.toneMappingExposure = 1; renderer.render(s, cam);
  const c = document.createElement('canvas'); c.width = W * px; c.height = H * px; const x = c.getContext('2d'); x.scale(px, px); x.imageSmoothingQuality = 'high'; x.drawImage(renderer.domElement, 0, 0, W, H);
  // sunlight shafts across the panelling
  x.globalCompositeOperation = 'soft-light'; let g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,236,190,.55)'); g.addColorStop(.5, 'rgba(255,236,190,.1)'); g.addColorStop(1, 'rgba(30,14,4,.5)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  save(name, c, .84) }
window.__panels = [[16, 60, 978, 796]];
shot('c-bg-d', 1440, 900, 1.25, [[1000, 46, 1400, 800, 0]], 838, [[18, 26], [826, 22]]);
window.__panels = [];
shot('c-bg-d2', 1440, 900, 1.25, [[40, 104, 1400, 770, 0]], 838, [[34, 68], [826, 22]]);
shot('c-bg-m', 390, 844, 2, [[-16, 92, 406, 752, 0]], 796, [[28, 60], [788, 14]]);
window.__out = out; window.__done = true;

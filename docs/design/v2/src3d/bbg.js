import { THREE, makeEnv, mat, renderer, save, out, tex, rnd } from './kit.js';
const load = u => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = u });
const skyImg = await load('/public/scenes/REY08.webp');
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
function build(mirror, outside) {
  const g = new THREE.Group(); const B = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = !mirror; o.receiveShadow = !mirror; g.add(o); return o };
  const steel = mat('#d9dce6', { metalness: .3, roughness: .45 }), darkS = mat('#20242f', { metalness: .6, roughness: .4 }), led = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff3de').multiplyScalar(3.2) });
  if (outside) {
  // sky
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.filter = 'saturate(1.15)'; x.drawImage(skyImg, 300, 0, 724, 400, 0, 0, 1024, 512); const gr = x.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, 'rgba(38,48,120,.9)'); gr.addColorStop(.3, 'rgba(84,66,150,.62)'); gr.addColorStop(.6, 'rgba(226,96,120,.4)'); gr.addColorStop(.85, 'rgba(255,160,84,.6)'); gr.addColorStop(1, 'rgba(255,214,140,.7)'); x.filter = 'none'; x.fillStyle = gr; x.fillRect(0, 0, 1024, 512);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(190, 92), new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false, fog: false, side: 2 })); sky.position.set(0, 43, -70); g.add(sky);
  // apron
  const ap = new THREE.Mesh(new THREE.PlaneGeometry(220, 60), mat('#3b3450', { roughness: .7 })); ap.rotation.x = -Math.PI / 2; ap.position.set(0, -1.2, -42); g.add(ap);
  for (let k = 0; k < 3; k++) for (let i = 0; i < 26; i++) { const o = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(['#ffd27a', '#7fb0ff', '#ffffff'][k]).multiplyScalar(4) })); o.position.set(-56 + i * 4.4, -1, -26 - k * 12); g.add(o) }
  // far skyline and control tower, hazy
  for (let i = 0; i < 70; i++) { const h = 1.5 + rnd() * 4.5; const o = new THREE.Mesh(new THREE.BoxGeometry(1.6 + rnd() * 2.2, h, 1), new THREE.MeshBasicMaterial({ color: ['#8a5a86', '#7a4f82', '#9a6488'][i % 3], fog: false })); o.position.set(-75 + i * 2.2, h / 2 - 1.2, -62); g.add(o) }
  { const t = new THREE.MeshBasicMaterial({ color: '#5d3f74', fog: false }); const a = new THREE.Mesh(new THREE.CylinderGeometry(.6, 1, 11, 16), t); a.position.set(window.__tower, 4, -55); const b = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 1.4, 2, 24), t); b.position.set(window.__tower, 10, -55); const c = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, .7, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0').multiplyScalar(1.6), fog: false })); c.position.set(window.__tower, 10.6, -55); g.add(a, b, c) }
  // airliner
  const pl = new THREE.Group(), wm = mat('#b9b4d6', { roughness: .22, clearcoat: 1, metalness: .25 }), acc = mat('#e07a2a', { roughness: .4 });
  const f = new THREE.Mesh(new THREE.CapsuleGeometry(1.6, 18, 16, 48), wm); f.rotation.z = Math.PI / 2; pl.add(f);
  const tail = new THREE.Shape([[0, 0], [3.4, 0], [4.9, 5], [3.3, 5]].map(p => new THREE.Vector2(...p))); const tg = new THREE.Mesh(new THREE.ExtrudeGeometry(tail, { depth: .25, bevelEnabled: true, bevelSize: .06, bevelThickness: .06 }), acc); tg.position.set(6.2, 1, -.1); pl.add(tg);
  const wing = new THREE.Shape([[0, 0], [5, 0], [9.5, 11], [7.6, 11]].map(p => new THREE.Vector2(...p))); const wg = new THREE.Mesh(new THREE.ExtrudeGeometry(wing, { depth: .2, bevelEnabled: false }), mat('#c9cfde')); wg.rotation.x = Math.PI / 2; wg.position.set(-3, -.6, 1); pl.add(wg);
  const hz = new THREE.Shape([[0, 0], [2, 0], [3.6, 4], [2.6, 4]].map(p => new THREE.Vector2(...p))); const hg = new THREE.Mesh(new THREE.ExtrudeGeometry(hz, { depth: .15, bevelEnabled: false }), mat('#c9cfde')); hg.rotation.x = Math.PI / 2; hg.position.set(7.4, .6, .6); pl.add(hg);
  const en = new THREE.Mesh(new THREE.CylinderGeometry(.85, .7, 2.6, 32), mat('#aeb6c8', { metalness: .6, roughness: .3 })); en.rotation.z = Math.PI / 2; en.position.set(-1, -1.6, 4.4); pl.add(en);
  for (let i = 0; i < 26; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(.22, .3, .06), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2a8').multiplyScalar(1.8) })); w.position.set(-8.6 + i * .62, .45, 1.56); pl.add(w) }
  const st = new THREE.Mesh(new THREE.BoxGeometry(20, .28, .05), acc); st.position.set(0, -.25, 1.6); pl.add(st);
  pl.position.set(window.__plane[0], window.__plane[1], window.__plane[2]); pl.rotation.y = window.__plane[3]; g.add(pl);
  return g }
  // glass wall with mullions
  const z = -12; for (let i = -11; i <= 11; i++) B(i % 2 ? .07 : .16, 19, .2, i * 2, 9.5, z, darkS);
  for (const y of [0.1, 4, 8, 12, 16]) B(46, y < 1 ? .5 : .12, .16, 0, y, z, darkS);
  if (mirror) return g;
  // ceiling: plates, beams, light lines into depth
  for (let i = -5; i <= 5; i++) { B(3.2, .2, 34, i * 4, 18.2 + Math.abs(i) * -.16, 4, mat('#3c4054', { roughness: .6 })); B(.16, .06, 34, i * 4 + 2, 18 - Math.abs(i) * .16, 4, led) }
  for (let k = 0; k < 6; k++) B(46, .5, .3, 0, 17.6, -9 + k * 5, steel);
  // Y columns
  for (const sx of [-1, 1]) for (const cz of [-6, 3]) { const X = sx * window.__col; const c1 = new THREE.Mesh(new THREE.CylinderGeometry(.34, .46, 11, 32), steel); c1.position.set(X, 5.5, cz); c1.castShadow = !mirror; g.add(c1); for (const d of [-1, 1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(.16, .3, 8, 24), steel); a.position.set(X + d * 1.9, 14.4, cz); a.rotation.z = -d * .5; a.castShadow = !mirror; g.add(a) } }
  return g;
}
function shot(name, W, H, px, cam, o) {
  window.__plane = o.plane; window.__tower = o.tower; window.__col = o.col; const s = new THREE.Scene(); s.environment = makeEnv('#6d6a9a', '#3a2a3a', [{ p: [0, 24, 4], s: [60, 6], c: '#fff', i: 4 }, { p: [0, 4, -30], s: [60, 12], c: '#ffb27a', i: 4 }]); s.environmentIntensity = .75;
  const up = build(false), dn = build(true); dn.scale.y = -1; s.add(up, dn); const ou = build(false, true), od = build(true, true); od.scale.y = -1; s.add(ou, od);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 34), new THREE.MeshStandardMaterial({ color: '#2a2634', roughness: .4, transparent: true, opacity: .62 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, .001, 5); floor.receiveShadow = true; s.add(floor);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: '#221d2c' })); 
  for (let i = -15; i <= 15; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(.02, .002, 34), new THREE.MeshBasicMaterial({ color: '#15121c' })); l.position.set(i * 2, .006, 5); s.add(l) } for (let i = 0; i < 14; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(60, .002, .02), new THREE.MeshBasicMaterial({ color: '#15121c' })); l.position.set(0, .006, -11 + i * 2.4); s.add(l) }
  const sun = new THREE.DirectionalLight('#ffb27a', 5); sun.position.set(-10, 13, -30); sun.target.position.set(0, 0, 2); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 90 }); sun.shadow.bias = -.001; s.add(sun, sun.target, new THREE.HemisphereLight('#b9b4e8', '#4a3040', 1.2));
  const key = new THREE.DirectionalLight('#dfe4ff', .7); key.position.set(4, 8, 14); s.add(key);
  s.fog = new THREE.Fog('#7a5f8a', 26, 110);
  const c3 = new THREE.PerspectiveCamera(o.fov, W / H, .1, 300); c3.position.set(...cam); c3.lookAt(...o.look);
  renderer.setSize(W * px * 1.5, H * px * 1.5, false); renderer.toneMappingExposure = 1; const OW = W * px * 1.5, OH = H * px * 1.5; const mk = () => { const q = document.createElement('canvas'); q.width = OW; q.height = OH; return q };
  const inn = [up, dn, floor]; s.traverse(m => { if (m.geometry?.type === 'BoxGeometry' && m.parent === s) inn.push(m) }); inn.forEach(m => m.visible = false); sun.castShadow = false; renderer.render(s, c3); const A = mk(); { const a = A.getContext('2d'), u = OW / W; a.filter = `blur(${o.dof * u}px) saturate(1.15)`; a.drawImage(renderer.domElement, 0, 0); a.filter = 'none'; a.globalCompositeOperation = 'screen'; const [gx, gy] = [o.sun[0] * OW, o.sun[1] * OH]; let gg = a.createRadialGradient(gx, gy, 0, gx, gy, OW * o.sun[2]); gg.addColorStop(0, 'rgba(255,226,160,.95)'); gg.addColorStop(.18, 'rgba(255,176,96,.6)'); gg.addColorStop(.5, 'rgba(255,120,90,.22)'); gg.addColorStop(1, 'rgba(255,90,90,0)'); a.fillStyle = gg; a.fillRect(0, 0, OW, OH); for (let i = 0; i < 46; i++) { const r = (3 + rnd() * 9) * u, X = rnd() * OW, Y = gy + (rnd() * .07 + .015) * OH; a.fillStyle = ['rgba(255,196,110,.35)', 'rgba(255,236,190,.35)', 'rgba(140,170,255,.28)'][i % 3]; a.beginPath(); a.arc(X, Y, r, 0, 7); a.fill() } }
  inn.forEach(m => m.visible = true); ou.visible = od.visible = false; sun.castShadow = true; renderer.render(s, c3); A.getContext('2d').globalCompositeOperation = 'source-over'; A.getContext('2d').drawImage(renderer.domElement, 0, 0);
  const c = document.createElement('canvas'); c.width = W * px; c.height = H * px; const x = c.getContext('2d'); x.scale(px, px); x.imageSmoothingQuality = 'high'; x.drawImage(A, 0, 0, W, H);
  { const gl = x.createLinearGradient(0, 0, W, H); for (const [a, b] of [[.0, 0], [.16, 0], [.161, .1], [.26, .03], [.261, 0], [.52, 0], [.521, .08], [.6, .02], [.601, 0], [1, 0]]) gl.addColorStop(a, `rgba(255,240,230,${b})`); x.fillStyle = gl; x.fillRect(0, 0, W, H) }
  x.globalCompositeOperation = 'screen'; x.globalAlpha = .5; x.filter = 'blur(12px) contrast(1.5) brightness(.8)'; x.drawImage(c, 0, 0, W, H); x.filter = 'none'; x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(14,12,26,.25)'); g.addColorStop(.25, 'rgba(14,12,26,0)'); g.addColorStop(.75, 'rgba(14,12,26,0)'); g.addColorStop(1, 'rgba(14,12,26,.5)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  save(name, c, .84);
}
shot('b-bg-d', 1440, 900, 1.25, [1.5, 2.6, 15], { fov: 46, look: [1.5, 10.2, -12], plane: [17, 2.6, -25, .2], col: 12.4, dof: 2.2, sun: [.86, .8, .5], tower: -14 });
shot('b-bg-m', 390, 844, 2, [0, 2.6, 15], { fov: 58, look: [0, 10.5, -12], plane: [3, 2.6, -24, .35], col: 5.2, dof: 1.6, sun: [.5, .74, 1], tower: -6 });
window.__out = out; window.__done = true;

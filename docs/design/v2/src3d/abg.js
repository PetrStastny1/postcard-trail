import { THREE, makeEnv, mat, renderer, save, out, tex, rnd } from './kit.js';
import './europe-esm.js';
const load = u => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = u });
const city = await load('/public/scenes/B06.webp');
const E = window.StyleEurope, V = E.fullMapView;
// nautical chart
function chart() { const W = 2400, H = 1500, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = '#cfae78'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { const a = rnd() * W, b = rnd() * H, r = 60 + rnd() * 320; const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, rnd() > .5 ? 'rgba(120,80,30,.06)' : 'rgba(255,238,200,.06)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(a - r, b - r, 2 * r, 2 * r) }
  x.strokeStyle = 'rgba(88,54,20,.35)'; x.lineWidth = 2; for (let i = 0; i <= 24; i++) { x.beginPath(); x.moveTo(i * 100, 0); x.lineTo(i * 100, H); x.moveTo(0, i * 100); x.lineTo(W, i * 100); x.stroke() }
  x.strokeStyle = 'rgba(110,40,20,.22)'; for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16; x.beginPath(); x.moveTo(1500, 900); x.lineTo(1500 + Math.cos(a) * 3000, 900 + Math.sin(a) * 3000); x.stroke() }
  const k = Math.max(W / V.width, H / V.height); x.save(); x.scale(k, k); x.lineJoin = 'round';
  const smooth = d => d.split('M').filter(q => q.trim()).map(sub => { const n = sub.match(/-?[\d.]+/g).map(Number), p = []; for (let i = 0; i < n.length; i += 2) p.push([n[i], n[i + 1]]); const m = (u, w) => [(u[0] + w[0]) / 2, (u[1] + w[1]) / 2]; let o = ''; p.forEach((q, i) => { const nx = p[(i + 1) % p.length], mm = m(q, nx); if (!i) { const l = m(p[p.length - 1], q); o += `M${l}` } o += `Q${q} ${mm}` }); return o + 'Z' }).join('');
  const L = E.landPaths.map(d => new Path2D(smooth(d)));
  for (const [w, al] of [[26, .05], [18, .07], [11, .1], [6, .14]]) for (const p of L) { x.strokeStyle = `rgba(60,84,96,${al})`; x.lineWidth = w; x.stroke(p) }
  for (const p of L) { x.fillStyle = '#c39a5c'; x.fill(p, 'evenodd'); x.lineWidth = 1.1; x.strokeStyle = '#4a2b0e'; x.stroke(p) }
  const pts = [[38.7, -9.1], [55.7, 12.6], [41.9, 12.5], [47.5, 19], [59.9, 10.7], [51.5, -.1], [48.2, 16.4], [52.4, 4.9], [50.1, 14.4], [48.9, 2.35]].map(([lat, lon]) => E.project({ lat, lon }));
  x.setLineDash([4, 3]); x.strokeStyle = '#8f1d12'; x.lineWidth = 1.5; x.beginPath(); pts.slice(0, 10).forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p.x, p.y)); x.stroke(); x.setLineDash([]);
  for (const p of pts) { x.fillStyle = '#8f1d12'; x.beginPath(); x.arc(p.x, p.y, 2.6, 0, 7); x.fill() }
  x.restore(); return c }
const ch = chart();
async function bg(name, W, H, px, edge, crop) {
  const c = document.createElement('canvas'); c.width = W * px; c.height = H * px; const x = c.getContext('2d'); x.scale(px, px);
  x.save(); x.translate(W, 0); x.scale(-1, 1); x.filter = `blur(${.8}px) saturate(.95) brightness(1.0)`; x.drawImage(city, crop.x, crop.y, crop.w, crop.w * H / W, -4, -4, W + 8, H + 8); x.restore(); x.filter = 'none';
  // bloom
  x.globalCompositeOperation = 'screen'; x.globalAlpha = .45; x.filter = 'blur(14px) brightness(.75) contrast(1.7) saturate(.9)'; x.drawImage(c, 0, 0, W, H); x.filter = 'none'; x.globalAlpha = 1;
  // warm city haze at the horizon and bokeh
  let g = x.createRadialGradient(W / 2, H * .16, 10, W / 2, H * .16, W * .6); g.addColorStop(0, 'rgba(255,170,90,.30)'); g.addColorStop(1, 'rgba(255,140,60,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'source-over';
  g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(6,14,38,.3)'); g.addColorStop(.18, 'rgba(6,14,38,.0)'); g.addColorStop(.6, 'rgba(6,14,38,.12)'); g.addColorStop(1, 'rgba(6,12,30,.6)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = '#c9bdf0'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
  // table with a chart, brass rail
  const s = new THREE.Scene(); s.environment = makeEnv('#25375f', '#0a0d18', [{ p: [-10, 24, 4], s: [20, 8], c: '#ffd8a0', i: 10 }, { p: [10, 14, -20], s: [40, 4], c: '#ffb060', i: 4 }]); s.environmentIntensity = .5;
  const cam = new THREE.PerspectiveCamera(40, W / H, .1, 50), tn = Math.tan(20 * Math.PI / 180), D = 1 / ((edge - .5) * 2 * tn);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(W > H ? 5.2 : 2.6, W > H ? 3.3 : 1.65), new THREE.MeshStandardMaterial({ map: tex(ch), roughness: .85 })); plane.rotation.x = -Math.PI / 2; plane.position.set(.3, -1, -D + (W > H ? 1.2 : .75)); plane.rotation.z = .05; s.add(plane);
  const wood = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), mat('#1a0f0a', { roughness: .4, clearcoat: .5 })); wood.rotation.x = -Math.PI / 2; wood.position.set(0, -1.01, -D + 7); s.add(wood);
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 30, 24), mat('#d9a648', { metalness: 1, roughness: .25 })); rail.rotation.z = Math.PI / 2; rail.position.set(0, -.955, -D); s.add(rail);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(30, .05, .2), mat('#20120b', { roughness: .35, clearcoat: 1 })); sill.position.set(0, -1, -D + .1); s.add(sill);
  const lamp = new THREE.SpotLight('#ffcf8a', 34, 20, .7, 1, 1.6); lamp.position.set(W > H ? 1.6 : .4, 2.4, -D + .9); lamp.target.position.set(W > H ? 1.2 : 0, -1, -D + .9); s.add(lamp, lamp.target);
  s.add(new THREE.HemisphereLight('#4060b0', '#201008', .7));
  renderer.setSize(W * px * 2, H * px * 2, false); renderer.toneMappingExposure = 1; renderer.render(s, cam); x.imageSmoothingQuality = 'high'; x.drawImage(renderer.domElement, 0, 0, W, H);
  // vignette and grain
  g = x.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .35, W / 2, H * .5, Math.hypot(W, H) * .6); g.addColorStop(0, 'rgba(3,6,18,0)'); g.addColorStop(1, 'rgba(3,6,18,.45)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  save(name, c, .82)
}
await bg('a-bg-d', 1440, 900, 1.25, .86, { x: 0, y: 20, w: 1024 });
await bg('a-bg-m', 390, 844, 2, .84, { x: 320, y: 10, w: 370 });
window.__out = out; window.__done = true;

import qrcode from '../vendor/qrcode.js';
import * as api from './api.js';
import { makeSlots, tierFor } from './layout.js';
import { RIMS, canvas, demoFace, drawBackdrop, drawStar, drawTree, garland, glassBall, glow, photoBall, rand } from './art.js';
import { makeZip } from './zip.js';

const $ = s => document.querySelector(s);
const TAU = Math.PI * 2;
const params = new URLSearchParams(location.search);
const demo = params.has('demo');
const [code = '', key = ''] = demo ? ['DEMO23', ''] : location.hash.slice(1).split('.');

/* ---------- стан ---------- */
const stage = $('#stage'), ctx = stage.getContext('2d');
const balls = new Map();          // id → кулька
const queue = [];                 // нові фото, що чекають свого виходу
let slots = [], unitD = 0.1, cap = 0;
let W = 0, Hh = 0, dpr = 1, T = { x: 0, y: 0, H: 1, tx: 0 }, ground = 0;
let backdrop, tree, star, starGlow, sprites = {}, glassSprites = [];
let slideshow = true, sound = false, nextShow = 9, nextFlock = 0, now = 0, starKick = 0;
const lights = garland(), sparks = [], flakes = [], rings = [];

/* ---------- сцена ---------- */
function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2560 / Math.max(1, innerWidth)); dpr = Math.max(dpr, 0.5);
  W = stage.width = Math.round(innerWidth * dpr); Hh = stage.height = Math.round(innerHeight * dpr);
  const wide = W / Hh > 1.1;
  T.H = wide ? Math.min(Hh * 0.8, W * 0.62) : Math.min(Hh * 0.66, W * 0.94);
  T.y = wide ? (Hh - T.H) * 0.56 : Hh * 0.085;
  T.H = Math.round(T.H); ground = T.y + T.H * 1.0;
  aim(); T.x = T.tx;
  backdrop = drawBackdrop(W, Hh, ground);
  tree = drawTree(T.H);
  star = drawStar(T.H * 0.058); starGlow = glow('#ffcb61', 256);
  sprites.bulbs = lights.cols.map(c => glow(c, 64));
  sprites.spark = glow('#ffd98a', 48);
  flakes.length = 0;
  for (let i = 0; i < 170; i++) { const z = Math.pow(Math.random(), 2.2); flakes.push({ x: rand(W), y: rand(Hh), z, ph: rand(TAU) }); }
  makeGlass();
  for (const b of balls.values()) b.sprite = null;
}
function aim() {
  const wide = W / Hh > 1.1, mode = document.body.dataset.qr;
  T.tx = wide && mode === 'big' ? W * 0.345 : W / 2;
}
function makeGlass() { glassSprites = RIMS.map((_, i) => glassBall(Math.max(4, unitD * T.H * 0.7), i)); }

/* ---------- розкладка ---------- */
function relayout(n) {
  const c = tierFor(Math.max(n, 1));
  if (c === cap) return;
  cap = c;
  const old = slots, made = makeSlots(c);
  unitD = made.d; slots = made.slots;
  slots.forEach((s, i) => { s.glass = i % 4; s.g = old.length ? 0 : 1; s.gd = rand(0.2, 0.9); s.ph = rand(TAU); });
  // кожна кулька переїжджає на найближче вільне місце, тож ялинка не «перемішується»
  for (const b of balls.values()) if (b.slot) { b.slot = null; take(b, nearest(b.ux, b.uy)); }
  makeGlass();
}
function take(b, s) { if (s) { s.ball = b; b.slot = s; } }
function nearest(x, y) {
  let best = null, bd = 1e9;
  for (const s of slots) if (!s.ball) { const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < bd) { bd = d; best = s; } }
  return best;
}
function spreadSlot() { // місце, найдальше від зайнятих: перші фото розходяться по всій ялинці
  const free = slots.filter(s => !s.ball), used = slots.filter(s => s.ball);
  let best = null, bs = -1;
  for (const s of free) {
    let m = 0.5; for (const u of used) m = Math.min(m, Math.hypot(s.x - u.x, s.y - u.y));
    const score = m * rand(0.75, 1) + s.y * 0.02;
    if (score > bs) { bs = score; best = s; }
  }
  return best;
}

/* ---------- кульки ---------- */
async function toThumb(blob) {
  const im = await createImageBitmap(blob), [c, g] = canvas(256, 256);
  g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, 256, 256); im.close?.();
  return c;
}
async function addBall({ id, name, blob }, fresh) {
  if (balls.has(id)) return;
  const b = { id, name, blob, rim: balls.size % 4, ux: 0, uy: 0.5, d: 0, a: 0, va: 0, ph: rand(TAU), shown: now, slot: null, fly: null, sprite: null };
  balls.set(id, b);
  try { b.thumb = await toThumb(blob); } catch { balls.delete(id); return; } // пошкоджене зображення
  if (!balls.has(id)) return;
  relayout(balls.size);
  if (fresh) queue.push(b);
  else { const s = spreadSlot(); take(b, s); if (s) { b.ux = s.x; b.uy = s.y; } b.wait = rand(0, 1.2); }
  updateCount();
}
function dropBall(id) {
  const b = balls.get(id); if (!b) return;
  balls.delete(id);
  const q = queue.indexOf(b); if (q >= 0) queue.splice(q, 1);
  if (b.slot) { b.slot.ball = null; b.slot.g = 0; burst(...toPx(b.slot.x, b.slot.y), 10, 0.6); }
  updateCount();
}
const toPx = (ux, uy) => [T.x + ux * T.H, T.y + uy * T.H];

function launch(b, opts) { // opts: fresh | sticky
  const D = Math.min(Hh * 0.5, W * 0.62);
  const f = b.fly = { phase: opts.flock ? 'flock' : opts.fresh ? 'comet' : 'out', t: 0, D, big: null, ...opts };
  if (opts.fresh) {
    const r = document.body.dataset.qr === 'off' ? null : $('#qr').getBoundingClientRect();
    f.from = r ? [(r.left + r.width / 2) * dpr, (r.top + r.height / 2) * dpr] : [W * 0.98, Hh * 0.8];
    const s = spreadSlot(); take(b, s); if (s) { b.ux = s.x; b.uy = s.y; }
  } else f.from = toPx(b.ux, b.uy);
  if (opts.flock) return;
  b.shown = now;
  createImageBitmap(b.blob).then(im => { f.big = photoBall(im, D, b.rim); im.close?.(); }).catch(() => { f.big = photoBall(b.thumb, D, b.rim); });
}
const small = b => b.fly.phase === 'home' || b.fly.phase === 'flock';
const flying = () => [...balls.values()].filter(b => b.fly);
const back = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const inOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerp = (a, b, t) => a + (b - a) * t;
const bez = (a, c, b, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b;

/** Положення й розмір кульки в польоті; повертає null, коли вона сіла на гілку. */
function flight(b, dt) {
  const f = b.fly, cx = T.x, cy = T.y + T.H * 0.5; f.t += dt;
  const rush = queue.length;
  if (f.phase === 'comet') {
    const L = rush > 4 ? 0.5 : 0.95, t = Math.min(1, f.t / L), e = 1 - Math.pow(1 - t, 2);
    const x = bez(f.from[0], (f.from[0] + cx) / 2, cx, e), y = bez(f.from[1], Math.min(f.from[1], cy) - Hh * 0.38, cy, e);
    for (let i = 0; i < 3; i++) spark(x + rand(-6, 6) * dpr, y + rand(-6, 6) * dpr, rand(-30, 30), rand(-10, 50), rand(0.4, 0.9), rand(0.7, 1.5));
    if (t >= 1 && f.big) { f.phase = 'pop'; f.t = 0; burst(cx, cy, 46, 1.7); rings.push({ x: cx, y: cy, t: 0 }); chime(true); }
    return { x, y, d: 0, comet: true };
  }
  if (f.phase === 'pop') {
    const t = Math.min(1, f.t / 0.6); if (t >= 1) { f.phase = 'hold'; f.t = 0; }
    return { x: cx, y: cy, d: f.D * back(t), a: Math.sin(f.t * 9) * 0.1 * (1 - t), show: t };
  }
  if (f.phase === 'out') {
    const t = Math.min(1, f.t / 0.95), e = inOut(t); if (t >= 1 && f.big) { f.phase = 'hold'; f.t = 0; }
    return { x: lerp(f.from[0], cx, e), y: lerp(f.from[1], cy, e) - Math.sin(e * Math.PI) * Hh * 0.05, d: lerp(unitD * T.H, f.D, e), a: Math.sin(e * Math.PI) * 0.12, show: Math.max(0, e * 2 - 1) };
  }
  if (f.phase === 'hold') {
    const L = f.sticky ? Infinity : f.fresh ? (rush > 12 ? 0.35 : rush > 4 ? 0.9 : rush > 1 ? 1.8 : 3) : (rush ? 0 : 3.2);
    if (f.t > L) { f.phase = 'home'; f.t = 0; }
    return { x: cx, y: cy + Math.sin(f.t * 1.6) * Hh * 0.004, d: f.D, a: Math.sin(f.t * 1.9) * 0.028, show: 1 };
  }
  if (f.phase === 'flock') { // черга довга: одразу з QR-коду на гілку, без великого показу
    const t = Math.min(1, f.t / 1.3), e = inOut(t), [sx, sy] = toPx(b.slot?.x ?? 0, b.slot?.y ?? 0.5);
    if (t >= 1) return land(b, sx, sy);
    const x = bez(f.from[0], (f.from[0] + sx) / 2, sx, e), y = bez(f.from[1], Math.min(f.from[1], sy) - Hh * 0.3, sy, e);
    spark(x, y, rand(-20, 20), rand(0, 40), 0.5, 0.8);
    return { x, y, d: unitD * T.H * (1 + Math.sin(e * Math.PI) * 1.3), a: Math.sin(f.t * 7) * 0.2, show: 0 };
  }
  // home: дугою на свою гілку
  const t = Math.min(1, f.t / (rush > 4 ? 0.6 : 1.05)), e = inOut(t), s = b.slot || { x: b.ux, y: b.uy }, [sx, sy] = toPx(s.x, s.y);
  if (t >= 1) return land(b, sx, sy);
  const side = sx > cx ? 1 : -1;
  if (f.fresh && Math.random() < 0.7) spark(lerp(cx, sx, e), lerp(cy, sy, e), rand(-20, 20), rand(0, 40), 0.6, 0.8);
  return { x: bez(cx, cx + side * T.H * 0.24, sx, e), y: bez(cy, Math.min(cy, sy) - T.H * 0.12, sy, e), d: lerp(f.D, unitD * T.H, Math.pow(e, 0.7)), a: side * Math.sin(t * Math.PI) * 0.22, show: 1 - Math.min(1, t * 4) };
}

function land(b, x, y) {
  const s = b.slot || { x: b.ux, y: b.uy }, fresh = b.fly.fresh;
  b.fly = null; b.ux = s.x; b.uy = s.y; b.d = unitD; b.va = 2.6;
  if (fresh) { burst(x, y, 16, 0.8); starKick = 1; chime(false); }
  for (const o of balls.values()) { const dx = (o.ux - s.x) / unitD, q = dx * dx + ((o.uy - s.y) / unitD) ** 2; if (o !== b && q < 7) o.va += Math.sign(dx || 1) * 1.7 / (1 + q); }
  for (const l of lights.bulbs) if (Math.hypot(l.x - s.x, l.y - s.y) < unitD * 2 + 0.05) l.flare = 1;
  return null;
}

/* ---------- іскри, звук ---------- */
function spark(x, y, vx, vy, life, s) { if (sparks.length < 700) sparks.push({ x, y, vx: vx * dpr, vy: vy * dpr, t: 0, life, s }); }
function burst(x, y, n, power) {
  for (let i = 0; i < n; i++) { const a = rand(TAU), v = rand(60, 330) * power * (Hh / dpr / 1000); spark(x, y, Math.cos(a) * v, Math.sin(a) * v, rand(0.5, 1.3), rand(0.7, 1.8)); }
}
let audio;
function chime(big) {
  if (!sound || !audio) return;
  const base = big ? [1046.5, 1318.5, 1568, 2093] : [[1568, 1760, 2093, 2349][Math.floor(rand(4))]];
  base.forEach((fr, i) => [1, 2.76, 5.4].forEach((k, j) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.085;
    o.frequency.value = fr * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09 / (1 + j * 2.4), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5 / (1 + j));
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 1.6);
  }));
}

/* ---------- кадр ---------- */
const blit = (img, x, y, s, a = 0) => {
  if (a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.drawImage(img, -s / 2, -s / 2, s, s); ctx.restore(); }
  else ctx.drawImage(img, x - s / 2, y - s / 2, s, s);
};
const caption = $('#caption'); let captionFor = null;

function frame(ms) {
  const dt = Math.min(0.05, ms / 1000 - now || 0.016); now = ms / 1000;
  T.x += (T.tx - T.x) * (1 - Math.exp(-dt * 3.2));
  const H = T.H;

  // хто наступний
  if (queue.length > 8 && now > nextFlock) { launch(queue.splice(4, 1)[0], { fresh: true, flock: true }); nextFlock = now + 0.22; }
  const air = flying(), center = air.filter(b => b.fly.phase !== 'home' && b.fly.phase !== 'flock');
  if (queue.length && !center.length) launch(queue.shift(), { fresh: true });
  else if (queue.length && !center.some(b => b.fly.sticky) && center.every(b => !b.fly.fresh && b.fly.phase === 'hold')) center.forEach(b => { b.fly.phase = 'home'; b.fly.t = 0; });
  if (air.length || queue.length) nextShow = now + 4.5;
  else if (slideshow && now > nextShow) {
    const pool = [...balls.values()].filter(b => b.slot && b.d > unitD * 0.8).sort((a, b) => a.shown - b.shown);
    if (pool.length) launch(pool[Math.floor(rand(Math.min(pool.length, Math.max(1, pool.length * 0.3))))], {});
  }

  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(backdrop, 0, 0);
  // тепле сяйво за ялинкою
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.17 + starKick * 0.08;
  blit(starGlow, T.x, T.y + H * 0.5, H * 2.3);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  snow(dt, 0, 0.45);
  ctx.drawImage(tree.img, T.x - tree.ox, T.y - tree.oy);

  // гірлянда
  ctx.strokeStyle = '#04150fcc'; ctx.lineWidth = H * 0.0022;
  for (const w of lights.wires) { ctx.beginPath(); w.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](T.x + p.x * H, T.y + p.y * H)); ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter';
  for (const l of lights.bulbs) {
    l.flare = Math.max(0, l.flare - dt * 0.6);
    const k = 0.55 + 0.45 * Math.sin(now * l.sp + l.ph);
    ctx.globalAlpha = Math.min(1, 0.4 + k * 0.6 + l.flare); blit(sprites.bulbs[l.c], T.x + l.x * H, T.y + l.y * H, H * (0.032 + k * 0.012 + l.flare * 0.045));
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;

  // порожні місця — скляні кульки
  for (const s of slots) {
    const want = s.ball && !(s.ball.fly?.fresh) ? 0 : 1;
    if ((s.gd -= dt) > 0) { /* невелика затримка, щоб з'являлися не разом */ } else s.g += (want - s.g) * (1 - Math.exp(-dt * 6));
    if (s.g > 0.03) { const [x, y] = toPx(s.x, s.y), g = glassSprites[s.glass]; blit(g, x, y, g.width * s.g, Math.sin(now * 1.1 + s.ph) * 0.05); }
  }
  // фото на гілках
  const px = unitD * H, k = 1 - Math.exp(-dt * 3.6);
  for (const b of balls.values()) {
    if (b.fly || !b.slot || !b.thumb) continue;
    if (b.wait > 0) { b.wait -= dt; continue; }
    b.ux += (b.slot.x - b.ux) * k; b.uy += (b.slot.y - b.uy) * k; b.d += (unitD - b.d) * k;
    b.va += (-b.a * 26 - b.va * 1.5) * dt; b.a += b.va * dt;
    if (!b.sprite || Math.abs(b.spriteD - px) > 0.5) { b.sprite = photoBall(b.thumb, px, b.rim); b.spriteD = px; }
    const [x, y] = toPx(b.ux, b.uy);
    blit(b.sprite, x, y, b.d * H * 1.4, b.a * 0.16 + Math.sin(now * 0.9 + b.ph) * 0.02);
  }

  // зірка
  starKick = Math.max(0, starKick - dt * 0.8);
  const sy = T.y - H * 0.012, pulse = 1 + Math.sin(now * 1.7) * 0.03 + starKick * 0.25;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.75; blit(starGlow, T.x, sy, H * 0.36 * pulse); ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over'; blit(star, T.x, sy, star.width * pulse);

  // іскри позаду великої кульки, щоб не закривали обличчя
  ctx.globalCompositeOperation = 'lighter';
  for (let i = sparks.length; i--;) {
    const s = sparks[i]; s.t += dt; if (s.t > s.life) { sparks[i] = sparks.at(-1); sparks.pop(); continue; }
    s.vx *= 1 - dt * 1.6; s.vy = s.vy * (1 - dt * 1.6) + 170 * dpr * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    ctx.globalAlpha = 1 - s.t / s.life; blit(sprites.spark, s.x, s.y, H * 0.017 * s.s);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;

  // політ
  let shown = null;
  for (const b of air.sort((p, q) => small(q) - small(p))) {
    const p = flight(b, dt); if (!p) continue;
    if (p.comet) { ctx.globalCompositeOperation = 'lighter'; blit(starGlow, p.x, p.y, H * 0.13); ctx.globalCompositeOperation = 'source-over'; continue; }
    if (p.show > 0) { ctx.globalAlpha = 0.5 * p.show; veil(); ctx.globalAlpha = 1; }
    const img = b.fly?.big || (b.fly.mini ??= photoBall(b.thumb, Math.min(256, b.fly.D), b.rim));
    blit(img, p.x, p.y, p.d * 1.4, p.a); if (p.show > 0) shown = { b, p };
  }
  setCaption(shown);

  ctx.globalCompositeOperation = 'lighter';
  for (let i = rings.length; i--;) { const r = rings[i]; r.t += dt / 0.8; if (r.t >= 1) { rings.splice(i, 1); continue; } ctx.globalAlpha = (1 - r.t) * 0.7; ctx.strokeStyle = '#ffe2a0'; ctx.lineWidth = H * 0.012 * (1 - r.t); ctx.beginPath(); ctx.arc(r.x, r.y, H * (0.1 + 0.55 * (1 - (1 - r.t) ** 3)), 0, TAU); ctx.stroke(); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  snow(dt, 0.45, 1.01);
  requestAnimationFrame(frame);
}
function veil() {
  const cx = T.x, cy = T.y + T.H * 0.5, g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Hh * 0.75);
  g.addColorStop(0, '#030a22'); g.addColorStop(0.5, '#030a22cc'); g.addColorStop(1, '#030a2200'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hh);
}
function snow(dt, z0, z1) {
  ctx.fillStyle = '#f2f7ff';
  for (const f of flakes) {
    if (f.z < z0 || f.z >= z1) continue;
    f.y += (18 + f.z * 62) * dt * Hh / 900; f.x += Math.sin(now * 0.5 + f.ph) * (6 + f.z * 14) * dt * dpr;
    if (f.y > Hh + 8) { f.y = -8; f.x = rand(W); }
    ctx.globalAlpha = 0.35 + f.z * 0.4; ctx.beginPath(); ctx.arc(f.x, f.y, Hh * (0.0011 + f.z * 0.0028), 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function setCaption(s) {
  if (!s || !s.b.name) { caption.style.opacity = 0; captionFor = null; return; }
  if (captionFor !== s.b) { captionFor = s.b; caption.textContent = s.b.name; caption.style.fontSize = Math.min(innerHeight * 0.085, innerWidth * 0.9 / Math.max(8, s.b.name.length)) + 'px'; }
  caption.style.opacity = s.p.show;
  caption.style.transform = `translate(${T.x / dpr}px,${(T.y + T.H * 0.5 + s.b.fly.D * 0.54) / dpr}px) translate(-50%,0)`;
}

/* ---------- панель ---------- */
function updateCount() {
  const n = balls.size, a = n % 10, b = n % 100;
  const w = a === 1 && b !== 11 ? 'кулька' : a > 1 && a < 5 && (b < 12 || b > 14) ? 'кульки' : 'кульок';
  $('#count').textContent = n ? `${n} ${w} на ялинці` : 'Ваша кулька буде першою';
}
function drawQr(url) {
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  $('#qr').innerHTML = `<svg viewBox="-1 -1 ${n + 2} ${n + 2}" shape-rendering="crispEdges" role="img" aria-label="QR-код для гостей"><path fill="#081230" d="${d}"/></svg>`;
}
function setTitle(t) { $('#title').textContent = t; $('#title').classList.toggle('long', t.length > 22); document.title = `${t}: екран`; }

let netFails = 0;
function net(msg) { $('#net').hidden = !msg; if (msg) $('#net').textContent = msg; }

const press = (act, on) => $(`#bar [data-act=${act}]`).setAttribute('aria-pressed', on);
const actions = {
  qr() { const m = ['big', 'small', 'off'], d = document.body.dataset; d.qr = m[(m.indexOf(d.qr) + 1) % 3]; press('qr', d.qr !== 'off'); aim(); },
  show() { slideshow = !slideshow; nextShow = now + 0.5; press('show', slideshow); },
  sound() { sound = !sound; if (sound) { audio ??= new AudioContext(); audio.resume(); chime(true); } press('sound', sound); },
  full() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); },
  async zip() {
    if (!balls.size) return;
    const files = [...balls.values()].map((b, i) => ({ name: `${String(i + 1).padStart(3, '0')}${b.name ? ' ' + b.name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '') : ''}.jpg`, blob: b.blob }));
    const a = document.createElement('a'); a.href = URL.createObjectURL(await makeZip(files)); a.download = 'foto-yalynka.zip'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  },
  clear() { $('#ask').returnValue = 'no'; $('#ask').showModal(); },
  back() { for (const b of flying()) if (b.fly.sticky) { b.fly.sticky = false; b.fly.phase = 'home'; b.fly.t = 0; } $('#pick').hidden = true; },
  async remove() {
    const b = flying().find(b => b.fly.sticky); $('#pick').hidden = true; if (!b) return;
    try { if (!demo) await api.deletePhoto(code, key, b.id); dropBall(b.id); burst(T.x, T.y + T.H / 2, 30, 1); }
    catch { actions.back(); net('Фото не прибрано: немає зв’язку. Спробуйте ще раз'); setTimeout(() => net(''), 4000); }
  },
};
document.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (a) actions[a.dataset.act](); });
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || $('#ask').open) return;
  const act = { KeyQ: 'qr', KeyS: 'show', KeyM: 'sound', KeyF: 'full', Escape: 'back' }[e.code]; // за клавішею, а не літерою: працює і в українській розкладці
  if (act) actions[act]();
  if (demo && e.code === 'Space' && e.target === document.body) { e.preventDefault(); demoAdd(true); }
});
$('#ask').addEventListener('close', async () => {
  if ($('#ask').returnValue !== 'yes') return;
  try { if (!demo) await api.clearEvent(code, key); [...balls.keys()].forEach(dropBall); cap = 0; relayout(0); }
  catch { net('Ялинку не очищено: немає зв’язку. Спробуйте ще раз'); setTimeout(() => net(''), 4000); }
});
stage.addEventListener('click', e => {
  if (!$('#pick').hidden) return actions.back();
  const x = e.clientX * dpr, y = e.clientY * dpr;
  if (flying().some(b => !small(b))) { // клік під час показу лишає велике фото на екрані
    const b = flying().find(b => b.fly.phase === 'hold'); if (b) { b.fly.sticky = true; $('#pick').hidden = false; } return;
  }
  const hit = [...balls.values()].find(b => { const [bx, by] = toPx(b.ux, b.uy); return b.slot && Math.hypot(bx - x, by - y) < unitD * T.H * 0.5; });
  if (hit) { launch(hit, { sticky: true }); $('#pick').hidden = false; }
});
let idle; const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 3000); };
addEventListener('pointermove', wake); addEventListener('keydown', wake);
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(resize, 200); });

/* ---------- дані ---------- */
let after = 0, first = true;
const decode = b64 => new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'image/jpeg' });
async function poll() {
  let wait = 2000;
  try {
    const r = await api.listPhotos(code, key, after);
    for (const p of r.photos) { await addBall({ id: p.id, name: p.name, blob: decode(p.image) }, !first); after = p.seq; }
    if (r.photos.length) wait = 50;                       // є ще сторінки
    else {
      first = false;
      if (r.total !== balls.size) { const ids = new Set(await api.photoIds(code, key)); for (const id of [...balls.keys()]) if (!ids.has(id)) dropBall(id); }
    }
    if (netFails) { netFails = 0; net(''); }
  } catch (e) {
    if (e.message === 'not_host') return net('Цей захід видалено або посилання неповне. Відкрийте екран зі списку заходів');
    if (e.message === 'not_configured') return net('Базу даних ще не підключено');
    if (++netFails > 1) net('Немає зв’язку. Нові фото з’являться, щойно він повернеться');
    wait = Math.min(15000, 2000 * netFails);
  }
  setTimeout(poll, wait);
}

let demoN = 0; const names = ['Оля', 'Андрій', 'Відділ продажів', 'Марічка', 'Тарас і Юля', '', 'Бухгалтерія', 'Їжак Євген', 'Софія', 'Ґанна', '', 'Дід Мороз'];
async function demoAdd(fresh) {
  const i = demoN++, blob = await new Promise(r => demoFace(i).toBlob(r, 'image/jpeg', 0.85));
  await addBall({ id: 'demo' + i, name: names[i % names.length], blob }, fresh);
}

async function start() {
  document.body.dataset.qr = 'big'; press('qr', true); press('show', true); press('sound', false);
  relayout(0); resize(); updateCount(); wake(); requestAnimationFrame(frame);
  drawQr(new URL(`s/?${code}`, location.href.split(/[?#]/)[0]).href);
  navigator.wakeLock?.request('screen').catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); });
  if (demo) {
    setTitle('Новорічний вечір');
    $('#how').textContent = 'Це демо. Натисніть пробіл, щоб додати ще одну кульку';
    const n = Math.min(600, +params.get('demo') || 0);
    for (let i = 0; i < n; i++) await demoAdd(false);
    if (n < 40) for (let i = 0; i < 6; i++) setTimeout(() => demoAdd(true), 1500 + i * 5500);
    return;
  }
  setTitle('Фотоялинка');
  poll();
  for (let i = 0; i < 20; i++) {
    try { const e = await api.getEvent(code); if (e) setTitle(e.title); break; } catch { await new Promise(r => setTimeout(r, 4000)); }
  }
}
start();

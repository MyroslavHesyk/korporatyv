import * as api from './api.js';
import { drawBackdrop, glow, rand } from './art.js';
import { PAPERS, drawLantern, measure, softLight } from './lantern.js';
import { ASK, IDEAS } from './wish-words.js';
import { drawQr } from './qr.js';

const $ = s => document.querySelector(s), TAU = Math.PI * 2, params = new URLSearchParams(location.search), demo = params.has('demo');
const [code = '', key = ''] = demo ? ['DEMO23', ''] : location.hash.slice(1).split('.');

/* ---------- стан ---------- */
const stage = $('#stage'), ctx = stage.getContext('2d');
const wishes = new Map();       // id → { id, body, name, seq }
const groups = new Map();       // однаковий текст → один ліхтарик
const queue = [], spots = [];   // черга на великий показ; місця на каруселях
const bits = [], halo = softLight(), ember = glow('#ffb84a', 64), mote = glow('#ffd98a', 48), white = glow('#cfe2ff', 48);
let W = 1, H = 1, dpr = 1, wide = true, now = 0, C = { x: 0, y: 0, R: 1, tx: 0 }, sky, stars = [], hero = null, nextShow = 6, nextFlock = 0, rows = 1, warm = 0, fin = null, sound = false, audio;
const VISIBLE = 36, norm = t => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || t;

function resize() {
  dpr = Math.max(0.5, Math.min(devicePixelRatio || 1, 2560 / Math.max(1, innerWidth))); W = stage.width = Math.round(innerWidth * dpr); H = stage.height = Math.round(innerHeight * dpr); wide = W / H > 1.1;
  sky = drawBackdrop(W, H, H * 0.9); stars = Array.from({ length: 70 }, () => ({ x: rand(W), y: rand(H * 0.7), s: H * rand(0.006, 0.02), p: rand(TAU), v: rand(0.6, 2.2) })); aim(); C.x = C.tx;
  for (const g of groups.values()) g.img = g.big = null;
}
function aim() { const qr = document.body.dataset.qr !== 'off'; C.tx = wide && qr ? W * 0.385 : W / 2; C.y = wide ? H * 0.54 : H * (qr ? 0.45 : 0.52); C.R = wide ? (qr ? W * 0.3 : W * 0.37) : W * 0.36; C.h = wide ? H * 0.72 : H * (qr ? 0.62 : 0.76); }

/* ---------- ліхтарики ---------- */
function add(w, fresh) {
  if (wishes.has(w.id)) return; wishes.set(w.id, w); const k = norm(w.body); let g = groups.get(k);
  if (!g) { g = { k, body: w.body, ids: [], names: [], pal: Math.floor(rand(PAPERS.length)), m: measure(w.body), spot: null, shown: -1e9, x: 0, y: 0, u: 0, a: 0, ph: rand(TAU), pulse: 0 }; groups.set(k, g); }
  g.ids.push(w.id); g.names.push(w.name); g.pulse = 1; count();
  if (fresh) { if (!queue.includes(g) && hero?.g !== g) queue.push(g); g.by = w.name; } else seat(g);
}
function drop(id) {
  const w = wishes.get(id); if (!w) return; wishes.delete(id); const g = groups.get(norm(w.body)); const i = g.ids.indexOf(id); g.ids.splice(i, 1); g.names.splice(i, 1);
  if (!g.ids.length) { groups.delete(g.k); if (g.spot) g.spot.g = null; const q = queue.indexOf(g); if (q >= 0) queue.splice(q, 1); if (hero?.g === g) hero = null; burst(g.x, g.y, 14); } count();
}
/** Чотири обертові кола; кожне наступне крутиться назустріч. */
function layout() {
  const n = Math.min(VISIBLE, groups.size), r = n < 4 ? 1 : n < 9 ? 2 : n < 19 ? 3 : 4; if (r !== rows) { rows = r; const list = spots.map(s => s.g).filter(Boolean); spots.length = 0; for (const g of list) { g.spot = null; seat(g); } }
}
function seat(g) {
  if (g.spot) return true; layout(); let s = spots.find(s => !s.g);
  if (!s && spots.length < VISIBLE) { const per = Array.from({ length: rows }, (_, r) => spots.filter(s => s.r === r).length), r = per.indexOf(Math.min(...per)); s = { r, a: null }; spots.push(s); }
  if (!s) return false; s.g = g; g.spot = s; return true;
}
const unit = g => { // розмір літер на передньому плані: повторені побажання більші
  const grow = 1 + 0.22 * Math.log2(g.ids.length), rh = C.h / rows; return Math.min(H * 0.046 * grow, C.R * 0.62 * Math.min(1.3, grow) / g.m.w, rh * 0.98 / g.m.h);
};
function spotAt(s) {
  const mates = spots.filter(o => o.r === s.r), want = mates.indexOf(s) / mates.length * TAU; if (s.a === null) s.a = want; s.a += Math.atan2(Math.sin(want - s.a), Math.cos(want - s.a)) * 0.03;
  const dir = s.r % 2 ? -1 : 1, a = s.a + s.r * 0.7 + dir * now * TAU / 80, z = Math.cos(a), k = (z + 1) / 2, g = s.g;
  return { x: C.x + Math.sin(a) * C.R + Math.sin(now * 0.37 + g.ph) * W * 0.008, y: C.y + (s.r - (rows - 1) / 2) * C.h / rows + (z - 0.4) * C.h * 0.05 + Math.sin(now * 0.6 + g.ph) * H * 0.012, k: 0.42 + 0.58 * k, z, a: 0.22 + 0.78 * Math.pow(k, 1.3) };
}

/* ---------- кадр ---------- */
const inOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, lerp = (a, b, t) => a + (b - a) * t, cl = t => Math.max(0, Math.min(1, t));
function paint(g, x, y, u, a, tilt = 0, big) {
  if (a <= 0.01 || u < 1) return; const base = big ? 'big' : 'img', want = big ? u : unit(g);
  if (!g[base] || Math.abs(g[base + 'U'] - want) > want * 0.12) { g[base] = drawLantern(g.m, want, g.pal); g[base + 'U'] = want; }
  const im = g[base], k = u / g[base + 'U'], fl = 0.85 + Math.sin(now * 2.1 + g.ph) * 0.1 + Math.sin(now * 5.3 + g.ph * 3) * 0.05 + g.pulse * 0.5, s = Math.max(g.m.w, g.m.h) * u * 2.5;
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.34 * fl; ctx.drawImage(halo, -s / 2, -s / 2 + g.m.h * u * 0.12, s, s);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; ctx.drawImage(im, -im.width * k / 2, -im.height * k / 2, im.width * k, im.height * k); ctx.restore();
}
function heroU(g) { return Math.min(H * 0.15, (wide ? C.R * 1.75 : W * 0.86) / g.m.w, H * 0.56 / g.m.h); }
function frame(ms) {
  const dt = Math.min(0.05, Math.max(0, ms / 1000 - now)) || 0.016; now = ms / 1000; C.x += (C.tx - C.x) * (1 - Math.exp(-dt * 3)); warm += ((hero ? 1 : 0) - warm) * (1 - Math.exp(-dt * 3));
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(sky, 0, 0); ctx.globalCompositeOperation = 'lighter';
  for (const s of stars) { ctx.globalAlpha = Math.pow(0.5 + 0.5 * Math.sin(now * s.v + s.p), 4) * 0.8; ctx.drawImage(white, s.x - s.s / 2, s.y - s.s / 2, s.s, s.s); }
  ctx.globalAlpha = Math.min(0.3, 0.08 + groups.size * 0.01); ctx.drawImage(halo, C.x - W * 0.6, C.y - H * 0.75, W * 1.2, H * 1.5); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  if (fin) finale(dt); else { carousel(dt); spotlight(dt); }
  sparks(dt); requestAnimationFrame(frame);
}
function carousel(dt) {
  const list = []; for (const s of spots) if (s.g && hero?.g !== s.g) list.push([s, spotAt(s)]); list.sort((a, b) => a[1].z - b[1].z);
  for (const [s, p] of list) {
    const g = s.g; if (!g.u) { g.x = p.x; g.y = H * 1.15; } const e = 1 - Math.exp(-dt * (g.a < 0.9 ? 1.6 : 7)); g.x += (p.x - g.x) * e; g.y += (p.y - g.y) * e; g.u += (unit(g) * p.k - g.u) * (1 - Math.exp(-dt * 4)); g.a = Math.min(1, g.a + dt * 0.6); g.z = p.z; g.pulse = Math.max(0, g.pulse - dt * 0.5);
    paint(g, g.x, g.y, g.u * (1 + g.pulse * 0.1), p.a * g.a * (1 - warm * 0.72), Math.sin(now * 0.8 + g.ph) * 0.045);
    if (Math.random() < 0.004) bits.push({ x: g.x, y: g.y + g.m.h * g.u / 2, vx: rand(-8, 8), vy: rand(-30, -10), t: 0, l: rand(1, 2.5), s: H * 0.012 });
    // місць менше, ніж побажань: позаду, де не видно, ліхтарик поступається тому, кого давно не показували
    if (p.z < -0.985 && groups.size > spots.length && !g.keep) { const next = [...groups.values()].filter(o => !o.spot && !queue.includes(o) && hero?.g !== o).sort((a, b) => a.shown - b.shown)[0]; if (next) { g.spot = null; g.shown = now; s.g = next; next.spot = s; Object.assign(next, { x: g.x, y: g.y, u: g.u, a: 0.9, keep: true }); } }
    if (p.z > 0) g.keep = false;
  }
}
function spotlight(dt) {
  // довга черга: великий показ дістається не кожному, решта злітає одразу в небо; кому бракує місця, той випливе ззаду
  if (queue.length > 5 && now > nextFlock) { const g = queue.splice(2, 1)[0]; nextFlock = now + 0.22; if (!g.spot) { g.x = C.x + rand(-1, 1) * C.R; g.y = H * 1.12; g.u = H * 0.01; seat(g); } }
  if (!hero) {
    if (queue.length) launch(queue.shift(), true); else if (now > nextShow) { const pool = [...groups.values()].filter(g => g.spot && g.z > 0.2).sort((a, b) => a.shown - b.shown); if (pool.length > 2) launch(pool[Math.floor(rand(Math.min(4, pool.length)))], false); else nextShow = now + 3; }
  }
  if (!hero) return; const h = hero, g = h.g, U = heroU(g), hx = C.x, hy = C.y; h.t += dt; g.pulse = Math.max(0, g.pulse - dt * 0.4);
  if (h.phase === 'in') {
    const t = cl(h.t / (h.fresh ? 1.5 : 1.1)), e = inOut(t); g.x = lerp(h.x, hx, e) + Math.sin(t * Math.PI) * W * 0.03; g.y = lerp(h.y, hy, e); g.u = lerp(h.u, U, e); g.a = 1;
    if (h.fresh) for (let i = 0; i < 2; i++) bits.push({ x: g.x + rand(-1, 1) * g.u, y: g.y + g.m.h * g.u / 2, vx: rand(-40, 40), vy: rand(20, 90), t: 0, l: rand(0.5, 1.2), s: H * rand(0.008, 0.02) });
    if (t >= 1) { h.phase = 'hold'; h.t = 0; if (h.fresh) { burst(hx, hy, 40); chime(); } }
  } else if (h.phase === 'hold') { g.y = hy + Math.sin(h.t * 1.3) * H * 0.008; if (!h.sticky && h.t > (h.fresh ? (queue.length > 3 ? 1.3 : queue.length ? 2.2 : 4) : queue.length ? 0 : 3.4)) { h.phase = 'out'; h.t = 0; } }
  else {
    if (!g.spot && !seat(g)) { const s = [...spots].sort((a, b) => a.g.shown - b.g.shown)[0]; s.g.spot = null; s.g.shown = now; s.g = g; g.spot = s; }
    const p = spotAt(g.spot), t = cl(h.t / 1.2), e = inOut(t); g.x = lerp(hx, p.x, e); g.y = lerp(hy, p.y, e) - Math.sin(t * Math.PI) * H * 0.06; g.u = lerp(U, unit(g) * p.k, e); if (t >= 1) { g.shown = now; g.keep = true; hero = null; nextShow = now + 5; return; }
  }
  paint(g, g.x, g.y, g.u, h.phase === 'out' ? lerp(1, 0.6, cl(h.t)) : 1, Math.sin(now * 0.9 + g.ph) * 0.03, true);
  const names = g.names.filter(Boolean), by = g.by || names.at(-1), more = g.ids.length - 1, t = by ? by + (more ? ` і ще ${more}` : '') : more ? `Так бажають ${g.ids.length}` : '';
  if (t && h.phase === 'hold') { const s = H * 0.038; ctx.globalAlpha = cl(h.t * 3); ctx.font = `650 ${s}px Commissioner,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineJoin = 'round'; ctx.lineWidth = s * 0.25; ctx.strokeStyle = '#0a1432d9'; const y = g.y + g.m.h * U / 2 + H * 0.042; ctx.strokeText(t, g.x, y); ctx.fillStyle = '#ffe19a'; ctx.fillText(t, g.x, y); ctx.globalAlpha = 1; }
}
function launch(g, fresh, sticky) { hero = { g, fresh, sticky, phase: 'in', t: 0, x: fresh && !g.u ? C.x + rand(-0.25, 0.25) * W * 0.5 : g.x, y: fresh && !g.u ? H * 1.25 : g.y, u: g.u || H * 0.012 }; if (!fresh) g.by = ''; }

/* ---------- фінал: усі вогники складаються в рік ---------- */
function startFinale() {
  if (fin || !groups.size) return; hero = null; $('#pick').hidden = true; document.body.classList.add('finale');
  const d = new Date(), m = d.getMonth(), ny = m >= 10 || m === 0, text = ny ? String(d.getFullYear() + (m ? 1 : 0)) : '♥', cw = 700, c = document.createElement('canvas'); c.width = cw; c.height = 300; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${ny ? 260 : 330}px "Yeseva One",Georgia,serif`; g.fillText(text, cw / 2, 165);
  const px = g.getImageData(0, 0, cw, 300).data, pts = []; for (let y = 0; y < 300; y += 7) for (let x = (y / 7 % 2) * 3.5 | 0; x < cw; x += 7) if (px[(y * cw + x) * 4 + 3] > 128) pts.push([(x - cw / 2) / cw, (y - 150) / cw]);
  pts.sort(() => Math.random() - 0.5); const S = Math.min(W * 0.92, H * 1.75), list = [...groups.values()].filter(g => g.spot);
  fin = { t: 0, ny, boom: 0, pts: pts.map(([x, y], i) => { const g = list[i]; return { g, x: W / 2 + x * S, y: H * 0.44 + y * S, sx: g ? g.x : rand(-0.1, 1.1) * W, sy: g ? g.y : H * rand(1.02, 1.5), su: g ? g.u : 0, d: g ? rand(0, 1.2) : rand(0.6, 3.2), p: rand(TAU), s: rand(0.75, 1.3) }; }) };
  $('#ask-title').ariaHidden = 'true'; tune([523, 659, 784, 1047, 1319], 0.28);
}
function finale(dt) {
  const f = fin; f.t += dt; const END = 15, out = cl((f.t - END + 2.5) / 2.5), S = H * 0.03; ctx.globalCompositeOperation = 'lighter';
  for (const p of f.pts) {
    const t = cl((f.t - p.d) / 2.6), e = inOut(t), x = lerp(p.sx, p.x, e) + Math.sin(t * Math.PI) * Math.sin(p.p) * W * 0.09, y = lerp(p.sy, p.y, e) - out * out * H * 0.5 * p.s, tw = 0.65 + 0.35 * Math.sin(now * 3 * p.s + p.p);
    if (p.g && t < 0.75) { ctx.globalCompositeOperation = 'source-over'; paint(p.g, x, y, p.su * (1 - e * 0.95), 1 - t / 0.75); ctx.globalCompositeOperation = 'lighter'; }
    const s = S * p.s * (p.g ? 0.95 : 0.52); ctx.globalAlpha = (p.g ? cl(t * 2.5) : cl(t * 6)) * tw * (1 - out); ctx.drawImage(ember, x - s, y - s, s * 2, s * 2);
  }
  ctx.globalCompositeOperation = 'source-over'; const a = cl((f.t - 5) / 1.2) * (1 - out);
  if (a > 0) { ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; const s = Math.min(H * 0.1, W * 0.075); ctx.font = `400 ${s}px "Yeseva One",serif`; ctx.shadowColor = '#04102c'; ctx.shadowBlur = s * 0.4; ctx.fillText(f.ny ? 'З Новим роком!' : 'Нехай усе здійсниться!', W / 2, H * 0.78); ctx.font = `600 ${s * 0.38}px Commissioner,sans-serif`; ctx.fillText(`У цьому небі ${wishes.size} ${plural(wishes.size, 'побажання', 'побажання', 'побажань')}`, W / 2, H * 0.78 + s * 1.05); ctx.shadowBlur = 0; ctx.globalAlpha = 1; }
  if (f.t > 4.6 && f.t < END - 2 && f.t > f.boom) { f.boom = f.t + rand(0.35, 0.8); const x = rand(0.08, 0.92) * W, y = rand(0.08, 0.4) * H, col = Math.floor(rand(4)); for (let i = 0; i < 70; i++) { const an = rand(TAU), v = rand(0.5, 1) * H * 0.42; bits.push({ x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, t: 0, l: rand(0.9, 1.9), s: H * rand(0.012, 0.026), c: col, g: 1 }); } tone(rand(90, 140), 0, 0.5, 0.12); }
  if (f.t > END) { fin = null; document.body.classList.remove('finale'); for (const g of groups.values()) { g.u = 0; g.a = 0; } nextShow = now + 7; }
}
const COL = ['#ff8fa3', '#8fd0ff', '#a5f0b8', '#ffd98a'].map(c => glow(c, 48));
function burst(x, y, n) { for (let i = 0; i < n; i++) { const a = rand(TAU), v = rand(0.05, 0.4) * H; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: rand(0.6, 1.6), s: H * rand(0.008, 0.02) }); } }
function sparks(dt) {
  ctx.globalCompositeOperation = 'lighter';
  for (let i = bits.length; i--;) { const b = bits[i]; b.t += dt; if (b.t > b.l || bits.length > 1500) { bits[i] = bits.at(-1); bits.pop(); continue; } const d = 1 - dt * 1.7; b.vx *= d; b.vy = b.vy * d + (b.g ? H * 0.09 * dt : 0); b.x += b.vx * dt; b.y += b.vy * dt; ctx.globalAlpha = 1 - b.t / b.l; ctx.drawImage(b.c === undefined ? mote : COL[b.c], b.x - b.s / 2, b.y - b.s / 2, b.s, b.s); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
function tone(f, at, len, vol) { if (!sound || !audio) return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len); }
function tune(n, gap) { n.forEach((f, i) => { tone(f, i * gap, 1.8, 0.09); tone(f * 2.76, i * gap, 0.7, 0.025); }); }
const chime = () => tune([[784, 1175], [880, 1319], [659, 988]][Math.floor(rand(3))], 0.12);

/* ---------- панель ---------- */
const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : many; };
function count() { const n = wishes.size; $('#count').textContent = n ? `${n} ${plural(n, 'побажання', 'побажання', 'побажань')} у небі` : 'Ваш ліхтарик буде першим'; }
function net(m, ms) { $('#net').hidden = !m; if (m) $('#net').textContent = m; if (ms) setTimeout(() => net(''), ms); }
const setAsk = t => { $('#ask-title').textContent = t || ASK; };
const actions = {
  finale: startFinale,
  prompt() { const d = $('#dlg-prompt'); $('#ptext').value = $('#ask-title').textContent; d.returnValue = 'no'; d.showModal(); $('#ptext').select(); },
  qr() { const d = document.body.dataset; d.qr = d.qr === 'off' ? 'big' : 'off'; $('[data-act=qr]').setAttribute('aria-pressed', d.qr !== 'off'); aim(); },
  sound() { sound = !sound; if (sound) { audio ??= new AudioContext(); audio.resume(); chime(); } $('[data-act=sound]').setAttribute('aria-pressed', sound); },
  full() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); },
  save() { if (!wishes.size) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + $('#ask-title').textContent + '\r\n\r\n' + [...wishes.values()].map(w => w.body + (w.name ? ` (${w.name})` : '')).join('\r\n')], { type: 'text/plain' })); a.download = 'pobazhannia.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); },
  clear() { $('#dlg-clear').returnValue = 'no'; $('#dlg-clear').showModal(); },
  back() { $('#pick').hidden = true; if (hero?.sticky) { hero.sticky = false; if (hero.phase === 'hold') { hero.phase = 'out'; hero.t = 0; } } },
  async remove() { const g = hero?.g; $('#pick').hidden = true; if (!g) return; const ids = [...g.ids]; try { if (!demo) await api.deleteWishes(code, key, ids); ids.forEach(drop); } catch { actions.back(); net('Побажання не прибрано: немає зв’язку. Спробуйте ще раз', 4000); } },
};
document.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (a) { a.blur(); actions[a.dataset.act](); } });
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return; const act = { KeyQ: 'qr', KeyM: 'sound', KeyF: 'full', Escape: 'back' }[e.code]; if (act) actions[act]();
  if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); startFinale(); }
});
for (const t of [ASK, ...IDEAS]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => { $('#ptext').value = t; }; $('#ideas').append(b); }
$('#ptext').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#dlg-prompt').close('yes'); } });
$('#dlg-prompt').addEventListener('close', async () => { if ($('#dlg-prompt').returnValue !== 'yes') return; const t = $('#ptext').value.trim(); try { if (!demo) await api.setPrompt(code, key, t); setAsk(t); } catch { net('Запитання не змінено: немає зв’язку. Спробуйте ще раз', 4000); } });
$('#dlg-clear').addEventListener('close', async () => { if ($('#dlg-clear').returnValue !== 'yes') return; try { if (!demo) await api.deleteWishes(code, key, null); [...wishes.keys()].forEach(drop); } catch { net('Небо не очищено: немає зв’язку. Спробуйте ще раз', 4000); } });
stage.addEventListener('click', e => { // клік по ліхтарику: показати великим, прибрати за потреби
  if (fin) return; if (!$('#pick').hidden) return actions.back(); if (hero) { hero.sticky = true; $('#pick').hidden = false; return; }
  const x = e.clientX * dpr, y = e.clientY * dpr, hit = spots.map(s => s.g).filter(g => g && Math.abs(g.x - x) < g.m.w * g.u / 2 && Math.abs(g.y - y) < g.m.h * g.u / 2).sort((a, b) => b.z - a.z)[0]; if (hit) { launch(hit, false, true); $('#pick').hidden = false; }
});
let idle; const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 3000); }; addEventListener('pointermove', wake); addEventListener('keydown', wake);
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(resize, 200); });

/* ---------- дані ---------- */
let after = 0, first = true, fails = 0;
async function poll() {
  let wait = 1500;
  try {
    const r = await api.listWishes(code, key, after, wishes.size); if (r.ids) { const ok = new Set(r.ids); for (const id of [...wishes.keys()]) if (!ok.has(id)) drop(id); }
    for (const w of r.wishes) { add(w, !first); after = w.seq; } first = false; if (fails) { fails = 0; net(''); }
  } catch (e) { if (e.message === 'not_host') return net('Цей захід видалено або посилання неповне. Відкрийте екран зі списку заходів'); if (++fails > 1) net('Немає зв’язку. Нові побажання з’являться, щойно він повернеться'); wait = Math.min(15000, 2000 * fails); }
  setTimeout(poll, wait);
}
async function boot() {
  $('[data-act=qr]').setAttribute('aria-pressed', true); $('[data-act=sound]').setAttribute('aria-pressed', false); setAsk(''); count(); drawQr($('#qr'), new URL(`s/${demo ? 'wish.html' : ''}?${code}`, location.href.split(/[?#]/)[0]).href);
  await Promise.race([Promise.all(['400 40px "Yeseva One"', '650 40px Commissioner'].map(f => document.fonts.load(f, 'Їa2'))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  resize(); wake(); requestAnimationFrame(frame); const lock = () => navigator.wakeLock?.request('screen').catch(() => {}); lock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) lock(); });
  if (demo) { const { DEMO } = await import('./wish-words.js'), n = Math.min(200, +params.get('demo') || 24), one = (i, f) => add({ id: 'd' + i, body: DEMO[i % DEMO.length][0] + (i >= DEMO.length * 2 ? ' ' + i : ''), name: DEMO[i % DEMO.length][1], seq: i }, f); for (let i = 0; i < n; i++) one(i, false); let i = n; setInterval(() => { if (!document.hidden && i < n + 40) one(i++, true); }, 11000); return; }
  $('#hub').href = `party.html${location.search}#${code}.${key}`; poll();
  for (let i = 0; i < 20; i++) try { await api.setGame(code, key, 'wish'); const e = await api.getEvent(code); if (e) { setAsk(e.prompt); document.title = `${e.title}: побажання`; } break; } catch (e) { if (e.message === 'not_host') break; await new Promise(r => setTimeout(r, 3000)); }
}
boot();

import * as api from './api.js';
import './gate.js';
import { drawBackdrop, glow, rand } from './art.js';
import { drawGoat, drawJar, drawStream, goatName } from './goat.js';
import { HEAD, bleat, litres } from './goat-words.js';
import { drawQr } from './qr.js';

const $ = s => document.querySelector(s), TAU = Math.PI * 2, params = new URLSearchParams(location.search), demo = params.has('demo'), [code = '', key = ''] = demo ? ['DEMO23', ''] : api.hosted();
let host = { state: () => api.goatState(code, key), start: v => api.goatStart(code, key, v), stop: s => api.goatStop(code, key, s), kick: n => api.goatKick(code, key, n) };
const LIMIT = { 5: 60, 10: 110, 20: 200 }, MEDAL = ['#ffcb61', '#dfe8f8', '#f0a06a'];

/* ---------- стан ---------- */
const stage = $('#stage'), ctx = stage.getContext('2d'), people = new Map(), bits = [], spark = glow('#ffcb61', 64);
let W = 1, H = 1, dpr = 1, wide = true, now = 0, state = 'lobby', round = -1, startAt = 0, target = 10, barn, bulbs = [], grid = { cells: [], rows: [] }, ranked = [], podium = [], done = 0, doneAt = 0, first = true, stopping = false, sound = true, audio, count = 9, word = '', hidden = 0, facts = [], swapAt = 0;
const run = () => now - startAt, better = (a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || b.score - a.score || a.n - b.n, cap = () => wide ? 28 : 24;

function resize() {
  dpr = Math.max(0.5, Math.min(devicePixelRatio || 1, 2560 / Math.max(1, innerWidth))); W = stage.width = Math.round(innerWidth * dpr); H = stage.height = Math.round(innerHeight * dpr); wide = W / H > 1.1; drawBarn(); layout();
}
/** Комора: дошки, балки, вікна в зимову ніч і гірлянда. */
function drawBarn() {
  barn = document.createElement('canvas'); barn.width = W; barn.height = H; const g = barn.getContext('2d'); let r = 11; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, bw = H * 0.085;
  for (let x = 0, i = 0; x < W; x += bw, i++) { const v = rnd(); g.fillStyle = ['#6a4023', '#623a1f', '#70452a', '#5c351c'][i % 4]; g.fillRect(x, 0, bw + 1, H); g.fillStyle = '#2e170a59'; g.fillRect(x, 0, H * 0.0035, H); g.strokeStyle = '#3f210f40'; g.lineWidth = H * 0.0016; for (let k = 0; k < 4; k++) { const a = x + bw * (0.2 + rnd() * 0.65); g.beginPath(); g.moveTo(a, 0); g.bezierCurveTo(a + bw * 0.12 * (v - 0.5), H * 0.3, a - bw * 0.12, H * 0.6, a, H); g.stroke(); } if (v > 0.55) { const y = H * (0.15 + rnd() * 0.7); g.fillStyle = '#3f210f73'; g.beginPath(); g.ellipse(x + bw / 2, y, bw * 0.1, bw * 0.19, 0, 0, TAU); g.fill(); } }
  const night = drawBackdrop(Math.round(H * 0.5), Math.round(H * 0.3), H * 0.25); for (const x of wide ? [0.1, 0.9] : [0.16, 0.84]) { const w = H * 0.2, h = H * 0.17, a = W * x - w / 2, b = H * 0.03; g.drawImage(night, 0, 0, night.width * 0.6, night.height, a, b, w, h); g.strokeStyle = '#3b1f0e'; g.lineWidth = H * 0.014; g.strokeRect(a, b, w, h); g.lineWidth = H * 0.007; g.beginPath(); g.moveTo(a + w / 2, b); g.lineTo(a + w / 2, b + h); g.moveTo(a, b + h / 2); g.lineTo(a + w, b + h / 2); g.stroke(); g.fillStyle = '#f4f8ff'; g.beginPath(); g.ellipse(a + w / 2, b + h, w * 0.56, H * 0.012, 0, Math.PI, 0); g.fill(); }
  const f = g.createRadialGradient(W / 2, H * 0.35, H * 0.1, W / 2, H * 0.45, W * 0.72); f.addColorStop(0, '#ffb14a40'); f.addColorStop(0.5, '#ff9a3a14'); f.addColorStop(1, '#1a0b0499'); g.fillStyle = f; g.fillRect(0, 0, W, H);
  bulbs = []; const n = wide ? 5 : 3, col = ['#ffcb61', '#ff6b86', '#7fd0ff', '#7fe0a8']; g.strokeStyle = '#1d0d05'; g.lineWidth = H * 0.0035; for (let i = 0; i < n; i++) { const a = W * i / n, b = W * (i + 1) / n, dip = H * 0.045; g.beginPath(); g.moveTo(a, 0); g.quadraticCurveTo((a + b) / 2, dip * 2, b, 0); g.stroke(); for (let k = 1; k < 8; k++) { const q = k / 8; bulbs.push({ x: a + (b - a) * q, y: 4 * dip * q * (1 - q) + H * 0.004, c: glow(col[(i + k) % 4], 64), p: i * 3 + k }); } }
}
function layout() {
  const all = [...people.values()], lobby = state === 'lobby', x0 = W * 0.025, y0 = lobby ? H * 0.06 : H * (wide ? 0.185 : 0.17), w = lobby && wide ? W * 0.665 : W * 0.95, h = lobby ? (wide ? H * 0.9 : H * 0.66) : H * (wide ? 0.8 : 0.8), n = Math.max(lobby ? 4 : 1, Math.min(cap(), all.length)); let best = { s: 0 };
  for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), s = Math.min(w / c / 1.5, h / r / 1.33, H * 0.42); if (s > best.s + 0.01) best = { s, c, r }; }
  const { s, c, r } = best, ch = Math.min(h / r, s * 1.6), top = y0 + (h - ch * r) / 2; grid = { s, ch, rows: Array.from({ length: r }, (_, i) => top + ch * (i + 1) - s * 0.33), cells: [], x0, w };
  for (let i = 0; i < n; i++) { const row = Math.floor(i / c), inRow = row === r - 1 ? n - c * (r - 1) : c, cw = Math.min(w / inRow, s * 2.1); grid.cells.push({ x: x0 + w / 2 + (i % c - (inRow - 1) / 2) * cw, y: grid.rows[row], cw }); }
  hidden = Math.max(0, all.length - n); let on = all.filter(p => p.slot != null && p.slot < n); for (const p of all) if (!on.includes(p)) p.slot = null; const free = new Set(grid.cells.map((_, i) => i)); on.forEach(p => free.delete(p.slot));
  for (const p of all) if (p.slot == null && free.size) { p.slot = Math.min(...free); free.delete(p.slot); on.push(p); }
  // хто не вмістився, але надоїв більше: займає місце найповільнішого, не частіше ніж раз на 1,5 с
  if (hidden && state === 'run' && run() > 4 && now - swapAt > 1.5) { const weak = [...on].sort(better).at(-1), strong = all.filter(p => p.slot == null).sort(better)[0]; if (strong && (strong.score > weak.score + 0.25 || strong.fin != null && weak.fin == null)) { strong.slot = weak.slot; strong.x = null; strong.a = 0; weak.slot = null; swapAt = now; } }
}

/* ---------- дані ---------- */
function apply(s) {
  const t = performance.now() / 1000, est = t - s.run; if (s.round !== round) { round = s.round; startAt = est; done = 0; for (const p of people.values()) Object.assign(p, { score: 0, shown: 0, rate: 0, oops: 0, fin: null }); } else startAt = Math.min(startAt, est); target = s.target;
  const ids = new Set(), was = people.size; for (const r of s.players) {
    ids.add(r.n); let p = people.get(r.n); if (!p) { p = { n: r.n, shown: r.score, rate: 0, huff: 0, a: 0, x: null, slot: null, at: t, oops: r.oops, score: r.score }; people.set(r.n, p); if (!first && audio && sound) bleat(audio, 0.05, 0, 0.85 + (r.n % 5) * 0.1); }
    if (r.oops > p.oops && state === 'run') p.huff = 1; if (r.score > p.score) { p.rate += ((r.score - p.score) / Math.max(0.3, t - p.at) - p.rate) * 0.6; p.at = t; } Object.assign(p, { name: r.name, look: r.look, score: r.score, mood: r.mood, streak: r.streak, oops: r.oops, fin: r.fin, on: r.on });
  }
  for (const n of [...people.keys()]) if (!ids.has(n)) people.delete(n); ranked = [...people.values()].sort(better); ranked.forEach((p, i) => { p.rank = i + 1; }); if (s.state !== state) enter(s.state); if (people.size !== was || hidden || first) layout(); first = false;
  const n = people.size; $('#count').textContent = n ? `${n} ${plural(n, 'коза чекає', 'кози чекають', 'кіз чекають')} на доярів` : 'Кози ще сплять. Розбудіть їх першими'; $('#host .main-btn').disabled = !n;
  const fin = ranked.filter(p => p.fin != null); if (state === 'run' && fin.length > done) { done = fin.length; if (done <= 3) { say2(`${['Перший', 'Другий', 'Третій'][done - 1]} бутель: ${fin[done - 1].name}!`); if (audio && sound) { bleat(audio, 0.16); bleat(audio, 0.12, 0.35, 1.25); } } }
  if (state === 'run' && !stopping) { const need = Math.min(3, ranked.filter(p => p.on || p.score > 0).length), enough = need && fin.length >= need && s.run - fin[need - 1].fin > 2.6, late = fin.length && s.run - fin[0].fin > 14; if (s.run > 5 && (enough || late) || s.run > (LIMIT[target] || target * 11)) stop('done'); }
}
const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : many; };
function enter(next) {
  state = next; document.body.dataset.state = next; $('#again').hidden = next !== 'done'; if (next !== 'done') bits.length = 0; if (next === 'run') { count = 9; word = ''; }
  if (next === 'done') { doneAt = now; podium = ranked.filter(p => p.score > 0).slice(0, 3); podium.forEach((p, i) => { p.jump = 0.5 + (podium.length - 1 - i) * 1.2; p.landed = false; });
    const sum = ranked.reduce((a, p) => a + p.score, 0), cups = Math.round(sum / 0.2), calm = [...ranked].sort((a, b) => b.streak - a.streak)[0], sad = [...ranked].sort((a, b) => b.oops - a.oops)[0]; facts = [`Разом надоїли ${litres(sum)}. Вистачить на ${cups} ${plural(cups, 'чашку', 'чашки', 'чашок')} какао`]; if (calm?.streak > 5) facts.push(`Найлагідніші руки: ${calm.name}, ${calm.streak} ${plural(calm.streak, 'раз', 'рази', 'разів')} без помилки`); if (sad?.oops > 0) facts.push(`Найбільше ображалася ${goatName(sad.look)} (${sad.name}): ${sad.oops} ${plural(sad.oops, 'раз', 'рази', 'разів')}`); }
  layout();
}
async function stop(to) { stopping = true; try { await host.stop(to); if (to === 'lobby') round = -1; await refresh(true); } catch { net('Немає зв’язку. Спробуйте ще раз', 4000); } stopping = false; }
let busy = null, fails = 0;
async function refresh(again) { if (busy) { await busy.catch(() => {}); if (!again) return; } busy = host.state(); try { apply(await busy); if (fails) { fails = 0; net(''); } } finally { busy = null; } }
async function poll() { let wait = state === 'run' ? 430 : 1200; try { await refresh(); } catch (e) { if (e.message === 'not_host') return net(''); if (++fails > 2) net('Немає зв’язку. Кози зачекають, щойно він повернеться, продовжимо'); wait = Math.min(5000, 600 * fails); } setTimeout(poll, wait); }

/* ---------- звук ---------- */
function tone(f, at, len, vol = 0.12) { if (!sound || !audio) return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len); }
function wakeAudio() { try { audio ??= new AudioContext(); audio.resume(); } catch { /* без звуку */ } }

/* ---------- кадр ---------- */
const ease = (dt, k) => 1 - Math.exp(-dt * k);
function label(t, x, y, size, align = 'center', color = '#fff', max, face = '700 {}px Commissioner,sans-serif') { ctx.font = face.replace('{}', Math.round(size)); ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.2; ctx.strokeStyle = '#2a150be6'; ctx.strokeText(t, x, y, max); ctx.fillStyle = color; ctx.fillText(t, x, y, max); }
const DISPLAY = '400 {}px "Yeseva One",serif';
function frame(ms) {
  const dt = Math.min(0.05, Math.max(0, ms / 1000 - now)) || 0.016; now = ms / 1000; ctx.globalAlpha = 1; ctx.drawImage(barn, 0, 0); ctx.globalCompositeOperation = 'lighter'; for (const b of bulbs) { const k = 0.6 + 0.4 * Math.sin(now * 1.8 + b.p * 1.7), s = H * 0.06 * k; ctx.globalAlpha = 0.5 + k * 0.5; ctx.drawImage(b.c, b.x - s / 2, b.y - s / 2, s, s); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (state !== 'done' || now - doneAt < 0.7) farm(dt); if (state === 'done') finale(); particles(dt); hud(); requestAnimationFrame(frame);
}
function farm(dt) {
  const { s, rows } = grid, live = state === 'run' && run() > 0; for (const y of rows) shelf(y);
  for (const p of people.values()) {
    if (p.slot == null || !grid.cells[p.slot]) continue; const c = grid.cells[p.slot], gx = c.x - s * 0.15; if (p.x == null) { p.x = gx; p.y = c.y - (state === 'lobby' ? s * 0.5 : 0); p.s = s; } p.x += (gx - p.x) * ease(dt, 5); p.y += (c.y - p.y) * ease(dt, 7); p.s += (s - p.s) * ease(dt, 5); p.a = Math.min(1, p.a + dt * 1.8); p.huff = Math.max(0, p.huff - dt * 0.9);
    if (now - p.at > 1.6) p.rate *= 1 - ease(dt, 4); p.shown = Math.min(target, Math.max(p.shown, Math.min(p.score + p.rate * 0.5, p.shown + p.rate * dt + (p.score - p.shown) * ease(dt, 2)))); const flow = live && p.fin == null ? Math.min(1, p.rate / 0.26) : 0, full = p.fin != null, jx = p.x + p.s * 0.68, w = p.s * 0.29;
    ctx.globalAlpha = p.a * (p.on ? 1 : 0.45); drawGoat(ctx, { x: p.x, y: p.y, s: p.s, look: p.look, t: now, mood: full ? 1 : live ? p.mood : 0.35, huff: p.huff, hop: full ? Math.abs(Math.sin(now * 6 + p.n)) * 0.07 : 0 }); ctx.globalAlpha = p.a * (p.on ? 1 : 0.45);
    if (state !== 'lobby') { drawStream(ctx, p.x + p.s * 0.19, p.y - p.s * 0.17, jx, p.y - w * 1.5, p.s * 0.026, flow, now); ctx.globalAlpha = p.a; drawJar(ctx, jx, p.y, w, (full ? target : p.shown) / target, now + p.n, flow, full); } else drawJar(ctx, jx, p.y, w, 0, now, 0);
    ctx.globalAlpha = 1;
  }
  // дощечки окремим проходом, щоб сердечка сусідів знизу не закривали імен
  for (const p of people.values()) { const c = p.slot != null && grid.cells[p.slot]; if (!c || p.x == null) continue; ctx.globalAlpha = p.a * (p.on ? 1 : 0.45); plate(p, c); } ctx.globalAlpha = 1;
  for (const p of people.values()) if (p.slot != null && p.huff > 0.35) label('Ме-е-е!', p.x + p.s * 0.2, p.y - p.s * (0.74 + (1 - p.huff) * 0.1), p.s * 0.17, 'center', '#ffe1a6', undefined, DISPLAY);
}
function shelf(y) { const { s, x0, w } = grid, h = s * 0.075; ctx.fillStyle = '#d9a441'; ctx.fillRect(x0 - W * 0.01, y - h * 0.3, w + W * 0.02, h * 0.6); ctx.strokeStyle = '#f0c46a'; ctx.lineWidth = Math.max(1, s * 0.012); ctx.beginPath(); for (let i = 0, n = Math.round(w / (s * 0.09)); i <= n; i++) { const a = x0 + w * i / n, q = Math.sin(i * 12.9) * s * 0.05; ctx.moveTo(a, y + h * 0.3); ctx.lineTo(a + q, y - h * 0.35 - Math.abs(q) * 0.5); } ctx.stroke(); ctx.fillStyle = '#4a2812'; ctx.fillRect(x0 - W * 0.014, y + h * 0.25, w + W * 0.028, h * 1.1); ctx.fillStyle = '#7d4c29'; ctx.fillRect(x0 - W * 0.014, y + h * 0.25, w + W * 0.028, h * 0.35); }
function plate(p, c) { // дощечка з ім'ям
  const s = p.s, w = Math.min(c.cw * 0.94, s * 1.42), h = s * 0.235, x = c.x, y = p.y + s * 0.17, top = p.rank <= 3 && p.score > 0 && state !== 'lobby', txt = state === 'lobby' ? goatName(p.look) : litres(p.fin != null ? target : p.shown); ctx.fillStyle = '#2a120677'; ctx.beginPath(); ctx.roundRect(x - w / 2 + s * 0.012, y - h / 2 + s * 0.018, w, h, h * 0.28); ctx.fill(); ctx.fillStyle = top ? MEDAL[p.rank - 1] : '#f3dcb6'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h * 0.28); ctx.fill();
  const fs = h * 0.56, pad = h * 0.36; ctx.fillStyle = '#3a1d0c'; ctx.textBaseline = 'middle'; ctx.font = `700 ${Math.round(fs * (state === 'lobby' ? 0.8 : 1))}px Commissioner,sans-serif`; ctx.textAlign = 'right'; const rw = ctx.measureText(txt).width; if (state === 'lobby') ctx.fillStyle = '#8a5a30'; ctx.fillText(txt, x + w / 2 - pad, y + h * 0.04); ctx.fillStyle = '#3a1d0c'; ctx.font = `700 ${Math.round(fs)}px Commissioner,sans-serif`; ctx.textAlign = 'left'; ctx.fillText(p.name, x - w / 2 + pad, y + h * 0.04, w - rw - pad * 2.7);
  if (top) { const r = s * 0.105, mx = p.x - s * 0.44, my = p.y - s * 0.2; ctx.fillStyle = MEDAL[p.rank - 1]; ctx.strokeStyle = '#3a1d0c'; ctx.lineWidth = s * 0.014; ctx.beginPath(); ctx.arc(mx, my, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#3a1d0c'; ctx.textAlign = 'center'; ctx.font = `400 ${Math.round(r * 1.35)}px "Yeseva One",serif`; ctx.fillText(p.rank, mx, my + r * 0.06); }
}
/* переможці вистрибують на тюки сіна */
function finale() {
  const t = now - doneAt, k = Math.min(1, t / 0.6); ctx.fillStyle = `rgba(30,13,5,${0.62 * k})`; ctx.fillRect(0, 0, W, H); if (!podium.length) return label('Кози сьогодні не в гуморі. Спробуйте ще раз!', W / 2, H * 0.45, H * 0.055, 'center', '#fff', W * 0.9, DISPLAY);
  const cx = wide ? W * 0.385 : W * 0.5, bw = wide ? W * 0.215 : W * 0.3, base = wide ? H * 0.83 : H * 0.6, hs = [0.27, 0.18, 0.12].map(v => v * H * (wide ? 1 : 0.75)), pos = [0, -1, 1]; label('Королі надоїв', cx, H * 0.075, H * 0.08, 'center', '#fff', undefined, DISPLAY);
  [2, 1, 0].filter(i => podium[i]).forEach(i => { const p = podium[i], x = cx + pos[i] * bw, up = 1 - Math.pow(1 - Math.min(1, Math.max(0, t - 0.15) / 0.6), 3), h = hs[i] * up, top = base - h; bale(x, top, bw * 0.94, h, i, up); const j = Math.min(1, (t - p.jump) / 0.85); if (j <= 0) return; const s = Math.min(bw * 0.72, H * (i ? 0.27 : 0.33)), gx = -W * 0.15 + (x - s * 0.13 + W * 0.15) * (1 - (1 - j) ** 2), gy = top - Math.sin(j * Math.PI) * H * 0.26; if (j >= 1 && !p.landed) { p.landed = true; confetti(x, top - H * 0.15, i ? 45 : 140); if (audio && sound) bleat(audio, i ? 0.12 : 0.2, 0, [1, 1.2, 0.85][i]); [523, 659, 784].slice(0, 3 - i).forEach((f, q) => tone(f, q * 0.13, 0.45)); }
    const hop = j >= 1 ? Math.abs(Math.sin((t - p.jump) * 5)) * (i ? 0.03 : 0.09) : 0; if (!i && j >= 1) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3; ctx.drawImage(spark, x - H * 0.36, top - H * 0.42, H * 0.72, H * 0.72); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } drawGoat(ctx, { x: gx, y: gy, s, look: p.look, t: now, mood: 1, hop }); if (j >= 1) { drawJar(ctx, x + s * 0.55, top, s * 0.27, p.score / target, now, 0.3, p.fin != null); label(p.name, x, top - s * 1.13 - H * 0.03, H * (i ? 0.042 : 0.054), 'center', i ? '#fff' : '#ffcb61', bw * 0.98); label(p.fin != null ? p.fin.toFixed(1).replace('.', ',') + ' с' : litres(p.score), x, base - H * 0.025, H * 0.026, 'center', '#fff', bw * 0.9); } });
  const a = Math.min(1, Math.max(0, t - 3.4)); if (a <= 0) return; ctx.globalAlpha = a; const rest = ranked.filter(p => p.score > 0).slice(3, wide ? 10 : 6); rest.forEach((p, i) => { const y = wide ? H * (0.12 + i * 0.07) : H * (0.655 + i * 0.036), x = wide ? W * 0.735 : W * 0.2, s = H * (wide ? 0.033 : 0.024); label(String(p.rank), x, y, s, 'right', '#ffe1a6'); drawGoat(ctx, { x: x + s * 1.6, y: y + s * 0.75, s: s * 1.7, look: p.look, t: now + i, mood: 0.4 }); ctx.globalAlpha = a; label(p.name, x + s * 3, y, s, 'left', '#fff', W * 0.12); label(litres(p.score), x + (wide ? W * 0.225 : W * 0.56), y, s * 0.88, 'right', '#ffe1a6'); });
  facts.forEach((f, i) => label(f, wide ? cx : W / 2, (wide ? H * 0.872 : H * 0.78) + i * H * 0.04, H * (wide ? 0.0285 : 0.021), 'center', i ? '#ffe9cb' : '#ffcb61', W * (wide ? 0.66 : 0.94))); ctx.globalAlpha = 1;
}
function bale(x, y, w, h, i, up) { if (h < 2) return; ctx.save(); ctx.beginPath(); ctx.roundRect(x - w / 2, y, w, h, H * 0.014); ctx.clip(); const f = ctx.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, '#f3cd74'); f.addColorStop(1, '#c08a30'); ctx.fillStyle = f; ctx.fillRect(x - w / 2, y, w, h); ctx.strokeStyle = '#a8741f73'; ctx.lineWidth = H * 0.002; ctx.beginPath(); for (let k = 0; k < 90; k++) { const a = x - w / 2 + (k * 0.618 % 1) * w, b = y + (k * 0.377 % 1) * h; ctx.moveTo(a, b); ctx.lineTo(a + H * 0.03 * Math.sin(k), b + H * 0.007); } ctx.stroke(); ctx.fillStyle = '#d3294c'; for (const q of [-0.32, 0.32]) ctx.fillRect(x + q * w - H * 0.006, y, H * 0.012, h); ctx.restore(); if (up > 0.95) { ctx.fillStyle = MEDAL[i]; ctx.strokeStyle = '#3a1d0c'; ctx.lineWidth = H * 0.003; const r = H * 0.034; ctx.beginPath(); ctx.arc(x, y + r * 1.35, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#3a1d0c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `400 ${Math.round(r * 1.3)}px "Yeseva One",serif`; ctx.fillText(i + 1, x, y + r * 1.4); } }
function confetti(x, y, n) { for (let i = 0; i < n; i++) { const a = rand(TAU), v = rand(0.1, 0.7) * H; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - H * 0.35, t: 0, l: rand(1.4, 2.8), s: H * rand(0.006, 0.012), c: ['#ffcb61', '#e8395c', '#58bfff', '#7fe0a8', '#fff'][i % 5], r: rand(TAU) }); } }
function particles(dt) { for (let i = bits.length; i--;) { const b = bits[i]; b.t += dt; if (b.t > b.l) { bits[i] = bits.at(-1); bits.pop(); continue; } b.vy += H * 0.75 * dt; b.vx *= 1 - dt * 1.4; b.vy *= 1 - dt * 0.9; b.x += b.vx * dt; b.y += b.vy * dt; ctx.globalAlpha = Math.min(1, (b.l - b.t) * 2); ctx.fillStyle = b.c; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r + b.t * 6); ctx.scale(1, Math.cos(b.t * 9 + b.r)); ctx.fillRect(-b.s, -b.s * 0.6, b.s * 2, b.s * 1.2); ctx.restore(); } ctx.globalAlpha = 1; }
function hud() {
  if (state !== 'run') return; const t = run(), n = Math.ceil(-t); if (t < 0) { if (n !== count && n <= 3) { count = n; bang(String(n)); tone(440, 0, 0.25, 0.16); } return say(n > 3 ? 'Руки зігріли?' : '', n > 3 ? `Ціль: ${target} л молока. Хто перший наповнить бутель?` : ''); }
  if (count !== 0) { count = 0; if (t < 2) { bang('Доїмо!', true); tone(880, 0, 0.7, 0.18); } } const left = Math.ceil((LIMIT[target] || target * 11) - t); say(HEAD[Math.floor(t / 7) % HEAD.length], left <= 10 ? `Кози йдуть спати за ${Math.max(0, left)} с!` : `Дійки по черзі: жовта, блакитна. Ціль ${target} л` + (hidden ? `. Ще ${hidden} ${plural(hidden, 'коза доїться', 'кози дояться', 'кіз дояться')} за дверима` : ''));
}
function say(a, b) { if (a + '|' + b === word) return; word = a + '|' + b; $('#word').textContent = a; $('#sub').textContent = b; }
function bang(t, text) { const el = $('#big'); el.className = ''; void el.offsetWidth; el.textContent = t; el.className = text ? 'hit text' : 'hit'; }
function say2(t) { const el = $('#big'); el.className = ''; void el.offsetWidth; el.textContent = t; el.className = 'stay text'; confetti(W / 2, H * 0.4, 50); }

/* ---------- керування ---------- */
let netT; function net(m, ms) { clearTimeout(netT); $('#net').hidden = !m; if (m) $('#net').textContent = m; if (ms) netT = setTimeout(() => net(''), ms); }
let goal = 10; try { goal = +localStorage.fyGoatGoal || 10; } catch { /* приватний режим */ } function setGoal(v) { goal = v; try { localStorage.fyGoatGoal = v; } catch { /* приватний режим */ } document.querySelectorAll('[data-goal]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.goal === v)); }
const actions = {
  async start() { if (state === 'run' || stopping || !people.size) return; wakeAudio(); stopping = true; try { await host.start(goal); await refresh(true); } catch { net('Доїння не почалося: немає зв’язку. Спробуйте ще раз', 4000); } stopping = false; },
  lobby() { stop('lobby'); }, finish() { if (state === 'run') stop('done'); }, sound() { sound = !sound; if (sound) { wakeAudio(); bleat(audio, 0.12); } $('[data-act=sound]').setAttribute('aria-pressed', sound); }, full() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); },
};
document.addEventListener('click', e => { const v = e.target.closest('[data-goal]'), a = e.target.closest('[data-act]'); if (v) setGoal(+v.dataset.goal); if (a) { a.blur(); actions[a.dataset.act](); } });
document.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || $('#ask').open) return; const act = { KeyM: 'sound', KeyF: 'full' }[e.code]; if (act) actions[act](); if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); actions.start(); } });
stage.addEventListener('click', e => { if (state !== 'lobby') return; const x = e.clientX * dpr, y = e.clientY * dpr, p = [...people.values()].find(p => { const c = grid.cells[p.slot]; return c && Math.abs(c.x - x) < c.cw / 2 && y < c.y + grid.s * 0.3 && y > c.y - grid.s; }); if (!p) return; const d = $('#ask'); d.querySelector('p').textContent = `«${p.name}» більше не зможе приєднатися з цього телефона.`; d.returnValue = 'no'; d.onclose = async () => { if (d.returnValue === 'yes') try { await host.kick(p.n); await refresh(true); } catch { net('Не вдалося: немає зв’язку', 4000); } }; d.showModal(); });
let idle; const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 3000); }; addEventListener('pointermove', wake); addEventListener('keydown', wake); let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(resize, 200); });
async function boot() {
  if (demo) { const { GoatSim } = await import('./goat-sim.js'); host = new GoatSim(Math.min(300, +params.get('demo') || 12)); } else $('#hub').href = `party.html${location.search}#${code}`;
  now = performance.now() / 1000; setGoal(goal); $('[data-act=sound]').setAttribute('aria-pressed', true); drawQr($('#qr'), new URL(`s/${demo ? 'goat.html' : ''}?${code}`, location.href.split(/[?#]/)[0]).href);
  await Promise.race([Promise.all(['400 40px "Yeseva One"', '700 40px Commissioner'].map(f => document.fonts.load(f, 'Їa'))), new Promise(r => setTimeout(r, 2500))]).catch(() => {}); resize(); wake(); requestAnimationFrame(frame); poll();
  const lock = () => navigator.wakeLock?.request('screen').catch(() => {}); lock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) lock(); });
  if (!demo) for (let i = 0; i < 20; i++) try { await api.setGame(code, key, 'goat'); break; } catch (e) { if (e.message === 'not_host') break; await new Promise(r => setTimeout(r, 3000)); }
}
boot();

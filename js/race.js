import * as api from './api.js';
import { drawBackdrop, glow, rand } from './art.js';
import { drawCar } from './cars.js';
import { drawQr } from './qr.js';
import { cheer } from './race-words.js';

const $ = s => document.querySelector(s), TAU = Math.PI * 2;
const params = new URLSearchParams(location.search), demo = params.has('demo');
const [code = '', key = ''] = demo ? ['DEMO23', ''] : location.hash.slice(1).split('.');
let host = { state: () => api.raceState(code, key), start: s => api.raceStart(code, key, s), stop: s => api.raceStop(code, key, s), kick: n => api.raceKick(code, key, n) };

/* ---------- стан ---------- */
const stage = $('#stage'), ctx = stage.getContext('2d');
const cars = new Map();                 // n → машинка на екрані
let W = 1, H = 1, dpr = 1, wide = true, now = 0, state = 'lobby', round = -1, startAt = 0, seconds = 60, target = 39;
let lanes = [], laneH = 50, roadY = 0, carW = 80, carWv = 80, Z = 1, cam = 0, sky, scroll = 0, doneAt = 0, lastSwap = 0;
let ranked = [], podium = [], finishers = 0, sound = true, audio, lastCount = 0, word = '', firstPoll = true, stopping = false;
const bits = [], puff = glow('#dbe8ff', 48), gold = glow('#ffcb61', 256);
const run = () => now - startAt;

function resize() {
  dpr = Math.max(0.5, Math.min(devicePixelRatio || 1, 2560 / Math.max(1, innerWidth)));
  W = stage.width = Math.round(innerWidth * dpr); H = stage.height = Math.round(innerHeight * dpr); wide = W / H > 1.1;
  sky = drawBackdrop(W, H, H * 0.27); setLanes(true);
}
const maxLanes = () => wide ? 12 : 18;
/** Скільки доріжок малювати: усі гравці або топ, що ще читається з кінця залу. */
function setLanes(force) {
  const n = Math.max(4, Math.min(maxLanes(), cars.size)); if (n === lanes.length && !force) return;
  const old = lanes; lanes = Array.from({ length: n }, (_, i) => old[i] || null);
  for (const c of old.slice(n)) if (c) c.lane = -1;
  laneH = Math.min(H * 0.115, H * 0.68 / n); roadY = H * 0.29 + Math.max(0, (H * 0.68 - laneH * n) * 0.42);
  carW = Math.min(laneH * 1.85, W * 0.13);
}
const laneY = i => roadY + laneH * (i + 0.84);

/* ---------- доріжки: хто на екрані ---------- */
const better = (a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || b.score - a.score || a.n - b.n;
function place(c, i) { lanes[i] = c; c.lane = i; }
function assign() {
  ranked = [...cars.values()].sort(better); ranked.forEach((c, i) => { c.rank = i + 1; });
  const L = lanes.length;
  for (let i = 0; i < L; i++) if (lanes[i] && cars.get(lanes[i].n) !== lanes[i]) lanes[i] = null;
  for (const c of ranked) { const i = lanes.indexOf(null); if (i < 0) break; if (c.lane < 0) { place(c, i); c.y = laneY(i); } }
  // хтось із-за меж екрана прорвався в топ: забирає доріжку в останнього
  const up = ranked.slice(0, L).find(c => c.lane < 0);
  if (up && state === 'run' && run() > 1.5 && now - lastSwap > 0.45) {
    const low = [...lanes].sort(better).at(-1); if (better(up, low) >= 0) return;
    const i = low.lane; low.lane = -1; low.exit = 1; place(up, i); up.y = laneY(i); up.a = 0; up.enter = 1; lastSwap = now;
  }
}

/* ---------- дані ---------- */
function apply(s) {
  const t = performance.now() / 1000, est = t - s.run;
  if (s.round !== round) { round = s.round; startAt = est; finishers = 0; for (const c of cars.values()) Object.assign(c, { shown: 0, v: 0, score: 0, fin: null, done: false, base: 0, baseT: t }); }
  else startAt = Math.min(startAt, est);          // найменша затримка мережі дає найточніший старт
  target = s.target;
  const ids = new Set();
  for (const r of s.racers) {
    ids.add(r.n); let c = cars.get(r.n);
    if (!c) { c = { n: r.n, lane: -1, shown: s.state === 'run' ? r.score / s.target : 0, v: 0, roll: 0, a: 0, lv: 0, x: firstPoll ? W * 0.3 : -W * 0.1, y: H * 0.7, w: carW, born: t, base: 0, baseT: t }; cars.set(r.n, c); if (!firstPoll) blip(520 + (cars.size % 8) * 60); }
    const p = Math.min(1, r.score / s.target);
    if (p > c.base) { const v = (p - c.base) / Math.max(0.3, t - c.baseT); c.v += (v - c.v) * 0.5; c.base = p; c.baseT = t; }
    Object.assign(c, { name: r.name, look: r.look, score: r.score, level: r.level, fin: r.fin, on: r.on });
  }
  for (const [n, c] of cars) if (!ids.has(n)) { cars.delete(n); if (c.lane >= 0) lanes[c.lane] = null; }
  setLanes(); assign(); firstPoll = false;
  if (s.state !== state) enter(s.state, s);
  const fin = ranked.filter(c => c.fin != null);
  if (state === 'run' && fin.length > finishers) { finishers = fin.length; if (finishers <= 3) announce(`${finishers} місце: ${fin[finishers - 1].name}`, true); fanfare(finishers === 1); }
  const n = cars.size, a = n % 10, b = n % 100;
  $('#count').textContent = n ? `${n} ${a === 1 && b !== 11 ? 'гравець' : a > 1 && a < 5 && (b < 12 || b > 14) ? 'гравці' : 'гравців'} на старті` : 'Чекаємо на перших гравців';
  $('#host .main-btn').disabled = !n;
  // кінець: троє на п'єдесталі (або всі, хто є), чи вийшов час
  if (state === 'run' && !stopping) {
    const need = Math.min(3, ranked.filter(c => c.score > 0 || c.on).length), last = fin[need - 1];
    if ((run() > 5 && need && last && s.run - last.fin > 2.8) || s.run > seconds * 1.35) stop('done');
  }
}
function enter(next, s) {
  state = next; document.body.dataset.state = next; $('#again').hidden = next !== 'done'; bits.length = 0;
  if (next === 'done') { doneAt = now; podium = ranked.filter(c => c.score > 0).slice(0, 3); podium.forEach((c, i) => { c.jump = 0.5 + (Math.min(3, podium.length) - 1 - i) * 1.25; c.landed = false; }); }
  if (next === 'run') { seconds = s.seconds; lastCount = 9; Z = 5 * W; cam = 0; }
  if (next === 'lobby') for (const c of cars.values()) c.shown = 0;
}
async function stop(to) {
  stopping = true;
  try { await host.stop(to); if (to === 'lobby') round = -1; await refresh(); } catch { net('Немає зв’язку. Спробуйте ще раз'); setTimeout(() => net(''), 4000); }
  stopping = false;
}
let busy = false, fails = 0;
async function refresh() {
  if (busy) return; busy = true;
  try { apply(await host.state()); if (fails) { fails = 0; net(''); } } finally { busy = false; }
}
async function poll() {
  let wait = state === 'run' ? 450 : 1200;
  try { await refresh(); }
  catch (e) {
    if (e.message === 'not_host') return net('Цей захід видалено або посилання неповне. Відкрийте екран зі списку заходів');
    if (++fails > 2) net('Немає зв’язку. Гонка продовжиться, щойно він повернеться'); wait = Math.min(5000, 600 * fails);
  }
  setTimeout(poll, wait);
}

/* ---------- звук: лише короткі сигнали, бо музику почули б мікрофони телефонів ---------- */
function tone(f, at, len, vol = 0.12, type = 'triangle') {
  if (!sound || !audio) return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
}
const blip = f => tone(f, 0, 0.16, 0.05);
function fanfare(big) { (big ? [523, 659, 784, 1047] : [659, 988]).forEach((f, i) => { tone(f, i * 0.13, 0.5); tone(f * 1.5, i * 0.13, 0.4, 0.05); }); }
function wakeAudio() { try { audio ??= new AudioContext(); audio.resume(); } catch { /* без звуку */ } }

/* ---------- кадр ---------- */
function frame(ms) {
  const dt = Math.min(0.05, Math.max(0, ms / 1000 - now)) || 0.016; now = ms / 1000;
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(sky, 0, 0);
  if (state === 'lobby') lobby(dt); else race(dt);
  if (state === 'done') finale(dt);
  particles(dt); requestAnimationFrame(frame);
}
const ease = (dt, k) => 1 - Math.exp(-dt * k);
function label(t, x, y, size, align = 'left', color = '#fff', font = '700 {}px Commissioner,sans-serif', max) {
  ctx.font = font.replace('{}', size); ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.2; ctx.strokeStyle = '#0a1432d9'; ctx.strokeText(t, x, y, max); ctx.fillStyle = color; ctx.fillText(t, x, y, max);
}

/* парковка: видно кожного, хто під'єднався */
function lobby(dt) {
  const x0 = W * 0.035, w = wide ? W * 0.63 : W * 0.93, y0 = H * 0.05, h = wide ? H * 0.88 : H * 0.66, list = [...cars.values()], n = Math.max(6, list.length);
  let best = { s: 0 }; for (let c = 1; c <= 20; c++) { const r = Math.ceil(n / c), s = Math.min(w / c, h / r * 1.5); if (s > best.s) best = { s, c, r }; }
  const cw = w / best.c, ch = Math.min(h / best.r, cw * 0.95), top = y0 + (h - ch * best.r) / 2, cwid = Math.min(cw * 0.66, ch * 0.95, W * 0.15);
  const f = ctx.createLinearGradient(0, top, 0, top + ch * best.r); f.addColorStop(0, '#28314f'); f.addColorStop(1, '#171e36');
  ctx.fillStyle = f; ctx.beginPath(); ctx.roundRect(x0 - W * 0.012, top - H * 0.012, w + W * 0.024, ch * best.r + H * 0.024, H * 0.03); ctx.fill();
  ctx.strokeStyle = '#ffffff30'; ctx.lineWidth = H * 0.003; ctx.beginPath();
  for (let r = 0; r < best.r; r++) for (let c = 1; c < best.c; c++) { ctx.moveTo(x0 + c * cw, top + r * ch + ch * 0.14); ctx.lineTo(x0 + c * cw, top + (r + 1) * ch - ch * 0.14); } ctx.stroke();
  list.forEach((c, i) => {
    const tx = x0 + (i % best.c + 0.5) * cw, ty = top + (Math.floor(i / best.c) + 0.66) * ch, px = c.x;
    c.x += (tx - c.x) * ease(dt, 4); c.y += (ty - c.y) * ease(dt, 5); c.w += (cwid - c.w) * ease(dt, 5); c.a = 1; c.roll += (c.x - px) / c.w;
    c.lv += ((c.on ? c.level : 0) - c.lv) * ease(dt, 6); ctx.globalAlpha = c.on ? 1 : 0.4;
    c.cell = [tx, top + (Math.floor(i / best.c) + 0.5) * ch, cw, ch];
    drawCar(ctx, c.look, c.x, c.y, c.w, c.roll, { hop: Math.abs(Math.sin(now * 11 + c.n)) * c.lv * c.w * 0.09, beam: c.lv });
    label(c.name, tx, top + (Math.floor(i / best.c) + 0.89) * ch, Math.min(H * 0.034, ch * 0.17), 'center', '#fff', undefined, cw * 0.92); ctx.globalAlpha = 1;
  });
}

function race(dt) {
  const t = run(), L = lanes.length, x0 = W * 0.2, x1 = W * 0.74, roadH = laneH * L; carWv += (carW - carWv) * ease(dt, 4);
  // положення: рух за оцінкою швидкості + підтягування до того, що каже сервер
  for (const c of cars.values()) {
    if (now - c.baseT > 2.2) c.v *= 1 - ease(dt, 3);
    const before = c.shown, cap = c.fin != null ? 1 : 0.992;
    c.shown = Math.max(before, Math.min(cap, before + c.v * dt + (c.base - before) * ease(dt, 1.3)));
    if (c.shown > c.base + c.v * 0.9 + 0.004) c.shown = before;
    c.spd = (c.shown - before) / Math.max(dt, 0.001); c.lv += ((state === 'run' && t > 0 ? c.level : 0) - c.lv) * ease(dt, 5);
  }
  // камера летить за лідером і віддаляється, коли поле розтягується
  const on = lanes.filter(Boolean), lead = on.length ? Math.max(...on.map(c => c.shown)) : 0, tail = on.length ? Math.min(...on.map(c => c.shown)) : 0;
  const wantZ = Math.max(1.5 * W, Math.min(5 * W, (x1 - x0) / Math.max(0.02, lead - tail)));
  Z += (wantZ - Z) * ease(dt, 0.9); const camT = Math.max(0, lead - (x1 - x0) / Z); scroll += Math.max(0, camT - cam) * W * 1.3; cam += (camT - cam) * ease(dt, 6);
  const X = p => x0 + (p - cam) * Z;
  // узбіччя й асфальт
  ctx.fillStyle = '#c9dcf6'; ctx.fillRect(0, roadY - H * 0.018, W, H); const f = ctx.createLinearGradient(0, roadY, 0, roadY + roadH); f.addColorStop(0, '#2c3557'); f.addColorStop(1, '#1a2140');
  ctx.fillStyle = f; ctx.fillRect(0, roadY, W, roadH);
  const s = ctx.createLinearGradient(0, roadY + roadH, 0, H); s.addColorStop(0, '#dfeafb'); s.addColorStop(1, '#8fb0de'); ctx.fillStyle = s; ctx.fillRect(0, roadY + roadH, W, H);
  const step = 0.02, p0 = Math.floor((cam - x0 / Z) / step) * step, p1 = cam + W / Z;
  trees(p0, p1, X);
  ctx.fillStyle = '#ffffff47'; for (let p = p0; p < p1; p += step) for (let i = 1; i < L; i++) ctx.fillRect(X(p), roadY + laneH * i - H * 0.0016, Z * step * 0.45, H * 0.0032);
  checker(X(0) + carWv * 0.56, 1, 'СТАРТ'); checker(X(1) + carWv * 0.56, 2, 'ФІНІШ');
  for (const [p, txt] of [[0.25, 'Чверть траси'], [0.5, 'Половина'], [0.75, 'Ще трішки!']]) { const x = X(p) + carWv * 0.56; if (x > -W * 0.2 && x < W * 1.2) { ctx.fillStyle = '#ffffff30'; ctx.fillRect(x, roadY, H * 0.004, roadH); label(txt, x, roadY - H * 0.008, Math.round(H * 0.024), 'center', '#ffe19a'); } }
  // машинки
  for (const c of cars.values()) {
    if (c.lane < 0) { if (!(c.exit > 0)) continue; c.exit -= dt * 2.8; c.x -= W * 0.25 * dt; if (c.exit <= 0) { c.a = 0; continue; } c.a = c.exit; }
    else {
      c.exit = 0; const over = c.fin != null && c.shown > 0.998 ? (c.over = Math.min(1, (c.over || 0) + dt * 0.8)) : (c.over = 0);
      const tx = Math.max(x0 - W * 0.03, X(c.shown)) + over * (2 - over) * carWv * 1.1;
      c.x += (tx - c.x) * (t < 0 ? ease(dt, 3.2) : ease(dt, 9)); c.y += (laneY(c.lane) - c.y) * ease(dt, 4); c.w += (carWv - c.w) * ease(dt, 4); c.a += (1 - c.a) * ease(dt, 5);
    }
    const v = Math.min(1, c.spd * 45); c.roll += (c.spd * Z * dt + (t < 0 ? 0.3 * Math.abs(laneY(Math.max(0, c.lane)) - c.y) * dt : 0)) / c.w;
    if (v > 0.15 && Math.random() < v * 0.5 && bits.length < 260) bits.push({ k: 0, x: c.x - c.w * 0.5, y: c.y - c.w * 0.03, vx: -W * rand(0.05, 0.16) * v, vy: -H * rand(0.01, 0.05), t: 0, l: rand(0.3, 0.7), s: c.w * rand(0.12, 0.3) });
    ctx.globalAlpha = c.a * (c.on ? 1 : 0.55);
    if (c.enter > 0) { c.enter -= dt * 0.9; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.max(0, c.enter); ctx.drawImage(gold, c.x - c.w * 1.2, c.y - c.w * 1.45, c.w * 2.4, c.w * 2.4); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = c.a; }
    drawCar(ctx, c.look, c.x, c.y, c.w * (1 + Math.max(0, c.enter || 0) * 0.25), c.roll, { hop: Math.abs(Math.sin(now * 16 + c.n)) * c.lv * c.w * 0.035, tilt: -c.lv * 0.045, beam: 0.35 + c.lv });
    waves(c); const fs = Math.min(H * 0.036, laneH * 0.44), medal = c.score > 0 && c.rank <= 3 ? ['#ffcb61', '#dfe8f8', '#f0a06a'][c.rank - 1] : '#fff';
    label(c.score > 0 ? `${c.rank}  ${c.name}` : c.name, c.x - c.w * 0.58, c.y - laneH * 0.22, Math.round(fs), 'right', medal, undefined, c.x - c.w * 0.58 - W * 0.008); ctx.globalAlpha = 1;
  }
  if (state === 'run') { hud(t); strip(); }
}
function trees(p0, p1, X) {
  ctx.fillStyle = '#17406a'; const step = 0.02;
  for (let p = p0; p < p1; p += step) { const i = Math.round(p / step), r = Math.abs(Math.sin(i * 91.7)), x = X(p) + r * Z * step * 0.6, h = H * (0.05 + r * 0.05), y = roadY - H * 0.012;
    if (i % 5 === 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55; ctx.drawImage(gold, x - H * 0.07, y - H * 0.17, H * 0.14, H * 0.14); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#0b1838'; ctx.fillRect(x - H * 0.002, y - H * 0.1, H * 0.004, H * 0.1); ctx.fillStyle = '#17406a'; continue; }
    ctx.fillStyle = i % 2 ? '#124a4a' : '#0f3d52'; ctx.beginPath(); for (let k = 0; k < 3; k++) { const b = y - h * k * 0.27, hw = h * (0.3 - k * 0.07); ctx.moveTo(x, b - h * 0.46); ctx.lineTo(x + hw, b); ctx.lineTo(x - hw, b); } ctx.fill(); }
}
function checker(x, cols, txt) {
  if (x < -W * 0.1 || x > W * 1.1) return; const roadH = laneH * lanes.length, q = Math.min(laneH / 3, H * 0.022), n = Math.round(roadH / q), h = roadH / n;
  for (let c = 0; c < cols * 2; c++) for (let r = 0; r < n; r++) { ctx.fillStyle = (r + c) % 2 ? '#fff' : '#141a2e'; ctx.fillRect(x + c * q, roadY + r * h, q + 0.5, h + 0.5); }
  label(txt, x + cols * q, roadY - H * 0.008, Math.round(H * 0.03), 'center', '#fff', '400 {}px "Yeseva One",serif');
}
function waves(c) { // хвилі голосу перед машинкою
  if (c.lv < 0.12 || c.fin != null) return; ctx.strokeStyle = '#ffe19a'; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const q = (now * 1.6 + i / 3) % 1; ctx.globalAlpha = c.a * (1 - q) * Math.min(1, c.lv * 1.3); ctx.lineWidth = c.w * 0.03; ctx.beginPath(); ctx.arc(c.x + c.w * 0.5, c.y - c.w * 0.26, c.w * (0.1 + q * 0.42 * (0.5 + c.lv)), -0.6, 0.6); ctx.stroke(); }
  ctx.globalAlpha = c.a * (c.on ? 1 : 0.55);
}
function strip() { // уся траса смужкою: видно й тих, хто не вмістився на доріжки
  const x = W * 0.2, w = W * 0.6, y = H * 0.215; ctx.fillStyle = '#071233b3'; ctx.beginPath(); ctx.roundRect(x - H * 0.02, y - H * 0.011, w + H * 0.04, H * 0.022, H * 0.011); ctx.fill();
  for (let i = ranked.length; i--;) { const c = ranked[i], top = i < 3 && c.score > 0; ctx.fillStyle = top ? ['#ffcb61', '#dfe8f8', '#f0a06a'][i] : '#ffffff59'; ctx.beginPath(); ctx.arc(x + w * c.shown, y, H * (top ? 0.011 : 0.006), 0, TAU); ctx.fill(); }
}
function hud(t) {
  const n = Math.ceil(-t);
  if (t < 0) { if (n !== lastCount && n <= 3) { lastCount = n; bang(String(n)); tone(440, 0, 0.25, 0.16); } setWord(n > 3 ? 'Піднесіть телефони до рота!' : '', ''); return; }
  if (lastCount !== 0) { lastCount = 0; if (t < 2) { bang('Кричіть!', true); tone(880, 0, 0.7, 0.18); } }
  const hidden = cars.size - lanes.length;
  setWord(cheer(t), 'Кричіть у телефон! Що гучніше, то швидше їде машинка' + (hidden > 0 ? `. На трасі ще ${hidden}, проривайтеся в топ-${lanes.length}!` : ''));
}
function setWord(a, b) { if (a + b === word) return; word = a + b; $('#word').textContent = a; $('#sub').textContent = b; }
function bang(t, text) { const el = $('#big'); el.className = ''; void el.offsetWidth; el.textContent = t; el.className = text ? 'hit text' : 'hit'; }
function announce(t) { const el = $('#big'); el.className = ''; void el.offsetWidth; el.textContent = t; el.className = 'stay text'; confetti(W / 2, H * 0.4, 50); }

/* п'єдестал: третій, другий, перший вистрибують по черзі */
function finale() {
  const t = now - doneAt, k = Math.min(1, t / 0.6); ctx.fillStyle = `rgba(5,12,36,${0.965 * k})`; ctx.fillRect(0, 0, W, H);
  const cx = wide ? W * 0.39 : W * 0.5, bw = wide ? W * 0.205 : W * 0.29, base = wide ? H * 0.95 : H * 0.74, hs = [0.36, 0.27, 0.2].map(v => v * H * (wide ? 1 : 0.8)), pos = [0, -1, 1], col = [['#ffd77e', '#b8761a'], ['#e3ebfa', '#7f92b8'], ['#f2a673', '#8f4a1f']];
  if (!podium.length) return label('Ніхто не зрушив з місця. Кричіть гучніше!', W * 0.5, H * 0.45, Math.round(H * 0.06), 'center', '#fff', '400 {}px "Yeseva One",serif', W * 0.9);
  label('Переможці', cx, H * 0.105, Math.round(H * 0.085), 'center', '#fff', '400 {}px "Yeseva One",serif');
  podium.forEach((c, i) => {
    const x = cx + pos[i] * bw, h = hs[i], g = ctx.createLinearGradient(0, base - h, 0, base); g.addColorStop(0, col[i][0]); g.addColorStop(1, col[i][1]);
    const up = 1 - Math.pow(1 - Math.min(1, Math.max(0, t - 0.2) / 0.6), 3), top = base - h * up; ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x - bw * 0.48, top, bw * 0.96, h * up, [H * 0.018, H * 0.018, 0, 0]); ctx.fill();
    if (up > 0.9) { ctx.fillStyle = '#1b1530'; ctx.font = `400 ${Math.round(H * 0.11)}px "Yeseva One",serif`; ctx.textAlign = 'center'; ctx.fillText(i + 1, x, top + H * 0.12); }
    const j = Math.min(1, (t - c.jump) / 0.85); if (j <= 0) return;
    const w = Math.min(bw * 0.86, H * (i ? 0.27 : 0.33)), e = j < 1 ? j : 1, jx = -W * 0.15 + (x + W * 0.15) * (1 - (1 - e) ** 2), jy = top + H * 0.004 - Math.sin(e * Math.PI) * H * 0.3;
    if (j >= 1 && !c.landed) { c.landed = true; confetti(x, top - H * 0.12, i ? 40 : 130); fanfare(!i); }
    const q = t - c.jump - 0.85, hop = j >= 1 ? Math.abs(Math.sin(q * 5)) * H * 0.02 * (i ? Math.exp(-q * 1.2) : 0.5 + Math.exp(-q)) : 0;
    if (!i && j >= 1) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45; ctx.drawImage(gold, x - H * 0.4, top - H * 0.5, H * 0.8, H * 0.8); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    drawCar(ctx, c.look, jx, jy, w, e * 4, { hop, tilt: j < 1 ? (e - 0.5) * 0.7 : 0 });
    if (j >= 1) label(c.name, x, top - w * 0.66 - H * 0.02, Math.round(H * (i ? 0.045 : 0.058)), 'center', '#fff', undefined, bw * 0.98);
    if (j >= 1 && c.fin != null) label(c.fin.toFixed(1).replace('.', ',') + ' с', x, base - H * 0.022, Math.round(H * 0.026), 'center', '#fff', undefined, bw * 0.9);
  });
  const rest = ranked.filter(c => c.score > 0).slice(3, wide ? 11 : 5), a = Math.min(1, Math.max(0, t - 3.6)); ctx.globalAlpha = a;
  rest.forEach((c, i) => { const y = wide ? H * (0.17 + i * 0.066) : H * (0.79 + i * 0.035), x = wide ? W * 0.75 : W * 0.25, s = Math.round(H * (wide ? 0.034 : 0.024)); label(String(c.rank), x, y, s, 'right', '#a9c0e6'); drawCar(ctx, c.look, x + s * 1.7, y + s * 0.15, s * 2, 0); label(c.name, x + s * 3.2, y, s, 'left', '#fff', undefined, W * 0.17); }); ctx.globalAlpha = 1;
}
function confetti(x, y, n) { for (let i = 0; i < n; i++) { const a = rand(TAU), v = rand(0.1, 0.75) * H; bits.push({ k: 1, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - H * 0.35, t: 0, l: rand(1.4, 3), s: H * rand(0.006, 0.014), c: ['#ffcb61', '#e8395c', '#3f9bf0', '#35b277', '#fff'][i % 5], r: rand(TAU) }); } }
function particles(dt) {
  for (let i = bits.length; i--;) {
    const b = bits[i]; b.t += dt; if (b.t > b.l) { bits[i] = bits.at(-1); bits.pop(); continue; } b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.k) { b.vy += H * 0.75 * dt; b.vx *= 1 - dt * 1.4; b.vy *= 1 - dt * 0.9; ctx.globalAlpha = Math.min(1, (b.l - b.t) * 2); ctx.fillStyle = b.c; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r + b.t * 6); ctx.scale(1, Math.cos(b.t * 9 + b.r)); ctx.fillRect(-b.s, -b.s * 0.6, b.s * 2, b.s * 1.2); ctx.restore(); }
    else { ctx.globalAlpha = (1 - b.t / b.l) * 0.4; ctx.drawImage(puff, b.x - b.s, b.y - b.s, b.s * 2, b.s * 2); }
  }
  ctx.globalAlpha = 1;
}

/* ---------- керування ---------- */
function net(m) { $('#net').hidden = !m; if (m) $('#net').textContent = m; }
let sec = 60; try { sec = +localStorage.fyRaceSeconds || 60; } catch { /* приватний режим */ }
function setSec(s) { sec = s; try { localStorage.fyRaceSeconds = s; } catch { /* приватний режим */ } for (const b of document.querySelectorAll('[data-sec]')) b.setAttribute('aria-pressed', +b.dataset.sec === s); }
const actions = {
  async start() {
    if (state === 'run' || stopping || !cars.size) return; wakeAudio(); stopping = true;
    try { await host.start(sec); await refresh(); } catch { net('Гонка не стартувала: немає зв’язку. Спробуйте ще раз'); setTimeout(() => net(''), 4000); } stopping = false;
  },
  lobby() { stop('lobby'); }, finish() { if (state === 'run') stop('done'); },
  sound() { sound = !sound; if (sound) { wakeAudio(); blip(880); } $('[data-act=sound]').setAttribute('aria-pressed', sound); },
  full() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); },
};
document.addEventListener('click', e => { const s = e.target.closest('[data-sec]'), a = e.target.closest('[data-act]'); if (s) setSec(+s.dataset.sec); if (a) { a.blur(); actions[a.dataset.act](); } });
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || $('#ask').open) return;
  const act = { KeyM: 'sound', KeyF: 'full' }[e.code]; if (act) actions[act]();
  if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); actions.start(); }
});
stage.addEventListener('click', e => { // клік по машинці на парковці: прибрати жартівника
  if (state !== 'lobby') return; const x = e.clientX * dpr, y = e.clientY * dpr;
  const c = [...cars.values()].find(c => c.cell && Math.abs(c.cell[0] - x) < c.cell[2] / 2 && Math.abs(c.cell[1] - y) < c.cell[3] / 2); if (!c) return;
  const d = $('#ask'); d.querySelector('p').textContent = `«${c.name}» більше не зможе приєднатися з цього телефона.`; d.returnValue = 'no';
  d.onclose = async () => { if (d.returnValue === 'yes') try { await host.kick(c.n); await refresh(); } catch { net('Не вдалося: немає зв’язку'); setTimeout(() => net(''), 4000); } }; d.showModal();
});
let idle; const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 3000); };
addEventListener('pointermove', wake); addEventListener('keydown', wake);
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(resize, 200); });

async function boot() {
  if (demo) { const { RaceSim } = await import('./race-sim.js'); host = new RaceSim(Math.min(300, +params.get('demo') || 12)); }
  else $('#hub').href = `party.html${location.search}#${code}.${key}`;
  now = performance.now() / 1000; setSec(sec); $('[data-act=sound]').setAttribute('aria-pressed', true);
  drawQr($('#qr'), new URL(`s/${demo ? 'race.html' : ''}?${code}`, location.href.split(/[?#]/)[0]).href);
  await Promise.race([Promise.all(['400 40px "Yeseva One"', '700 40px Commissioner'].map(f => document.fonts.load(f, 'Їa'))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  resize(); wake(); requestAnimationFrame(frame); poll();
  const lock = () => navigator.wakeLock?.request('screen').catch(() => {}); lock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) lock(); });
  if (!demo) for (let i = 0; i < 20; i++) try { await api.setGame(code, key, 'race'); break; } catch (e) { if (e.message === 'not_host') break; await new Promise(r => setTimeout(r, 3000)); }
}
boot();

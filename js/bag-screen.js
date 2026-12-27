import * as api from './api.js';
import './gate.js';
import { drawBackdrop, glow, rand } from './art.js';
import { softLight } from './lantern.js';
import { drawBag, drawLetter, drawNicholas } from './nicholas.js';
import { drawQr } from './qr.js';

const $ = s => document.querySelector(s), TAU = Math.PI * 2, params = new URLSearchParams(location.search), demo = params.has('demo'), [code = '', key = ''] = demo ? ['DEMO23', ''] : api.hosted();
let host = { state: () => api.bagState(code, key), draw: a => api.bagDraw(code, key, a), reset: a => api.bagReset(code, key, a), kick: n => api.bagKick(code, key, n) };
const LEN = 7, SHOWN = 34; // секунд від кнопки до імені; скільки листів кружляє

/* ---------- стан: lobby → draw → won ---------- */
const stage = $('#stage'), ctx = stage.getContext('2d'), people = new Map(), bits = [], flakes = [], spark = glow('#ffd98a', 64), beam = softLight('#ffcb61');
let W = 1, H = 1, dpr = 1, wide = true, now = 0, sky, state = 'lobby', round = 0, revealAt = 0, picked = null, wonAt = 0, first = true, again = false, sound = true, audio, B = { x: 0, y: 0, s: 1, tx: 0 }, joy = 0, thump = 0, flick = { at: 0, name: '', i: 0 }, busyAct = false, kickQ = [];
const plural = (n, a, b, c) => { const x = n % 10, y = n % 100; return x === 1 && y !== 11 ? a : x > 1 && x < 5 && (y < 12 || y > 14) ? b : c; };

function resize() {
  dpr = Math.max(0.5, Math.min(devicePixelRatio || 1, 2560 / Math.max(1, innerWidth))); W = stage.width = Math.round(innerWidth * dpr); H = stage.height = Math.round(innerHeight * dpr); wide = W / H > 1.1; aim(); B.x = B.tx; B.s = B.ts;
  sky = document.createElement('canvas'); sky.width = W; sky.height = H; const g = sky.getContext('2d'), gr = H * 0.8; g.drawImage(drawBackdrop(W, H, gr), 0, 0);
  // місяць і село на пагорбі
  const mx = W * (wide ? 0.13 : 0.2), my = H * 0.23, mr = H * 0.075; g.globalCompositeOperation = 'lighter'; g.drawImage(softLight('#cfe0ff'), mx - mr * 4, my - mr * 4, mr * 8, mr * 8); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fbf5df'; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill(); g.fillStyle = '#e8dfc0'; for (const [a, b, r] of [[-0.35, -0.2, 0.2], [0.3, 0.25, 0.26], [0.15, -0.45, 0.12]]) { g.beginPath(); g.arc(mx + a * mr, my + b * mr, r * mr, 0, TAU); g.fill(); }
  let q = 5; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < (wide ? 11 : 7); i++) { const x = W * ((i + 0.3 + rnd() * 0.4) / (wide ? 11 : 7)), w = H * (0.075 + rnd() * 0.035), h = w * 0.62, y = gr + H * (0.012 + rnd() * 0.03); g.fillStyle = ['#23376b', '#2c2f63', '#1f3f6d'][i % 3]; g.fillRect(x - w / 2, y - h, w, h); g.fillStyle = '#eef5ff'; g.beginPath(); g.moveTo(x - w * 0.68, y - h * 0.9); g.quadraticCurveTo(x, y - h * 2.25, x + w * 0.68, y - h * 0.9); g.quadraticCurveTo(x, y - h * 1.1, x - w * 0.68, y - h * 0.9); g.fill(); g.fillStyle = '#ffd37a'; for (const d of [-0.24, 0.12]) { g.fillRect(x + d * w, y - h * 0.68, w * 0.17, h * 0.3); } g.fillStyle = '#16244f'; g.fillRect(x + w * 0.3, y - h * 0.62, w * 0.13, h * 0.62); }
  const f = g.createLinearGradient(0, gr, 0, H); f.addColorStop(0, '#b9d0f0'); f.addColorStop(1, '#7f9fd0'); g.fillStyle = f; g.beginPath(); g.moveTo(0, gr + H * 0.045); g.bezierCurveTo(W * 0.3, gr + H * 0.01, W * 0.6, gr + H * 0.06, W, gr + H * 0.025); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  flakes.length = 0; for (let i = 0; i < 130; i++) flakes.push({ x: rand(W), y: rand(H), z: rand(0.3, 1), p: rand(TAU) });
}
function aim() { const lob = state === 'lobby'; B.tx = wide ? W * (lob ? 0.405 : 0.5) : W * 0.56; B.ts = wide ? H * (lob ? 0.44 : 0.46) : H * 0.28; B.y = wide ? H * 0.93 : H * (lob ? 0.67 : 0.8); }

/* ---------- дані ---------- */
function apply(s) {
  const t = performance.now() / 1000, ids = new Set(); for (const r of s.names) { ids.add(r.n); let p = people.get(r.n); if (!p) { p = { n: r.n, x: null, a: first ? 1 : 0, born: first ? -9 : t + kickQ.length * 0.12, ph: rand(TAU) }; people.set(r.n, p); if (!first) { kickQ.push(p); tone(560 + (people.size % 7) * 55, 0, 0.18, 0.05); } } Object.assign(p, r); } kickQ = [];
  for (const n of [...people.keys()]) if (!ids.has(n)) people.delete(n); first = false; [...people.values()].slice(-SHOWN).forEach((p, i) => { p.slot = i; }); [...people.values()].slice(0, -SHOWN).forEach(p => { p.slot = null; });
  const n = people.size, zz = [...people.values()].filter(p => !p.on).length; $('#count').textContent = n ? `${n} ${plural(n, 'лист', 'листи', 'листів')} у торбинці${zz ? `, ${zz} ${plural(zz, 'телефон спить', 'телефони сплять', 'телефонів спить')}` : ''}` : 'Торбинка ще порожня'; $('#panel .main-btn').disabled = !n;
  const past = [...people.values()].filter(p => p.won != null && !(p.n === s.picked && s.wait > 0)).sort((a, b) => a.won - b.won); $('#list').textContent = past.length ? 'Уже обрано: ' + past.slice(-12).map(p => p.name).join(', ') : '';
  if (s.picked == null) { if (state !== 'lobby') enter('lobby'); round = s.round; } else if (s.round !== round || state === 'lobby') { round = s.round; picked = s.picked; revealAt = t + s.wait; enter(s.wait > 0 ? 'draw' : 'won'); }
}
function enter(next) {
  state = next; document.body.dataset.state = next; $('#after').hidden = true; aim(); if (next === 'draw') { bits.length = 0; flick = { at: 0, name: '', i: 0 }; thump = 0; }
  if (next === 'won') { wonAt = now; const p = people.get(picked); $('#live').textContent = p ? `Торбинка обрала: ${p.name}` : ''; for (let i = 0; i < 190; i++) { const a = rand(-Math.PI, 0), v = rand(0.25, 1.15) * H; bits.push({ x: B.x, y: B.y - B.s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: rand(1.6, 3.4), s: H * rand(0.006, 0.013), c: ['#ffcf6b', '#e8395c', '#fff', '#7fd0ff', '#7fe0a8'][i % 5], r: rand(TAU), star: i % 3 === 0 }); } [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, i * 0.1, 1.2, 0.1); tone(f * 2.76, i * 0.1, 0.5, 0.025); }); setTimeout(() => { if (state === 'won') $('#after').hidden = false; }, 2600); }
}
let busy = null, fails = 0;
async function refresh(force) { if (busy) { await busy.catch(() => {}); if (!force) return; } busy = host.state(); try { apply(await busy); if (fails) { fails = 0; net(''); } } finally { busy = null; } }
async function poll() { let wait = 1400; try { await refresh(); } catch (e) { if (e.message === 'not_host') return net(''); if (++fails > 2) net('Немає зв’язку. Нові листи з’являться, щойно він повернеться'); wait = Math.min(6000, 1000 * fails); } setTimeout(poll, wait); }
function tone(f, at, len, vol = 0.1) { if (!sound || !audio) return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len); }
function wakeAudio() { try { audio ??= new AudioContext(); audio.resume(); } catch { /* без звуку */ } }

/* ---------- кадр ---------- */
const ease = (dt, k) => 1 - Math.exp(-dt * k), cl = v => Math.max(0, Math.min(1, v)), back = t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
function frame(ms) {
  const dt = Math.min(0.05, Math.max(0, ms / 1000 - now)) || 0.016; now = ms / 1000; if (state === 'draw' && now >= revealAt) enter('won'); B.x += (B.tx - B.x) * ease(dt, 3); B.s += (B.ts - B.s) * ease(dt, 3); const t = state === 'draw' ? LEN - (revealAt - now) : 0, wt = state === 'won' ? now - wonAt : -1;
  joy += ((state === 'won' ? 1 : 0) - joy) * ease(dt, 4); ctx.globalAlpha = 1; ctx.drawImage(sky, 0, 0); const mouth = B.y - B.s;
  // торбинка: спершу листи летять усередину, далі вона трясеться дедалі повільніше й завмирає
  const shake = state === 'draw' && t > 1.5 && t < 5.9 ? cl((t - 1.5) * 2) * cl((5.9 - t) * 1.6) : 0, pulse = state === 'draw' && t >= 5.7 ? Math.abs(Math.sin((t - 5.7) * 7)) : 0, open = state === 'won' ? 1 : state === 'draw' ? Math.max(cl(1.7 - t) * 0.8, shake * 0.35) : 0.55, light = state === 'won' ? 1 : state === 'draw' ? 0.35 + shake * 0.4 + pulse * 0.25 : 0.3 + 0.1 * Math.sin(now * 2), sway = shake * Math.sin(now * 23) * 0.085 + Math.sin(now * 1.1) * 0.008, hop = shake * Math.abs(Math.sin(now * 11.5)) * B.s * 0.05;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.25 + light * 0.3; const hs = B.s * 2.6; ctx.drawImage(beam, B.x - hs / 2, mouth - hs * 0.45, hs, hs); if (wt > 0) rays(B.x, mouth, cl(wt * 2)); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  letters(dt, t, mouth, false); const nx = wide ? B.x - B.s * 1.02 : W * 0.17; drawNicholas(ctx, nx, B.y + H * 0.012, wide ? H * 0.52 : H * 0.29, now, joy); drawBag(ctx, B.x, B.y - hop, B.s, { open, glow: light, sway, puff: pulse }); letters(dt, t, mouth, true);
  if (state === 'draw' && t > 1.6) flicker(t, mouth - hop); if (wt >= 0) reveal(wt, mouth); snow(dt); particles(dt); requestAnimationFrame(frame);
}
function letters(dt, t, mouth, front) {
  const list = [...people.values()].filter(p => p.slot != null), n = Math.max(1, list.length), rows = n > 22 ? 3 : n > 9 ? 2 : 1, h = H * (wide ? (n > 22 ? 0.036 : 0.043) : 0.024), RX = Math.min(B.s * 0.84, wide ? W * 0.27 : W * 0.32), OX = B.x + B.s * 0.2;
  for (const p of list) {
    const r = p.slot % rows, mates = Math.ceil((n - r) / rows), a = Math.floor(p.slot / rows) / mates * TAU + r * 0.8 + (r % 2 ? -1 : 1) * now * 0.13, z = Math.cos(a); if ((z > 0) !== front) continue;
    let x = OX + Math.sin(a) * RX * (1 - r * 0.06), y = mouth + B.s * (0.2 - (r + (rows === 1 ? 0.5 : 0)) * 0.27) + z * B.s * 0.075 + Math.sin(now * 0.9 + p.ph) * H * 0.006, s = 0.74 + 0.26 * (z + 1) / 2, al = 0.5 + 0.5 * (z + 1) / 2;
    if (state === 'draw') { const q = cl((t - 0.1 - (p.slot / n) * 0.8) / 0.75); if (q >= 1) continue; const e = q * q; x += (B.x - x) * e; y += (mouth - H * 0.01 - y) * e - Math.sin(q * Math.PI) * H * 0.05; s *= 1 - e * 0.75; al = 1 - Math.max(0, q - 0.8) * 5; }
    else if (state === 'won') { const q = cl((now - wonAt - 1.2) / 1.2) * 0.4; if (p.n === picked) continue; al *= q; }
    else if (now - p.born < 1.5) { const q = cl((now - p.born) / 1.4), e = 1 - (1 - q) ** 3; y = -H * 0.08 + (y + H * 0.08) * e; x += Math.sin(q * 9) * (1 - q) * H * 0.05; if (now < p.born) continue; }
    p.px = x; p.py = y; drawLetter(ctx, p.name, x, y, h * s, { a: Math.sin(now * 0.8 + p.ph) * 0.05, alpha: al, dim: !p.on || p.won != null && !again });
  }
}
function flicker(t, y) { // імена миготять над горловиною, дедалі повільніше
  const pool = [...people.values()].filter(p => again || p.won == null || p.n === picked); if (!pool.length) return; const gap = 0.07 + Math.max(0, t - 2.4) ** 2 * 0.045; if (t < 5.7 && now - flick.at > gap) { flick.at = now; flick.name = pool[Math.floor(rand(pool.length))].name; flick.i++; tone(700 + (flick.i % 5) * 60, 0, 0.07, 0.045); } if (t >= 5.7) { if (Math.floor((t - 5.7) * 2.2) !== thump) { thump = Math.floor((t - 5.7) * 2.2); tone(110, 0, 0.3, 0.2); } return; }
  const q = cl((now - flick.at) / gap); ctx.globalAlpha = 0.9 * cl((5.7 - t) * 4); drawLetter(ctx, flick.name, B.x, y - B.s * (0.2 + q * 0.07), H * 0.075, { a: Math.sin(flick.i * 2.1) * 0.06 }); ctx.globalAlpha = 1;
}
function reveal(t, mouth) {
  const p = people.get(picked); if (!p) return; const e = cl(t / 0.8), y1 = H * (wide ? 0.245 : 0.3), y = mouth + (y1 - mouth) * (1 - (1 - e) ** 3), k = Math.max(0.02, back(e)), fs0 = Math.min(H * 0.165, W * 0.2); ctx.font = '400 100px "Yeseva One",serif'; const fs = Math.min(fs0, W * (wide ? 0.7 : 0.84) / ctx.measureText(p.name).width * 100), w = ctx.measureText(p.name).width / 100 * fs + fs * 1.3, h = fs * 1.55; ctx.save(); ctx.translate(W / 2 + (B.x - W / 2) * (1 - e), y + Math.sin(now * 1.6) * H * 0.006); ctx.scale(k, k); ctx.rotate(Math.sin(now * 1.1) * 0.012);
  ctx.shadowColor = '#04102c99'; ctx.shadowBlur = H * 0.04; ctx.fillStyle = '#fff4d6'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h * 0.07); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#d3294c'; ctx.lineWidth = h * 0.022; ctx.strokeRect(-w / 2 + h * 0.075, -h / 2 + h * 0.075, w - h * 0.15, h * 0.85); ctx.fillStyle = '#d3294c'; for (const a of [-1, 1]) for (const b of [-1, 1]) { const cx = a * (w / 2 - h * 0.075), cy = b * (h / 2 - h * 0.075); ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI / 4); ctx.fillRect(-h * 0.05, -h * 0.05, h * 0.1, h * 0.1); ctx.restore(); }
  ctx.fillStyle = '#5a0f22'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `400 ${fs}px "Yeseva One",serif`; ctx.fillText(p.name, 0, fs * 0.04); ctx.restore();
  const a = cl((t - 0.5) * 2); ctx.globalAlpha = a; ctx.font = `400 ${H * 0.048}px "Yeseva One",serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = H * 0.009; ctx.strokeStyle = '#0a1432d9'; const top = y1 - h / 2 - H * 0.03; ctx.strokeText('Торбинка обрала', W / 2, top); ctx.fillStyle = '#ffe9ad'; ctx.fillText('Торбинка обрала', W / 2, top); ctx.globalAlpha = 1;
}
function rays(x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(now * 0.12); for (let i = 0; i < 14; i++) { ctx.rotate(TAU / 14); const g = ctx.createLinearGradient(0, 0, 0, -H * 0.95); g.addColorStop(0, `rgba(255,214,120,${0.32 * a})`); g.addColorStop(1, 'rgba(255,214,120,0)'); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-H * 0.075, -H * 0.95); ctx.lineTo(H * 0.075, -H * 0.95); ctx.fill(); } ctx.restore(); }
function snow(dt) { ctx.fillStyle = '#f2f7ff'; for (const f of flakes) { f.y += (18 + f.z * 58) * dt * H / 900; f.x += Math.sin(now * 0.6 + f.p) * 13 * dt * dpr; if (f.y > H + 6) { f.y = -6; f.x = rand(W); } ctx.globalAlpha = 0.3 + f.z * 0.45; ctx.beginPath(); ctx.arc(f.x, f.y, H * (0.001 + f.z * 0.0023), 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
function particles(dt) { for (let i = bits.length; i--;) { const b = bits[i]; b.t += dt; if (b.t > b.l) { bits[i] = bits.at(-1); bits.pop(); continue; } b.vy += H * 0.62 * dt; b.vx *= 1 - dt * 0.9; b.vy *= 1 - dt * 0.6; b.x += b.vx * dt; b.y += b.vy * dt; ctx.globalAlpha = Math.min(1, (b.l - b.t) * 1.6); if (b.star) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(spark, b.x - b.s * 2.5, b.y - b.s * 2.5, b.s * 5, b.s * 5); ctx.globalCompositeOperation = 'source-over'; } else { ctx.fillStyle = b.c; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r + b.t * 6); ctx.scale(1, Math.cos(b.t * 9 + b.r)); ctx.fillRect(-b.s, -b.s * 0.6, b.s * 2, b.s * 1.2); ctx.restore(); } } ctx.globalAlpha = 1; }

/* ---------- керування ---------- */
let netT; function net(m, ms) { clearTimeout(netT); $('#net').hidden = !m; if (m) $('#net').textContent = m; if (ms) netT = setTimeout(() => net(''), ms); }
const WHY = { empty_bag: 'Торбинка порожня: нехай хтось упише ім’я', all_won: 'Усіх уже обрано. Натисніть «Почати спочатку» або дозвольте обраним грати далі', all_asleep: 'Усі телефони сплять. Попросіть гостей відкрити сторінку гри' };
async function act(f) { if (busyAct) return; busyAct = true; try { await f(); await refresh(true); } catch (e) { if (e.message !== 'busy') net(WHY[e.message] || 'Немає зв’язку. Спробуйте ще раз', 6000); } busyAct = false; }
const actions = {
  draw() { if (state === 'draw') return; wakeAudio(); act(() => host.draw(again)); }, back() { act(() => host.reset(false)); }, all() { if (state !== 'draw') act(() => host.reset(true)); },
  again() { again = !again; $('[data-act=again]').setAttribute('aria-pressed', again); }, sound() { sound = !sound; if (sound) { wakeAudio(); tone(880, 0, 0.25); } $('[data-act=sound]').setAttribute('aria-pressed', sound); }, full() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); },
};
document.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (a) { a.blur(); actions[a.dataset.act](); } });
document.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || $('#ask').open) return; const a = { KeyM: 'sound', KeyF: 'full' }[e.code]; if (a) actions[a](); if (e.code === 'Space' && e.target === document.body && !e.repeat) { e.preventDefault(); actions.draw(); } });
stage.addEventListener('click', e => { if (state !== 'lobby') return; const x = e.clientX * dpr, y = e.clientY * dpr, p = [...people.values()].filter(p => p.slot != null && Math.abs(p.px - x) < H * 0.07 && Math.abs(p.py - y) < H * 0.025).at(-1); if (!p) return; const d = $('#ask'); d.querySelector('p').textContent = `Лист «${p.name}» зникне, і з цього телефона більше не можна буде приєднатися.`; d.returnValue = 'no'; d.onclose = () => { if (d.returnValue === 'yes') act(() => host.kick(p.n)); }; d.showModal(); });
let idle; const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 3000); }; addEventListener('pointermove', wake); addEventListener('keydown', wake); let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(resize, 200); });
async function boot() {
  if (demo) { const { BagSim } = await import('./bag-sim.js'); host = new BagSim(Math.min(300, +params.get('demo') || 20)); } else $('#hub').href = `party.html${location.search}#${code}`;
  now = performance.now() / 1000; $('[data-act=sound]').setAttribute('aria-pressed', true); $('[data-act=again]').setAttribute('aria-pressed', false); drawQr($('#qr'), new URL(`s/${demo ? 'bag.html' : ''}?${code}`, location.href.split(/[?#]/)[0]).href);
  await Promise.race([Promise.all(['400 40px "Yeseva One"', '700 40px Commissioner'].map(f => document.fonts.load(f, 'Їa'))), new Promise(r => setTimeout(r, 2500))]).catch(() => {}); resize(); wake(); requestAnimationFrame(frame); poll();
  const lock = () => navigator.wakeLock?.request('screen').catch(() => {}); lock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) lock(); });
  if (!demo) for (let i = 0; i < 20; i++) try { await api.setGame(code, key, 'bag'); break; } catch (e) { if (e.message === 'not_host') break; await new Promise(r => setTimeout(r, 3000)); }
}
boot();

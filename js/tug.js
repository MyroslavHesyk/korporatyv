import * as api from './api.js';
import { drawBackdrop, glow, rand } from './art.js';
import { TEAM, drawPerson } from './people.js';
import { drawQr } from './qr.js';

const $ = s => document.querySelector(s), TAU = Math.PI * 2, params = new URLSearchParams(location.search), demo = params.has('demo');
const [code = '', key = ''] = demo ? ['DEMO23', ''] : location.hash.slice(1).split('.'), LIMIT = 60;
let host = { state: () => api.tugState(code, key), start: () => api.tugStart(code, key), stop: (s, w) => api.tugStop(code, key, s, w), kick: n => api.tugKick(code, key, n) };

/* ---------- стан ---------- */
const stage = $('#stage'), ctx = stage.getContext('2d'), people = new Map(), bits = [], flakes = [], gold = glow('#ffcb61', 256);
let W = 1, H = 1, dpr = 1, wide = true, now = 0, state = 'lobby', round = -1, startAt = 0, pos = 0, aim = 0, winner = '', doneAt = 0, sky, G = {}, eff = { l: 0, r: 0 }, first = true, stopping = false, sound = true, audio, lastCount = 9, word = '', shift = 0, vel = 0, hidden = { l: 0, r: 0 }, star = {}; const swapAt = {};
const run = () => now - startAt, side = t => [...people.values()].filter(p => p.team === t);

function resize() {
  dpr = Math.max(0.5, Math.min(devicePixelRatio || 1, 2560 / Math.max(1, innerWidth))); W = stage.width = Math.round(innerWidth * dpr); H = stage.height = Math.round(innerHeight * dpr); wide = W / H > 1.1;
  sky = drawBackdrop(W, H, H * 0.66); flakes.length = 0; for (let i = 0; i < 120; i++) flakes.push({ x: rand(W), y: rand(H), z: rand(0.3, 1), p: rand(TAU) }); layout();
}
/** Хто де стоїть: до 9 у команді — один ряд, більше — два, а зайві чекають за спинами (найсильніші завжди на канаті). */
function layout() {
  const most = Math.max(side('l').length, side('r').length, 1), rows = most > 9 ? 2 : 1, room = W * (wide ? 0.315 : 0.31), per = Math.min(wide ? 15 : 9, Math.ceil(most / rows)), d = Math.min(W * (wide ? 0.055 : 0.08), room / per);
  G = { d, rows, per, s: Math.min(H * (wide ? 0.29 : 0.2), d * (rows > 1 ? 3.4 : 3)), y: H * (wide ? 0.845 : 0.8), gap: W * 0.085, win: W * (wide ? 0.1 : 0.08) }; G.rope = G.y - G.s * 0.5 - (rows > 1 ? H * 0.012 : 0);
  for (const t of ['l', 'r']) {
    const cap = rows * per, list = side(t); let on = list.slice(0, cap); hidden[t] = Math.max(0, list.length - cap);
    if (hidden[t]) { // міняємо не частіше ніж одного за 1,5 с і лише коли той позаду справді сильніший, інакше біля каната була б метушня
      const was = list.filter(p => p.shown).slice(0, cap); on = was.concat(list.filter(p => !was.includes(p)).slice(0, cap - was.length));
      const weak = [...on].sort((a, b) => a.score - b.score)[0], strong = list.filter(p => !on.includes(p)).sort((a, b) => b.score - a.score)[0];
      if (strong && strong.score > weak.score * 1.15 + 0.8 && now - (swapAt[t] || 0) > 1.5) { on[on.indexOf(weak)] = strong; strong.slot = weak.slot; strong.x = null; strong.a = 0; weak.slot = null; swapAt[t] = now; }
    }
    const free = new Set(Array.from({ length: Math.max(on.length, 1) }, (_, i) => i)); for (const p of on) if (p.slot != null && free.has(p.slot)) free.delete(p.slot); else p.slot = null; for (const p of on) if (p.slot == null) { p.slot = Math.min(...free); free.delete(p.slot); }
    for (const p of list) p.shown = on.includes(p);
  }
}

/* ---------- дані ---------- */
function apply(s) {
  const t = performance.now() / 1000, est = t - s.run; if (s.round !== round) { round = s.round; startAt = est; if (s.state === 'run') { pos = aim = 0; } } else startAt = Math.min(startAt, est);
  const ids = new Set(); let changed = false;
  for (const r of s.players) { ids.add(r.n); let p = people.get(r.n); if (!p) { p = { n: r.n, x: null, lv: 0, a: 0, born: t }; people.set(r.n, p); changed = true; if (!first) tone(500 + (people.size % 8) * 60, 0, 0.16, 0.05); } if (p.team !== r.team) { p.team = r.team; p.slot = null; p.x = null; changed = true; } Object.assign(p, { name: r.name, score: r.score, level: r.on ? r.level : 0, on: r.on }); }
  for (const n of [...people.keys()]) if (!ids.has(n)) { people.delete(n); changed = true; }
  if (changed || hidden.l || hidden.r) layout(); first = false;
  const avg = (q, f) => q.length ? q.reduce((a, p) => a + p[f], 0) / q.length : 0, act = tm => side(tm).filter(p => p.on || p.score > 0), L = act('l'), R = act('r'); eff.lt = avg(L, 'level'); eff.rt = avg(R, 'level');
  for (const tm of ['l', 'r']) star[tm] = [...side(tm)].sort((a, b) => b.score - a.score)[0];
  $('#wl').textContent = s.wins[0]; $('#wr').textContent = s.wins[1]; $('#cl').textContent = crowd(side('l').length) + (hidden.l ? `, ${hidden.l} підтримують` : ''); $('#cr').textContent = crowd(side('r').length) + (hidden.r ? `, ${hidden.r} підтримують` : '');
  $('#panel .main-btn').disabled = !side('l').length || !side('r').length;
  if (s.state !== state) enter(s.state, s);
  // Рахуємо середню силу, тож більша команда не має переваги. Що далі, то менший відрив потрібен для перемоги.
  if (state === 'run' && s.run > 0) {
    const diff = avg(R, 'score') - avg(L, 'score'); aim = Math.max(-1.02, Math.min(1.02, diff / Math.max(0.45, 4.2 - s.run * 0.065)));
    if (!stopping && ((Math.abs(aim) >= 1 && s.run > 9) || s.run > LIMIT)) { if (!L.concat(R).some(p => p.score > 0.3)) { net('Ніхто не тягнув. Збираємо команди знову', 5000); stop('lobby'); } else stop('done', diff >= 0 ? 'r' : 'l'); }
  }
}
const crowd = n => { const a = n % 10, b = n % 100; return n ? `${n} ${a === 1 && b !== 11 ? 'гравець' : a > 1 && a < 5 && (b < 12 || b > 14) ? 'гравці' : 'гравців'}` : 'Чекаємо на гравців'; };
function enter(next, s) {
  state = next; document.body.dataset.state = next; $('#again').hidden = true;
  if (next === 'lobby') { pos = aim = 0; winner = ''; say('Хто кого?', ''); }
  if (next === 'run') { lastCount = 9; winner = ''; for (const p of people.values()) p.down = 0; }
  if (next === 'done') { winner = s.winner; aim = winner === 'r' ? 0.7 : -0.7; doneAt = now; const b = star[winner]; say(`Перемогли ${TEAM[winner].name.toLowerCase()}!`, b?.score > 0 ? `Найсильніша рука команди: ${b.name}` : ''); bang('Є!', true); [523, 659, 784, 1047].forEach((f, i) => { tone(f, i * 0.13, 0.5); tone(f * 1.5, i * 0.13, 0.4, 0.05); }); setTimeout(() => { if (state === 'done') $('#again').hidden = false; }, 3500); }
}
async function stop(to, w) { stopping = true; try { await host.stop(to, w); await refresh(true); } catch { net('Немає зв’язку. Спробуйте ще раз', 4000); } stopping = false; }
let busy = null, fails = 0;
async function refresh(again) { if (busy) { await busy.catch(() => {}); if (!again) return; } busy = host.state(); try { apply(await busy); if (fails) { fails = 0; net(''); } } finally { busy = null; } }
async function poll() {
  let wait = state === 'run' ? 420 : 1100; try { await refresh(); } catch (e) { if (e.message === 'not_host') return net('Цей захід видалено або посилання неповне. Відкрийте екран зі списку заходів'); if (++fails > 2) net('Немає зв’язку. Гра продовжиться, щойно він повернеться'); wait = Math.min(5000, 600 * fails); } setTimeout(poll, wait);
}

/* ---------- звук ---------- */
function tone(f, at, len, vol = 0.12) { if (!sound || !audio) return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len); }
function wakeAudio() { try { audio ??= new AudioContext(); audio.resume(); } catch { /* без звуку */ } }

/* ---------- кадр ---------- */
const ease = (dt, k) => 1 - Math.exp(-dt * k);
function frame(ms) {
  const dt = Math.min(0.05, Math.max(0, ms / 1000 - now)) || 0.016; now = ms / 1000; const t = run(), live = state === 'run' && t > 0, CX = W / 2;
  const before = pos; pos += (aim - pos) * ease(dt, state === 'done' ? 3.5 : 1.5); vel += ((pos - before) / dt - vel) * ease(dt, 5);
  for (const k of ['l', 'r']) eff[k] += (((live ? eff[k + 't'] : state === 'run' ? 0.12 : 0) || 0) - eff[k]) * ease(dt, 4);
  const pull = eff.l + eff.r, shake = live ? Math.sin(now * 31) * pull * W * 0.0009 : 0; shift = pos * G.win + shake;
  ctx.globalAlpha = 1; ctx.drawImage(sky, 0, 0); ground(CX); const list = [...people.values()].filter(p => p.shown), order = p => G.rows > 1 ? p.slot % 2 : 1; // парні позаду каната, непарні попереду
  for (const p of list) place(p, dt, CX);
  crowdBehind(CX); for (const p of list) if (!order(p)) figure(p, 0); if (G.rows === 1) { rope(CX); for (const p of list) figure(p, 1); } else { rope(CX); for (const p of list) if (order(p)) figure(p, 1); }
  names(list); ribbon(CX); snow(dt); particles(dt); hud(t, live); requestAnimationFrame(frame);
}
function place(p, dt, CX) {
  const s = p.team === 'l' ? -1 : 1, i = G.rows > 1 ? p.slot / 2 : p.slot, lose = state === 'done' && p.team !== winner, tx = CX + s * ((state === 'lobby' ? W * (wide ? 0.115 : 0.13) : G.gap) + G.d * (i + 0.35)) + shift; if (p.x == null) p.x = state === 'run' ? tx + s * W * 0.03 : CX + s * W * 0.62;
  const px = p.x; p.x += (tx - p.x) * ease(dt, state === 'lobby' ? 2.6 : 8); p.walk = Math.abs(p.x - px) / dt; p.lv += (p.level - p.lv) * ease(dt, 6); p.a = Math.min(1, p.a + dt * 1.5); p.down = Math.max(0, Math.min(1, (p.down || 0) + (lose && now - doneAt > 0.35 + (p.slot % 7) * 0.05 ? dt * 3.2 : -dt * 3)));
}
function figure(p, row) {
  const lose = p.down > 0, own = state === 'run' && run() > 0 ? p.lv * 0.6 + eff[p.team] * 0.4 : 0, ahead = vel * (p.team === 'l' ? -1 : 1); // відступаючи, команда падає назад сильніше
  let lean = state === 'run' ? 0.26 + own * 0.5 + Math.sin(now * (3 + own * 3) + p.n * 0.35) * 0.05 * (0.4 + own) + Math.max(-0.15, Math.min(0.15, ahead * 0.5)) : 0.1; if (lose) lean = 0.4 - 1.65 * (1 - (1 - p.down) ** 2);
  const y = G.y - (G.rows > 1 && !row ? H * 0.034 : 0), win = state === 'done' && p.team === winner && now - doneAt > 0.5, walk = state === 'lobby' && p.walk > W * 0.02; ctx.globalAlpha = p.a * (p.on ? 1 : 0.45);
  drawPerson(ctx, { x: p.x, y: y - (walk ? Math.abs(Math.sin(now * 9 + p.n)) * G.s * 0.05 : 0) - (state === 'lobby' ? Math.abs(Math.sin(now * 10 + p.n)) * p.lv * G.s * 0.12 : 0), s: G.s, dir: p.team === 'l' ? 1 : -1, lean, ropeY: G.rope, seed: p.n * 7 + 3, team: p.team, mood: win ? 'win' : lose ? 'lose' : state === 'run' ? 'pull' : 'wait', t: now, eff: own }); ctx.globalAlpha = 1;
  if (state === 'run' && Math.random() < own * 0.1 && bits.length < 300) bits.push({ k: 0, x: p.x + (p.team === 'l' ? 1 : -1) * G.s * 0.2, y, vx: (p.team === 'l' ? 1 : -1) * rand(20, 120) * dpr, vy: -rand(20, 110) * dpr, t: 0, l: rand(0.3, 0.7), s: G.s * rand(0.02, 0.045) });
}
function ground(CX) {
  const y = G.y - H * 0.075, f = ctx.createLinearGradient(0, y, 0, H); f.addColorStop(0, '#b9d0f0'); f.addColorStop(0.35, '#e3edfb'); f.addColorStop(1, '#8facd9'); ctx.fillStyle = f; ctx.beginPath(); ctx.moveTo(0, y + H * 0.012); ctx.quadraticCurveTo(W * 0.25, y - H * 0.02, CX, y); ctx.quadraticCurveTo(W * 0.75, y + H * 0.02, W, y - H * 0.004); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
  const g1 = ctx.createLinearGradient(0, 0, W, 0); g1.addColorStop(0, '#e8395c4d'); g1.addColorStop(0.46, '#e8395c00'); g1.addColorStop(0.54, '#3f9bf000'); g1.addColorStop(1, '#3f9bf04d'); ctx.fillStyle = g1; ctx.fillRect(0, y - H * 0.02, W, H);
  for (const [x, c, w] of [[CX, '#fff', 0.004], [CX - G.win, TEAM.l.main, 0.003], [CX + G.win, TEAM.r.main, 0.003]]) { ctx.strokeStyle = c; ctx.lineWidth = W * w; ctx.setLineDash([H * 0.018, H * 0.012]); ctx.beginPath(); ctx.moveTo(x, y + H * 0.02); ctx.lineTo(x, H * (wide ? 0.97 : 0.88)); ctx.stroke(); } ctx.setLineDash([]);
}
function rope(CX) {
  const n = t => { const q = side(t).filter(p => p.shown); return (G.rows > 1 ? Math.ceil(q.length / 2) : q.length) * G.d + G.d * 1.1; }, a = CX + shift - G.gap - n('l'), b = CX + shift + G.gap + n('r'), y = state === 'done' ? G.rope + (G.y - G.rope - G.s * 0.08) * ease(Math.max(0, now - doneAt - 0.3), 4) : G.rope, loose = state === 'run' ? Math.max(0, 0.25 - eff.l - eff.r) : state === 'lobby' ? 0.5 : 0.8, th = Math.max(3, G.s * 0.045), wob = state === 'run' ? Math.sin(now * 40) * (eff.l + eff.r) * H * 0.0011 : 0;
  const path = () => { ctx.beginPath(); ctx.moveTo(a - G.s * 0.12, y + G.s * 0.34); ctx.quadraticCurveTo(a, y, a + G.d, y); ctx.lineTo(CX + shift - G.gap, y); ctx.quadraticCurveTo(CX + shift, y + loose * H * 0.045 + wob, CX + shift + G.gap, y); ctx.lineTo(b - G.d, y); ctx.quadraticCurveTo(b, y, b + G.s * 0.12, y + G.s * 0.34); ctx.stroke(); };
  ctx.lineCap = 'round'; ctx.strokeStyle = '#6b4420'; ctx.lineWidth = th * 1.35; path(); ctx.strokeStyle = '#d9a866'; ctx.lineWidth = th; path(); ctx.strokeStyle = '#8f5d2c'; ctx.lineWidth = th * 0.8; ctx.setLineDash([th * 0.35, th * 1.1]); path(); ctx.setLineDash([]);
}
function ribbon(CX) { // стрічка посередині каната: за нею видно, хто перемагає
  const x = CX + shift, y = G.rope + (state === 'run' ? 0 : H * 0.012), s = Math.max(G.s, H * 0.17), sway = Math.sin(now * 5) * s * 0.05 - vel * s * 0.5; if (state === 'done') return; ctx.fillStyle = '#ffcb61'; ctx.strokeStyle = '#8a5310'; ctx.lineWidth = s * 0.012; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + d * s * 0.07 + sway * 0.4, y + s * 0.16, x + d * s * 0.1 + sway, y + s * 0.34); ctx.lineTo(x + d * s * 0.02 + sway, y + s * 0.31); ctx.closePath(); ctx.fill(); ctx.stroke(); } ctx.beginPath(); ctx.arc(x, y, s * 0.055, 0, TAU); ctx.fill(); ctx.stroke();
}
function names(list) { // над задніми та під передніми, навскіс від центру, щоб довгі імена не злипалися
  const fs = Math.round(Math.min(H * 0.033, Math.max(H * 0.0195, G.d * (G.rows > 1 ? 0.5 : 0.36)))); ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (const p of list) {
    const L = p.team === 'l', below = G.rows > 1 && p.slot % 2 === 1, best = star[p.team] === p && p.score > 1 && state !== 'lobby', back = Math.sin(0.26 + p.lv * 0.4) * G.s * 0.75 * (state === 'run' && !below ? 1 : 0), x = p.x + (L ? -1 : 1) * back, y = below ? G.y + H * 0.02 : G.y - (G.rows > 1 ? H * 0.034 : 0) - G.s * (state === 'done' && p.team === winner ? 1.42 : p.down ? 0.55 : state === 'run' ? 1.06 : 1.22);
    const f = Math.round(fs * (best ? 1.3 : 1)); ctx.save(); ctx.translate(x, y); ctx.rotate((L ? 1 : -1) * (below ? -0.62 : 0.8)); ctx.textAlign = L ? 'right' : 'left'; ctx.font = `700 ${f}px Commissioner,sans-serif`; ctx.globalAlpha = p.a * (p.on ? 1 : 0.5); ctx.lineWidth = f * 0.24; ctx.strokeStyle = '#0a1432e6'; ctx.strokeText(p.name, 0, 0); ctx.fillStyle = best ? '#ffcb61' : L ? '#ffe3e8' : '#e2f1ff'; ctx.fillText(p.name, 0, 0); ctx.restore();
  } ctx.globalAlpha = 1;
}
function crowdBehind(CX) { // хто не вмістився біля каната, підстрибує позаду
  for (const t of ['l', 'r']) { const n = Math.min(24, hidden[t]); if (!n) continue; const s = t === 'l' ? -1 : 1; for (let i = 0; i < n; i++) { const x = CX + s * W * (0.14 + 0.34 * ((i * 0.618) % 1)), y = G.y - H * 0.075 - Math.abs(Math.sin(now * (3 + eff[t] * 5) + i * 1.9)) * H * 0.014; ctx.fillStyle = TEAM[t].deep; ctx.beginPath(); ctx.arc(x, y - H * 0.03, H * 0.011, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.roundRect(x - H * 0.012, y - H * 0.02, H * 0.024, H * 0.04, H * 0.01); ctx.fill(); } }
}
function hud(t, live) {
  $('#fl').style.transform = `scaleX(${Math.min(1, eff.l * 1.15)})`; $('#fr').style.transform = `scaleX(${Math.min(1, eff.r * 1.15)})`; if (state !== 'run') return; const n = Math.ceil(-t);
  if (t < 0) { if (n !== lastCount && n <= 3) { lastCount = n; bang(String(n)); tone(440, 0, 0.25, 0.16); } return say(n > 3 ? 'Візьміться за канат!' : '', n > 3 ? 'Тримайте телефони міцно' : ''); }
  if (lastCount !== 0) { lastCount = 0; if (t < 2) { bang('Тягни!', true); tone(880, 0, 0.7, 0.18); } } const left = Math.ceil(LIMIT - t), d = Math.abs(pos), lead = TEAM[pos < 0 ? 'l' : 'r'].name;
  say(d > 0.72 ? 'Ще трохи!' : ['Тягни!', 'Раз-два, взяли!', 'Сильніше!', 'Не відпускай!', 'І-і-і раз!'][Math.floor(t / 6) % 5], left <= 10 ? `Лишилося ${left} с` : d < 0.12 ? 'Сили рівні. Трясіть телефони!' : `${lead} перетягують. Трясіть телефони!`);
}
function say(a, b) { if (a + '|' + b === word) return; word = a + '|' + b; $('#word').textContent = a; $('#sub').textContent = b; }
function bang(t, text) { const el = $('#big'); el.className = ''; void el.offsetWidth; el.textContent = t; el.className = text ? 'hit text' : 'hit'; }
function snow(dt) { ctx.fillStyle = '#f2f7ff'; for (const f of flakes) { f.y += (20 + f.z * 60) * dt * H / 900; f.x += Math.sin(now * 0.6 + f.p) * 14 * dt * dpr; if (f.y > H + 6) { f.y = -6; f.x = rand(W); } ctx.globalAlpha = 0.3 + f.z * 0.4; ctx.beginPath(); ctx.arc(f.x, f.y, H * (0.001 + f.z * 0.002), 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
function particles(dt) {
  if (state === 'done' && now - doneAt < 5 && Math.random() < 0.5) for (let i = 0; i < 4; i++) bits.push({ k: 1, x: W * (winner === 'l' ? rand(0.02, 0.48) : rand(0.52, 0.98)), y: -10, vx: rand(-60, 60) * dpr, vy: rand(80, 220) * dpr, t: 0, l: rand(2.5, 4), s: H * rand(0.006, 0.013), c: ['#ffcb61', TEAM[winner].main, TEAM[winner].lite, '#fff'][i % 4], r: rand(TAU) });
  for (let i = bits.length; i--;) { const b = bits[i]; b.t += dt; if (b.t > b.l) { bits[i] = bits.at(-1); bits.pop(); continue; } b.vy += (b.k ? 60 : 320) * dpr * dt; b.x += b.vx * dt; b.y += b.vy * dt; ctx.globalAlpha = Math.min(1, (b.l - b.t) * 2.5); if (b.k) { ctx.fillStyle = b.c; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r + b.t * 5); ctx.scale(1, Math.cos(b.t * 8 + b.r)); ctx.fillRect(-b.s, -b.s * 0.6, b.s * 2, b.s * 1.2); ctx.restore(); } else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.s, 0, TAU); ctx.fill(); } } ctx.globalAlpha = 1;
}

/* ---------- керування ---------- */
let netT; function net(m, ms) { clearTimeout(netT); $('#net').hidden = !m; if (m) $('#net').textContent = m; if (ms) netT = setTimeout(() => net(''), ms); }
const actions = {
  async start() { if (state === 'run' || stopping || !side('l').length || !side('r').length) return; wakeAudio(); stopping = true; try { await host.start(); await refresh(true); } catch { net('Раунд не почався: немає зв’язку. Спробуйте ще раз', 4000); } stopping = false; },
  lobby() { stop('lobby'); }, zero() { stop('zero'); }, sound() { sound = !sound; if (sound) { wakeAudio(); tone(880, 0, 0.2); } $('[data-act=sound]').setAttribute('aria-pressed', sound); },
  full() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); },
};
document.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (a) { a.blur(); actions[a.dataset.act](); } });
document.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || $('#ask').open) return; const act = { KeyM: 'sound', KeyF: 'full' }[e.code]; if (act) actions[act](); if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); actions.start(); } });
stage.addEventListener('click', e => { if (state !== 'lobby') return; const x = e.clientX * dpr, y = e.clientY * dpr, p = [...people.values()].filter(p => p.shown && Math.abs(p.x - x) < G.d * 0.6 && y > G.y - G.s * 1.3 && y < G.y + H * 0.05).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (!p) return; const d = $('#ask'); d.querySelector('p').textContent = `«${p.name}» більше не зможе приєднатися з цього телефона.`; d.returnValue = 'no'; d.onclose = async () => { if (d.returnValue === 'yes') try { await host.kick(p.n); await refresh(true); } catch { net('Не вдалося: немає зв’язку', 4000); } }; d.showModal(); });
let idle; const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 3000); }; addEventListener('pointermove', wake); addEventListener('keydown', wake);
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(resize, 200); });
async function boot() {
  if (demo) { const { TugSim } = await import('./tug-sim.js'); host = new TugSim(Math.min(300, +params.get('demo') || 24)); } else $('#hub').href = `party.html${location.search}#${code}.${key}`;
  now = performance.now() / 1000; $('[data-act=sound]').setAttribute('aria-pressed', true); drawQr($('#qr'), new URL(`s/${demo ? 'tug.html' : ''}?${code}`, location.href.split(/[?#]/)[0]).href);
  await Promise.race([document.fonts.load('700 40px Commissioner', 'Їa'), new Promise(r => setTimeout(r, 2500))]).catch(() => {}); resize(); wake(); requestAnimationFrame(frame); poll();
  const lock = () => navigator.wakeLock?.request('screen').catch(() => {}); lock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) lock(); });
  if (!demo) for (let i = 0; i < 20; i++) try { await api.setGame(code, key, 'tug'); break; } catch (e) { if (e.message === 'not_host') break; await new Promise(r => setTimeout(r, 3000)); }
}
boot();

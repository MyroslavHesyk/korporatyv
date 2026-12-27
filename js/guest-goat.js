import * as api from './api.js';
import { goTo, guestCode } from './follow.js';
import { LOOKS, drawGoat, drawJar, drawStream, furOf, goatName } from './goat.js';
import { bleat, litres } from './goat-words.js';

const $ = s => document.querySelector(s), code = guestCode(), demo = code === 'DEMO23', clock = () => performance.now() / 1000;
const store = { get(k) { try { return localStorage[k]; } catch { return undefined; } }, set(k, v) { try { localStorage[k] = v; } catch { /* приватний режим */ } } };
const id = store.get('fyDevice') || crypto.randomUUID(); store.set('fyDevice', id);
let look = store.get('fyGoat') ? +store.get('fyGoat') : Math.floor(Math.random() * LOOKS), name = store.get('fyName') || '', inGame = false, srv = null, start = 0, best = 9, round = 0, joining = false, kick = () => {}, sim = null, audio = null;
let milk = 0, mood = 0.15, streak = 0, top = 0, oops = 0, lastTeat = -1, lastTap = 0, huff = 0, flow = 0, tries = 0; const press = [0, 0], drops = [];
const sleep = ms => new Promise(r => { kick = r; setTimeout(r, ms); });
if (demo) { const { GoatSim } = await import('./goat-sim.js'); sim = new GoatSim(11); }
const net = { join: () => sim ? sim.join(name, look) : api.goatJoin(code, id, name, look), tick: () => sim ? sim.tick(round, milk, mood, top, oops) : api.goatTick(code, id, round, milk, mood, top, oops) };

const text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
function show(step, title, lead, tag) { if (document.body.dataset.step !== step) document.body.dataset.step = step; text($('#title'), title); text($('#lead'), lead); text($('#tag'), tag ?? ''); }
function fail(t) { $('#error').hidden = !t; text($('#error'), t || ''); }
const ERR = { no_event: 'Цей захід уже завершено. Запитайте у ведучого новий QR-код', farm_full: 'На фермі вже 300 доярів, вільних кіз немає', kicked: 'Ведучий відпустив вашу козу пастися', no_name: 'Впишіть ім’я: коза хоче знати, хто її доїтиме' };
const meet = () => text($('#tag'), `Це ${goatName(look)}`); $('#name').value = name; meet();
$('#swap').onclick = () => { look = (look + 1 + Math.floor(Math.random() * (LOOKS - 1))) % LOOKS; mood = 0.2; meet(); };
$('#rename').onclick = () => { inGame = false; show('join', 'Подої козу', 'Змініть ім’я або козу', `Це ${goatName(look)}`); };
$('#join').onsubmit = async e => {
  e.preventDefault(); fail(''); name = $('#name').value.trim(); if (!name) { fail(ERR.no_name); return $('#name').focus(); }
  $('#name').blur(); $('#go').disabled = true; try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* без звуку */ }
  try { await net.join(); inGame = true; tries = 0; mood = 0.15; store.set('fyName', name); store.set('fyGoat', look); srv = null; kick(); lock(); if (demo) setTimeout(() => inGame && sim.start(5), 6000); }
  catch (err) { fail(ERR[err.message] || 'Немає зв’язку. Спробуйте ще раз'); } finally { $('#go').disabled = false; }
};
const lock = () => navigator.wakeLock?.request('screen').catch(() => {}); document.addEventListener('visibilitychange', () => { if (!document.hidden) { lock(); kick(); } });

/* ---------- доїння ---------- */
const running = () => inGame && srv?.state === 'run' && clock() - start > 0 && !srv.finished && milk < srv.target;
const pause = () => inGame && srv?.state === 'run' && clock() - start <= 0;
function squeeze(i) {
  const now = clock(); if (!inGame || !srv || now - lastTap < 0.03 || pause() || srv.state === 'run' && !running()) return; const idle = now - lastTap; lastTap = now; press[i] = 1;
  if (i === lastTeat && idle < 4) { // двічі ту саму
    huff = 1; mood = Math.max(0, mood - 0.35); streak = 0; if (running()) oops++; navigator.vibrate?.([30, 40, 30]); if (audio) bleat(audio, 0.07); return;
  }
  lastTeat = i; huff = Math.min(huff, 0.3); streak++; flow = 1; navigator.vibrate?.(8); for (let k = 0; k < 6; k++) drops.push({ i, t: -k * 0.03, v: 1 + Math.random() * 0.2, x: (Math.random() - 0.5) * 0.09, r: 0.5 + Math.random() * 0.7 });
  if (running()) { mood = Math.min(1, mood + 0.022); top = Math.max(top, streak); milk = Math.min(srv.target, milk + 0.016 * (1 + 0.6 * mood)); if (milk >= srv.target) { navigator.vibrate?.([60, 60, 200]); kick(); } } else { tries++; mood = Math.min(1, mood + 0.04); }
}
for (const b of document.querySelectorAll('[data-teat]')) { b.addEventListener('pointerdown', e => { e.preventDefault(); squeeze(+b.dataset.teat); }); b.addEventListener('contextmenu', e => e.preventDefault()); }
addEventListener('keydown', e => { const i = ['ArrowLeft', 'ArrowRight'].indexOf(e.code); if (i >= 0 && !e.repeat && !e.target.matches('input')) squeeze(i); });

async function loop() {
  for (let fails = 0; ;) {
    const t0 = clock();
    try {
      const r = await net.tick(), t1 = clock(), rtt = t1 - t0; fails = 0; if (r.game !== 'goat') return goTo(r.game, code); if (r.kicked) { inGame = false; return show('closed', 'Подої козу', ERR.kicked); }
      if (r.round !== round) { round = r.round; milk = streak = top = oops = 0; mood = 0.15; lastTeat = -1; best = 9; } if (rtt < best) { best = rtt; start = t1 - rtt / 2 - r.run; } if (r.score > milk) milk = r.score; srv = r;
      if (inGame && !r.joined && !joining) { joining = true; try { await net.join(); } catch (e) { if (ERR[e.message]) fail(ERR[e.message]); } joining = false; }
    } catch (e) { if (e.message === 'no_event') return show('closed', 'Подої козу', ERR.no_event); fails++; }
    await sleep(fails ? Math.min(4000, 600 * fails) : inGame && srv?.state === 'run' ? Math.max(600, Math.min(2500, (srv.total || 0) * 12)) : 2000);
  }
}
let last = clock(), buzz = 0;
setInterval(() => {
  const now = clock(), dt = Math.min(0.3, now - last), t = now - start, live = inGame && srv?.state === 'run'; last = now; if (now - lastTap > 0.8) mood = Math.max(0.1, mood - dt * 0.12); document.body.classList.toggle('count', live && t < 0 && t > -3); if (!inGame || !srv) return; const her = goatName(look);
  if (live) {
    if (t < -3) show('run', 'Сідайте зручніше', 'Великі пальці на дійки. Починайте з будь-якої');
    else if (t < 0) { const n = Math.ceil(-t); show('run', String(n), ''); if (n !== buzz) { buzz = n; navigator.vibrate?.(40); } }
    else if (srv.finished || milk >= srv.target) show('run', 'Повний бутель!', `${her} вами пишається. Дивіться на екран`, srv.finished ? `Ваше місце: ${srv.place}` : '');
    else show('run', litres(milk), huff > 0.25 ? 'Ме-е-е! Двічі ту саму не можна' : now - lastTap > 2.5 ? `${her} нудьгує. Тисніть дійки по черзі!` : mood > 0.7 ? `${her} у захваті, молока більше!` : mood > 0.4 ? `${her} вам довіряє. Тримайте ритм` : 'Жовта, блакитна, жовта, блакитна…', srv.place ? `${srv.place} місце з ${srv.total}` : '');
  } else if (srv.state === 'done' && (milk > 0 || srv.finished)) show('done', srv.place <= 3 ? ['Золоті руки!', 'Срібні руки!', 'Бронзові руки!'][srv.place - 1] : `Ваше місце: ${srv.place}`, `${her} дала вам ${litres(milk)}`, `Найдовше без помилок: ${top}. ${oops ? `Коза ображалася: ${oops}` : 'Коза жодного разу не образилася!'}`);
  else show('ready', her, huff > 0.25 ? 'Ме-е-е! Ту саму двічі не можна' : tries > 7 ? 'Чудово виходить! Чекайте на старт' : 'Спробуйте: жовта, блакитна, жовта…', 'Проба, молоко ще не рахується');
}, 50);

/* ---------- малюнок ---------- */
const fit = (cv, k = Math.min(2.5, devicePixelRatio || 1)) => { const W = Math.round(cv.clientWidth * k), H = Math.round(cv.clientHeight * k); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const g = cv.getContext('2d'); g.clearRect(0, 0, W, H); return [g, W, H]; };
const TEAT = [['#ffd97a', '#f2a71b', '#ffcb61'], ['#8fd6ff', '#2389d8', '#58bfff']]; let was = clock();
(function paint() {
  const t = clock(), dt = Math.min(0.05, t - was); was = t; huff = Math.max(0, huff - dt * 1.3); flow = Math.max(0, flow - dt * 4); press[0] = Math.max(0, press[0] - dt * 7); press[1] = Math.max(0, press[1] - dt * 7);
  if ($('#goat').clientWidth) { const [g, W, H] = fit($('#goat')), jar = inGame, s = Math.min(H * 0.88, W / (jar ? 1.45 : 1.15)), x = W / 2 - (jar ? s * 0.15 : 0), y = H * 0.95, won = srv?.state === 'done' && srv.place <= 3, full = srv ? milk / srv.target : 0; g.fillStyle = '#e3b04b'; g.beginPath(); g.ellipse(W / 2, y + H * 0.015, W * 0.47, H * 0.045, 0, 0, 7); g.fill(); g.strokeStyle = '#c9912f'; g.lineWidth = H * 0.006; for (let i = 0; i < 26; i++) { const a = W * (0.08 + i * 0.033); g.beginPath(); g.moveTo(a, y + H * 0.03); g.lineTo(a + Math.sin(i * 7) * H * 0.05, y - H * 0.012 - (i % 4) * H * 0.008); g.stroke(); }
    drawGoat(g, { x, y, s, look, t, mood: won ? 1 : inGame ? mood : 0.4, huff, hop: won ? Math.abs(Math.sin(t * 6)) * 0.07 : 0 }); if (jar) { const jx = x + s * 0.68, w = s * 0.29; drawStream(g, x + s * 0.19, y - s * 0.17, jx, y - w * 1.5, s * 0.028, running() ? flow : 0, t); drawJar(g, jx, y, w, Math.min(1, full), t, flow, full >= 1); } }
  if ($('#teats').clientWidth) udder(t, dt); requestAnimationFrame(paint);
})();
function udder(t, dt) {
  const [g, W, H] = fit($('#teats')), jig = huff > 0.3 ? Math.sin(t * 60) * W * 0.012 * huff : Math.sin(t * 2) * W * 0.004, next = lastTeat < 0 ? -1 : 1 - lastTeat, able = !pause() && !(srv?.state === 'run' && !running()); g.save(); g.translate(jig, 0);
  // струмені під дійками
  g.lineCap = 'round'; for (let k = drops.length; k--;) { const d = drops[k]; d.t += dt; const y = H * (0.8 + d.t * d.v * 1.7); if (y > H * 1.05) { drops.splice(k, 1); continue; } if (d.t < 0) continue; const x = W * (d.i ? 0.71 : 0.29) + d.x * W * (1 + d.t * 3); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, W * 0.013 * d.r, 0, 7); g.fill(); }
  [0, 1].forEach(i => { const x = W * (i ? 0.71 : 0.29), p = press[i], len = H * (0.45 + p * 0.1), w = W * (0.18 - p * 0.03), y = H * 0.27, [a, b, c] = TEAT[i], glow = able && (next === i || next < 0) ? 0.55 + 0.45 * Math.sin(t * 7) : 0;
    if (glow > 0) { g.globalAlpha = glow * 0.85; g.strokeStyle = c; g.lineWidth = W * 0.045; g.beginPath(); g.roundRect(x - w / 2 - W * 0.03, y + H * 0.02, w + W * 0.06, len + W * 0.03, w * 0.65); g.stroke(); g.globalAlpha = 1; }
    const f = g.createLinearGradient(0, y, 0, y + len); f.addColorStop(0, '#ffb3b8'); f.addColorStop(0.3, a); f.addColorStop(1, b); g.fillStyle = f; g.beginPath(); g.moveTo(x - w * 0.62, y - H * 0.05); g.quadraticCurveTo(x - w * 0.5, y + len * 0.4, x - w * 0.46, y + len * 0.78); g.quadraticCurveTo(x - w * 0.4, y + len, x, y + len); g.quadraticCurveTo(x + w * 0.4, y + len, x + w * 0.46, y + len * 0.78); g.quadraticCurveTo(x + w * 0.5, y + len * 0.4, x + w * 0.62, y - H * 0.05); g.fill();
    g.strokeStyle = '#ffffff80'; g.lineWidth = w * 0.09; g.beginPath(); g.moveTo(x - w * 0.24, y + len * 0.3); g.lineTo(x - w * 0.2, y + len * 0.72); g.stroke(); });
  // вим'я одним м'яким куполом і кудлатий живіт над ним
  const u = g.createLinearGradient(0, 0, 0, H * 0.32); u.addColorStop(0, '#ff9fa8'); u.addColorStop(1, '#ffc3c7'); g.fillStyle = u; g.beginPath(); g.moveTo(W * 0.04, 0); g.bezierCurveTo(W * 0.06, H * 0.28, W * 0.22, H * 0.3, W * 0.5, H * 0.3); g.bezierCurveTo(W * 0.78, H * 0.3, W * 0.94, H * 0.28, W * 0.96, 0); g.fill(); g.fillStyle = '#ffffff52'; g.beginPath(); g.ellipse(W * 0.27, H * 0.2, W * 0.08, H * 0.018, 0.12, 0, 7); g.fill();
  const [fur, dark] = furOf(look); for (const [c, dy] of [[dark, H * 0.035], [fur, 0]]) { g.fillStyle = c; g.beginPath(); g.rect(-W * 0.05, -H * 0.05, W * 1.1, H * 0.1 + dy); g.fill(); for (let k = 0; k < 10; k++) { g.beginPath(); g.arc(W * (k + 0.5) / 10, H * 0.045 + dy + Math.sin(k * 2.4) * H * 0.012, W * 0.062, 0, 7); g.fill(); } }
  g.restore();
}
if (!code) show('closed', 'Потрібен QR-код', 'Відскануйте QR-код на екрані заходу'); else loop();

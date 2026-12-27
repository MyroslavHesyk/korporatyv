import * as api from './api.js';
import { goTo, guestCode } from './follow.js';
import { drawBag, drawLetter } from './nicholas.js';

const $ = s => document.querySelector(s), code = guestCode(), demo = code === 'DEMO23', clock = () => performance.now() / 1000;
const store = { get(k) { try { return localStorage[k]; } catch { return undefined; } }, set(k, v) { try { localStorage[k] = v; } catch { /* приватний режим */ } } };
const id = store.get('fyDevice') || crypto.randomUUID(); store.set('fyDevice', id);
let name = store.get('fyName') || '', inBag = false, srv = null, revealAt = 0, best = 9, round = -1, dropAt = -9, litAt = 0, kick = () => {}, joining = false, audio = null, sim = null;
const sleep = ms => new Promise(r => { kick = r; setTimeout(r, ms); });
if (demo) { const { BagSim } = await import('./bag-sim.js'); sim = new BagSim(14); sim.rig = true; }
const net = { join: () => sim ? sim.join(name) : api.bagJoin(code, id, name), tick: () => sim ? sim.tick() : api.bagTick(code, id) };
const text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
function show(step, title, lead) { if (document.body.dataset.step !== step) document.body.dataset.step = step; text($('#title'), title); text($('#lead'), lead); }
function fail(t) { $('#error').hidden = !t; text($('#error'), t || ''); }
$('#name').value = name; $('#rename').onclick = () => { inBag = false; show('join', 'Торбинка Святого Миколая', 'Впишіть нове ім’я'); };
const ERR = { no_event: 'Цей захід уже завершено. Запитайте у ведучого новий QR-код', bag_full: 'У торбинці вже 500 листів, більше не вміщується', kicked: 'Ведучий прибрав ваш лист із торбинки', no_name: 'Впишіть ім’я, щоб торбинка знала, кого обирати' };
$('#join').onsubmit = async e => {
  e.preventDefault(); fail(''); name = $('#name').value.trim(); if (!name) { fail(ERR.no_name); return $('#name').focus(); } $('#name').blur(); $('#go').disabled = true;
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* без звуку */ }
  try { await net.join(); inBag = true; dropAt = clock(); store.set('fyName', name); srv = null; show('in', 'Ваш лист у торбинці', ''); kick(); lock(); if (demo) setTimeout(() => sim.draw(), 4500); } catch (err) { fail(ERR[err.message] || 'Немає зв’язку. Спробуйте ще раз'); } finally { $('#go').disabled = false; }
};
const lock = () => navigator.wakeLock?.request('screen').catch(() => {}); document.addEventListener('visibilitychange', () => { if (!document.hidden) { lock(); kick(); } });
async function loop() {
  for (let fails = 0; ;) {
    const t0 = clock();
    try {
      const r = await net.tick(), t1 = clock(), rtt = t1 - t0; fails = 0; if (r.game !== 'bag') return goTo(r.game, code); if (r.kicked) { inBag = false; return show('closed', 'Торбинка Святого Миколая', ERR.kicked); }
      if (r.round !== round) { round = r.round; best = 9; litAt = 0; } if (r.drawing && rtt < best) { best = rtt; revealAt = t1 - rtt / 2 + r.wait; } srv = r;
      if (inBag && !r.joined && !joining) { joining = true; try { await net.join(); } catch (e) { if (ERR[e.message]) fail(ERR[e.message]); } joining = false; }
    } catch (e) { if (e.message === 'no_event') return show('closed', 'Торбинка Святого Миколая', ERR.no_event); fails++; }
    const wait = srv?.drawing ? revealAt - clock() : 0; await sleep(fails ? Math.min(4000, 800 * fails) : wait > 0 && wait < 2 ? wait * 1000 + 150 + Math.random() * 400 : Math.max(1600, Math.min(3500, (srv?.total || 0) * 20))); // одразу після відкриття питаємо ім'я
  }
}
function chime() { if (!audio) return; [784, 988, 1175, 1568].forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.13; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 1.2); }); }
const FLASH = [[255, 207, 107], [255, 255, 255], [255, 122, 138], [255, 240, 190]], rgb = c => `rgb(${c.map(Math.round)})`;
function light(on) { const c = on ? (() => { const t = clock() - litAt, q = t * 2.2, a = FLASH[Math.floor(q) % 4], b = FLASH[(Math.floor(q) + 1) % 4], f = Math.min(1, (q % 1) * 3); return t > 25 ? FLASH[0] : a.map((v, i) => v + (b[i] - v) * f); })() : null; document.body.style.background = document.documentElement.style.background = c ? rgb(c) : ''; } // не частіше 2,2 зміни за секунду
let tense = 0;
setInterval(() => {
  if (!inBag || !srv) return light(false); const w = revealAt - clock(), lit = srv.drawing && srv.mine && w <= 0;
  if (lit) { if (!litAt) { litAt = clock(); navigator.vibrate?.([200, 120, 200, 120, 500]); chime(); } show('mine', name, 'Торбинка обрала вас!'); return light(true); } light(false);
  if (srv.drawing && w > 0) { show('draw', 'Торбинка обирає…', 'Дивіться на екран і на свій телефон'); if (Math.ceil(w) !== tense) { tense = Math.ceil(w); if (w < 3) navigator.vibrate?.(25); } }
  else if (srv.drawing) show('in', srv.who ? `Обрано: ${srv.who}` : 'Торбинка обрала…', 'Не закривайте сторінку, торбинка може обирати ще');
  else show('in', 'Ваш лист у торбинці', srv.won ? 'Вас уже обирали. Залишайтеся тут, раптом почнемо спочатку' : 'Тримайте сторінку відкритою: якщо оберуть вас, телефон засвітиться');
}, 50);
const cv = $('#bag'), g = cv.getContext('2d');
(function paint() {
  if (cv.clientWidth) { const k = Math.min(2.5, devicePixelRatio || 1), W = Math.round(cv.clientWidth * k), H = Math.round(cv.clientHeight * k); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } g.clearRect(0, 0, W, H); const t = clock(), w = revealAt - t, draw = inBag && srv?.drawing && w > 0, mine = document.body.dataset.step === 'mine', s = Math.min(H * 0.72, W * 0.66), y = H * 0.95, q = Math.min(1, (t - dropAt) / 1.1), shake = draw && w < 5.5 && w > 1.1 ? 1 : 0, y0 = y - s;
    if (inBag && q < 1 && q > 0) drawLetter(g, name, W / 2 + Math.sin(q * 8) * (1 - q) * W * 0.06, H * 0.05 + (y0 - H * 0.02) * q * q, H * 0.1 * (1 - q * q * 0.6), { a: Math.sin(q * 7) * 0.12 }); if (!inBag) drawLetter(g, $('#name').value.trim() || 'Ваше ім’я', W / 2, y0 - H * 0.09 + Math.sin(t * 1.6) * H * 0.012, H * 0.12, { a: Math.sin(t * 1.1) * 0.04 });
    drawBag(g, W / 2, y - shake * Math.abs(Math.sin(t * 11)) * s * 0.05, s, { open: mine ? 1 : draw ? 0.25 : 0.55, glow: mine ? 1 : 0.35 + 0.12 * Math.sin(t * 2), sway: shake * Math.sin(t * 23) * 0.085, puff: draw && w <= 1.1 ? Math.abs(Math.sin(t * 7)) : 0 }); }
  requestAnimationFrame(paint);
})();
if (!code) show('closed', 'Потрібен QR-код', 'Відскануйте QR-код на екрані заходу'); else loop();

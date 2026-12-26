import * as api from './api.js';
import { goTo, guestCode } from './follow.js';
import { TEAM, drawPerson } from './people.js';
import { Shaker } from './shake.js';

const $ = s => document.querySelector(s), code = guestCode(), demo = code === 'DEMO23', clock = () => performance.now() / 1000;
const store = { get(k) { try { return localStorage[k]; } catch { return undefined; } }, set(k, v) { try { localStorage[k] = v; } catch { /* приватний режим */ } } };
const id = store.get('fyDevice') || crypto.randomUUID(); store.set('fyDevice', id);
let name = store.get('fyName') || '', team = '', shaker = new Shaker(), inGame = false, srv = null, start = 0, best = 9, round = 0, score = 0, still = 0, kick = () => {}, joining = false, sim = null, motion = false;
const sleep = ms => new Promise(r => { kick = r; setTimeout(r, ms); });
if (demo) { const { TugSim } = await import('./tug-sim.js'); sim = new TugSim(15); }
const net = { join: () => sim ? sim.join(name, team) : api.tugJoin(code, id, name, team), tick: (r, s, l) => sim ? sim.tick(r, s, l) : api.tugTick(code, id, r, s, l) };

const text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
function show(step, title, lead) { document.body.dataset.step = step; text($('#title'), title); text($('#lead'), lead); }
function fail(t) { $('#error').hidden = !t; text($('#error'), t || ''); }
function setTap(on) { shaker.tapMode = on; $('#pedal').hidden = !on; text($('#mode'), on ? 'Трясти телефон' : 'Не можу трясти'); }
$('#name').value = name; $('#pedal').addEventListener('pointerdown', e => { e.preventDefault(); shaker.tap(); });
$('#mode').onclick = async () => { if (!shaker.tapMode) return setTap(true); if (!motion) try { await shaker.open(); motion = true; } catch { return fail('Телефон не дає доступу до датчика руху, тож тягніть натисканнями'); } fail(''); setTap(false); };
$('#rename').onclick = () => { inGame = false; delete document.body.dataset.team; $('#pedal').hidden = true; show('join', 'Хто кого?', 'Впишіть ім’я та оберіть свою команду'); };
$('#join').onsubmit = e => { e.preventDefault(); $('#name').blur(); };
const ERR = { no_event: 'Цей захід уже завершено. Запитайте у ведучого новий QR-код', tug_full: 'Усі 300 місць зайняті', kicked: 'Ведучий прибрав вас із гри', no_name: 'Впишіть ім’я, щоб знайти себе на екрані' };
for (const b of document.querySelectorAll('[data-team]')) b.onclick = async () => {
  fail(''); name = $('#name').value.trim(); if (!name) { fail(ERR.no_name); return $('#name').focus(); }
  $('#name').blur(); team = b.dataset.team; const all = document.querySelectorAll('[data-team]'); all.forEach(x => { x.disabled = true; });
  if (!motion) try { await shaker.open(); motion = true; } catch { motion = false; } // першим у натисканні: iPhone інакше не спитає дозволу
  try {
    team = (await net.join()).team; inGame = true; store.set('fyName', name); document.body.dataset.team = team; srv = null; setTap(!motion); kick(); lock();
    if (!motion) fail('Датчик руху недоступний, тож тягніть канат швидкими натисканнями'); show('ready', `Ви за ${TEAM[team].whom}!`, ''); if (demo) setTimeout(() => inGame && sim.start(), 5000);
  } catch (e) { fail(ERR[e.message] || 'Немає зв’язку. Спробуйте ще раз'); } finally { all.forEach(x => { x.disabled = false; }); }
};
const lock = () => navigator.wakeLock?.request('screen').catch(() => {}); document.addEventListener('visibilitychange', () => { if (!document.hidden) { lock(); kick(); } });

async function loop() {
  for (let fails = 0; ;) {
    const t0 = clock();
    try {
      const r = await net.tick(round, score, shaker.level), t1 = clock(), rtt = t1 - t0; fails = 0; if (r.game !== 'tug') return goTo(r.game, code);
      if (r.kicked) { inGame = false; shaker.close(); return show('closed', 'Хто кого?', ERR.kicked); }
      if (r.round !== round) { round = r.round; score = 0; best = 9; } if (rtt < best) { best = rtt; start = t1 - rtt / 2 - r.run; } if (r.score > score) score = r.score; srv = r; if (inGame && r.team && r.team !== team) { team = r.team; document.body.dataset.team = team; }
      if (inGame && !r.joined && !joining) { joining = true; try { await net.join(); } catch (e) { if (ERR[e.message]) fail(ERR[e.message]); } joining = false; }
    } catch (e) { if (e.message === 'no_event') return show('closed', 'Хто кого?', ERR.no_event); fails++; }
    await sleep(fails ? Math.min(4000, 600 * fails) : inGame && srv?.state === 'run' ? Math.max(600, Math.min(2500, (srv.l + srv.r) * 12)) : 2000);
  }
}
let last = clock(), n0 = 0;
setInterval(() => {
  const now = clock(), dt = Math.min(0.3, now - last), t = now - start, live = inGame && srv?.state === 'run'; last = now; const level = shaker.read(dt); document.body.classList.toggle('count', live && t < 0 && t > -3); if (!inGame) return;
  $('#meter i').style.transform = `scaleX(${level})`; if (!srv) return; const T = TEAM[team], mates = srv[team], tap = shaker.tapMode;
  if (live) {
    if (t < -3) { show('run', 'Беріть канат!', tap ? 'Приготуйтеся тиснути' : 'Тримайте телефон міцно двома руками'); text($('#place'), ''); }
    else if (t < 0) { show('run', String(Math.ceil(-t)), ''); if (Math.ceil(-t) !== n0) { n0 = Math.ceil(-t); navigator.vibrate?.(40); } }
    else { score += level * dt; still = level < 0.06 ? still + dt : 0; show('run', tap ? 'Тисніть!' : 'Тягни!', still > 2.5 ? (tap ? 'Тисніть швидше, команда чекає!' : 'Трясіть телефон щосили, команда чекає!') : tap ? 'Що швидше тиснете, то сильніше тягнете' : 'Трясіть телефон! Що сильніше, то краще'); text($('#place'), srv.place && score > 1 ? `Ваша сила: №${srv.place} з ${mates} у команді` : ''); }
  } else if (srv.state === 'done' && srv.winner) { const w = srv.winner === team; show('done', w ? 'Перемога!' : 'Перетягли…', w ? `${T.name} сильніші! Дивіться на екран` : 'Відпочиньте, буде реванш'); text($('#place'), score > 1 ? `Ваша сила: №${srv.place} з ${mates} у команді` : ''); if (n0 !== -srv.round) { n0 = -srv.round; navigator.vibrate?.(w ? [60, 60, 200] : 120); } }
  else { show('ready', `Ви за ${T.whom}!`, tap ? 'Потисніть кнопку для проби й чекайте на старт' : `Станьте ${T.side} від сцени. Потрусіть телефон для проби`); text($('#place'), `У команді: ${mates}`); }
}, 50);

const cv = $('#me'), g = cv.getContext('2d'), seed = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7); let v = 0;
(function paint() {
  if (inGame && cv.clientWidth) { const k = Math.min(2.5, devicePixelRatio || 1), W = Math.round(cv.clientWidth * k), H = Math.round(cv.clientHeight * k); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } g.clearRect(0, 0, W, H); v += (shaker.level - v) * 0.15; const t = clock(), s = H * 0.6, dir = team === 'l' ? 1 : -1, y = H * 0.95, rope = y - s * 0.5, run = srv?.state === 'run', end = srv?.state === 'done' && srv.winner, mood = end ? (end === team ? 'win' : 'lose') : run ? 'pull' : 'wait';
    if (mood !== 'win') { const a = W / 2 - dir * W * 0.7, b = W / 2 + dir * W * 0.7, ry = mood === 'lose' ? y - s * 0.06 : rope + Math.sin(t * 40) * v * s * 0.012; g.lineCap = 'round'; for (const [c, w] of [['#6b4420', 0.062], ['#d9a866', 0.046]]) { g.strokeStyle = c; g.lineWidth = s * w; g.beginPath(); g.moveTo(a, ry); g.lineTo(b, ry); g.stroke(); } g.strokeStyle = '#8f5d2c'; g.lineWidth = s * 0.036; g.setLineDash([s * 0.016, s * 0.05]); g.lineDashOffset = 0; g.beginPath(); g.moveTo(a, ry); g.lineTo(b, ry); g.stroke(); g.setLineDash([]); }
    drawPerson(g, { x: W / 2 - dir * W * 0.02, y, s, dir, lean: mood === 'lose' ? -1.2 : 0.2 + v * 0.55 + Math.sin(t * 9) * v * 0.05, ropeY: rope, seed, team, mood, t, eff: v }); }
  requestAnimationFrame(paint);
})();
if (!code) show('closed', 'Потрібен QR-код', 'Відскануйте QR-код на екрані заходу'); else loop();

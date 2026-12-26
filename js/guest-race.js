import * as api from './api.js';
import { goTo, guestCode } from './follow.js';
import { LOOKS, drawCar } from './cars.js';
import { Voice } from './voice.js';
import { cheer } from './race-words.js';

const $ = s => document.querySelector(s), code = guestCode(), demo = code === 'DEMO23';
const clock = () => performance.now() / 1000, sleep = ms => new Promise(r => { wakeTick = r; setTimeout(r, ms); });
const store = { get(k) { try { return localStorage[k]; } catch { return undefined; } }, set(k, v) { try { localStorage[k] = v; } catch { /* приватний режим */ } } };
const id = store.get('fyDevice') || crypto.randomUUID(); store.set('fyDevice', id);

let look = store.get('fyLook') ? +store.get('fyLook') : Math.floor(Math.random() * LOOKS), name = store.get('fyName') || '';
let voice = new Voice(), inRace = false, srv = null, start = 0, bestRtt = 9, round = 0, score = 0, quietFor = 0, wakeTick = () => {}, joining = false;
let sim = null;
if (demo) { const { RaceSim } = await import('./race-sim.js'); sim = new RaceSim(9); }
const net = {
  join: () => sim ? sim.join(name, look) : api.raceJoin(code, id, name, look),
  tick: (r, s, l) => sim ? sim.tick(r, s, l) : api.raceTick(code, id, r, s, l),
};

/* ---------- екран телефона ---------- */
const text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
function show(step, title, lead) { if (document.body.dataset.step !== step) document.body.dataset.step = step; text($('#title'), title); text($('#lead'), lead); }
function fail(t) { $('#error').hidden = !t; text($('#error'), t || ''); }
$('#name').value = name;
$('#meter').innerHTML = Array.from({ length: 18 }, (_, i) => `<i style="--h:${i / 17};--c:${i < 9 ? '#4fd18b' : i < 14 ? 'var(--gold)' : '#ff5b7a'}"></i>`).join('');
const bars = [...$('#meter').children];

$('#swap').onclick = () => { look = (look + 1 + Math.floor(Math.random() * (LOOKS - 1))) % LOOKS; };
$('#rename').onclick = () => { inRace = false; show('join', 'Гучні гонки', 'Змініть ім’я або машинку'); setTapMode(false); $('#mode').hidden = true; };
function setTapMode(on) { voice.tapMode = on; $('#pedal').hidden = !on || !inRace; document.body.classList.toggle('tap', on && inRace); text($('#mode'), on ? 'Кричати в мікрофон' : 'Не можу кричати'); }
$('#mode').onclick = async () => {
  if (!voice.tapMode) return setTapMode(true);
  if (!voice.an || voice.dead) try { await voice.open(); } catch { return fail('Мікрофон недоступний. Дозвольте його для цього сайту в налаштуваннях браузера або грайте натисканням'); }
  fail(''); setTapMode(false);
};
$('#pedal').addEventListener('pointerdown', e => { e.preventDefault(); voice.tap(); });

const ERR = { no_event: 'Цей захід уже завершено. Запитайте у ведучого новий QR-код', race_full: 'Усі 300 місць у гонці зайняті', kicked: 'Ведучий зняв вашу машинку з гонки', no_name: 'Впишіть ім’я, щоб знайти себе на екрані' };
$('#join').onsubmit = async e => {
  e.preventDefault(); fail(''); name = $('#name').value.trim();
  if (!name) { fail(ERR.no_name); return $('#name').focus(); }
  $('#name').blur(); $('#go').disabled = true;
  let mic = true;
  try { if (!voice.an || voice.dead) await voice.open(); } catch { voice.close(); mic = false; }
  try {
    await net.join(); inRace = true; store.set('fyName', name); store.set('fyLook', look); srv = null;
    setTapMode(!mic); $('#mode').hidden = false; wakeTick(); lock();
    if (!mic) fail('Мікрофон недоступний, тож машинку рухатимуть швидкі натискання');
    if (demo) { show('ready', 'Ви в гонці!', 'Демо: старт за кілька секунд'); setTimeout(() => inRace && sim.start(60), 6000); }
  } catch (err) { fail(ERR[err.message] || 'Немає зв’язку. Спробуйте ще раз'); }
  finally { $('#go').disabled = false; }
};
const lock = () => navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { lock(); wakeTick(); } });
addEventListener('pagehide', () => voice.close());

/* ---------- зв'язок ---------- */
async function loop() {
  for (let fails = 0; ;) {
    const t0 = clock();
    try {
      const r = await net.tick(round, score, voice.level), t1 = clock(), rtt = t1 - t0; fails = 0;
      if (r.game !== 'race') return goTo(r.game, code);
      if (r.kicked) { inRace = false; voice.close(); show('closed', 'Гучні гонки', ERR.kicked); return; }
      if (r.round !== round) { round = r.round; score = 0; bestRtt = 9; }
      if (rtt < bestRtt) { bestRtt = rtt; start = t1 - rtt / 2 - r.run; }  // найшвидша відповідь найточніше каже, коли старт
      if (r.score > score) score = r.score;                                // сторінку перезавантажили посеред гонки
      srv = r;
      if (inRace && !r.joined && !joining) { joining = true; try { await net.join(); } catch (e) { if (ERR[e.message]) fail(ERR[e.message]); } joining = false; }
    } catch (e) {
      if (e.message === 'no_event') { voice.close(); return show('closed', 'Гучні гонки', ERR.no_event); }
      fails++;
    }
    const busy = inRace && srv?.state === 'run';
    await sleep(fails ? Math.min(4000, 600 * fails) : busy ? Math.max(700, Math.min(2500, (srv.total || 0) * 12)) : 2000); // що більше гравців, то рідше кожен озивається
  }
}

/* ---------- гра ---------- */
let last = clock(), sent = false, roll = 0, vis = 0, lastWord = 0;
setInterval(() => {
  const now = clock(), dt = Math.min(0.3, now - last); last = now;
  const level = voice.read(dt), t = now - start, running = inRace && srv?.state === 'run';
  voice.learn = !running;
  document.body.classList.toggle('count', running && t < 0 && t > -3);
  if (!inRace) return;
  bars.forEach((b, i) => b.classList.toggle('on', level * 18 > i + 0.3));
  if (voice.dead && !voice.tapMode) { setTapMode(true); fail('Мікрофон вимкнувся, тож машинку рухатимуть швидкі натискання'); }
  if (!srv) return;
  if (running) {
    const target = srv.target;
    if (t < -3) { sent = false; show('run', 'Приготуйтеся!', voice.tapMode ? 'Зараз тиснутимете якнайшвидше' : 'Піднесіть телефон до рота'); text($('#place'), ''); }
    else if (t < 0) { show('run', String(Math.ceil(-t)), ''); if (Math.ceil(-t) !== lastWord) { lastWord = Math.ceil(-t); navigator.vibrate?.(40); } }
    else if (srv.finished || score >= target) {
      if (!sent) { sent = true; navigator.vibrate?.([60, 60, 160]); wakeTick(); }      // фініш надсилаємо негайно
      show('run', 'Фініш!', 'Переведіть подих і дивіться на екран'); text($('#place'), srv.finished ? `Ваше місце: ${srv.place}` : '');
    } else {
      score = Math.min(target, score + level * dt);
      quietFor = level < 0.06 ? quietFor + dt : 0;
      show('run', voice.tapMode ? 'Тисніть!' : cheer(t), quietFor > 3 && !voice.tapMode ? 'Вас не чути! Кричіть просто в мікрофон знизу телефона' : voice.tapMode ? 'Машинка їде від швидких натискань' : 'Кричіть у телефон! Що гучніше, то швидше');
      text($('#place'), srv.place ? `${srv.place} місце з ${srv.total}` : '');
    }
    $('#track i').style.transform = `scaleX(${Math.max(0, Math.min(1, score / target))})`;
  } else if (srv.state === 'done' && score > 0) show('done', srv.place <= 3 ? ['Перемога!', 'Друге місце!', 'Третє місце!'][srv.place - 1] : `Ваше місце: ${srv.place}`, `Разом гравців: ${srv.total}. Лишайтеся тут, може бути ще одна гонка`);
  else show('ready', 'Ви в гонці!', voice.tapMode ? 'Потисніть кнопку для проби й чекайте на старт' : 'Крикніть, щоб перевірити мікрофон, і чекайте на старт');
}, 50);

/* ---------- малюнок ---------- */
const cv = $('#road'), g = cv.getContext('2d');
function paint() {
  const k = Math.min(2.5, devicePixelRatio || 1), W = cv.clientWidth * k, H = cv.clientHeight * k; if (cv.width !== Math.round(W) || cv.height !== Math.round(H)) { cv.width = W; cv.height = H; }
  vis += ((inRace ? voice.level : 0.12) - vis) * 0.15; roll += 0.002 + vis * 0.085; g.clearRect(0, 0, W, H);
  const y = H * 0.86, w = Math.min(W * 0.52, H * 1.35), off = roll * w;
  g.fillStyle = '#ffffff8c'; for (let x = -(off % (W * 0.3)); x < W; x += W * 0.3) g.fillRect(x, y + H * 0.07, W * 0.14, H * 0.03);
  g.strokeStyle = '#ffffff'; g.lineCap = 'round'; g.lineWidth = H * 0.012; g.globalAlpha = Math.max(0, vis - 0.25) * 0.9;
  g.beginPath(); for (let i = 0; i < 7; i++) { const x = W - ((off * (1.3 + i * 0.13) + i * W * 0.31) % (W * 1.4)), yy = H * (0.12 + i * 0.1); g.moveTo(x, yy); g.lineTo(x + W * 0.16 * (0.4 + vis), yy); } g.stroke(); g.globalAlpha = 1;
  const shake = Math.sin(clock() * 47) * vis * H * 0.012;
  drawCar(g, look, W / 2 - W * 0.06 + vis * W * 0.1, y + H * 0.03, w, roll, { hop: Math.max(0, shake), tilt: -vis * 0.05, beam: 0.4 + vis });
  requestAnimationFrame(paint);
}
paint();
if (!code) show('closed', 'Потрібен QR-код', 'Відскануйте QR-код на екрані заходу'); else loop();

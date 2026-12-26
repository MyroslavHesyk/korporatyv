import * as api from './api.js';
import { follow, goTo, guestCode } from './follow.js';
import { PAPERS, drawLantern, measure, softLight } from './lantern.js';
import { ASK, QUICK } from './wish-words.js';

const $ = s => document.querySelector(s), code = guestCode(), demo = code === 'DEMO23', halo = softLight();
const store = { get(k) { try { return localStorage[k]; } catch { return undefined; } }, set(k, v) { try { localStorage[k] = v; } catch { /* приватний режим */ } } };
const device = store.get('fyDevice') || crypto.randomUUID(); store.set('fyDevice', device);
let id = crypto.randomUUID(), pal = Math.floor(Math.random() * PAPERS.length);

const step = s => { document.body.dataset.step = s; };
function fail(t) { $('#error').hidden = !t; $('#error').textContent = t || ''; }
function closed(t) { document.body.classList.add('closed'); fail(t); }
const clean = () => $('#text').value.replace(/\s+/g, ' ').trim();

function draw() {
  const c = $('#lamp'), k = Math.min(2.5, devicePixelRatio || 1), W = c.width = c.clientWidth * k, H = c.height = c.clientHeight * k, g = c.getContext('2d');
  const m = measure(clean() || 'Ваше побажання'), u = Math.min(W * 0.84 / m.w, H * 0.8 / m.h, H * 0.17), im = drawLantern(m, u, pal);
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.4; g.drawImage(halo, 0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(im, (W - im.width) / 2, (H - im.height) / 2);
}
for (const t of QUICK) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => { $('#text').value = t; fail(''); draw(); }; $('#quick').append(b); }
$('#text').oninput = () => { fail(''); draw(); };
$('#text').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#text').blur(); } };
$('#name').value = store.get('fyName') || '';

const ERR = { no_event: 'Цей захід уже завершено. Запитайте у ведучого новий QR-код', device_limit: 'З цього телефона вже полетіло 10 ліхтариків. Дайте місце в небі іншим', sky_full: 'Небо заповнене: у ньому вже 600 побажань', empty_wish: 'Напишіть хоча б одне слово' };
$('#form').onsubmit = async e => {
  e.preventDefault(); fail(''); const body = clean(), name = $('#name').value.trim(); if (!body) { fail(ERR.empty_wish); return $('#text').focus(); }
  document.activeElement?.blur(); step('send');
  try {
    if (!demo) for (let i = 0; ; i++) try { await api.addWish(code, id, body, name, device); break; } catch (err) { if (ERR[err.message] || i === 2) throw err; await new Promise(r => setTimeout(r, 1200 * (i + 1))); } // той самий id: дубля не буде
    if (name) store.set('fyName', name); navigator.vibrate?.([20, 60, 40]); step('done'); scrollTo(0, 0);
    if (demo) $('#lead').textContent = 'Це демо, тож побажання нікуди не надіслано. На заході ліхтарик злетить на екрані';
  } catch (err) { step('write'); fail(ERR[err.message] || 'Не надіслано: слабкий інтернет. Текст зберігся, спробуйте ще раз'); }
};
$('#more').onclick = () => { id = crypto.randomUUID(); pal = (pal + 1) % PAPERS.length; $('#text').value = ''; step('write'); draw(); };
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(draw, 150); });

const ask = e => { $('#title').textContent = e.prompt || ASK; };
(async () => {
  document.fonts.load('400 40px "Yeseva One"', 'Їa').then(draw, draw); draw();
  if (demo) return; if (!code) return closed('Відскануйте QR-код на екрані заходу');
  try { const e = await api.getEvent(code); if (!e) return closed(ERR.no_event); if (e.game !== 'wish') return goTo(e.game, code); ask(e); } catch { /* запитання оновиться пізніше, надсилання має власні повтори */ }
  // недописане побажання не забираємо
  follow(code, 'wish', () => document.body.dataset.step === 'done' || document.body.dataset.step === 'write' && !clean(), ask);
})();

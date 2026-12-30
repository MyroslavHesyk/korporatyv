import * as api from './api.js';
import { drawBackdrop, drawStar, drawTree, garland, glassBall, glow } from './art.js';
import { PAY_OPEN } from './config.js';
import { untilText } from './gate.js';
import { makeSlots } from './layout.js';

const $ = s => document.querySelector(s), screenUrl = e => new URL(`party.html#${e.code}`, location.href.split(/[?#]/)[0]).href;

function render() {
  const a = api.access(); $('#code-row').hidden = !!a; $('#active').hidden = !a; if (a) $('#active').textContent = `Код активний у цьому браузері до ${untilText(a.until)}`;
  const list = api.savedEvents(); $('#mine').hidden = !list.length; $('#list').replaceChildren();
  for (const e of list) {
    const li = document.createElement('li'), over = e.until && e.until <= Date.now(); li.innerHTML = '<b></b><a class="open">Відкрити</a><small></small><div class="row"><button class="del">Видалити</button></div>';
    li.querySelector('b').textContent = e.title; li.querySelector('small').textContent = over ? 'Час дії коду минув' : e.until ? `Відкрито до ${untilText(e.until)}` : new Date(e.at).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
    if (over) li.querySelector('.open').remove(); else li.querySelector('.open').href = screenUrl(e);
    li.querySelector('.del').onclick = () => {
      const d = $('#ask'); d.querySelector('p').textContent = `«${e.title}», усі його фото й побажання зникнуть назавжди. Код доступу при цьому не втрачається.`; d.returnValue = 'no';
      d.onclose = async () => {
        if (d.returnValue !== 'yes') return;
        try { await api.deleteEvent(e.code, e.key); }
        catch (err) { if (err.message !== 'not_host') return fail('Не видалено: немає зв’язку з базою. Спробуйте ще раз'); } // not_host: строк минув або його вже немає
        api.saveEvents(api.savedEvents().filter(x => x.code !== e.code)); render();
      };
      d.showModal();
    };
    $('#list').append(li);
  }
}
function fail(t) { $('#error').textContent = t; $('#error').hidden = !t; }

const ERR = {
  bad_access: 'Такого коду немає. Перевірте всі 12 цифр',
  access_used: 'Цей код уже використали в іншому браузері. Кожен код працює лише там, де його ввели вперше',
  access_expired: 'Час дії цього коду минув. Потрібен новий код',
  access_full: 'Цей код уже ввела найбільша дозволена кількість людей. Попросіть новий у того, хто ним поділився',
  access_events: 'У цьому браузері за цим кодом уже створено 10 корпоративів. Відкрийте один із них у списку нижче',
  not_configured: 'Базу даних ще не підключено. Демо працює і без неї',
};
$('#access').oninput = e => { const n = e.target.value.replace(/\D/g, '').slice(0, 12), at = e.target.selectionStart === e.target.value.length; if (at) e.target.value = n.replace(/(\d{4})(?=\d)/g, '$1 '); };
$('#new').onsubmit = async ev => {
  ev.preventDefault(); fail(''); const saved = api.access(), access = saved?.code || $('#access').value.replace(/\D/g, ''), title = $('#title').value.trim() || $('#title').placeholder;
  if (access.length !== 12) { fail('Введіть код доступу: 12 цифр. Без коду можна подивитися демо нижче'); return $('#access').focus(); }
  try { api.browserId(); } catch { return fail('Браузер не дає зберегти код. Відкрийте сайт у звичайному вікні, не в приватному'); }
  $('#create').disabled = true;
  try {
    const r = await api.openEvent(access, title), e = { code: r.code, key: r.key, title, at: Date.now(), until: r.until * 1000 };
    api.saveAccess({ code: access, until: e.until }); api.saveEvents([e, ...api.savedEvents()]); location.href = screenUrl(e);
  } catch (e) {
    if (saved && ['bad_access', 'access_used', 'access_expired'].includes(e.message)) { api.saveAccess(null); render(); }
    fail(ERR[e.message] || 'База даних не відповідає. Перевірте інтернет і спробуйте ще раз');
  } finally { $('#create').disabled = false; }
};

function art() {
  const c = $('#art'), k = Math.min(2, devicePixelRatio || 1), W = c.width = innerWidth * k, H = c.height = innerHeight * k, g = c.getContext('2d');
  const h = H * 0.84, wide = innerWidth > 820, x = wide ? W * 0.72 : W * 0.5, y = H * 0.09;
  g.drawImage(drawBackdrop(W, H, y + h), 0, 0);
  if (!wide) { g.fillStyle = '#081230b8'; g.fillRect(0, 0, W, H); return; }
  const halo = glow('#ffcb61', 256); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.18; g.drawImage(halo, x - h * 1.1, y - h * 0.6, h * 2.2, h * 2.2);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const t = drawTree(h); g.drawImage(t.img, x - t.ox, y - t.oy);
  const l = garland(), b = l.cols.map(c => glow(c, 64)); g.globalCompositeOperation = 'lighter';
  for (const p of l.bulbs) { const s = h * 0.045; g.drawImage(b[p.c], x + p.x * h - s / 2, y + p.y * h - s / 2, s, s); }
  g.globalAlpha = 0.8; g.drawImage(halo, x - h * 0.18, y - h * 0.19, h * 0.36, h * 0.36); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const { d, slots } = makeSlots(24); slots.forEach((s, i) => { const o = glassBall(d * h * 0.8, (i * 7 + (i >> 2)) % 4); g.drawImage(o, x + s.x * h - o.width / 2, y + s.y * h - o.height / 2); });
  const st = drawStar(h * 0.058); g.drawImage(st, x - st.width / 2, y - h * 0.012 - st.height / 2);
}
if (PAY_OPEN) {
  $('#buy-btn').hidden = false; $('#buy-ask').hidden = true; $('#tg').classList.add('quiet');
  const err = t => { $('#buy-error').textContent = t; $('#buy-error').hidden = !t; };
  $('#buy-btn').onclick = async () => {
    err(''); $('#buy-btn').disabled = true; $('#buy-btn').textContent = 'Відкриваємо оплату…';
    try { await api.buy(); } catch { err('Не вдалося відкрити оплату. Спробуйте ще раз або напишіть у Telegram'); $('#buy-btn').disabled = false; $('#buy-btn').textContent = 'Купити код'; }
  };
  addEventListener('pageshow', () => { $('#buy-btn').disabled = false; $('#buy-btn').textContent = 'Купити код'; });   // повернулися кнопкою «Назад»
  const last = api.orders()[0]; if (last) { const a = document.createElement('a'); a.href = 'buy.html#' + last.ref; a.textContent = 'Переглянути останнє замовлення'; $('#bought').append(a); $('#bought').hidden = false; }
}
try { if (localStorage.fyBought && !api.access()) { $('#access').value = localStorage.fyBought.replace(/(\d{4})(?=\d)/g, '$1 '); delete localStorage.fyBought; } } catch { /* приватний режим */ }
render(); art();
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(art, 200); });

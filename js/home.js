import * as api from './api.js';
import { drawBackdrop, drawStar, drawTree, garland, glassBall, glow } from './art.js';
import { makeSlots } from './layout.js';

const $ = s => document.querySelector(s);
const screenUrl = e => new URL(`party.html#${e.code}.${e.key}`, location.href.split(/[?#]/)[0]).href;

const hostLink = e => screenUrl(e) + (api.songKey() ? '.' + api.songKey() : ''); // з ключем пісень, щоб вони були й на іншому комп'ютері
{ const k = location.hash.match(/^#songs=([\w-]{20,})$/); if (k) { api.songKey(k[1]); history.replaceState(null, '', location.pathname + location.search); } }

function render() {
  const list = api.savedEvents(); $('#mine').hidden = !list.length; $('#list').replaceChildren();
  for (const e of list) {
    const li = document.createElement('li');
    li.innerHTML = '<b></b><a class="open">Відкрити</a><small></small><div class="row"><button class="copy">Скопіювати посилання ведучого</button><button class="del">Видалити</button></div>';
    li.querySelector('b').textContent = e.title;
    li.querySelector('small').textContent = new Date(e.at).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' }) + ', код ' + e.code;
    li.querySelector('a').href = screenUrl(e);
    li.querySelector('.copy').onclick = async ev => { const b = ev.currentTarget; try { await navigator.clipboard.writeText(hostLink(e)); b.textContent = 'Скопійовано'; } catch { prompt('Посилання ведучого:', hostLink(e)); } setTimeout(() => b.textContent = 'Скопіювати посилання ведучого', 2000); };
    li.querySelector('.del').onclick = () => {
      const d = $('#ask'); d.querySelector('p').textContent = `«${e.title}» і всі його фото зникнуть назавжди.`; d.returnValue = 'no';
      d.onclose = async () => {
        if (d.returnValue !== 'yes') return;
        try { await api.deleteEvent(e.code, e.key); }
        catch (err) { if (err.message !== 'not_host') return fail('Захід не видалено: немає зв’язку з базою. Спробуйте ще раз'); } // not_host: його вже немає
        api.saveEvents(api.savedEvents().filter(x => x.code !== e.code)); render();
      };
      d.showModal();
    };
    $('#list').append(li);
  }
}
function fail(t) { $('#error').textContent = t; $('#error').hidden = !t; }

$('#new').onsubmit = async ev => {
  ev.preventDefault(); fail(''); $('#create').disabled = true;
  const title = $('#title').value.trim() || $('#title').placeholder;
  try {
    const { code, key } = await api.createEvent(title), e = { code, key, title, at: Date.now() };
    api.saveEvents([e, ...api.savedEvents()]); location.href = screenUrl(e);
  } catch (e) {
    fail(e.message === 'not_configured' ? 'Базу даних ще не підключено. Демо працює і без неї'
      : 'База даних не відповідає. Якщо сайтом довго не користувалися, відкрийте проєкт у Supabase і натисніть Restore');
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
render(); art();
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(art, 200); });

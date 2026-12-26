import * as api from './api.js';
import { GAMES } from './games.js';
import { drawQr } from './qr.js';
import { drawBackdrop, drawStar, drawTree, garland, glassBall, glow } from './art.js';
import { makeSlots } from './layout.js';
import { drawCar } from './cars.js';
import { drawLantern, measure, softLight } from './lantern.js';

const $ = s => document.querySelector(s), [code = '', key = '', songs = ''] = location.hash.slice(1).split('.');
if (songs) { api.songKey(songs); history.replaceState(null, '', `${location.pathname}${location.search}#${code}.${key}`); } // ключ пісень запам'ятали, на екрані він не потрібен
const POSTER = {
  tree(g, W, H) {
    const wide = W > H * 1.15, h = H * (wide ? 0.8 : 0.74), x = wide ? W * 0.74 : W / 2, y = H * 0.09; g.drawImage(drawBackdrop(W, H, y + h), 0, 0);
    const t = drawTree(h); g.drawImage(t.img, x - t.ox, y - t.oy);
    const l = garland(), b = l.cols.map(c => glow(c, 64)); g.globalCompositeOperation = 'lighter'; for (const p of l.bulbs) { const s = h * 0.05; g.drawImage(b[p.c], x + p.x * h - s / 2, y + p.y * h - s / 2, s, s); } g.globalCompositeOperation = 'source-over';
    const { d, slots } = makeSlots(24); slots.forEach((s, i) => { const o = glassBall(d * h * 0.8, (i * 7 + (i >> 2)) % 4); g.drawImage(o, x + s.x * h - o.width / 2, y + s.y * h - o.height / 2); });
    const st = drawStar(h * 0.06); g.drawImage(st, x - st.width / 2, y - h * 0.012 - st.height / 2);
  },
  race(g, W, H) {
    g.drawImage(drawBackdrop(W, H, H * 0.3), 0, 0); const top = H * 0.3, lh = H * 0.155;
    g.fillStyle = '#262f50'; g.fillRect(0, top, W, H); g.fillStyle = '#c9dcf6'; g.fillRect(0, top - H * 0.012, W, H * 0.014);
    g.fillStyle = '#ffffff47'; for (let i = 1; i < 5; i++) for (let x = (i * 37) % 60 - 60; x < W; x += W * 0.2) g.fillRect(x, top + lh * i, W * 0.1, H * 0.005);
    [[2, 0.62], [5, 0.34], [16, 0.72], [23, 0.45]].forEach(([look, x], i) => drawCar(g, look, W * (W > H * 1.15 ? 0.6 + x * 0.36 : x), top + lh * (i + 0.86), Math.min(lh * 1.75, W * 0.42), 0.4, { tilt: -0.04, beam: 0.9 }));
  },
  song(g, W, H) {
    g.drawImage(drawBackdrop(W, H, H * 0.9), 0, 0); const wide = W > H * 1.15, r = Math.min(W * 0.3, H * 0.36), x = wide ? W * 0.73 : W / 2, y = wide ? H * 0.5 : H * 0.36, h = softLight(); g.globalCompositeOperation = 'lighter'; g.drawImage(h, x - r * 1.8, y - r * 1.8, r * 3.6, r * 3.6); g.globalCompositeOperation = 'source-over';
    const arc = (q, c, lw) => { g.beginPath(); g.arc(x, y, r * q, 0, 7); if (lw) { g.strokeStyle = c; g.lineWidth = r * lw; g.stroke(); } else { g.fillStyle = c; g.fill(); } }; arc(1, '#0b0d18'); for (let q = 0.42; q < 0.97; q += 0.045) arc(q, '#96aadc2e', 0.008); arc(0.37, '#d3294c'); arc(0.32, '#ffd0a0', 0.012);
    g.save(); g.translate(x, y); g.scale(-1, 1); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${r * 0.44}px "Yeseva One",serif`; g.fillText('?', 0, r * 0.02); g.restore();
    g.lineCap = 'round'; g.strokeStyle = '#d7e0f2'; g.lineWidth = r * 0.045; g.beginPath(); g.moveTo(x + r * 1.05, y - r * 0.9); g.lineTo(x + r * 0.55, y + r * 0.4); g.stroke();
  },
  wish(g, W, H) {
    g.drawImage(drawBackdrop(W, H, H * 0.82), 0, 0); const h = softLight();
    [['Моря', 0.24, 0.16, 0.05, 3], ['Миру', 0.76, 0.13, 0.062, 1], ['Здоров’я', 0.3, 0.4, 0.075, 0], ['Кохання', 0.74, 0.47, 0.066, 2]].forEach(([t, x, y, u, pal], i) => { const m = measure(t); if (W > H * 1.15) { x = i % 2 ? 0.86 : 0.6; y = i < 2 ? 0.26 : 0.68; u = 0.1; } u = Math.min(u * H, W * (W > H * 1.15 ? 0.25 : 0.42) / m.w); const c = drawLantern(m, u, pal), s = m.w * u * 2.4; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.4; g.drawImage(h, x * W - s / 2, y * H - s / 2, s, s); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(c, x * W - c.width / 2, y * H - c.height / 2); });
  },
};
function paint() {
  const k = Math.min(2, devicePixelRatio || 1), size = c => { c.width = c.clientWidth * k; c.height = c.clientHeight * k; return [c.getContext('2d'), c.width, c.height]; };
  const [g, W, H] = size($('#sky')); g.drawImage(drawBackdrop(W, H, H * 0.86), 0, 0);
  for (const c of document.querySelectorAll('.game canvas')) POSTER[c.dataset.game]?.(...size(c));
}
for (const [id, game] of Object.entries(GAMES)) {
  const a = document.createElement('a'); a.className = 'game'; a.href = `${game.screen}${location.search}#${code}.${key}`;
  a.innerHTML = `<canvas data-game="${id}" aria-hidden="true"></canvas><div><h2>${game.name}</h2><p>${game.about}</p></div>`; $('#games').append(a);
}
$('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
drawQr($('#qr'), new URL(`s/?${code}`, location.href.split(/[?#]/)[0]).href);
paint(); document.fonts.load('400 40px "Yeseva One"', 'Їa').then(paint, () => {}); let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(paint, 200); });
navigator.wakeLock?.request('screen').catch(() => {});

function net(t) { $('#net').hidden = !t; $('#net').textContent = t; }
async function connect() { // відкрите меню = телефони чекають на наступну гру
  try { await api.setGame(code, key, 'lobby'); const e = await api.getEvent(code); if (e) { $('#title').textContent = e.title; document.title = e.title; } net(''); }
  catch (e) { if (e.message === 'not_host') return net('Цей захід видалено або посилання неповне. Відкрийте його зі списку заходів'); net('Немає зв’язку, пробуємо ще раз'); setTimeout(connect, 3000); }
}
connect();
addEventListener('pageshow', e => { if (e.persisted) connect(); }); // повернення кнопкою «Назад»

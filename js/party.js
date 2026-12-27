import * as api from './api.js';
import { untilText } from './gate.js';
import { GAMES } from './games.js';
import { drawQr } from './qr.js';
import { drawBackdrop, drawStar, drawTree, garland, glassBall, glow } from './art.js';
import { makeSlots } from './layout.js';
import { drawCar } from './cars.js';
import { drawPerson } from './people.js';
import { drawBag, drawLetter, drawNicholas } from './nicholas.js';
import { drawGoat, drawJar, drawStream } from './goat.js';
import { drawLantern, measure, softLight } from './lantern.js';

const $ = s => document.querySelector(s), [code = '', key = ''] = api.hosted();
const POSTER = {
  tree(g, W, H) {
    const h = H * 0.72, x = W / 2, y = H * 0.08; g.drawImage(drawBackdrop(W, H, y + h), 0, 0);
    const t = drawTree(h); g.drawImage(t.img, x - t.ox, y - t.oy);
    const l = garland(), b = l.cols.map(c => glow(c, 64)); g.globalCompositeOperation = 'lighter'; for (const p of l.bulbs) { const s = h * 0.05; g.drawImage(b[p.c], x + p.x * h - s / 2, y + p.y * h - s / 2, s, s); } g.globalCompositeOperation = 'source-over';
    const { d, slots } = makeSlots(24); slots.forEach((s, i) => { const o = glassBall(d * h * 0.8, (i * 7 + (i >> 2)) % 4); g.drawImage(o, x + s.x * h - o.width / 2, y + s.y * h - o.height / 2); });
    const st = drawStar(h * 0.06); g.drawImage(st, x - st.width / 2, y - h * 0.012 - st.height / 2);
  },
  race(g, W, H) {
    g.drawImage(drawBackdrop(W, H, H * 0.3), 0, 0); const top = H * 0.3, lh = H * 0.155;
    g.fillStyle = '#262f50'; g.fillRect(0, top, W, H); g.fillStyle = '#c9dcf6'; g.fillRect(0, top - H * 0.012, W, H * 0.014);
    g.fillStyle = '#ffffff47'; for (let i = 1; i < 5; i++) for (let x = (i * 37) % 60 - 60; x < W; x += W * 0.2) g.fillRect(x, top + lh * i, W * 0.1, H * 0.005);
    [[2, 0.62], [5, 0.34], [16, 0.72], [23, 0.45]].forEach(([look, x], i) => drawCar(g, look, W * x, top + lh * (i + 0.86), Math.min(lh * 1.75, W * 0.42), 0.4, { tilt: -0.04, beam: 0.9 }));
  },
  song(g, W, H) {
    g.drawImage(drawBackdrop(W, H, H * 0.9), 0, 0); const r = Math.min(W * 0.3, H * 0.31), x = W / 2, y = H * 0.36, h = softLight(); g.globalCompositeOperation = 'lighter'; g.drawImage(h, x - r * 1.8, y - r * 1.8, r * 3.6, r * 3.6); g.globalCompositeOperation = 'source-over';
    const arc = (q, c, lw) => { g.beginPath(); g.arc(x, y, r * q, 0, 7); if (lw) { g.strokeStyle = c; g.lineWidth = r * lw; g.stroke(); } else { g.fillStyle = c; g.fill(); } }; arc(1, '#0b0d18'); for (let q = 0.42; q < 0.97; q += 0.045) arc(q, '#96aadc2e', 0.008); arc(0.37, '#d3294c'); arc(0.32, '#ffd0a0', 0.012);
    g.save(); g.translate(x, y); g.scale(-1, 1); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${r * 0.44}px "Yeseva One",serif`; g.fillText('?', 0, r * 0.02); g.restore();
    g.lineCap = 'round'; g.strokeStyle = '#d7e0f2'; g.lineWidth = r * 0.045; g.beginPath(); g.moveTo(x + r * 1.05, y - r * 0.9); g.lineTo(x + r * 0.55, y + r * 0.4); g.stroke();
  },
  goat(g, W, H) {
    const bw = W / 7; for (let i = 0; i < 7; i++) { g.fillStyle = ['#6a4023', '#5f381d', '#70452a'][i % 3]; g.fillRect(i * bw, 0, bw + 1, H); g.fillStyle = '#2e170a66'; g.fillRect(i * bw, 0, 2, H); } const h = softLight('#ffb14a'); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5; g.drawImage(h, -W * 0.2, -H * 0.3, W * 1.4, H * 1.3); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    const s = Math.min(H * 0.52, W * 0.6), x = W * 0.42, y = H * 0.63, w = s * 0.29; g.fillStyle = '#e3b04b'; g.fillRect(0, y - s * 0.02, W, s * 0.07); g.fillStyle = '#4a2812'; g.fillRect(0, y + s * 0.05, W, s * 0.07); drawGoat(g, { x, y, s, look: 0, t: 1.3, mood: 0.9 }); drawStream(g, x + s * 0.19, y - s * 0.17, x + s * 0.68, y - w * 1.5, s * 0.028, 0.9, 1); drawJar(g, x + s * 0.68, y, w, 0.6, 1, 0.6);
  },
  bag(g, W, H) {
    g.drawImage(drawBackdrop(W, H, H * 0.62), 0, 0); const h = softLight('#ffcb61'), s = Math.min(H * 0.38, W * 0.44); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6; g.drawImage(h, W * 0.62 - s * 1.2, H * 0.24 - s * 1.2, s * 2.4, s * 2.4); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    drawNicholas(g, W * 0.24, H * 0.57, s * 1.22, 1, 1); drawBag(g, W * 0.64, H * 0.57, s, { open: 0.8, glow: 0.9 }); drawLetter(g, 'Оля', W * 0.56, H * 0.09, H * 0.066, { a: -0.1 }); drawLetter(g, 'Тарас', W * 0.82, H * 0.15, H * 0.06, { a: 0.12 });
  },
  tug(g, W, H) {
    g.drawImage(drawBackdrop(W, H, H * 0.5), 0, 0); g.fillStyle = '#dce8fa'; g.fillRect(0, H * 0.56, W, H); const s = Math.min(H * 0.42, W * 0.32), y = H * 0.66, rope = y - s * 0.5;
    g.lineCap = 'round'; for (const [c, w] of [['#6b4420', 0.062], ['#d9a866', 0.044]]) { g.strokeStyle = c; g.lineWidth = s * w; g.beginPath(); g.moveTo(0, rope); g.lineTo(W, rope); g.stroke(); }
    [[-0.36, 3], [-0.2, 10], [0.2, 5], [0.36, 12]].forEach(([x, seed]) => drawPerson(g, { x: W * (0.5 + x), y, s, dir: x < 0 ? 1 : -1, lean: 0.5, ropeY: rope, seed, team: x < 0 ? 'l' : 'r', mood: 'pull', t: seed, eff: 0.8 }));
    g.fillStyle = '#ffcb61'; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(W / 2, rope); g.lineTo(W / 2 + d * s * 0.11, rope + s * 0.34); g.lineTo(W / 2 + d * s * 0.02, rope + s * 0.3); g.fill(); } g.beginPath(); g.arc(W / 2, rope, s * 0.055, 0, 7); g.fill();
  },
  light(g, W, H) {
    g.fillStyle = '#0b0a26'; g.fillRect(0, 0, W, H); const c = ['#ff3b6b', '#ffcb61', '#3df08a', '#38b6ff', '#a86bf0', '#ff7f3f']; g.globalCompositeOperation = 'lighter';
    c.forEach((q, i) => { const o = glow(q, 256), s = H * 0.8, x = W * (0.1 + i * 0.16), y = H * (i % 2 ? 0.2 : 0.42); g.globalAlpha = 0.45; g.drawImage(o, x - s / 2, y - s / 2, s, s); }); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    c.forEach((q, i) => { g.save(); g.translate(W * (0.13 + i * 0.148), H * (i % 2 ? 0.3 : 0.44)); g.rotate((i - 2.5) * 0.09); const h = Math.min(H * 0.34, W * 0.23), w = h * 0.52; g.fillStyle = '#0a0d1e'; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, w * 0.16); g.fill(); g.fillStyle = q; g.beginPath(); g.roundRect(-w * 0.44, -h * 0.465, w * 0.88, h * 0.93, w * 0.12); g.fill(); g.restore(); });
  },
  wish(g, W, H) {
    g.drawImage(drawBackdrop(W, H, H * 0.82), 0, 0); const h = softLight();
    [['Моря', 0.24, 0.16, 0.05, 3], ['Миру', 0.76, 0.13, 0.062, 1], ['Здоров’я', 0.3, 0.4, 0.075, 0], ['Кохання', 0.74, 0.47, 0.066, 2]].forEach(([t, x, y, u, pal]) => { const m = measure(t); u = Math.min(u * H, W * 0.36 / m.w); const c = drawLantern(m, u, pal), s = m.w * u * 2.4; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.4; g.drawImage(h, x * W - s / 2, y * H - s / 2, s, s); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(c, x * W - c.width / 2, y * H - c.height / 2); });
  },
};
function paint() {
  const k = Math.min(2, devicePixelRatio || 1), size = c => { c.width = c.clientWidth * k; c.height = c.clientHeight * k; return [c.getContext('2d'), c.width, c.height]; };
  const [g, W, H] = size($('#sky')); g.drawImage(drawBackdrop(W, H, H * 0.86), 0, 0);
  for (const c of document.querySelectorAll('.game canvas')) POSTER[c.dataset.game]?.(...size(c));
}
for (const [id, game] of Object.entries(GAMES)) {
  const a = document.createElement('a'); a.className = 'game'; a.href = `${game.screen}${location.search}#${code}`;
  a.innerHTML = `<canvas data-game="${id}" aria-hidden="true"></canvas><div><h2>${game.name}</h2><p>${game.about}</p></div>`; $('#games').append(a);
}
$('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
drawQr($('#qr'), new URL(`s/?${code}`, location.href.split(/[?#]/)[0]).href);
paint(); document.fonts.load('400 40px "Yeseva One"', 'Їa').then(paint, () => {}); let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(paint, 200); });
navigator.wakeLock?.request('screen').catch(() => {});

{ const e = api.hosted()[2]; if (e?.until) $('#until').textContent = `Ігри відкриті до ${untilText(e.until)}`; }
function net(t) { $('#net').hidden = !t; $('#net').textContent = t; }
async function connect() { // відкрите меню = телефони чекають на наступну гру
  try { await api.setGame(code, key, 'lobby'); const e = await api.getEvent(code); if (e) { $('#title').textContent = e.title; document.title = e.title; } net(''); }
  catch (e) { if (e.message === 'not_host') return; net('Немає зв’язку, пробуємо ще раз'); setTimeout(connect, 3000); }
}
connect();
addEventListener('pageshow', e => { if (e.persisted) connect(); }); // повернення кнопкою «Назад»

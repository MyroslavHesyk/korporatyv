import * as api from './api.js';
import { goTo, guestCode } from './follow.js';
import { colorAt, hash } from './lights.js';

const $ = s => document.querySelector(s), code = guestCode(), demo = code === 'DEMO23', tip = $('#tip'), seed = hash([...crypto.getRandomValues(new Uint8Array(4))].reduce((a, b) => a * 256 + b, 0) | 0) % 100000;
let mode = 'party', tempo = 80, gap = 0, best = 9, live = demo, timer;
const say = (h, t) => { tip.querySelector('h1').textContent = h; $('#lead').textContent = t; tip.classList.remove('off'); clearTimeout(timer); };
const hide = ms => { clearTimeout(timer); timer = setTimeout(() => tip.classList.add('off'), ms); };
(function paint() { if (live) document.documentElement.style.background = document.body.style.background = `rgb(${colorAt(mode, tempo, Date.now() / 1000 + gap, seed)})`; requestAnimationFrame(paint); })();
const lock = () => navigator.wakeLock?.request('screen').catch(() => {});
addEventListener('pointerup', () => { lock(); if (!live) return; document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); if (tip.classList.contains('off')) { tip.classList.remove('off'); hide(4000); } else hide(0); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) lock(); });
async function loop() {
  let wait = 2500;
  try {
    const t = Date.now(), e = await api.lightGet(code), rtt = (Date.now() - t) / 1000; if (!e) { live = false; return say('Захід завершено', 'Дякуємо, що світили разом!'); }
    if (e.game !== 'light') return goTo(e.game, code); if (rtt < best) { best = rtt; gap = e.now - (t / 1000 + rtt / 2); } mode = e.light; tempo = e.tempo; if (!live) { live = true; hide(6000); }
  } catch { wait = 4000; } setTimeout(loop, wait);
}
lock(); if (demo) hide(6000); else if (!code) say('Потрібен QR-код', 'Відскануйте QR-код на екрані заходу'); else loop();

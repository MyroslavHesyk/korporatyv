import * as api from './api.js';
import { goTo, guestCode } from './follow.js';
import { GAMES, guestPage } from './games.js';

const $ = s => document.querySelector(s), code = guestCode();
const say = (h, t) => { $('#title').textContent = h; $('#lead').textContent = t; };

async function look() {
  try {
    const e = await api.getEvent(code);
    if (!e) return say('Захід завершено', 'Запитайте у ведучого новий QR-код');
    if (guestPage(e.game)) return goTo(e.game, code);
    document.title = e.title; const wait = GAMES[e.game]?.wait; if (wait) say(...wait); else say(e.title, 'Ви в грі! Не закривайте сторінку: щойно ведучий запустить гру, вона відкриється тут');
  } catch { say('Немає зв’язку', 'Перевірте інтернет, сторінка спробує ще раз сама'); }
  setTimeout(look, 3000);
}
if (code === 'DEMO23') goTo('tree', code);
else if (!code) say('Потрібен QR-код', 'Відскануйте QR-код на екрані заходу');
else look();
document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); });
navigator.wakeLock?.request('screen').catch(() => {});

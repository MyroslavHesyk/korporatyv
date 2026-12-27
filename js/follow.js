// Телефон гостя йде за екраном: ведучий відкрив іншу гру — відкриється її сторінка.
import * as api from './api.js';
import { guestPage } from './games.js';

export const guestCode = () => decodeURIComponent(location.search.slice(1).split('&')[0]).toUpperCase();
export function goTo(game, code) { // game: ключ із GAMES або 'lobby'
  // звичайний ?live потрібен лише для перевірок із localhost
  const live = new URLSearchParams(location.search).has('live') ? '&live' : '';
  location.replace(new URL(`${guestPage(game) || './'}?${code}${live}`, location.href.split(/[?#]/)[0]));
}
/** Питає, яка гра йде; idle() каже, чи можна зараз забрати в людини сторінку. */
export function follow(code, current, idle, onEvent, every = 6000) {
  setInterval(async () => {
    if (document.hidden || !idle()) return;
    try { const e = await api.getEvent(code); if (e) onEvent?.(e); if (e && e.game !== current && idle()) goTo(e.game, code); } catch { /* немає зв'язку, спробуємо пізніше */ }
  }, every);
}

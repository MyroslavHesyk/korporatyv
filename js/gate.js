// Екрани ігор відкриті лише в браузері, де ввели код, і лише поки код діє. Сервер перевіряє те саме сам: тут зрозуміле пояснення для людини.
import { hosted } from './api.js';

const fmt = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export const untilText = ms => fmt.format(ms).replace(' о ', ', ');
let shut = false;
export function lockScreen() {
  if (shut) return; shut = true; const e = hosted()[2], late = e?.until && e.until <= Date.now(), d = document.createElement('div'); d.id = 'gate'; d.setAttribute('role', 'alertdialog');
  d.innerHTML = '<div><h2></h2><p></p><a class="main-btn">На головну</a></div>'; d.querySelector('h2').textContent = late ? 'Час дії коду минув' : 'Потрібен код доступу';
  d.querySelector('p').textContent = late ? 'Код відкриває ігри на 7 днів. Щоб провести ще один корпоратив, введіть новий код на головній сторінці.' : 'Ігри відкриваються в тому браузері, де ввели код. Введіть свій код на головній сторінці.';
  d.querySelector('a').href = new URL('./', location.href.split(/[?#]/)[0]); document.body.append(d); d.querySelector('a').focus(); addEventListener('keydown', k => { if (k.key !== 'Enter' && k.key !== 'Tab') { k.stopImmediatePropagation(); k.preventDefault(); } }, true); dispatchEvent(new Event('locked'));
}
if (document.body.dataset.host !== undefined && !new URLSearchParams(location.search).has('demo')) {
  const check = () => { const [, key, e] = hosted(); if (!key || (e.until && e.until <= Date.now())) lockScreen(); };
  addEventListener('nothost', lockScreen); queueMicrotask(check); setInterval(check, 30000); addEventListener('hashchange', () => location.reload());
}

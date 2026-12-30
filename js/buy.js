// Сторінка після оплати: чекає підтвердження від WayForPay і показує куплений код.
import * as api from './api.js';

const $ = s => document.querySelector(s), ref = location.hash.slice(1), order = api.orders().find(o => o.ref === ref), t0 = Date.now(); let tries = 0;
const say = t => { $('#lead').textContent = t; };
function help() { $('#help').hidden = false; $('#ref').textContent = /^K[0-9A-Z]+$/.test(ref) ? `Номер замовлення: ${ref}.` : ''; }
function show(code) {
  const nice = code.replace(/(\d{4})(?=\d)/g, '$1 '); say('Дякуємо! Оплату отримано, ось ваш код:'); $('#code').textContent = nice; $('#done').hidden = false; $('#retry').hidden = true; help();
  $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(nice); $('#copy').textContent = 'Скопійовано'; } catch { getSelection().selectAllChildren($('#code')); $('#copy').textContent = 'Код виділено, скопіюйте його'; } };
  $('#use').onclick = () => { try { localStorage.fyBought = code; } catch { /* введуть самі */ } location.href = './'; };
}
async function look() {
  tries++;
  try {
    // щотретій раз питаємо сам WayForPay: повідомлення від нього могло загубитися
    const s = tries % 3 === 2 ? await api.orderCheck(order) : await api.orderState(order);
    if (s?.status === 'paid') return show(s.code);
    if (s?.status === 'refunded') { say('Кошти за це замовлення повернуто, код більше не діє'); return help(); }
    if (['Declined', 'Expired'].includes(s?.bank)) { say('Оплата не пройшла, гроші не списано. Спробуйте ще раз або іншою карткою'); $('#retry').hidden = false; help(); return; }
  } catch { /* спробуємо знову */ }
  if (Date.now() - t0 > 25000) { say('Оплату ще не підтверджено. Якщо ви заплатили, зачекайте на цій сторінці й не платіть удруге. Якщо ні, поверніться до оплати'); $('#retry').hidden = false; help(); }
  setTimeout(look, Date.now() - t0 > 60000 ? 8000 : 2500);
}
if (!ref) location.replace('./#buy');   // людина скасувала оплату
else if (order) look(); else { say('Код чекає на тому пристрої, де ви натиснули «Купити код». Відкрийте там головну сторінку сайту й натисніть «Переглянути останнє замовлення»'); help(); }

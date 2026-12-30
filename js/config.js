// Адреса проєкту Supabase і його публічний (publishable) ключ.
// Ключ не секретний: таблиці закриті, доступ лише через функції з supabase/setup.sql.
const SUPABASE_URL = 'https://hbeywjimsvayyklntccw.supabase.co';
const SUPABASE_KEY = 'sb_publishable_qbfGdS4vsG08V6sQZNAe4Q_Uj8sIngv';

const local = ['localhost', '127.0.0.1'].includes(location.hostname) && !new URLSearchParams(location.search).has('live');
export const API_URL = local ? location.origin : SUPABASE_URL;
export const API_KEY = local ? 'local' : SUPABASE_KEY;
// Оплата на сайті: функція supabase/functions/pay.
export const PAY_URL = `${API_URL}/functions/v1/pay`;
// Чи бачать кнопку «Купити» всі. Поставити true, коли магазин WayForPay стане Active: до того платежі повертаються покупцям.
// Для перевірки кнопка завжди є за адресою ?pay
const PAY_READY = false;
export const PAY_OPEN = PAY_READY || local || new URLSearchParams(location.search).has('pay');

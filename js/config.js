// Адреса проєкту Supabase і його публічний (publishable) ключ.
// Ключ не секретний: таблиці закриті, доступ лише через функції з supabase/setup.sql.
const SUPABASE_URL = 'https://hbeywjimsvayyklntccw.supabase.co';
const SUPABASE_KEY = 'sb_publishable_qbfGdS4vsG08V6sQZNAe4Q_Uj8sIngv';

const local = ['localhost', '127.0.0.1'].includes(location.hostname) && !new URLSearchParams(location.search).has('live');
export const API_URL = local ? location.origin : SUPABASE_URL;
export const API_KEY = local ? 'local' : SUPABASE_KEY;
// Оплата на сайті. Порожньо — кнопки «Купити» немає, код видаємо в Telegram. Увімкнути, коли магазин WayForPay активний і працює функція pay:
// `${SUPABASE_URL}/functions/v1/pay`
export const PAY_URL = local ? `${location.origin}/functions/v1/pay` : '';

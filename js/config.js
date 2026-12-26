// Адреса проєкту Supabase і його публічний (publishable) ключ.
// Ключ не секретний: таблиці закриті, доступ лише через функції з supabase/setup.sql.
const SUPABASE_URL = '';
const SUPABASE_KEY = '';

const local = ['localhost', '127.0.0.1'].includes(location.hostname) && !new URLSearchParams(location.search).has('live');
export const API_URL = local ? location.origin : SUPABASE_URL;
export const API_KEY = local ? 'local' : SUPABASE_KEY;

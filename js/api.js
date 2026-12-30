import { API_URL, API_KEY, PAY_URL } from './config.js';

export class ApiError extends Error {}

async function rpc(fn, args, timeout = 15000) {
  if (!API_URL) throw new ApiError('not_configured');
  const res = await fetch(`${API_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: API_KEY },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(timeout),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* не JSON: проксі або сторінка помилки */ }
  if (!res.ok) { if (data?.message === 'not_host') dispatchEvent(new Event('nothost')); throw new ApiError(data?.message || `http_${res.status}`); }
  return data;
}

export const openEvent = (access, title) => rpc('fy_open_event', { p_access: access, p_device: browserId(), p_title: title });
export const getEvent = code => rpc('fy_get_event', { p_code: code });
export const addPhoto = (code, id, name, image, device) =>
  rpc('fy_add_photo', { p_code: code, p_id: id, p_name: name, p_image: image, p_device: device }, 45000);
export const listPhotos = (code, key, after) => rpc('fy_list_photos', { p_code: code, p_key: key, p_after: after }, 30000);
export const photoIds = (code, key) => rpc('fy_photo_ids', { p_code: code, p_key: key });
export const deletePhoto = (code, key, id) => rpc('fy_delete_photo', { p_code: code, p_key: key, p_id: id });
export const clearEvent = (code, key) => rpc('fy_clear_event', { p_code: code, p_key: key });
export const deleteEvent = (code, key) => rpc('fy_delete_event', { p_code: code, p_key: key });

export const setGame = (code, key, game) => rpc('fy_set_game', { p_code: code, p_key: key, p_game: game });
export const raceJoin = (code, id, name, look) => rpc('fy_race_join', { p_code: code, p_id: id, p_name: name, p_look: look });
export const raceTick = (code, id, round, score, level) =>
  rpc('fy_race_tick', { p_code: code, p_id: id, p_round: round, p_score: score, p_level: level }, 5000);
export const raceState = (code, key) => rpc('fy_race_state', { p_code: code, p_key: key }, 6000);
export const raceStart = (code, key, seconds) => rpc('fy_race_start', { p_code: code, p_key: key, p_seconds: seconds });
export const raceStop = (code, key, state) => rpc('fy_race_stop', { p_code: code, p_key: key, p_state: state });
export const raceKick = (code, key, n) => rpc('fy_race_kick', { p_code: code, p_key: key, p_n: n });

export const setPrompt = (code, key, text) => rpc('fy_set_prompt', { p_code: code, p_key: key, p_prompt: text });
export const addWish = (code, id, body, name, device) => rpc('fy_add_wish', { p_code: code, p_id: id, p_body: body, p_name: name, p_device: device });
export const listWishes = (code, key, after, known) => rpc('fy_list_wishes', { p_code: code, p_key: key, p_after: after, p_known: known });
export const deleteWishes = (code, key, ids) => rpc('fy_delete_wishes', { p_code: code, p_key: key, p_ids: ids });

export const tugJoin = (code, id, name, team) => rpc('fy_tug_join', { p_code: code, p_id: id, p_name: name, p_team: team });
export const tugTick = (code, id, round, score, level) => rpc('fy_tug_tick', { p_code: code, p_id: id, p_round: round, p_score: score, p_level: level }, 5000);
export const tugState = (code, key) => rpc('fy_tug_state', { p_code: code, p_key: key }, 6000);
export const tugStart = (code, key) => rpc('fy_tug_start', { p_code: code, p_key: key });
export const tugStop = (code, key, state, winner = '') => rpc('fy_tug_stop', { p_code: code, p_key: key, p_state: state, p_winner: winner });
export const tugKick = (code, key, n) => rpc('fy_tug_kick', { p_code: code, p_key: key, p_n: n });
export const lightSet = (code, key, light, tempo) => rpc('fy_light_set', { p_code: code, p_key: key, p_light: light, p_tempo: tempo });
export const lightGet = code => rpc('fy_light_get', { p_code: code }, 6000);
export const goatJoin = (code, id, name, look) => rpc('fy_goat_join', { p_code: code, p_id: id, p_name: name, p_look: look });
export const goatTick = (code, id, round, score, mood, streak, oops) =>
  rpc('fy_goat_tick', { p_code: code, p_id: id, p_round: round, p_score: score, p_mood: mood, p_streak: streak, p_oops: oops }, 5000);
export const goatState = (code, key) => rpc('fy_goat_state', { p_code: code, p_key: key }, 6000);
export const goatStart = (code, key, target) => rpc('fy_goat_start', { p_code: code, p_key: key, p_target: target });
export const goatStop = (code, key, state) => rpc('fy_goat_stop', { p_code: code, p_key: key, p_state: state });
export const goatKick = (code, key, n) => rpc('fy_goat_kick', { p_code: code, p_key: key, p_n: n });
export const bagJoin = (code, id, name) => rpc('fy_bag_join', { p_code: code, p_id: id, p_name: name });
export const bagTick = (code, id) => rpc('fy_bag_tick', { p_code: code, p_id: id }, 5000);
export const bagState = (code, key) => rpc('fy_bag_state', { p_code: code, p_key: key }, 6000);
export const bagDraw = (code, key, again) => rpc('fy_bag_draw', { p_code: code, p_key: key, p_again: again });
export const bagReset = (code, key, all) => rpc('fy_bag_reset', { p_code: code, p_key: key, p_all: all });
export const bagKick = (code, key, n) => rpc('fy_bag_kick', { p_code: code, p_key: key, p_n: n });
export const songList = (code, key) => rpc('fy_event_songs', { p_code: code, p_key: key });
export const songAudio = (code, key, id) => rpc('fy_event_song', { p_code: code, p_key: key, p_id: id }, 60000);

// Секрет браузера: код доступу працює лише разом із ним, тож в іншому браузері той самий код не відкриє ігор.
export function browserId() { return localStorage.fyBrowser ||= crypto.randomUUID() + crypto.randomUUID(); }
/** Код, уже активований у цьому браузері: { code, until (мс) } або null. */
export function access() { try { const a = JSON.parse(localStorage.fyAccess || 'null'); return a && a.until > Date.now() ? a : null; } catch { return null; } }
export function saveAccess(a) { try { a ? localStorage.fyAccess = JSON.stringify(a) : localStorage.removeItem('fyAccess'); } catch { /* приватний режим */ } }

// Покупки цього браузера: [{ ref, key, at }]. Секрет key дає побачити куплений код, тож без нього номер замовлення нічого не відкриє.
export function orders() { try { return JSON.parse(localStorage.fyOrders || '[]'); } catch { return []; } }
async function pay(action, body) {
  const r = await fetch(`${PAY_URL}?a=${action}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) }), d = await r.json().catch(() => null);
  if (!r.ok) throw new ApiError(d?.message || `http_${r.status}`); return d;
}
/** Створює замовлення й відкриває сторінку оплати WayForPay. */
export async function buy() {
  const key = crypto.randomUUID() + crypto.randomUUID(), o = await pay('create', { key });
  localStorage.fyOrders = JSON.stringify([{ ref: o.ref, key, at: Date.now() }, ...orders()].slice(0, 20));   // без цього запису код не показати, тож помилка зупиняє оплату
  const f = document.createElement('form'); f.method = 'post'; f.action = o.url; f.acceptCharset = 'utf-8'; f.hidden = true;
  for (const [name, value] of Object.entries(o.fields)) { const i = document.createElement('input'); i.type = 'hidden'; i.name = name; i.value = value; f.append(i); }
  document.body.append(f); f.submit();
}
export const orderState = o => rpc('fy_order_state', { p_ref: o.ref, p_key: o.key });
export const orderCheck = o => pay('check', { ref: o.ref, key: o.key });

// Захід зберігається в браузері ведучого, щоб повернутися до нього пізніше.
const STORE = 'foto-yalynka-events';
export function savedEvents() {
  try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; }
}
export function saveEvents(list) {
  try { localStorage.setItem(STORE, JSON.stringify(list)); } catch { /* приватний режим */ }
}
/** Захід, відкритий на цьому екрані. В адресі лише код, ключ ведучого лишається в браузері: скопійована адреса ігор не відкриє. */
export function hosted() { const code = location.hash.slice(1).split('.')[0], e = savedEvents().find(x => x.code === code); return [code, e?.key || '', e]; }

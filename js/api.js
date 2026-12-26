import { API_URL, API_KEY } from './config.js';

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
  if (!res.ok) throw new ApiError(data?.message || `http_${res.status}`);
  return data;
}

export const createEvent = title => rpc('fy_create_event', { p_title: title });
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
export const songList = lib => rpc('fy_song_list', { p_lib: lib });
export const songAudio = (lib, id) => rpc('fy_song_audio', { p_lib: lib, p_id: id }, 60000);

// Ключ закритої бібліотеки пісень. Приходить у посиланні ведучого (третя частина після #) і запам'ятовується.
export function songKey(fresh) {
  try { if (fresh) localStorage.fySongKey = fresh; return localStorage.fySongKey || ''; } catch { return fresh || ''; }
}

// Захід зберігається в браузері ведучого, щоб повернутися до нього пізніше.
const STORE = 'foto-yalynka-events';
export function savedEvents() {
  try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; }
}
export function saveEvents(list) {
  try { localStorage.setItem(STORE, JSON.stringify(list)); } catch { /* приватний режим */ }
}

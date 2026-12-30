import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { openDb } from './db.mjs';

const img = '/9j/' + 'A'.repeat(200);
const { raw, rpc } = await openDb();
const add = (code, over = {}) => rpc('fy_add_photo',
  { p_code: code, p_id: randomUUID(), p_name: 'Оля', p_image: img, p_device: randomUUID(), ...over });
const DEV = 'браузер-ведучого-0000000000'; let codes = 0;
async function newAccess() { const c = String(100000000000 + ++codes); await raw.exec('reset role'); await raw.query(`insert into public.access_codes (code_hash, no) values (encode(sha256(convert_to($1, 'UTF8')), 'hex'), $2)`, [c, codes]); await raw.exec('set role anon'); return c; }
const openEv = (p_access, p_device = DEV, p_title = 'Тест') => rpc('fy_open_event', { p_access, p_device, p_title });
const mk = async () => openEv(await newAccess());
const list = (e, after = 0) => rpc('fy_list_photos', { p_code: e.code, p_key: e.key, p_after: after });

test('події ізольовані одна від одної', async () => {
  const a = await mk(), b = await mk();
  assert.match(a.code, /^[A-Z2-9]{6}$/);
  await add(a.code);
  assert.equal((await list(a)).total, 1);
  assert.equal((await list(b)).total, 0);
  await assert.rejects(list({ code: a.code, key: b.key }), /not_host/);
});

test('повторна відправка не дублює фото', async () => {
  const e = await mk(), p_id = randomUUID();
  await add(e.code, { p_id }); await add(e.code, { p_id });
  assert.equal((await list(e)).total, 1);
});

test('посторінкове читання повертає всі фото за порядком', async () => {
  const e = await mk();
  for (let i = 0; i < 30; i++) await add(e.code, { p_name: String(i) });
  const got = []; let after = 0;
  for (;;) { const r = await list(e, after); if (!r.photos.length) break; got.push(...r.photos); after = r.photos.at(-1).seq; }
  assert.deepEqual(got.map(p => +p.name), [...Array(30).keys()]);
});

test('погані дані відхиляються', async () => {
  const e = await mk();
  await assert.rejects(add('НЕМА'), /no_event/);
  await assert.rejects(add(e.code, { p_image: '<svg onload=1>' }), /bad_image/);
  await assert.rejects(add(e.code, { p_image: '/9j/' + 'A'.repeat(400001) }), /bad_image/);
  for (let i = 0; i < 20; i++) await add(e.code, { p_device: 'x' });
  await assert.rejects(add(e.code, { p_device: 'x' }), /device_limit/);
});

test('видаляє лише ведучий', async () => {
  const e = await mk(), p_id = randomUUID();
  await add(e.code, { p_id }); await add(e.code);
  await assert.rejects(rpc('fy_delete_photo', { p_code: e.code, p_key: 'x', p_id }), /not_host/);
  await rpc('fy_delete_photo', { p_code: e.code, p_key: e.key, p_id });
  assert.equal((await rpc('fy_photo_ids', { p_code: e.code, p_key: e.key })).length, 1);
  await rpc('fy_clear_event', { p_code: e.code, p_key: e.key });
  assert.equal((await list(e)).total, 0);
  await rpc('fy_delete_event', { p_code: e.code, p_key: e.key });
  assert.equal(await rpc('fy_get_event', { p_code: e.code }), null);
});

test('анонім не має прямого доступу до таблиць', async () => {
  await assert.rejects(raw.query('select * from public.photos'), /permission denied/);
  await assert.rejects(raw.query('select * from public.events'), /permission denied/);
  await assert.rejects(rpc('fy_is_host', { p_code: 'x', p_key: 'y' }), /permission denied/);
});

/* ---------- гонки ---------- */
const join = (code, name, id = randomUUID()) => rpc('fy_race_join', { p_code: code, p_id: id, p_name: name, p_look: 3 }).then(() => id);
const tick = (code, id, score = 0, round = 1, level = 0.5) => rpc('fy_race_tick', { p_code: code, p_id: id, p_round: round, p_score: score, p_level: level });
const state = e => rpc('fy_race_state', { p_code: e.code, p_key: e.key });
const start = (e, s = 60) => rpc('fy_race_start', { p_code: e.code, p_key: e.key, p_seconds: s });
/** Переводить годинник гонки: ніби від старту минуло s секунд. */
async function elapsed(e, s) {
  await raw.exec('reset role');
  await raw.query(`update public.races set start_at = now() - make_interval(secs => $1) where code = $2`, [s, e.code]);
  await raw.exec('set role anon');
}

test('гру перемикає лише ведучий, новий захід починається з меню', async () => {
  const e = await mk(), game = async () => (await rpc('fy_get_event', { p_code: e.code })).game;
  assert.equal(await game(), 'lobby');
  await rpc('fy_set_game', { p_code: e.code, p_key: e.key, p_game: 'race' });
  assert.equal(await game(), 'race');
  await assert.rejects(rpc('fy_set_game', { p_code: e.code, p_key: 'x', p_game: 'tree' }), /not_host/);
  for (const g of ['lobby', 'tree', 'race', 'wish', 'song', 'tug', 'light', 'goat', 'bag']) { await rpc('fy_set_game', { p_code: e.code, p_key: e.key, p_game: g }); assert.equal(await game(), g); }
  await assert.rejects(rpc('fy_set_game', { p_code: e.code, p_key: e.key, p_game: 'poker' }), /bad_game/);
});

test('гонка: до старту бали не рахуються, обігнати час неможливо, місця правильні', async () => {
  const e = await mk(), a = await join(e.code, '  Оля   К '), b = await join(e.code, 'Тарас');
  await start(e);
  assert.equal((await tick(e.code, a, 30)).score, 0, 'відлік ще триває');
  await elapsed(e, 10);
  assert.ok((await tick(e.code, a, 999)).score < 11);
  assert.equal((await tick(e.code, b, 5)).place, 2);
  assert.equal((await tick(e.code, b, 3)).score, 5, 'назад їхати не можна');
  assert.equal((await tick(e.code, b, 9, 7)).score, 5, 'бали з іншого раунду ігноруються');
  assert.equal((await tick(e.code, b, NaN)).score, 5);
  await elapsed(e, 50);
  const f = await tick(e.code, b, 40); assert.equal(f.finished, true); assert.equal(f.place, 1);
  await new Promise(r => setTimeout(r, 20));
  assert.equal((await tick(e.code, a, 45)).place, 2);
  assert.equal((await tick(e.code, b, 48)).place, 1, 'місце після фінішу не змінюється');
  const s = await state(e);
  assert.deepEqual(s.racers.map(r => r.name), ['Оля К', 'Тарас']);
  assert.ok(!JSON.stringify(s).includes(a), 'секрет телефона не потрапляє на екран');
});

test('одночасний фініш не дає двох перших місць', async () => {
  const e = await mk(), a = await join(e.code, 'А'), b = await join(e.code, 'Б');
  await start(e); await elapsed(e, 50); await tick(e.code, a, 40); await tick(e.code, b, 40);
  await raw.exec('reset role'); await raw.query('update public.racers set fin = now() where code = $1', [e.code]); await raw.exec('set role anon');
  assert.deepEqual([(await tick(e.code, a, 40)).place, (await tick(e.code, b, 40)).place], [1, 2]);
});

test('нова гонка обнуляє результати, вилучений гравець не повертається', async () => {
  const e = await mk(), a = await join(e.code, 'Оля'), b = await join(e.code, 'Бот');
  await start(e); await elapsed(e, 20); await tick(e.code, a, 15);
  await rpc('fy_race_stop', { p_code: e.code, p_key: e.key, p_state: 'done' });
  assert.equal((await tick(e.code, a, 19)).score, 15, 'після фінішу бали не ростуть');
  await rpc('fy_race_kick', { p_code: e.code, p_key: e.key, p_n: (await state(e)).racers[1].n });
  assert.equal((await tick(e.code, b)).kicked, true);
  await assert.rejects(join(e.code, 'Бот', b), /kicked/);
  await start(e); const s = await state(e);
  assert.equal(s.round, 2); assert.deepEqual(s.racers.map(r => r.score), [0]);
});

test('гонка закрита для чужих', async () => {
  const e = await mk(), o = await mk();
  await assert.rejects(state({ code: e.code, key: o.key }), /not_host/);
  await assert.rejects(start({ code: e.code, key: o.key }), /not_host/);
  await assert.rejects(start(e, 9999), /bad_seconds/);
  await assert.rejects(join('НЕМА', 'Оля'), /no_event/);
  await assert.rejects(join(e.code, '   '), /no_name/);
  await assert.rejects(raw.query('select * from public.racers'), /permission denied/);
  assert.equal((await tick(e.code, randomUUID())).joined, false);
});

/* ---------- побажання ---------- */
const wish = (code, body, over = {}) => rpc('fy_add_wish', { p_code: code, p_id: randomUUID(), p_body: body, p_name: '', p_device: randomUUID(), ...over });
const sky = (e, after = 0, known = 0) => rpc('fy_list_wishes', { p_code: e.code, p_key: e.key, p_after: after, p_known: known });

test('побажання: порядок, повтори, межі', async () => {
  const e = await mk(), p_id = randomUUID();
  await wish(e.code, '  Миру \n і   тепла ', { p_id, p_name: ' Оля ' }); await wish(e.code, 'дубль', { p_id }); await wish(e.code, 'я'.repeat(200));
  const r = await sky(e);
  assert.deepEqual([r.total, r.wishes[0].body, r.wishes[0].name, r.wishes[1].body.length, r.ids], [2, 'Миру і тепла', 'Оля', 60, null]);
  assert.equal((await sky(e, r.wishes[0].seq, 1)).wishes.length, 1);
  await assert.rejects(wish(e.code, ' \n '), /empty_wish/); await assert.rejects(wish('НЕМА', 'а'), /no_event/);
  for (let i = 0; i < 10; i++) await wish(e.code, 'а' + i, { p_device: 'x' });
  await assert.rejects(wish(e.code, 'ще', { p_device: 'x' }), /device_limit/);
});

test('побажання прибирає лише ведучий, екран дізнається про це', async () => {
  const e = await mk(), o = await mk(), p_id = randomUUID(); await wish(e.code, 'а', { p_id }); await wish(e.code, 'б'); await wish(o.code, 'чуже');
  const del = (key, p_ids) => rpc('fy_delete_wishes', { p_code: e.code, p_key: key, p_ids });
  await assert.rejects(del(o.key, null), /not_host/); await assert.rejects(sky({ code: e.code, key: o.key }), /not_host/);
  const last = (await sky(e)).wishes.at(-1).seq; await del(e.key, [p_id]);
  assert.equal((await sky(e, last, 2)).ids.length, 1); assert.equal((await sky(e, last, 1)).ids, null);
  await del(e.key, null); assert.equal((await sky(e)).total, 0); assert.equal((await sky(o)).total, 1);
  await assert.rejects(raw.query('select * from public.wishes'), /permission denied/);
});

test('запитання змінює лише ведучий, гості його бачать', async () => {
  const e = await mk(); await rpc('fy_set_prompt', { p_code: e.code, p_key: e.key, p_prompt: ' Чого бажаєте  собі? ' });
  assert.equal((await rpc('fy_get_event', { p_code: e.code })).prompt, 'Чого бажаєте собі?');
  await assert.rejects(rpc('fy_set_prompt', { p_code: e.code, p_key: 'x', p_prompt: 'а' }), /not_host/);
});

test('бібліотека: наповнює власник, слухає ведучий із чинним кодом', async () => {
  await raw.exec('reset role'); await raw.exec(`insert into public.song_keys values (encode(sha256(convert_to('ключ', 'UTF8')), 'hex'))`); await raw.exec('set role anon');
  const p_id = randomUUID(), put = (p_lib, over = {}) => rpc('fy_song_put', { p_lib, p_id, p_title: 'Пісня', p_artist: 'Хтось', p_cut: 20, p_dur: 40, p_peaks: JSON.stringify([0, 1]), p_audio: 'AAAA', ...over });
  await assert.rejects(put('x'), /bad_lib/); await assert.rejects(put(null), /bad_lib/); await assert.rejects(put('ключ', { p_audio: '<b>' }), /bad_audio/); await put('ключ'); await put('ключ', { p_title: 'Нова назва' });
  const e = await mk(), h = { p_code: e.code, p_key: e.key }, l = await rpc('fy_event_songs', h); assert.deepEqual([l.length, l[0].title, l[0].audio], [1, 'Нова назва', undefined]); assert.equal(await rpc('fy_event_song', { ...h, p_id }), 'AAAA');
  await assert.rejects(rpc('fy_event_songs', { ...h, p_key: 'x' }), /not_host/); await assert.rejects(rpc('fy_event_song', { ...h, p_key: '', p_id }), /not_host/);
  for (const t of ['songs', 'song_keys', 'access_codes']) await assert.rejects(raw.query(`select * from public.${t}`), /permission denied/);
  await assert.rejects(rpc('fy_song_check', { p_lib: 'ключ' }), /permission denied/); await rpc('fy_song_drop', { p_lib: 'ключ', p_id }); assert.equal((await rpc('fy_event_songs', h)).length, 0);
});

test('канат: команди, старт, перемога рахується один раз', async () => {
  const e = await mk(), h = { p_code: e.code, p_key: e.key }, a = randomUUID(), b = randomUUID();
  const enter = (p_id, p_name, p_team) => rpc('fy_tug_join', { p_code: e.code, p_id, p_name, p_team }), t = (p_id, p_score, p_round = 1) => rpc('fy_tug_tick', { p_code: e.code, p_id, p_round, p_score, p_level: 0.6 }), st = () => rpc('fy_tug_state', h);
  await assert.rejects(enter(a, 'Оля', 'x'), /no_team/); await assert.rejects(enter(a, ' ', 'l'), /no_name/);
  await enter(a, 'Оля', 'l'); await enter(b, 'Тарас', 'l'); assert.equal((await enter(b, 'Тарас', 'r')).team, 'r', 'до старту команду можна змінити');
  await rpc('fy_tug_start', h); assert.equal((await t(a, 20)).score, 0, 'відлік ще триває'); assert.equal((await enter(b, 'Тарас', 'l')).team, 'r', 'посеред раунду не можна');
  await raw.exec('reset role'); await raw.query(`update public.tugs set start_at = now() - interval '10 seconds' where code = $1`, [e.code]); await raw.exec('set role anon');
  assert.ok((await t(a, 99)).score < 11); assert.equal((await t(b, 4)).score, 4); assert.equal((await t(b, 9, 5)).score, 4);
  const stop = (p_state, p_winner = '') => rpc('fy_tug_stop', { ...h, p_state, p_winner });
  await assert.rejects(stop('done', 'x'), /bad_state/); await stop('done', 'l'); await stop('done', 'r'); let s = await st(); assert.deepEqual([s.state, s.winner, s.wins], ['done', 'l', [1, 0]]);
  assert.equal((await t(a, 0)).winner, 'l'); assert.ok(!JSON.stringify(s).includes(a)); assert.deepEqual(s.players.map(p => p.team), ['l', 'r']);
  await stop('lobby'); assert.deepEqual((await st()).wins, [1, 0]); await stop('zero'); assert.deepEqual((await st()).wins, [0, 0]);
  for (const [f, x] of [['fy_tug_state', {}], ['fy_tug_start', {}], ['fy_tug_stop', { p_state: 'lobby', p_winner: '' }], ['fy_tug_kick', { p_n: 1 }]]) await assert.rejects(rpc(f, { p_code: e.code, p_key: 'x', ...x }), /not_host/);
  await assert.rejects(raw.query('select * from public.tuggers'), /permission denied/);
});

test('світло: керує ведучий, занадто швидкі спалахи заборонено', async () => {
  const e = await mk(), set = (p_light, p_tempo, p_key = e.key) => rpc('fy_light_set', { p_code: e.code, p_key, p_light, p_tempo });
  await set('wave', 60); const g = await rpc('fy_light_get', { p_code: e.code }); assert.deepEqual([g.light, g.tempo], ['wave', 60]); assert.ok(Math.abs(g.now - Date.now() / 1000) < 5);
  await assert.rejects(set('party', 400), /bad_light/); await assert.rejects(set('laser', 60), /bad_light/); await assert.rejects(set('party', 60, 'x'), /not_host/);
});

test('код доступу: одноразовий, прив’язаний до браузера, діє 7 днів', async () => {
  const c = await newAccess(), other = 'інший-браузер-0000000000000';
  await assert.rejects(rpc('fy_create_event', { p_title: 'х' }), /does not exist/); await assert.rejects(openEv('123456789012'), /bad_access/); await assert.rejects(openEv(''), /bad_access/); await assert.rejects(openEv(c, 'мало'), /no_device/);
  const e = await openEv(`${c.slice(0, 4)} ${c.slice(4, 8)}-${c.slice(8)}`), left = e.until - Date.now() / 1000; assert.ok(Math.abs(left - 7 * 86400) < 60);
  await assert.rejects(openEv(c, other), /access_used/); const e2 = await openEv(c); assert.ok(Math.abs(e2.until - e.until) < 0.01, 'другий захід не подовжує строк');
  const h = { p_code: e.code, p_key: e.key }; await rpc('fy_set_game', { ...h, p_game: 'race' });
  await raw.exec('reset role'); await raw.query(`update public.access_codes set until = now() - interval '1 second' where until = (select until from public.events where code = $1)`, [e.code]); await raw.query(`update public.events set until = now() - interval '1 second' where code = $1`, [e.code]); await raw.exec('set role anon');
  await assert.rejects(openEv(c), /access_expired/); await assert.rejects(openEv(c, other), /access_used/);
  for (const [f, a] of [['fy_set_game', { p_game: 'tree' }], ['fy_race_start', { p_seconds: 60 }], ['fy_tug_start', {}], ['fy_event_songs', {}], ['fy_race_state', {}], ['fy_light_set', { p_light: 'party', p_tempo: 80 }]]) await assert.rejects(rpc(f, { ...h, ...a }), /not_host/, f);
});

test('спільний код: багато браузерів, один строк, межа людей, закриття', async () => {
  const c = '202700000001', hash = createHash('sha256').update(c).digest('hex'), until = new Date(Date.now() + 5 * 864e5).toISOString(), D = i => `родина-номер-${i}-0000000000000`, share = (o = {}) => rpc('fy_access_share', { p_lib: 'ключ', p_hash: hash, p_no: 800, p_until: until, p_seats: 3, ...o });
  await assert.rejects(share({ p_lib: 'x' }), /bad_lib/); await assert.rejects(share({ p_seats: 0 }), /bad_share/); await assert.rejects(share({ p_hash: 'x' }), /bad_share/); await assert.rejects(share({ p_until: new Date(Date.now() + 40 * 864e5).toISOString() }), /bad_share/); assert.equal(await share(), true);
  const ev = []; for (let i = 0; i < 3; i++) ev.push(await openEv(c, D(i))); assert.equal(new Set(ev.map(e => e.code)).size, 3); for (const e of ev) assert.ok(Math.abs(e.until * 1000 - Date.parse(until)) < 1000, 'строк спільний, а не 7 днів від введення');
  await assert.rejects(rpc('fy_set_game', { p_code: ev[0].code, p_key: ev[1].key, p_game: 'race' }), /not_host/, 'чужий захід не відкрити');
  await assert.rejects(openEv(c, D(3)), /access_full/); for (let i = 0; i < 9; i++) await openEv(c, D(0)); await assert.rejects(openEv(c, D(0)), /access_events/); await openEv(c, D(1));
  const row = (await rpc('fy_access_list', { p_lib: 'ключ' })).find(x => x.no === 800); assert.deepEqual([row.seats, row.people, row.events], [3, 3, 13]);
  await share({ p_seats: 4 }); await openEv(c, D(3)); await share({ p_until: new Date(Date.now() - 1000).toISOString() }); await assert.rejects(openEv(c, D(9)), /access_expired/); await assert.rejects(openEv(c, D(0)), /access_expired/); await rpc('fy_set_game', { p_code: ev[0].code, p_key: ev[0].key, p_game: 'race' });
  const one = await newAccess(); await openEv(one); assert.equal(await share({ p_hash: createHash('sha256').update(one).digest('hex') }), false, 'одноразовий код спільним не стає'); await assert.rejects(openEv(one, D(5)), /access_used/);
  await assert.rejects(raw.query('select * from public.access_devices'), /permission denied/);
});

test('за одним кодом не більше 10 заходів, власник бачить використані коди', async () => {
  const c = await newAccess(); for (let i = 0; i < 10; i++) await openEv(c); await assert.rejects(openEv(c), /access_events/);
  await assert.rejects(rpc('fy_access_add', { p_lib: 'x', p_hashes: ['a'.repeat(64)], p_first: 1 }), /bad_lib/); await assert.rejects(rpc('fy_access_list', { p_lib: '' }), /bad_lib/);
  assert.equal(await rpc('fy_access_add', { p_lib: 'ключ', p_hashes: ['a'.repeat(64), 'b'.repeat(64), 'сміття'], p_first: 900 }), 2); const l = await rpc('fy_access_list', { p_lib: 'ключ' }); assert.deepEqual([l.at(-1).no, l.at(-1).used, l.find(x => x.events === 10).events], [901, null, 10]); assert.ok(!JSON.stringify(l).includes('aaaa'));
  await assert.rejects(rpc('fy_access_use', { p_access: c, p_device: DEV, p_activate: false }), /permission denied/);
});

test('коза: надої, фініш, місця, нова гра', async () => {
  const e = await mk(), h = { p_code: e.code, p_key: e.key }, ids = [randomUUID(), randomUUID()];
  const enter = (p_id, p_name) => rpc('fy_goat_join', { p_code: e.code, p_id, p_name, p_look: 5 }), st = () => rpc('fy_goat_state', h);
  const t = (i, p_score, over = {}) => rpc('fy_goat_tick', { p_code: e.code, p_id: ids[i], p_round: 1, p_score, p_mood: 0.5, p_streak: 40, p_oops: 2, ...over });
  await assert.rejects(enter(ids[0], ' '), /no_name/); await enter(ids[0], 'Оля'); await enter(ids[1], 'Тарас'); await assert.rejects(rpc('fy_goat_start', { ...h, p_target: 0 }), /bad_target/);
  await rpc('fy_goat_start', { ...h, p_target: 5 }); assert.equal((await t(0, 3)).score, 0, 'відлік ще триває');
  const at = async s => { await raw.exec('reset role'); await raw.query(`update public.milkings set start_at = now() - make_interval(secs => $1) where code = $2`, [s, e.code]); await raw.exec('set role anon'); };
  await at(4); assert.ok((await t(0, 99)).score < 2.5, 'швидше, ніж може коза, не можна'); assert.equal((await t(1, 1)).place, 2); assert.equal((await t(1, 0.5)).score, 1, 'молоко не зникає'); assert.equal((await t(1, 4, { p_round: 9 })).score, 1); assert.equal((await t(1, NaN)).score, 1);
  await at(20); const f = await t(1, 5.2); assert.deepEqual([f.finished, f.place, f.score], [true, 1, 5]); await new Promise(r => setTimeout(r, 20)); assert.equal((await t(0, 5)).place, 2);
  const s = await st(); assert.deepEqual(s.players.map(p => [p.name, p.streak, p.oops]), [['Оля', 40, 2], ['Тарас', 40, 2]]); assert.ok(!JSON.stringify(s).includes(ids[0]));
  await rpc('fy_goat_stop', { ...h, p_state: 'done' }); await rpc('fy_goat_kick', { ...h, p_n: s.players[1].n }); assert.equal((await t(1, 0)).kicked, true); await assert.rejects(enter(ids[1], 'Тарас'), /kicked/);
  await rpc('fy_goat_start', { ...h, p_target: 10 }); const z = await st(); assert.deepEqual([z.round, z.target, z.players.length, z.players[0].score, z.players[0].streak], [2, 10, 1, 0, 0]);
  for (const [n, a] of [['fy_goat_state', {}], ['fy_goat_start', { p_target: 5 }], ['fy_goat_stop', { p_state: 'done' }], ['fy_goat_kick', { p_n: 1 }]]) await assert.rejects(rpc(n, { p_code: e.code, p_key: 'x', ...a }), /not_host/);
  await assert.rejects(raw.query('select * from public.milkers'), /permission denied/);
});

test('торбинка: обирає випадково, без повторів, лише відкриті телефони', async () => {
  const e = await mk(), h = { p_code: e.code, p_key: e.key }, ids = Array.from({ length: 6 }, () => randomUUID()), sql = async (q, a) => { await raw.exec('reset role'); const r = await raw.query(q, a); await raw.exec('set role anon'); return r.rows; };
  const enter = (p_id, p_name) => rpc('fy_bag_join', { p_code: e.code, p_id, p_name }), t = p_id => rpc('fy_bag_tick', { p_code: e.code, p_id }), draw = (p_again = false) => rpc('fy_bag_draw', { ...h, p_again }), st = () => rpc('fy_bag_state', h), open = () => sql(`update public.bags set reveal_at = now() - interval '1 second' where code = $1`, [e.code]);
  await assert.rejects(draw(), /empty_bag/); await assert.rejects(enter(ids[0], '  '), /no_name/); for (const [i, id] of ids.entries()) await enter(id, 'Гість ' + i);
  assert.equal((await t(ids[0])).drawing, false); await draw(); await assert.rejects(draw(), /busy/);
  const before = await Promise.all(ids.map(t)); assert.equal(before.filter(x => x.mine).length, 1); assert.ok(before.every(x => x.who === null && x.wait > 5), 'ім’я не видно до відкриття');
  await open(); const got = new Set([(await t(ids[0])).who]); for (let i = 0; i < 4; i++) { await draw(); await open(); got.add((await t(ids[0])).who); } assert.equal(got.size, 5, 'обрані не повторюються');
  await sql(`update public.bag_names set seen = now() - interval '5 minutes' where code = $1 and won is null`, [e.code]); await assert.rejects(draw(), /all_asleep/); const s = await st(); assert.equal(s.names.filter(x => !x.on).length, 1); assert.ok(!ids.some(id => JSON.stringify(s).includes(id)));
  await Promise.all(ids.map(t)); await draw(); await open(); await assert.rejects(draw(), /all_won/); await draw(true); await open(); await rpc('fy_bag_reset', { ...h, p_all: true }); const z = await st(); assert.equal(z.picked, null); assert.ok(z.names.every(x => x.won === null));
  const n = z.names[0].n; await rpc('fy_bag_kick', { ...h, p_n: n }); assert.equal((await st()).names.length, 5); await assert.rejects(enter(ids[0], 'Гість'), /kicked/);
  const hits = {}; for (let i = 0; i < 300; i++) { await draw(true); await open(); const p = (await st()).picked; hits[p] = (hits[p] || 0) + 1; } assert.equal(Object.keys(hits).length, 5); assert.ok(!hits[n]); assert.ok(Object.values(hits).every(c => c > 30 && c < 95), JSON.stringify(hits));
  for (const [f, a] of [['fy_bag_state', {}], ['fy_bag_draw', { p_again: true }], ['fy_bag_reset', { p_all: true }], ['fy_bag_kick', { p_n: 1 }]]) await assert.rejects(rpc(f, { p_code: e.code, p_key: 'x', ...a }), /not_host/);
  await assert.rejects(raw.query('select * from public.bag_names'), /permission denied/);
});

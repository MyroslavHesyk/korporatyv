import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { openDb } from './db.mjs';

const img = '/9j/' + 'A'.repeat(200);
const { raw, rpc } = await openDb();
const add = (code, over = {}) => rpc('fy_add_photo',
  { p_code: code, p_id: randomUUID(), p_name: 'Оля', p_image: img, p_device: randomUUID(), ...over });
const mk = () => rpc('fy_create_event', { p_title: 'Тест' });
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

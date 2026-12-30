import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { openDb } from './db.mjs';
import { makePay } from './pay-load.mjs';

const { raw, rpc, svc } = await openDb(), KEY = 'flk3409refn54t54t*FNJRET', md5 = (a, k = KEY) => createHmac('md5', k).update(a.join(';')).digest('hex');
let bankSays = null; const env = { WFP_ACCOUNT: 'test_merch_n1', WFP_KEY: KEY, WFP_DOMAIN: 'myroslavhesyk.github.io', SITE: 'https://site/', SELF: 'https://fn/pay' };
const app = makePay(env, svc, async (u, o) => new Response(JSON.stringify(bankSays?.(JSON.parse(o.body)) ?? { reasonCode: 1127 })));
const post = async (a, body, h = app) => { const r = await h(new Request('https://fn/pay?a=' + a, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })); return [r.status, await r.json()]; };
const secret = () => crypto.randomUUID() + crypto.randomUUID();
const note = (ref, over = {}, k) => { const d = { merchantAccount: 'test_merch_n1', orderReference: ref, amount: 199, currency: 'UAH', authCode: '1', cardPan: '41****1', transactionStatus: 'Approved', reasonCode: 1100, ...over }; return { ...d, merchantSignature: md5([d.merchantAccount, d.orderReference, d.amount, d.currency, d.authCode, d.cardPan, d.transactionStatus, d.reasonCode], k) }; };
const order = async () => { const key = secret(), [s, o] = await post('create', { key }); assert.equal(s, 200); return { key, ref: o.ref, o }; }, state = o => rpc('fy_order_state', { p_ref: o.ref, p_key: o.key });

test('підпис збігається з прикладом із документації WayForPay', () => {
  // хеш у документації пораховано з російськими назвами, хоча поруч надруковано українські
  assert.equal(md5(['test_merchant', 'www.market.ua', 'DH783023', 1415379863, 1547.36, 'UAH', 'Процессор Intel Core i5-4670 3.4GHz', 'Память Kingston DDR3-1600 4096MB PC3-12800', 1, 1, 1000, 547.36], 'dhkq3vUi94{Z!5frxs(02ML'), '3f787303ac524389b4a76383f9508251');
});
test('справжню відповідь тестового магазину WayForPay визнано справжньою', async () => {
  const real = { merchantAccount: 'test_merch_n1', orderReference: 'KMYAAY3LSDB3042DDC9', amount: 199, currency: 'UAH', authCode: '', cardPan: '', transactionStatus: 'InProcessing', reasonCode: 1131, merchantSignature: '07dc4cfddd75425c001102c1e39c561b' };
  assert.equal((await post('callback', real))[0], 200); assert.equal((await post('callback', { ...real, transactionStatus: 'Approved' }))[0], 400);
});
test('оплата: сума з сервера, код один, працює і видно лише покупцеві', async () => {
  const a = await order(), f = a.o.fields; assert.equal(f.amount, 199); assert.equal(f.merchantSignature, md5([f.merchantAccount, f.merchantDomainName, f.orderReference, f.orderDate, f.amount, f.currency, f['productName[]'], f['productCount[]'], f['productPrice[]']])); assert.ok(!JSON.stringify(a.o).includes(KEY), 'ключ магазину не потрапляє в браузер');
  assert.deepEqual([(await state(a)).status, (await state(a)).code], ['new', null]);
  const [s, r] = await post('callback', note(a.ref)); assert.equal(s, 200); assert.equal(r.status, 'accept'); assert.equal(r.signature, md5([a.ref, 'accept', r.time]));
  const one = await state(a); assert.equal(one.status, 'paid'); assert.match(one.code, /^[1-9]\d{11}$/); await post('callback', encodeURIComponent(JSON.stringify(note(a.ref))) + '='); assert.equal((await state(a)).code, one.code, 'повторне повідомлення не створює другого коду');
  assert.equal(await state({ ref: a.ref, key: secret() }), null); const ev = await rpc('fy_open_event', { p_access: one.code, p_device: 'браузер-покупця-0000000000', p_title: 'Свято' }); assert.ok(Math.abs(ev.until - Date.now() / 1000 - 7 * 86400) < 60);
});
test('підробки, чужа сума й валюта коду не дають', async () => {
  const a = await order(); for (const bad of [note(a.ref, {}, 'не той ключ'), { ...note(a.ref), amount: 1 }, { ...note(a.ref), merchantSignature: undefined }, {}, 'сміття', note(a.ref, { merchantAccount: 'other' })]) assert.equal((await post('callback', bad))[0], 400);
  assert.equal((await post('callback', note(a.ref, { amount: 1 })))[0], 500); assert.equal((await post('callback', note(a.ref, { currency: 'USD' })))[0], 500); for (const transactionStatus of ['Declined', 'Pending', 'InProcessing', 'Expired', 'WaitingAuthComplete']) assert.equal((await post('callback', note(a.ref, { transactionStatus })))[0], 200);
  assert.equal((await state(a)).status, 'new'); assert.equal((await post('create', { key: 'короткий' }))[0], 400); assert.equal((await post('constructor', {}))[0], 404); assert.equal((await post('callback', note('KНЕВІДОМЕ')))[0], 200);
  for (const [fn, args] of [['fy_order_paid', { p_ref: a.ref, p_amount: 199, p_currency: 'UAH' }], ['fy_order_new', { p_ref: 'K0000000000000', p_key: secret(), p_amount: 1 }], ['fy_order_refund', { p_ref: a.ref }]]) await assert.rejects(rpc(fn, args), /permission denied/); await assert.rejects(raw.query('select * from public.orders'), /permission denied/);
});
test('загублене повідомлення: сторінка покупця дізнається сама', async () => {
  const a = await order(); assert.equal((await post('check', { ref: a.ref, key: a.key }))[1].status, 'new'); bankSays = b => { assert.equal(b.merchantSignature, md5(['test_merch_n1', a.ref])); return note(a.ref); };
  assert.equal((await post('check', { ref: a.ref, key: secret() }))[0], 404); const [, r] = await post('check', { ref: a.ref, key: a.key }); assert.equal(r.status, 'paid'); assert.equal(r.code, (await state(a)).code); bankSays = null;
});
test('повернення коштів закриває код', async () => {
  const a = await order(); await post('callback', note(a.ref)); const { code } = await state(a); await post('callback', note(a.ref, { transactionStatus: 'Refunded' })); assert.deepEqual([(await state(a)).status, (await state(a)).code], ['refunded', null]);
  await assert.rejects(rpc('fy_open_event', { p_access: code, p_device: 'браузер-покупця-0000000000', p_title: 'х' }), /bad_access/); await post('callback', note(a.ref)); assert.equal((await state(a)).status, 'refunded', 'старе повідомлення не оживляє замовлення');
});
test('повернення з оплати, вимкнена оплата, однакова ціна всюди', async () => {
  const back = u => app(new Request('https://fn/pay?a=return&ref=' + u, { method: 'POST' })).then(r => [r.status, r.headers.get('location')]); assert.deepEqual(await back('K123456789ABC'), [303, 'https://site/buy.html#K123456789ABC']); assert.deepEqual(await back('https://evil'), [303, 'https://site/buy.html']);
  assert.equal((await post('create', { key: secret() }, makePay({}, svc)))[1].message, 'pay_off');
  const prices = []; for (const p of ['index.html', 'oferta.html', 'refund.html']) prices.push((await readFile(new URL('../' + p, import.meta.url), 'utf8')).match(/class="price">(\d+) грн</)[1]); assert.equal(new Set(prices).size, 1, 'ціна на сторінках різна: ' + prices);
});

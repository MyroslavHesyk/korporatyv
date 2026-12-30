// Оплата через WayForPay. Supabase → Edge Functions → pay, «Verify JWT» вимкнено: WayForPay не вміє надсилати ключ Supabase.
// Секрет WFP_KEY (Edge Functions → Secrets) — це Merchant secret key з кабінету WayForPay. У репозиторії його немає і бути не повинно.
import { Buffer } from 'node:buffer';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, apikey, authorization', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...CORS } });
const REF = /^K[0-9A-Z]{12,30}$/;

export function makePay(env, rpc, net = fetch) {
  const sign = parts => createHmac('md5', env.WFP_KEY).update(parts.join(';'), 'utf8').digest('hex');
  const same = (a, b) => typeof b === 'string' && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
  // той самий перелік полів підписано і в повідомленні про оплату, і у відповіді на CHECK_STATUS
  const genuine = d => d?.merchantAccount === env.WFP_ACCOUNT && same(sign([d.merchantAccount, d.orderReference, d.amount, d.currency, d.authCode ?? '', d.cardPan ?? '', d.transactionStatus, d.reasonCode]), d.merchantSignature);
  async function settle(d) {
    if (d.transactionStatus === 'Approved') await rpc('fy_order_paid', { p_ref: d.orderReference, p_amount: Number(d.amount), p_currency: d.currency });
    else if (d.transactionStatus === 'Refunded' || d.transactionStatus === 'Voided') await rpc('fy_order_refund', { p_ref: d.orderReference });
  }
  const act = {
    /** Створити замовлення й віддати підписані поля для сторінки оплати. Суму вирішує сервер, а не браузер. */
    async create(body, self) {
      const key = body?.key; if (typeof key !== 'string' || !/^[\w-]{32,100}$/.test(key)) return json({ message: 'bad_order' }, 400);
      const ref = 'K' + Date.now().toString(36).toUpperCase() + randomBytes(5).toString('hex').toUpperCase(), amount = Number(env.PRICE || 199), date = Math.floor(Date.now() / 1000), product = 'Код доступу до онлайн-сервісу розваг, 7 днів';
      await rpc('fy_order_new', { p_ref: ref, p_key: key, p_amount: amount });
      return json({ ref, url: env.WFP_PAY || 'https://secure.wayforpay.com/pay', fields: {
        merchantAccount: env.WFP_ACCOUNT, merchantAuthType: 'SimpleSignature', merchantDomainName: env.WFP_DOMAIN, merchantTransactionSecureType: 'AUTO',
        merchantSignature: sign([env.WFP_ACCOUNT, env.WFP_DOMAIN, ref, date, amount, 'UAH', product, 1, amount]),
        orderReference: ref, orderDate: date, amount, currency: 'UAH', orderLifetime: 86400, 'productName[]': product, 'productCount[]': 1, 'productPrice[]': amount,
        language: 'UA', serviceUrl: `${self}?a=callback`, returnUrl: `${self}?a=return&ref=${ref}`,
      } });
    },
    /** Повідомлення від WayForPay. Без правильного підпису нічого не робить; поки не відповісти accept, його надсилатимуть знову. */
    async callback(d) {
      if (!d || !genuine(d)) return json({ message: 'bad_signature' }, 400);
      if (REF.test(d.orderReference)) await settle(d);
      const time = Math.floor(Date.now() / 1000); return json({ orderReference: d.orderReference, status: 'accept', time, signature: sign([d.orderReference, 'accept', time]) });
    },
    /** Сторінка покупця питає сама, якщо повідомлення затримується. */
    async check(body) {
      const { ref, key } = body || {}; if (!REF.test(ref || '') || typeof key !== 'string') return json({ message: 'bad_order' }, 400);
      const state = () => rpc('fy_order_state', { p_ref: ref, p_key: key }); let o = await state(); if (!o) return json({ message: 'no_order' }, 404);
      let bank = null; if (o.status === 'new') {
        const r = await net(env.WFP_API || 'https://api.wayforpay.com/api', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ transactionType: 'CHECK_STATUS', merchantAccount: env.WFP_ACCOUNT, orderReference: ref, merchantSignature: sign([env.WFP_ACCOUNT, ref]), apiVersion: 1 }), signal: AbortSignal.timeout(10000) }), d = await r.json();
        if (d.orderReference === ref && genuine(d)) { bank = d.transactionStatus; await settle(d); o = await state(); }
      }
      return json({ ...o, bank });
    },
  };
  return async req => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const url = new URL(req.url), a = url.searchParams.get('a');
    // WayForPay повертає покупця запитом POST, а GitHub Pages їх не приймає: переводимо на звичайну сторінку
    if (a === 'return') { const ref = url.searchParams.get('ref') || ''; return new Response(null, { status: 303, headers: { location: env.SITE + 'buy.html' + (REF.test(ref) ? '#' + ref : '') } }); }
    if (req.method !== 'POST' || !Object.hasOwn(act, a)) return json({ message: 'not_found' }, 404);
    if (!env.WFP_ACCOUNT || !env.WFP_KEY) return json({ message: 'pay_off' }, 503);
    let body = null; const text = (await req.text()).slice(0, 20000);
    try { body = JSON.parse(text); } catch { try { body = JSON.parse(decodeURIComponent(text.replace(/\+/g, ' ')).replace(/=$/, '')); } catch { /* не JSON */ } }
    try { return await act[a](body, env.SELF); } catch (e) { console.error(a, e.message); return json({ message: ['busy', 'bad_order', 'bad_amount'].includes(e.message) ? e.message : 'pay_error' }, 500); }
  };
}

const D = globalThis.Deno;
if (D?.serve) {
  const get = k => D.env.get(k), base = get('SUPABASE_URL'), role = JSON.parse(get('SUPABASE_SECRET_KEYS') || '{}').default || get('SUPABASE_SERVICE_ROLE_KEY');
  // новий ключ sb_secret_… не JWT, тож іде лише в apikey; старому потрібен ще й Authorization
  const auth = { apikey: role, ...(role?.startsWith('eyJ') ? { authorization: `Bearer ${role}` } : {}) };
  const rpc = async (fn, args) => { const r = await fetch(`${base}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { 'content-type': 'application/json', ...auth }, body: JSON.stringify(args) }), t = await r.text(), d = t ? JSON.parse(t) : null; if (!r.ok) throw new Error(d?.message || 'db'); return d; };
  D.serve(makePay({ WFP_ACCOUNT: get('WFP_ACCOUNT') || 'myroslavhesyk_github_io', WFP_KEY: get('WFP_KEY'), PRICE: get('PRICE'), WFP_DOMAIN: 'myroslavhesyk.github.io', SITE: 'https://myroslavhesyk.github.io/korporatyv/', SELF: `${base}/functions/v1/pay` }, rpc));
}

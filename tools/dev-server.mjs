// npm run dev → сайт і база локально, без Supabase.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHmac } from 'node:crypto';
import { openDb } from './db.mjs';
import { makePay } from './pay-load.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = +process.env.PORT || 5178;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const { raw, rpc, svc } = await openDb();
// для локальних перевірок: ключ власника local-songs-key-0000000000 і коди доступу 111122223301 … 111122223399
await raw.exec(`reset role; insert into public.song_keys values (encode(sha256(convert_to('local-songs-key-0000000000', 'UTF8')), 'hex'));
  insert into public.access_codes (code_hash, no) select encode(sha256(convert_to((111122223300 + n)::text, 'UTF8')), 'hex'), n from generate_series(1, 99) n; set role anon;`);

// Оплата локально: загальнодоступний тестовий магазин з документації WayForPay і несправжня сторінка оплати /mock-pay. WFP_REAL=1 відкриває справжню тестову.
const real = !!process.env.WFP_REAL, here = `http://localhost:${port}`, KEY = 'flk3409refn54t54t*FNJRET', bank = new Map();
const env = { WFP_ACCOUNT: 'test_merch_n1', WFP_KEY: KEY, WFP_DOMAIN: real ? 'www.market.ua' : 'localhost', SITE: here + '/', SELF: here + '/functions/v1/pay', ...(real ? {} : { WFP_PAY: here + '/mock-pay', WFP_API: here + '/mock-api' }) };
const pay = makePay(env, svc), md5 = a => createHmac('md5', KEY).update(a.join(';')).digest('hex');
const answer = (ref, amount, st) => { const d = { merchantAccount: 'test_merch_n1', orderReference: ref, amount, currency: 'UAH', authCode: '541963', cardPan: '41****8217', transactionStatus: st, reasonCode: st === 'Approved' ? 1100 : 1101 }; return { ...d, merchantSignature: md5(Object.values(d)) }; };
async function mock(url, body, res) {
  if (url.pathname === '/mock-api') { const b = JSON.parse(body), d = bank.get(b.orderReference); return res.writeHead(200).end(JSON.stringify(d || { orderReference: b.orderReference, reasonCode: 1127 })); }
  const f = new URLSearchParams(body), ref = f.get('orderReference');
  if (!f.has('do')) { const keep = ['orderReference', 'amount', 'returnUrl', 'serviceUrl'].map(k => `<input type="hidden" name="${k}" value="${f.get(k)}">`).join(''); return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(`<title>Тестова оплата</title><form method="post">${keep}<h1>${f.get('productName[]')}: ${f.get('amount')} ${f.get('currency')}</h1><button name="do" value="Approved">Сплатити</button><button name="do" value="lost">Сплатити, повідомлення загубиться</button><button name="do" value="Declined">Відхилити</button></form>`); }
  const lost = f.get('do') === 'lost', d = answer(ref, +f.get('amount'), lost ? 'Approved' : f.get('do')); bank.set(ref, d);
  if (!lost) await fetch(f.get('serviceUrl'), { method: 'POST', body: JSON.stringify(d) });
  res.writeHead(200, { 'content-type': 'text/html' }).end(`<form method="post" action="${f.get('returnUrl')}"></form><script>document.forms[0].submit()</script>`);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'POST' && url.pathname.startsWith('/rest/v1/rpc/')) {
      let body = ''; for await (const c of req) body += c;
      try {
        const args = JSON.parse(body || '{}'); if (args.p_peaks) args.p_peaks = JSON.stringify(args.p_peaks);
        const out = await rpc(url.pathname.split('/').pop(), args);
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(out));
      } catch (e) { res.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ message: e.message })); }
      return;
    }
    if (url.pathname === '/functions/v1/pay' || url.pathname.startsWith('/mock-')) {
      let body = ''; for await (const c of req) body += c; if (url.pathname !== '/functions/v1/pay') return await mock(url, body, res);
      const r = await pay(new Request(here + req.url, { method: req.method, ...(req.method === 'POST' ? { body } : {}) })); res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text()); return;
    }
    let p = normalize(decodeURIComponent(url.pathname)); if (/[\\/]$/.test(p)) p += 'index.html';
    const data = await readFile(join(root, p));
    res.writeHead(200, { 'content-type': (types[extname(p)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' }).end(data);
  } catch { res.writeHead(404).end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));

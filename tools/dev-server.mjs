// npm run dev → сайт і база локально, без Supabase.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = +process.env.PORT || 5178;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const { raw, rpc } = await openDb();
// для локальних перевірок: ключ власника local-songs-key-0000000000 і коди доступу 111122223301 … 111122223399
await raw.exec(`reset role; insert into public.song_keys values (encode(sha256(convert_to('local-songs-key-0000000000', 'UTF8')), 'hex'));
  insert into public.access_codes (code_hash, no) select encode(sha256(convert_to((111122223300 + n)::text, 'UTF8')), 'hex'), n from generate_series(1, 99) n; set role anon;`);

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
    let p = normalize(decodeURIComponent(url.pathname)); if (/[\\/]$/.test(p)) p += 'index.html';
    const data = await readFile(join(root, p));
    res.writeHead(200, { 'content-type': (types[extname(p)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' }).end(data);
  } catch { res.writeHead(404).end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));

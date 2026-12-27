// npm run stamp: ставить версію на всі скрипти й стилі сторінок. Запускати перед публікацією, тест нагадає.
// GitHub Pages дозволяє браузерам 10 хвилин тримати старі файли. Без версій телефон міг отримати нову сторінку зі старим api.js
// або старий перелік ігор і зависнути на заставці. З версіями сторінка завжди бере всі файли одного випуску.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url), text = async p => (await readFile(new URL(p, root), 'utf8')).replace(/\r\n/g, '\n');
export async function stamped() {
  const list = async (dir, ext) => (await readdir(new URL(dir, root))).filter(f => f.endsWith(ext)).sort().map(f => dir + f), js = [...await list('js/', '.js'), ...await list('vendor/', '.js')], css = await list('css/', '.css');
  const h = createHash('sha256'); for (const f of [...js, ...css]) h.update(f + '\n' + await text(f)); const v = h.digest('hex').slice(0, 10), out = {};
  for (const page of [...(await readdir(root)).filter(f => f.endsWith('.html')), ...await list('s/', '.html')]) {
    const up = page.startsWith('s/') ? '../' : './', map = `<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(js.map(f => [up + f, `${up}${f}?v=${v}`])) })}</script>\n`;
    let s = (await text(page)).replace(/<script type="importmap">.*?<\/script>\n/s, '').replace(/((?:src|href)="(?:\.\.\/)?(?:js|css)\/[\w-]+\.(?:js|css))(?:\?v=\w+)?"/g, `$1?v=${v}"`);
    s = s.replace('</head>', () => map + '</head>'); out[page] = s;
  }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const all = await stamped(); for (const [p, s] of Object.entries(all)) await writeFile(new URL(p, root), s); console.log('сторінок із версією:', Object.keys(all).length); }

import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { GAMES, guestPage } from '../js/games.js';
import { stamped } from './stamp.mjs';

test('версії файлів на сторінках свіжі (інакше: npm run stamp)', async () => {
  for (const [p, s] of Object.entries(await stamped())) assert.ok((await readFile(new URL('../' + p, import.meta.url), 'utf8')).replace(/\r\n/g, '\n') === s, `${p}: виконайте npm run stamp`);
});
test('телефон знає, куди йти, навіть для гри, якої ще немає в його переліку', async () => {
  assert.equal(guestPage('nova'), 'nova.html'); assert.equal(guestPage('song'), ''); assert.equal(guestPage('lobby'), ''); assert.equal(guestPage(undefined), ''); assert.equal(guestPage('../x'), '');
  for (const [k, g] of Object.entries(GAMES)) { if (g.guest) { assert.equal(g.guest, k + '.html', 'сторінка телефона має зватися як гра'); await access(new URL('../s/' + g.guest, import.meta.url)); } else assert.ok(g.wait); await access(new URL('../' + g.screen, import.meta.url)); }
});

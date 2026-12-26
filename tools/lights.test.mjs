import test from 'node:test';
import assert from 'node:assert/strict';
import { MODES, colorAt } from '../js/lights.js';

test('телефони світять різними кольорами й міняють їх щокроку', () => {
  for (const mode of ['party', 'gold']) for (const tempo of [40, 80, 130]) for (let n = 1000; n < 1012; n++) {
    const at = (n + 0.6) * 60 / tempo, all = Array.from({ length: 60 }, (_, s) => String(colorAt(mode, tempo, at, s * 37 + 5)));
    assert.ok(new Set(all).size >= 6, `${mode}: лише ${new Set(all).size} кольорів`); const top = Math.max(...Object.values(all.reduce((o, c) => (o[c] = (o[c] || 0) + 1, o), {}))); assert.ok(top <= 22, `${mode}: ${top} однакових із 60`);
    const next = (n + 1.6) * 60 / tempo; for (let s = 0; s < 60; s++) assert.notEqual(all[s], String(colorAt(mode, tempo, next, s * 37 + 5)));
  }
  for (const mode of Object.keys(MODES)) for (const c of colorAt(mode, 80, Date.now() / 1000, 5)) assert.ok(c >= 0 && c <= 255 && Number.isInteger(c));
});

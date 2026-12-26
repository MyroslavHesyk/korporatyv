import test from 'node:test';
import assert from 'node:assert/strict';
import { nameFromFile } from '../js/songs.js';
import { findChorus, slice } from '../js/song-audio.js';

test('назви файлів', () => {
  const t = (f, title, artist) => assert.deepEqual(nameFromFile(f), { title, artist }, f);
  t('01. ШУГАР - Олег (Official Video) [320].mp3', 'Олег', 'ШУГАР'); t('в неї є олег.mp3', 'Олег', 'ШУГАР'); t('SHUGAR - Німесил.m4a', 'Німесил', 'ШУГАР');
  t('Alena Omargalieva - Цей мужчина тільки мій.mp3', 'Мужчина', 'Альона Омаргалієва'); t("Не п'яна - закохана.mp3", 'Не п’яна – закохана', 'Альона Омаргалієва');
  t('Назарій_Яремчук_-_Гай,_зелений_гай.mp3', 'Гай, зелений гай', 'Назарій і Дмитро Яремчуки'); t('Степан Гіга - Цей сон.mp3', 'Цей сон', 'Степан Гіга');
  t('Олег Скрипка - Щось інше.mp3', 'Щось інше', 'Олег Скрипка'); t('KOLA - Чи разом.mp3', 'Чи разом', 'KOLA'); t('Весна.mp3', 'Весна', 'Воплі Відоплясова'); t('track.mp3', 'track', '');
});
const fake = (chs, sampleRate) => ({ numberOfChannels: chs.length, length: chs[0].length, sampleRate, duration: chs[0].length / sampleRate, getChannelData: c => chs[c] });
const ctx = { createBuffer: (c, n, sr) => fake(Array.from({ length: c }, () => new Float32Array(n)), sr) };

test('реверс уривка віддзеркалює саме його', () => {
  const sr = 1000, d = Float32Array.from({ length: 4000 }, (_, i) => i), r = slice(ctx, fake([d], sr), 1, 3, true).getChannelData(0);
  assert.equal(r.length, 2000); assert.equal(r[1000], 1999); assert.equal(r[500], 2499); assert.equal(r[0], 0);
});
test('приспів: повторюваний і гучний уривок знайдено', () => {
  const sr = 11025, song = [], hz = n => 440 * 2 ** (n / 12), part = (chords, amp, secs = 2.5) => { for (const c of chords) for (let i = 0; i < secs * sr; i++) song.push(c.reduce((s, n) => s + Math.sin(2 * Math.PI * hz(n) * i / sr), 0) / 3 * amp + (Math.random() - 0.5) * 0.02); };
  const CH = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14], [0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]], V = k => Array.from({ length: 10 }, (_, i) => [(i * 5 + k) % 12, (i * 7 + k + 3) % 12, (i * 3 + k + 8) % 12]);
  part(V(1), 0.35); part(CH, 0.7); part(V(4), 0.35); part(CH, 0.7); part(V(9), 0.35); part(CH, 0.7); // приспіви з 25, 70 і 115 с
  for (const len of [15, 20, 25, 30]) { const at = findChorus(fake([Float32Array.from(song)], sr), len); assert.ok([25, 70, 115].some(t => Math.abs(at - t) <= 2), `уривок ${len} с: знайдено ${at}`); }
});

// Спільний ритм телефонів і екрана. Усе рахується з часу сервера, тож пристрої міняють колір разом, але кожен на свій.
export const MODES = { party: 'Вечірка', wave: 'Плавні хвилі', stars: 'Зорі', gold: 'Новорічні' };
export const TEMPOS = { 40: 'Спокійно', 80: 'Ритмічно', 130: 'Швидко' };
export const PALETTE = { party: ['#ff1744', '#ffea00', '#00e676', '#00b0ff', '#d500f9', '#ff6d00', '#00f5d4', '#ff4fa3', '#76ff03', '#3d5afe', '#ffffff'], wave: ['#ff2d6f', '#ff8a00', '#ffe600', '#19e68c', '#12c2ff', '#5a5cff', '#c23bff'], stars: ['#fff1c2', '#7fd8ff', '#ffb3d1', '#b9a5ff', '#a8ffd0', '#ffcf6b', '#ffffff'], gold: ['#ffc107', '#e8173f', '#00a651', '#fff3d0', '#ff7a1a', '#0fb9b1', '#ffdf6b'] };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
export const hash = (a, b = 0) => { let x = (a * 374761393 + b * 668265263) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); return (x ^ (x >>> 16)) >>> 0; };
/** Колір пристрою seed у мить now (с): [r, g, b]. Сусідні кроки завжди різні, бо крок палітри взаємно простий із її довжиною (7 або 11). */
export function colorAt(mode, tempo, now, seed) {
  const pal = PALETTE[mode] || PALETTE.party, P = pal.length, own = 1 + hash(seed, 7) % (P - 1), at = n => rgb(pal[((hash(seed, 1) + n * own) % P + P) % P]), slow = mode === 'wave' ? 0.4 : 1, q = now * tempo * slow / 60, n = Math.floor(q), f = q - n;
  if (mode === 'wave') return mix(at(n), at(n + 1), f * f * (3 - 2 * f));
  if (mode === 'stars') { const on = hash(seed, n % 9973) % 5 < 2, was = hash(seed, (n + 9972) % 9973) % 5 < 2, a = was ? at(n - 1) : [12, 16, 48], b = on ? at(n) : [12, 16, 48]; return mix(a, b, Math.min(1, f * 4)); }
  return mix(at(n - 1), at(n), Math.min(1, f * 5)); // короткий перехід замість різкого спалаху
}

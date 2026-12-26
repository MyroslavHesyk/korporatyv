// Геометрія ялинки в частках її висоти: верхівка (0,0), низ y=1.
export const halfWidth = y => 0.485 * Math.pow(Math.max(0, Math.min(1, y)), 0.9);

export const TIERS = [10, 16, 24, 34, 46, 62, 84, 112, 150, 200, 260, 340, 440, 600];
export const tierFor = n => TIERS.find(t => t >= n) ?? TIERS.at(-1);

const TOP = 0.09, BOTTOM = 0.965, D_MAX = 0.165;

function rowsFor(d) {
  const rows = [];
  // перший ряд там, де кулька вже вміщається
  let y = TOP;
  while (halfWidth(y) * 0.95 < d * 0.5) y += 0.002;
  y += d * 0.12;
  const count = Math.floor((BOTTOM - d / 2 - y) / (d * 0.97)) + 1;
  const pitch = count > 1 ? (BOTTOM - d / 2 - y) / (count - 1) : 0;
  for (let i = 0; i < count; i++) {
    const yy = y + i * pitch, w = halfWidth(yy) * 0.95;
    rows.push({ y: yy, w, n: Math.max(1, Math.floor((2 * w - d) / (d * 1.06) + 1e-6) + 1) });
  }
  return rows;
}

/** Найбільший діаметр, за якого на ялинці є щонайменше `cap` місць, і самі місця. */
export function makeSlots(cap) {
  let lo = 0.005, hi = D_MAX;
  const total = d => rowsFor(d).reduce((s, r) => s + r.n, 0);
  if (total(hi) < cap) {
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (total(m) >= cap) lo = m; else hi = m; }
  } else lo = hi;
  const d = lo, slots = [];
  rowsFor(d).forEach(({ y, w, n }, r) => {
    const step = n > 1 ? Math.min((2 * w - d) / (n - 1), d * 1.5) : 0;
    for (let i = 0; i < n; i++) {
      const j = Math.sin(r * 12.9898 + i * 78.233) * 43758.5453, k = j - Math.floor(j);
      slots.push({ x: (i - (n - 1) / 2) * step, y: y + (k - 0.5) * d * 0.09, ball: null });
    }
  });
  return { d, slots };
}

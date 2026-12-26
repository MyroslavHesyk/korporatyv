// Паперовий небесний ліхтарик із написом. u: висота літер у пікселях, від неї рахується все інше.
const TAU = Math.PI * 2;
export const PAPERS = [['#ffe9a6', '#ffbe55', '#d9741f'], ['#ffe0b8', '#ff9f62', '#c4472b'], ['#ffdcd6', '#ff8f93', '#b7355a'], ['#fff3c9', '#ffd36e', '#c98a22'], ['#f3e2ff', '#c9a0f5', '#7446b8']];
/** М'яке тепле світло без білої серцевини. */
export function softLight(color = '#ffb24d', size = 256) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), r = size / 2; c.width = c.height = size;
  const f = g.createRadialGradient(r, r, 0, r, r, r); f.addColorStop(0, color + 'cc'); f.addColorStop(0.4, color + '55'); f.addColorStop(1, color + '00'); g.fillStyle = f; g.fillRect(0, 0, size, size); return c;
}
const FONT = u => `400 ${u}px "Yeseva One",Georgia,serif`;
const pen = document.createElement('canvas').getContext('2d');

/** Ділить напис на рядки так, щоб ліхтарик вийшов схожим на ліхтарик, а не на стрічку. */
function wrap(text) {
  pen.font = FONT(100);
  const words = text.split(' ').flatMap(w => w.length > 18 ? w.match(/.{1,17}/gu) : w), wide = t => pen.measureText(t).width / 100;
  const longest = Math.max(...words.map(wide)); let best = null;
  for (let max = longest; ; max += 0.8) {
    const lines = []; for (const w of words) { const l = lines.at(-1); if (l !== undefined && wide(l + ' ' + w) <= max + 0.01) lines[lines.length - 1] = l + ' ' + w; else lines.push(w); }
    const tw = Math.max(...lines.map(wide)), th = lines.length * 1.14, score = Math.abs(Math.log((tw + 1.6) / (th + 2) / 1.35));
    if (!best || score < best.score) best = { lines, tw, th, score }; if (lines.length === 1) return best;
  }
}
/** Розміри в одиницях u: { w, h } — паперова частина. */
export function measure(text) { const m = wrap(text); m.w = Math.max(m.tw * 1.12 + 1.5, 4.2); m.h = Math.max(m.th + 2.3, m.w * 0.66); return m; }

export function drawLantern(m, u, pal) {
  const w = m.w * u, h = m.h * u, pad = u * 0.7, c = document.createElement('canvas'); c.width = Math.ceil(w + pad * 2); c.height = Math.ceil(h + pad * 2);
  const g = c.getContext('2d'), [hot, mid, deep] = PAPERS[pal % PAPERS.length]; g.translate(c.width / 2, c.height / 2);
  const t = -h / 2, b = h / 2, p = new Path2D();
  p.moveTo(-w * 0.36, b); p.bezierCurveTo(-w * 0.44, b - h * 0.2, -w * 0.5, h * 0.1, -w * 0.5, -h * 0.12); p.bezierCurveTo(-w * 0.5, t + h * 0.1, -w * 0.4, t, -w * 0.2, t);
  p.lineTo(w * 0.2, t); p.bezierCurveTo(w * 0.4, t, w * 0.5, t + h * 0.1, w * 0.5, -h * 0.12); p.bezierCurveTo(w * 0.5, h * 0.1, w * 0.44, b - h * 0.2, w * 0.36, b); p.closePath();
  let f = g.createLinearGradient(0, t, 0, b); f.addColorStop(0, deep); f.addColorStop(0.22, mid); f.addColorStop(0.72, hot); f.addColorStop(1, '#fffbe6'); g.fillStyle = f; g.fill(p);
  g.save(); g.clip(p);
  f = g.createRadialGradient(0, b, 0, 0, b, h * 0.8); f.addColorStop(0, '#fffef4'); f.addColorStop(0.35, '#fff4c899'); f.addColorStop(1, '#fff0b000'); g.fillStyle = f; g.fillRect(-w, t, w * 2, h);
  g.strokeStyle = deep + '40'; g.lineWidth = u * 0.045; for (const x of [-0.31, -0.11, 0.11, 0.31]) { g.beginPath(); g.moveTo(x * w * 0.62, t); g.quadraticCurveTo(x * w * 1.36, 0, x * w * 0.98, b); g.stroke(); }
  g.restore();
  g.strokeStyle = deep; g.lineWidth = u * 0.13; g.lineCap = 'round'; g.beginPath(); g.ellipse(0, b, w * 0.36, u * 0.17, 0, 0, TAU); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, b - u * 0.75); g.quadraticCurveTo(u * 0.34, b - u * 0.12, 0, b + u * 0.06); g.quadraticCurveTo(-u * 0.34, b - u * 0.12, 0, b - u * 0.75); g.fill();
  g.font = FONT(u); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#3a0f0a'; m.lines.forEach((l, i) => g.fillText(l, 0, -u * 0.28 + (i - (m.lines.length - 1) / 2) * u * 1.14));
  return c;
}

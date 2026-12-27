// Святий Миколай, вишита торбинка й листи з іменами.
const TAU = Math.PI * 2, GOLD = '#ffcf6b', DGOLD = '#b8761a';

/** Торбинка: x — середина, y — низ, s — висота. open 0…1 розтуляє горловину, glow 0…1 світло зсередини, sway — нахил. */
export function drawBag(g, x, y, s, { open = 0, glow = 0, sway = 0, puff = 0 } = {}) {
  const k = s / 100; g.save(); g.fillStyle = '#04102c55'; g.beginPath(); g.ellipse(x, y, s * 0.5, s * 0.065, 0, 0, TAU); g.fill(); g.translate(x, y); g.rotate(sway); g.scale(k * (1 + puff * 0.05), k * (1 - puff * 0.03)); g.lineJoin = g.lineCap = 'round';
  const m = 15 + open * 13, top = -101 + open * 5;
  // задній край горловини і світло з неї
  g.fillStyle = '#6d0f26'; g.beginPath(); g.ellipse(0, top + 1, m, 4 + open * 4, 0, 0, TAU); g.fill();
  if (glow > 0) { const f = g.createRadialGradient(0, top, 0, 0, top, 46); f.addColorStop(0, `rgba(255,240,180,${glow})`); f.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = f; g.beginPath(); g.ellipse(0, top - 8, 46, 40, 0, 0, TAU); g.fill(); g.fillStyle = `rgba(255,244,200,${glow})`; g.beginPath(); g.ellipse(0, top + 1, m * 0.9, 3 + open * 3.6, 0, 0, TAU); g.fill(); }
  const body = new Path2D(); body.moveTo(-12, -80); body.bezierCurveTo(-26, -74, -47, -50, -47, -24); body.bezierCurveTo(-47, -4, -36, 0, -22, 0); body.lineTo(22, 0); body.bezierCurveTo(36, 0, 47, -4, 47, -24); body.bezierCurveTo(47, -50, 26, -74, 12, -80); body.closePath();
  const f = g.createLinearGradient(-47, 0, 47, 0); f.addColorStop(0, '#8d1531'); f.addColorStop(0.32, '#d92f4f'); f.addColorStop(0.6, '#c22343'); f.addColorStop(1, '#7a1029'); g.fillStyle = f; g.fill(body); g.save(); g.clip(body);
  // вишивка хрестиком: ромби, зірки та стежки
  const stitch = (cx, cy, c, q = 1.55) => { g.fillStyle = c; g.fillRect(cx - q / 2, cy - q / 2, q, q); }, curve = u => (u / 47) ** 2 * 5; // узор огинає круглий бік
  for (let c = -47; c <= 47; c += 1.75) { const d = curve(c); for (const r of [-45, -14]) { stitch(c, r + d * -1, '#fff6e2'); stitch(c, r + 2.2 - d, GOLD); } }
  const DIAMOND = ['0001000', '0011100', '0110110', '1101011', '0110110', '0011100', '0001000'], STAR = ['0010100', '1011101', '0111110', '0110110', '0111110', '1011101', '0010100'];
  for (let i = -3; i <= 3; i++) { const cx = i * 15.4, art = i % 2 ? DIAMOND : STAR; art.forEach((row, a) => [...row].forEach((ch, b) => { if (ch === '1') stitch(cx + (b - 3) * 1.95, -28.6 + (a - 3) * 1.95 - curve(cx), i % 2 ? '#fff6e2' : GOLD, 1.8); })); for (const e of [-6, 6]) stitch(cx + 7.7, -28.6 + e * 0.8 - curve(cx + 7.7), i % 2 ? GOLD : '#fff6e2', 1.8); }
  g.strokeStyle = '#5c0b2040'; g.lineWidth = 2; for (const d of [-26, -10, 9, 27]) { g.beginPath(); g.moveTo(d * 0.4, -80); g.quadraticCurveTo(d * 0.9, -66, d * 1.25, -53); g.stroke(); } g.fillStyle = '#ffffff1c'; g.beginPath(); g.ellipse(-22, -56, 7, 13, 0.6, 0, TAU); g.fill(); g.restore();
  // передня частина горловини зі складками
  g.fillStyle = f; g.beginPath(); g.moveTo(-12, -79); g.quadraticCurveTo(-10, -90, -m, top); for (let i = 0; i < 6; i++) { const a = -m + i * m / 3; g.quadraticCurveTo(a + m / 6, top + 5 + open * 4 + (i % 2) * 2, a + m / 3, top + (i === 5 ? 0 : 1.5 + open * 4)); } g.quadraticCurveTo(10, -90, 12, -79); g.closePath(); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-m, top); for (let i = 0; i < 6; i++) { const a = -m + i * m / 3; g.quadraticCurveTo(a + m / 6, top + 5 + open * 4 + (i % 2) * 2, a + m / 3, top + (i === 5 ? 0 : 1.5 + open * 4)); } g.stroke();
  // золотий шнур із китицями
  g.strokeStyle = DGOLD; g.lineWidth = 5; g.beginPath(); g.moveTo(-12.5, -80); g.quadraticCurveTo(0, -76, 12.5, -80); g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 3.4; g.stroke(); for (const [d, l] of [[-1, 22], [1, 17]]) { g.strokeStyle = GOLD; g.lineWidth = 2; g.beginPath(); g.moveTo(2, -77); g.quadraticCurveTo(2 + d * 7, -70, 2 + d * 8, -77 + l); g.stroke(); g.fillStyle = GOLD; g.beginPath(); g.moveTo(2 + d * 8 - 2, -78 + l); g.lineTo(2 + d * 8 + 2, -78 + l); g.lineTo(2 + d * 8 + 3.4, -69 + l); g.lineTo(2 + d * 8 - 3.4, -69 + l); g.fill(); } g.fillStyle = GOLD; g.beginPath(); g.arc(2, -77, 3.2, 0, TAU); g.fill();
  g.restore();
}

/** Миколай: x — середина, y — низ, s — зріст. joy 0…1 підносить руку. */
export function drawNicholas(g, x, y, s, t, joy = 0) {
  const k = s / 100, br = Math.sin(t * 1.5) * 0.5, arm = joy * (1 + Math.sin(t * 7) * 0.06); g.save(); g.fillStyle = '#04102c55'; g.beginPath(); g.ellipse(x, y, s * 0.24, s * 0.03, 0, 0, TAU); g.fill(); g.translate(x, y); g.scale(k, k); g.lineCap = g.lineJoin = 'round';
  // посох
  g.save(); g.translate(-23, 0); g.rotate(-0.03 + Math.sin(t * 1.2) * 0.008); g.strokeStyle = DGOLD; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -88); g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 2.1; g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(0, -86); g.bezierCurveTo(-1, -106, 17, -106, 14, -94); g.bezierCurveTo(12, -87, 4, -91, 8, -96); g.stroke(); g.restore();
  // біла риза й червона фелон
  g.fillStyle = '#f4efe4'; g.beginPath(); g.moveTo(-15, -52); g.lineTo(-20, -1); g.quadraticCurveTo(0, 3, 20, -1); g.lineTo(15, -52); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-19.4, -4.5); g.quadraticCurveTo(0, -0.5, 19.4, -4.5); g.stroke();
  const robe = g.createLinearGradient(-24, 0, 24, 0); robe.addColorStop(0, '#94152f'); robe.addColorStop(0.45, '#d92f4f'); robe.addColorStop(1, '#8d1531');
  // піднята рука
  const hx = 17 + 9 * (1 - arm) + 9 * arm, hy = -38 - 34 * arm; g.strokeStyle = '#a91b39'; g.lineWidth = 11; g.beginPath(); g.moveTo(13, -56 + br); g.quadraticCurveTo(25, -50 - 8 * arm, hx, hy); g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 2; g.beginPath(); g.moveTo(hx - 4.6, hy - 2 + 3 * arm); g.lineTo(hx + 4.6, hy + 2 + 1 * arm); g.stroke(); g.fillStyle = '#ffd9b8'; g.beginPath(); g.arc(hx + 1, hy + 4 - 9 * arm, 4.6, 0, TAU); g.fill();
  g.fillStyle = robe; g.beginPath(); g.moveTo(-12, -63 + br); g.bezierCurveTo(-26, -56, -26, -28, -23, -13); g.quadraticCurveTo(0, -7, 23, -13); g.bezierCurveTo(26, -28, 26, -56, 12, -63 + br); g.closePath(); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-23, -13); g.quadraticCurveTo(0, -7, 23, -13); g.stroke(); g.fillStyle = GOLD; g.fillRect(-2.8, -56, 5.6, 46.6); g.fillStyle = '#b3203d'; for (let i = 0; i < 6; i++) { const yy = -36 + i * 5; g.beginPath(); g.moveTo(0, yy - 1.9); g.lineTo(1.7, yy); g.lineTo(0, yy + 1.9); g.lineTo(-1.7, yy); g.fill(); }
  // рука на посоху
  g.strokeStyle = '#a91b39'; g.lineWidth = 11; g.beginPath(); g.moveTo(-13, -55 + br); g.quadraticCurveTo(-24, -52, -22, -44); g.stroke(); g.fillStyle = '#ffd9b8'; g.beginPath(); g.arc(-22.5, -41, 4.6, 0, TAU); g.fill();
  // голова
  g.translate(0, br * 1.2); g.fillStyle = '#f7f3ea'; g.beginPath(); g.ellipse(0, -71, 12.6, 11, 0, 0, TAU); g.fill(); g.fillStyle = '#ffd9b8'; g.beginPath(); g.ellipse(0, -73, 9.6, 9.6, 0, 0, TAU); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-10.4, -71); g.bezierCurveTo(-13, -56, -7, -46, 0, -42); g.bezierCurveTo(7, -46, 13, -56, 10.4, -71); g.quadraticCurveTo(6, -66, 0, -67); g.quadraticCurveTo(-6, -66, -10.4, -71); g.fill(); g.strokeStyle = '#dcd6ca'; g.lineWidth = 0.8; for (const d of [-4.5, 0, 4.5]) { g.beginPath(); g.moveTo(d, -61); g.quadraticCurveTo(d * 0.8, -54, d * 0.3, -48); g.stroke(); }
  g.fillStyle = '#e4576a'; g.beginPath(); g.ellipse(0, -65, 3, 1.4 + joy * 1.2, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 3.8, -67.6, 4.4, 1.9, d * 0.28, 0, TAU); g.fill(); } g.fillStyle = '#f2b391'; g.beginPath(); g.arc(0, -70.8, 1.9, 0, TAU); g.fill(); g.fillStyle = '#ff9d8f80'; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 6.2, -71, 2, 0, TAU); g.fill(); }
  const blink = (t * 0.31) % 1 > 0.965; g.strokeStyle = '#33202a'; g.lineWidth = 1.3; for (const d of [-1, 1]) { if (blink || joy > 0.5) { g.beginPath(); g.arc(d * 4, -74, 1.9, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } else { g.fillStyle = '#33202a'; g.beginPath(); g.arc(d * 4, -74.6, 1.25, 0, TAU); g.fill(); } } g.strokeStyle = '#fff'; g.lineWidth = 1.7; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 2.2, -78 - joy); g.quadraticCurveTo(d * 4.4, -79.6 - joy, d * 6.6, -77.6 - joy); g.stroke(); }
  // митра
  g.fillStyle = robe; g.beginPath(); g.moveTo(-10.6, -79.5); g.bezierCurveTo(-12.5, -91, -6, -98, 0, -104); g.bezierCurveTo(6, -98, 12.5, -91, 10.6, -79.5); g.quadraticCurveTo(0, -83.5, -10.6, -79.5); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 1.7; g.stroke(); g.lineWidth = 2.6; g.beginPath(); g.moveTo(-10.4, -80.6); g.quadraticCurveTo(0, -84.6, 10.4, -80.6); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(0, -98); g.lineTo(0, -87); g.moveTo(-3.8, -93.6); g.lineTo(3.8, -93.6); g.stroke(); g.restore();
}

/** Лист із іменем і сургучною печаткою. h — висота; повертає ширину. */
export function drawLetter(g, name, x, y, h, { a = 0, alpha = 1, dim = false, best = false } = {}) {
  g.save(); g.globalAlpha *= alpha * (dim ? 0.5 : 1); g.font = `700 ${h * 0.52}px Commissioner,sans-serif`; const w = Math.max(h * 1.9, g.measureText(name).width + h * 1.25); g.translate(x, y); g.rotate(a); g.fillStyle = '#04102c4d'; g.fillRect(-w / 2 + h * 0.05, -h / 2 + h * 0.08, w, h); g.fillStyle = best ? '#ffe9ad' : '#fdf3dc'; g.fillRect(-w / 2, -h / 2, w, h); g.strokeStyle = '#d9c199'; g.lineWidth = h * 0.03; g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(-w / 2 + h * 0.42, 0); g.lineTo(-w / 2, h / 2); g.moveTo(w / 2, -h / 2); g.lineTo(w / 2 - h * 0.42, 0); g.lineTo(w / 2, h / 2); g.stroke(); g.fillStyle = '#c8283f'; g.beginPath(); g.arc(w / 2 - h * 0.12, h * 0.34, h * 0.17, 0, TAU); g.fill(); g.fillStyle = '#3a1d18'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 0, h * 0.03); g.restore(); return w;
}

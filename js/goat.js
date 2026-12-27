// Кози з характером. Коробка: ноги стоять на y=0, коза дивиться ліворуч, зріст близько 90 одиниць, бутель праворуч.
const TAU = Math.PI * 2;
const FUR = [ // основна шерсть, тінь, плями (або null), ратиці й роги
  ['#fffaf0', '#dccfbd', null, '#a98a63'], ['#e9b878', '#b97f42', '#fff3de', '#6b4a2b'], ['#9a6a45', '#6b452a', '#f3e2cc', '#3e2a1c'],
  ['#b9bfcc', '#858da0', '#f4f6fb', '#4b5061'], ['#3f3a46', '#25212b', '#f7f1ea', '#8d8494'], ['#f6d9c4', '#d8a98c', '#b86f4c', '#7a5238'],
];
export const ACCESSORIES = 7, LOOKS = FUR.length * ACCESSORIES;
const NAMES = ['Сметанка', 'Зірка', 'Манюня', 'Герцогиня', 'Пампушка', 'Бандитка', 'Квітка', 'Хмаринка', 'Кнопка', 'Мадам Рогата', 'Вишенька', 'Снігурка', 'Ягідка', 'Перчинка', 'Принцеса', 'Іскра', 'Фрося', 'Зефірка', 'Мурка', 'Пані Борода', 'Карамелька'];
export const furOf = look => FUR[look % FUR.length];
export const goatName = look => NAMES[look % NAMES.length];

/** o: {x, y, s, look, t, mood 0…1, huff 0…1 образа, hop, flip} */
export function drawGoat(g, o) {
  const { x, y, s, look, t, mood = 0.3, huff = 0, hop = 0 } = o, k = s / 100, [main, shade, patch, horn] = FUR[look % FUR.length], acc = look % ACCESSORIES, ph = look * 1.7, happy = mood > 0.7 && !huff;
  const dot = (a, b, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(a, b, r, 0, TAU); g.fill(); }, oval = (a, b, rx, ry, r, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(a, b, rx, ry, r, 0, TAU); g.fill(); }, line = (p, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); p.length > 4 ? g.quadraticCurveTo(p[2], p[3], p[4], p[5]) : g.lineTo(p[2], p[3]); g.stroke(); };
  g.save(); oval(x, y + 1.5 * k, 40 * k, 5.5 * k, 0, '#1a0e0838'); g.translate(x, y - hop * s); g.scale(o.flip ? -k : k, k); g.lineCap = g.lineJoin = 'round';
  const br = Math.sin(t * 2.2 + ph) * 0.8, dance = happy ? Math.sin(t * 9 + ph) * 2.2 : 0, stamp = huff ? Math.abs(Math.sin(t * 16)) * 5 * huff : 0;
  // дальні ноги, хвіст
  for (const [a, w] of [[-13, 0], [25, 0]]) { line([a, -30, a + 1, -5], 7.5, shade); line([a + 1, -4, a + 1, -1.5], 8, horn); }
  const wag = Math.sin(t * (happy ? 15 : 3) + ph) * (happy ? 6 : 2.5); g.fillStyle = main; g.beginPath(); g.moveTo(31, -52); g.quadraticCurveTo(43 + wag * 0.4, -66 + wag, 41 + wag, -73); g.quadraticCurveTo(32, -67, 27, -57); g.fill();
  // вим'я
  oval(16, -27, 9.5, 8, 0, '#ffb3b8'); line([12.5, -21, 12, -15], 4.6, '#ff929c'); line([19, -21, 19.5, -15], 4.6, '#ff929c');
  // тулуб: кудлатий край із напівкіл
  g.fillStyle = shade; g.beginPath(); for (let i = 0; i < 11; i++) g.arc(-21 + i * 5, -31.5 + Math.sin(i / 10 * Math.PI) * 3.4 + br * 0.4, 5, 0, TAU); g.fill();
  g.fillStyle = main; g.beginPath(); g.ellipse(4, -45 - br * 0.5, 32, 17.5 + br * 0.5, 0, 0, TAU); g.fill(); for (let i = 0; i < 9; i++) dot(-22 + i * 6.6, -58.5 - Math.sin(i / 8 * Math.PI) * 3.5 - br * 0.6, 4.4, main);
  if (patch) { oval(13, -51, 12, 8.5, -0.2, patch); oval(-6, -40, 6.5, 5, 0.4, patch); }
  // ближні ноги
  line([-20, -34, -21 - stamp * 0.6, -5 - stamp], 8.5, main); line([-21 - stamp * 0.6, -4 - stamp, -21 - stamp * 0.6, -1.5 - stamp], 9, horn); line([31, -36, 32, -5], 8.5, main); line([32, -4, 32, -1.5], 9, horn);
  // шия й голова; образившись, коза озирається на доярку
  const hx = -38 + dance * 0.5 + huff * 5, hy = -74 + Math.sin(t * 1.4 + ph) * 1.2 - huff * 3, tilt = (happy ? Math.sin(t * 4.5 + ph) * 0.12 : Math.sin(t * 0.9 + ph) * 0.05) - huff * 0.16;
  g.strokeStyle = main; g.lineWidth = 17; g.beginPath(); g.moveTo(-17, -50); g.quadraticCurveTo(-31, -55, hx + 7, hy + 9); g.stroke();
  if (acc === 1 || acc === 3) { g.strokeStyle = acc === 1 ? '#d3294c' : '#2f7d5b'; g.lineWidth = acc === 1 ? 7.5 : 4.5; g.beginPath(); g.moveTo(-32, -50); g.quadraticCurveTo(-24, -54, -20, -62); g.stroke(); if (acc === 1) { line([-30, -50, -33, -44, -30 + Math.sin(t * 3 + ph) * 2, -35], 6.5, '#d3294c'); line([-32.5, -40.5, -28.5, -41], 2, '#fff'); } else { dot(-30, -45.5, 5, '#ffcb61'); dot(-30, -43, 1.4, '#7a4a08'); } }
  g.translate(hx, hy); g.rotate(tilt);
  // дальнє вухо й роги
  g.save(); g.translate(8, -4); g.rotate(0.35 + Math.sin(t * 2.6 + ph) * 0.1 + huff * 0.5); oval(9, 0, 10, 4.4, 0, shade); g.restore();
  const type = (look >> 1) % 3; g.strokeStyle = horn; for (const d of [6, 0]) { g.lineWidth = 5; g.beginPath(); g.moveTo(d, -10); if (type === 0) g.quadraticCurveTo(d + 3, -21, d + 12, -24); else if (type === 1) g.quadraticCurveTo(d - 1, -22, d + 4, -28); else { g.quadraticCurveTo(d + 6, -26, d + 16, -20); g.quadraticCurveTo(d + 19, -14, d + 13, -12); } g.stroke(); }
  // морда
  oval(1, -1, 13, 11.5, 0.1, main); const chew = huff ? 0 : Math.sin(t * (happy ? 12 : 5) + ph) * 1.4; oval(-11, 5, 9.5, 7.2, 0.25, main); oval(-12.5, 7, 7, 5 + Math.max(0, chew) * 0.4, 0.25, patch || '#ffe3d6'); if (patch) oval(3, -5, 6, 7, 0.3, patch);
  dot(-18.6, 3.2, 1.2, '#8d4a4a'); dot(-15.4, 2.2, 1.2, '#8d4a4a');
  // борідка
  g.fillStyle = shade; g.beginPath(); g.moveTo(-12, 11 + chew * 0.5); g.quadraticCurveTo(-11 + Math.sin(t * 3 + ph) * 1.5, 22, -8 + Math.sin(t * 3 + ph) * 2, 25); g.quadraticCurveTo(-4, 17, -5, 10); g.fill();
  if (huff > 0.1) { g.fillStyle = '#7a1f2b'; g.beginPath(); g.ellipse(-14.5, 9, 5, 3.6 * huff + 0.5, 0.2, 0, TAU); g.fill(); oval(-14.8, 11, 3, 1.4 * huff, 0.2, '#ff8a92'); }
  else line(happy ? [-19, 8, -14, 13, -8, 8.4] : [-18, 9 + chew * 0.4, -14, 10.6 + chew * 0.6, -10, 9], 1.7, '#8d4a4a');
  // очі: горизонтальна зіниця, як у справжніх кіз
  const ex = -2.5, ey = -4.5;
  if (happy) line([ex - 4, ey + 1, ex, ey - 4.5, ex + 4, ey + 1], 2.3, '#33202a'); else { oval(ex, ey, 4.6, huff ? 4.8 : 4.4, 0, '#fff'); oval(ex, ey, 3.6, 3.7, 0, '#f2b441'); g.fillStyle = '#23161c'; g.beginPath(); g.roundRect(ex - 2.9, ey - 1.2, 5.8, 2.4, 1); g.fill(); dot(ex - 1.5, ey - 1.8, 0.9, '#fff'); if (mood < 0.25 && !huff) { g.fillStyle = main; g.beginPath(); g.ellipse(ex, ey - 2.6, 5.2, 3, 0, Math.PI, 0); g.fill(); line([ex - 4.6, ey - 1.8, ex + 4.6, ey - 1.8], 1.3, shade); } if (huff > 0.1) line([ex - 5.5, ey - 3.5, ex + 4.5, ey - 7], 2.4, '#33202a'); else for (const d of [-3, 0, 3]) line([ex + d, ey - 4, ex + d * 1.45, ey - 6.6], 1.2, '#33202a'); }
  g.globalAlpha = 0.35 + mood * 0.5; dot(-5, 3.5, 3.2, '#ff9aa0'); g.globalAlpha = 1;
  // ближнє вухо
  g.save(); g.translate(9, -3); g.rotate(0.75 + Math.sin(t * 2.6 + ph + 1) * 0.12 - huff * 0.7 - (happy ? Math.sin(t * 9 + ph) * 0.18 : 0)); oval(9, 0, 11, 5, 0, main); oval(9.5, 0.6, 7.6, 2.8, 0, '#ffc3c0'); g.restore();
  // вбрання
  if (acc === 0) { g.fillStyle = '#d3294c'; g.beginPath(); g.moveTo(-9, -9); g.quadraticCurveTo(-1, -31, 19, -25); g.quadraticCurveTo(13, -17, 12, -8); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-11, -12.5, 25, 6.4, 3.2); g.fill(); dot(20 + Math.sin(t * 3 + ph), -24, 4.4, '#fff'); }
  if (acc === 2) for (let i = 0; i < 9; i++) { const a = -2.75 + i * 0.29; oval(2 + Math.cos(a) * 12, -1 + Math.sin(a) * 11.5, 4.4, 2.5, a + 1, i % 2 ? '#2f8f5b' : '#1c6b43'); if (i % 3 === 1) dot(2 + Math.cos(a) * 12.5, -1 + Math.sin(a) * 12.5, 2.1, '#ff4b63'); }
  if (acc === 4) { g.fillStyle = '#1b1530'; g.beginPath(); g.roundRect(-9.5, -9.5, 12, 8.6, [2, 2, 5, 5]); g.roundRect(4.4, -9, 7, 7.6, [2, 2, 4, 4]); g.fill(); line([2, -7, 5, -7], 1.8, '#1b1530'); line([-7, -8, -4.5, -3.5], 1.5, '#ffffff8c'); }
  if (acc === 5) { g.strokeStyle = '#ffcb61'; g.lineWidth = 3; g.beginPath(); g.arc(3, -2, 13.5, -2.4, -0.2); g.stroke(); dot(11, -1, 6, '#ff7a92'); dot(9.5, -2.5, 2, '#ffc2cd'); }
  if (acc === 6) { g.fillStyle = '#ffcb61'; g.strokeStyle = '#b8761a'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-9, -9); g.lineTo(-11, -20); g.lineTo(-5, -14.5); g.lineTo(0.5, -23); g.lineTo(5, -14.5); g.lineTo(12, -20); g.lineTo(10.5, -8); g.quadraticCurveTo(0, -12, -9, -9); g.fill(); g.stroke(); dot(0.5, -13, 1.7, '#d3294c'); }
  g.restore();
  if (huff > 0.1) for (let i = 0; i < 2; i++) { const q = (t * 2 + i * 0.5) % 1; g.globalAlpha = (1 - q) * 0.8 * huff; dot(x + (o.flip ? 1 : -1) * (60 + q * 16) * k, y - (72 + i * 5 + q * 6) * k, (2.5 + q * 5) * k, '#fff'); g.globalAlpha = 1; }
  if (happy) for (let i = 0; i < (o.still ? 0 : 1); i++) { const q = (t * 0.45 + ph) % 1; g.globalAlpha = Math.sin(q * Math.PI) * 0.95; heart(g, x + (-44 + i * 26 + Math.sin(q * 6 + i) * 4) * (o.flip ? -k : k), y - (102 + q * 22) * k, 5.5 * k, '#ff6b86'); g.globalAlpha = 1; }
}
export function heart(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.8, y - r * 1.3, x, y - r * 0.45); g.bezierCurveTo(x + r * 0.8, y - r * 1.3, x + r * 1.7, y - r * 0.2, x, y + r); g.fill(); }

/** Скляний бутель. x, y: середина дна, w: ширина; fill 0…1; slosh: хвилювання молока. */
export function drawJar(g, x, y, w, fill, t = 0, slosh = 0, done = false) {
  const h = w * 1.5, r = w * 0.2, p = new Path2D(); p.moveTo(x - w * 0.32, y - h); p.lineTo(x + w * 0.32, y - h); p.lineTo(x + w * 0.32, y - h * 0.9); p.quadraticCurveTo(x + w / 2, y - h * 0.84, x + w / 2, y - h * 0.7); p.lineTo(x + w / 2, y - r); p.quadraticCurveTo(x + w / 2, y, x + w / 2 - r, y); p.lineTo(x - w / 2 + r, y); p.quadraticCurveTo(x - w / 2, y, x - w / 2, y - r); p.lineTo(x - w / 2, y - h * 0.7); p.quadraticCurveTo(x - w / 2, y - h * 0.84, x - w * 0.32, y - h * 0.9); p.closePath();
  g.fillStyle = '#cfe6ff30'; g.fill(p); g.save(); g.clip(p);
  if (fill > 0.004) { const top = y - fill * h * 0.88, a = w * 0.035 * (0.3 + slosh); g.beginPath(); g.moveTo(x - w, y); for (let i = 0; i <= 12; i++) g.lineTo(x - w / 2 + i / 12 * w, top + Math.sin(i * 0.9 + t * 7) * a); g.lineTo(x + w, y); const f = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); f.addColorStop(0, '#e9ecf8'); f.addColorStop(0.35, '#ffffff'); f.addColorStop(1, '#dfe4f3'); g.fillStyle = f; g.fill(); if (slosh > 0.15) for (let i = 0; i < 4; i++) { g.fillStyle = '#ffffffd0'; g.beginPath(); g.arc(x + Math.sin(i * 2.3 + t * 3) * w * 0.3, top - w * 0.02, w * 0.05, 0, TAU); g.fill(); } }
  g.restore(); g.strokeStyle = done ? '#ffcb61' : '#e8f3ffcc'; g.lineWidth = w * (done ? 0.07 : 0.045); g.stroke(p); g.strokeStyle = '#ffffff9c'; g.lineWidth = w * 0.05; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - w * 0.34, y - h * 0.66); g.lineTo(x - w * 0.34, y - h * 0.24); g.stroke();
  g.strokeStyle = '#c98a3f'; g.lineWidth = w * 0.09; g.beginPath(); g.moveTo(x - w * 0.33, y - h); g.lineTo(x + w * 0.33, y - h); g.stroke();
}
/** Струмінь від вимені до бутля. from/to — точки, a — напір 0…1. */
export function drawStream(g, x0, y0, x1, y1, w, a, t) { if (a < 0.03) return; g.lineCap = 'round'; g.strokeStyle = '#ffffff'; g.globalAlpha = Math.min(1, a * 1.6); g.lineWidth = w * (0.5 + a * 0.6); g.setLineDash([w * 3.4, w * 1.5]); g.lineDashOffset = -t * w * 55; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - Math.abs(x1 - x0) * 0.42, x1, y1); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }

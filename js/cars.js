// Іграшкові машинки. Малюються в коробці 200×100, носом праворуч, колеса стоять на y=100.
const TAU = Math.PI * 2;
export const PAINT = [
  ['#e8395c', '#8f1231'], ['#ffc04a', '#b06a10'], ['#35b277', '#0d5c3a'], ['#3f9bf0', '#134a96'],
  ['#f4f7ff', '#8ea3c9'], ['#a86bf0', '#4d2399'], ['#ff7f3f', '#a33a0c'], ['#2fc6c9', '#0b6470'],
];
export const KINDS = 5, LOOKS = KINDS * PAINT.length;
const GLASS = '#bfe6ff', DARK = '#141a2e';
const P = s => new Path2D(s);
const S = {
  beetle: P('M10 80Q6 58 26 54Q44 50 52 36Q66 14 98 14Q132 14 146 40Q152 51 170 54Q193 58 191 80Z'),
  beetleGlass: P('M63 47Q71 25 94 25V47ZM103 47V25Q126 25 137 47Z'),
  pickup: P('M8 80V54H94L99 24Q101 14 112 14H138Q146 14 150 24L160 50L183 54Q193 57 193 68V80Z'),
  pickupGlass: P('M107 48L111 25H135L146 48Z'),
  racer: P('M8 78Q2 60 24 58L70 54Q80 40 100 42L122 56Q166 57 194 72Q198 78 190 80Z'),
  sleigh: P('M22 72Q6 40 18 22Q28 12 36 26Q44 46 70 46H112Q132 46 138 28H172Q180 62 158 72Z'),
};
const WHEELS = [[[48, 81, 18], [152, 81, 18]], [[44, 81, 18], [152, 81, 18]], [[42, 79, 20], [156, 80, 19]], [[48, 82, 17], [152, 82, 17]], []];

function body(g, kind, [main, deep]) {
  const f = g.createLinearGradient(0, 12, 0, 82); f.addColorStop(0, main); f.addColorStop(0.55, main); f.addColorStop(1, deep);
  const paint = p => { g.fillStyle = f; g.fill(p); };
  const box = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const lamp = (x, y) => { g.fillStyle = '#fff3c4'; g.beginPath(); g.ellipse(x, y, 5, 7, 0, 0, TAU); g.fill(); };
  if (kind === 0) {            // «жук» із подарунком на даху
    box(80, -8, 36, 24, 3, main === PAINT[0][0] ? '#35b277' : '#e8395c'); box(95, -8, 7, 24, 0, '#ffe19a');
    g.strokeStyle = '#ffe19a'; g.lineWidth = 4; g.beginPath(); g.ellipse(91, -13, 8, 5, 0.4, 0, TAU); g.ellipse(106, -13, 8, 5, -0.4, 0, TAU); g.stroke();
    paint(S.beetle); g.fillStyle = GLASS; g.fill(S.beetleGlass); lamp(184, 64);
  } else if (kind === 1) {     // пікап із ялинкою
    for (const [x, l, h] of [[98, 42, 22], [76, 40, 18], [52, 44, 13]]) { g.fillStyle = '#1f8a58'; g.beginPath(); g.moveTo(x, 40 - h); g.lineTo(x - l, 40); g.lineTo(x, 40 + h); g.fill(); }
    for (const [x, y, c] of [[84, 34, '#ffcb61'], [62, 42, '#ff6b86'], [40, 37, '#bfe6ff']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill(); }
    paint(S.pickup); g.fillStyle = GLASS; g.fill(S.pickupGlass); box(10, 60, 84, 5, 2, '#ffffff59'); lamp(188, 64);
  } else if (kind === 2) {     // болід
    box(4, 28, 34, 9, 3, deep); box(16, 36, 7, 24, 0, DARK);
    g.fillStyle = main === PAINT[4][0] ? '#e8395c' : '#f4f7ff'; g.beginPath(); g.arc(98, 38, 15, 0, TAU); g.fill(); box(99, 32, 16, 10, 4, DARK);
    paint(S.racer); g.fillStyle = '#fff'; g.beginPath(); g.arc(98, 66, 11, 0, TAU); g.fill();
    g.fillStyle = deep; g.beginPath(); g.moveTo(98, 57); for (let i = 1; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 4 : 9; g.lineTo(98 + Math.cos(a) * r, 66 + Math.sin(a) * r); } g.fill();
  } else if (kind === 3) {     // мікроавтобус зі сніговою шапкою
    box(8, 10, 184, 72, 18, f); box(8, 56, 184, 6, 0, '#ffffff80');
    for (let i = 0; i < 4; i++) box(22 + i * 34, 24, 27, 23, 5, GLASS); box(158, 24, 30, 25, 6, GLASS); lamp(186, 68);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(14, 16); g.quadraticCurveTo(20, 2, 50, 5); g.quadraticCurveTo(100, -4, 160, 5); g.quadraticCurveTo(184, 4, 186, 16); g.quadraticCurveTo(170, 12, 158, 18); g.quadraticCurveTo(140, 10, 120, 17); g.quadraticCurveTo(90, 10, 70, 18); g.quadraticCurveTo(40, 11, 14, 16); g.fill();
  } else {                     // сани
    g.strokeStyle = '#ffd98a'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(14, 96); g.lineTo(166, 96); g.quadraticCurveTo(196, 94, 190, 70); g.moveTo(50, 72); g.lineTo(50, 95); g.moveTo(134, 72); g.lineTo(134, 95); g.stroke();
    g.fillStyle = '#8a5a34'; g.beginPath(); g.ellipse(74, 28, 34, 28, -0.15, 0, TAU); g.fill(); box(60, -6, 24, 12, 5, '#6b4024');
    paint(S.sleigh); g.lineWidth = 4; g.beginPath(); g.moveTo(30, 60); g.quadraticCurveTo(90, 72, 160, 58); g.stroke();
  }
  // відблиск уздовж борту
  g.fillStyle = '#ffffff2e'; g.beginPath(); g.ellipse(100, 57, 78, 2.6, 0, 0, TAU); g.fill();
}
const cache = new Map();
function sprite(look, w) {
  const q = Math.max(24, Math.ceil(w / 12) * 12), id = look + ':' + q; let c = cache.get(id); if (c) return c;
  if (cache.size > 160) cache.clear();
  c = document.createElement('canvas'); const k = q / 200; c.width = Math.ceil(q * 1.04); c.height = Math.ceil(q * 0.64);
  const g = c.getContext('2d'); g.scale(k, k); g.translate(4, 24); body(g, look % KINDS, PAINT[Math.floor(look / KINDS) % PAINT.length]);
  cache.set(id, c); return c;
}
/** x, y: середина машинки на рівні дороги; roll: шлях у частках довжини; o: {tilt, hop, beam} */
export function drawCar(g, look, x, y, w, roll = 0, o = {}) {
  look = ((look % LOOKS) + LOOKS) % LOOKS; const k = w / 200, kind = look % KINDS;
  g.save(); g.translate(x, y - (o.hop || 0)); if (o.tilt) g.rotate(o.tilt); g.scale(k, k); g.translate(-100, -100);
  if (o.beam > 0.06) { const b = g.createLinearGradient(188, 0, 188 + 170 * o.beam, 0); b.addColorStop(0, '#fff0b8aa'); b.addColorStop(1, '#fff0b800'); g.fillStyle = b; g.beginPath(); g.moveTo(186, 60); g.lineTo(188 + 170 * o.beam, 34); g.lineTo(188 + 170 * o.beam, 102); g.lineTo(186, 72); g.fill(); }
  const s = sprite(look, w), sw = 208, sh = s.height / s.width * 208; g.drawImage(s, -4, -24, sw, sh);
  for (const [wx, wy, r] of WHEELS[kind]) {
    g.save(); g.translate(wx, wy); g.fillStyle = DARK; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    g.rotate(roll * 200 / r); g.fillStyle = '#e6ecfa'; g.beginPath(); g.arc(0, 0, r * 0.56, 0, TAU); g.fill();
    g.strokeStyle = '#7f8db0'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; g.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); g.lineTo(-Math.cos(a) * r * 0.5, -Math.sin(a) * r * 0.5); } g.stroke(); g.restore();
  }
  g.restore();
}

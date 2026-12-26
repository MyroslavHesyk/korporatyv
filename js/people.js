// Чоловічки для перетягування каната. Зріст 100 одиниць, +x — туди, куди дивиться (до суперника), y=0 — земля.
const TAU = Math.PI * 2;
export const TEAM = { l: { name: 'Червоні', whom: 'червоних', side: 'зліва', main: '#e8395c', deep: '#8f1231', lite: '#ff8ba0' }, r: { name: 'Сині', whom: 'синіх', side: 'справа', main: '#3f9bf0', deep: '#134a96', lite: '#9fd0ff' } };
const SKIN = ['#ffd9b8', '#f6c59b', '#ffe3cc', '#e9b083', '#d79a6b'], HAIR = ['#3b2314', '#7a4a21', '#d9a441', '#1d1a22', '#a8471f', '#8d8d99'], PANTS = ['#26304f', '#3b2f4a', '#2d3f3a', '#443226'];
const COAT = { l: ['#e8395c', '#c92346', '#f2607a', '#b81a48', '#ff7a5c'], r: ['#3f9bf0', '#2f79d6', '#56b8f5', '#2a5fc4', '#35b5c9'] };

/** o: {x, y, s, dir, lean, ropeY, seed, team, mood, t, eff} — mood: wait | pull | win | lose */
export function drawPerson(g, o) {
  const { x, y, s, dir, seed, team, mood, t, eff = 0 } = o, k = s / 100, pick = (a, q) => a[(seed * q + (seed >> 2)) % a.length], ph = seed * 1.7;
  let th = o.lean, up = 0; const rope = (o.ropeY - y) / k;
  if (mood === 'win') { up = Math.abs(Math.sin(t * 6.5 + ph)) * 22; th = Math.sin(t * 5 + ph) * 0.1; }
  if (mood === 'wait') th = 0.1 + Math.sin(t * 1.6 + ph) * 0.05;
  const step = mood === 'pull' ? Math.sin(t * (4 + eff * 5) + ph) * (1 + eff * 3) : 0, sn = Math.sin, cs = Math.cos;
  const hip = [8 - 46 * sn(th), -43 * cs(th) - 2], sh = [hip[0] - 33 * sn(th * 1.05), hip[1] - 33 * cs(th * 1.05)], hd = [sh[0] - 20 * sn(th * 0.6), sh[1] - 20 * cs(th * 0.6)], f1 = [mood === 'win' ? 16 : 23 + step, 0], f2 = [mood === 'win' ? -2 : 4 - step, 0];
  const coat = pick(COAT[team], 3), skin = pick(SKIN, 7), pants = pick(PANTS, 5), hair = pick(HAIR, 11), acc = team === 'l' ? '#fff3df' : '#eaf4ff';
  g.save(); g.fillStyle = '#0a1a4430'; g.beginPath(); g.ellipse(x + dir * k * (mood === 'lose' ? 45 : 2), y + 1.5 * k, (mood === 'lose' ? 62 : 32 - up * 0.4) * k, 5 * k, 0, 0, TAU); g.fill();
  g.translate(x, y - up * k); g.scale(dir * k, k); g.lineCap = g.lineJoin = 'round';
  const line = (pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); pts.length === 3 ? g.quadraticCurveTo(...pts[1], ...pts[2]) : g.lineTo(...pts[1]); g.stroke(); }, dot = (p, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.fill(); };
  const grip = q => mood === 'win' ? [sh[0] + (q ? 21 : -21) + Math.sin(t * 9 + ph + q) * 4, sh[1] - 31] : mood === 'lose' ? [sh[0] + 27 + q * 5, Math.min(-4, rope + 20)] : [sh[0] + (q ? 34 : 23), rope], elbow = p => [(sh[0] + p[0]) / 2, (sh[1] + p[1]) / 2 + (mood === 'win' ? 3 : 7 - eff * 5)];
  const leg = (f, c) => { line([hip, [(hip[0] + f[0]) / 2 + 8, (hip[1] + f[1]) / 2 - 2], [f[0], f[1] - 7]], 11.5, c); g.fillStyle = '#4a2c1a'; g.beginPath(); g.roundRect(f[0] - 7, f[1] - 9, 19, 9.5, [4, 7, 2, 2]); g.fill(); };
  const h1 = grip(0), h2 = grip(1); leg(f2, pants); line([sh, elbow(h2), h2], 9.5, team === 'l' ? '#8f1231' : '#134a96'); dot(h2, 5.6, acc); leg(f1, pants);
  // шарф майорить позаду
  const fl = Math.sin(t * 7 + ph) * 5; line([[sh[0] - 2, sh[1] - 4], [sh[0] - 15, sh[1] - 6 + fl], [sh[0] - 27, sh[1] + 1 - fl]], 6.5, acc);
  line([hip, sh], 27, coat); line([[hip[0] + 6, hip[1] + 5], [sh[0] + 7, sh[1] + 2]], 2.2, '#ffffff66');
  // голова
  g.save(); g.translate(...hd); g.rotate(-th * 0.55); if (seed % 3 === 0) { g.fillStyle = hair; g.beginPath(); g.ellipse(-6, 7, 11, 15, 0.2, 0, TAU); g.fill(); }
  dot([0, 0], 15.5, skin); dot([-3, 2], 3.4, skin); g.globalAlpha = 0.5 + eff * 0.4; dot([9, 5], 3.8, '#ff8d86'); g.globalAlpha = 1;
  if (seed % 5 === 1) { g.fillStyle = hair; g.beginPath(); g.arc(3, 5, 12.4, -0.1, Math.PI * 0.82); g.fill(); } // борода
  g.fillStyle = '#1b1530'; g.strokeStyle = '#1b1530'; g.lineWidth = 2.3;
  if (mood === 'pull' && eff > 0.3) { g.beginPath(); g.moveTo(2, -4); g.lineTo(6, -1.6); g.lineTo(2, 0.6); g.moveTo(13.5, -4); g.lineTo(10.5, -1.6); g.lineTo(13.5, 0.6); g.stroke(); } else { dot([4.2, -1.6], 2, '#1b1530'); dot([11.6, -1.6], 2, '#1b1530'); }
  if (mood === 'win') { g.fillStyle = '#7a1530'; g.beginPath(); g.arc(8, 4.5, 5.2, 0, Math.PI); g.fill(); } else if (mood === 'pull') { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(4, 5, 8.5, 2.6 + eff * 3.4, 1.4); g.fill(); g.lineWidth = 1.3; g.stroke(); } else { g.lineWidth = 1.9; g.beginPath(); mood === 'lose' ? g.arc(8, 11, 4, Math.PI * 1.15, Math.PI * 1.85) : g.arc(7.5, 4, 4.4, 0.3, 2.6); g.stroke(); }
  // шапка: з помпоном, ковпак або вушанка
  const hat = seed % 4; if (hat === 3) { g.fillStyle = '#d3294c'; g.beginPath(); g.moveTo(-15, -6); g.quadraticCurveTo(-8, -30, -27, -25 + fl); g.quadraticCurveTo(6, -40, 15, -7); g.fill(); dot([-28, -24 + fl], 5, '#fff'); }
  else { g.fillStyle = hat === 2 ? '#7a5236' : pick(COAT[team], 5); g.beginPath(); g.arc(0, -4.5, 16.2, Math.PI, 0); g.fill(); if (hat === 2) { g.beginPath(); g.ellipse(-6, 4, 6, 12, 0.1, 0, TAU); g.fill(); } else dot([0, -23], 6, acc); }
  g.fillStyle = hat === 2 ? '#a97a52' : '#fff'; g.beginPath(); g.roundRect(-17, -9.5, 34, 6.8, 3.4); g.fill(); g.restore();
  line([sh, elbow(h1), h1], 10, coat); dot(h1, 6, acc); g.restore();
}

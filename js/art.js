// Малювання: небо, ялинка, зірка, кульки. Усе статичне готується один раз на окремих полотнах.
import { halfWidth } from './layout.js';

export const RIMS = [
  ['#fff0bd', '#f2b13c', '#8a5310'], // золото
  ['#ff9aa8', '#d3294c', '#6d0a24'], // журавлина
  ['#ffffff', '#b9cbe6', '#566c95'], // срібло
  ['#b9ecff', '#3a92e0', '#0f3a80'], // лід
];
const TAU = Math.PI * 2;
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d')];
}
function seeded(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

export function glow(color, size = 128) {
  const [c, g] = canvas(size, size), r = size / 2;
  const f = g.createRadialGradient(r, r, 0, r, r, r);
  f.addColorStop(0, '#fff'); f.addColorStop(0.12, color); f.addColorStop(0.35, color + '55'); f.addColorStop(1, color + '00');
  g.fillStyle = f; g.fillRect(0, 0, size, size);
  return c;
}

export function drawBackdrop(w, h, ground) {
  const [c, g] = canvas(w, h), rnd = seeded(77);
  const sky = g.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, '#060d26'); sky.addColorStop(0.45, '#0f2558'); sky.addColorStop(0.85, '#2a5499'); sky.addColorStop(1, '#5f88bd');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) {
    const y = Math.pow(rnd(), 1.7) * ground * 0.8;
    g.globalAlpha = (1 - y / ground) * (0.25 + rnd() * 0.65);
    g.fillStyle = '#eaf3ff';
    g.beginPath(); g.arc(rnd() * w, y, h * (0.0005 + rnd() * 0.0011), 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  // далекий ліс у серпанку, ближчий ряд темніший
  [['#3a649f', 0.13, 0.017], ['#234783', 0.17, 0.026], ['#143063', 0.13, 0.036]].forEach(([col, hh, ww], k) => {
    g.fillStyle = col;
    for (let x = -w * 0.05; x < w * 1.05; x += h * ww * (0.6 + rnd() * 0.7)) {
      const th = h * hh * (0.5 + rnd() * 0.7), tw = h * ww * (0.8 + rnd() * 0.6), by = ground + h * 0.012 * k;
      g.beginPath(); g.moveTo(x, by - th);
      for (let i = 1; i <= 6; i++) { const t = i / 6; g.lineTo(x + tw * t, by - th + th * t); g.lineTo(x + tw * t * 0.6, by - th + th * t); }
      for (let i = 6; i >= 1; i--) { const t = i / 6; g.lineTo(x - tw * t * 0.6, by - th + th * t); g.lineTo(x - tw * t, by - th + th * t); }
      g.closePath(); g.fill();
    }
  });
  const snow = g.createLinearGradient(0, ground, 0, h);
  snow.addColorStop(0, '#7fa3d3'); snow.addColorStop(0.35, '#4a72ae'); snow.addColorStop(1, '#182f63');
  g.fillStyle = snow;
  g.beginPath(); g.moveTo(0, ground + h * 0.02);
  g.bezierCurveTo(w * 0.25, ground - h * 0.02, w * 0.4, ground + h * 0.03, w * 0.6, ground + h * 0.008);
  g.bezierCurveTo(w * 0.8, ground - h * 0.02, w * 0.9, ground + h * 0.02, w, ground);
  g.lineTo(w, h); g.lineTo(0, h); g.fill();
  return c;
}

/** Смерека з гілок і хвої. Повертає полотно та координати верхівки на ньому. */
export function drawTree(H) {
  const padX = H * 0.12, padT = H * 0.06, W = H * 1.02;
  const [c, g] = canvas(W + padX * 2, H * 1.2), cx = c.width / 2, rnd = seeded(4242);
  g.translate(cx, padT); g.lineCap = 'round';

  // світло від ялинки на снігу і її тінь
  g.save(); g.translate(0, H * 1.045); g.scale(1, 0.12);
  let f = g.createRadialGradient(0, 0, 0, 0, 0, H * 0.58);
  f.addColorStop(0, '#04102cdd'); f.addColorStop(0.55, '#0a1d4a88'); f.addColorStop(1, '#0a1d4a00');
  g.fillStyle = f; g.fillRect(-H, -H, H * 2, H * 2); g.restore();

  f = g.createLinearGradient(-H * 0.03, 0, H * 0.03, 0);
  f.addColorStop(0, '#2a150c'); f.addColorStop(0.45, '#6b4024'); f.addColorStop(1, '#1f0e07');
  g.fillStyle = f; g.beginPath(); g.moveTo(-H * 0.024, H * 0.9); g.lineTo(H * 0.024, H * 0.9);
  g.lineTo(H * 0.034, H * 1.055); g.quadraticCurveTo(0, H * 1.07, -H * 0.034, H * 1.055); g.fill();

  // темне нутро, щоб крізь гілки не просвічувало небо
  f = g.createLinearGradient(0, 0, 0, H);
  f.addColorStop(0, '#0a3d2c'); f.addColorStop(1, '#052019');
  g.fillStyle = f; g.beginPath(); g.moveTo(0, H * 0.01);
  for (let y = 0; y <= 1; y += 0.05) g.lineTo(halfWidth(y) * H * 0.86, y * H * 0.97);
  for (let y = 1; y >= 0; y -= 0.05) g.lineTo(-halfWidth(y) * H * 0.86, y * H * 0.97);
  g.fill();

  const tiers = 21;
  for (let t = tiers; t >= 0; t--) {
    const y0 = 0.012 + 0.93 * Math.pow(t / tiers, 0.92), reach = halfWidth(y0 + 0.05) * 1.07;
    const n = 9 + Math.round(t * 1.7);
    // від країв до центру: ближчі до глядача гілки зверху
    const order = [...Array(n).keys()].map(i => (i / (n - 1)) * 2 - 1).sort((a, b) => Math.abs(b) - Math.abs(a));
    for (const a0 of order) {
      const a = a0 + (rnd() - 0.5) * 0.12, s = Math.sin(a * Math.PI / 2);
      const x1 = s * reach * H * (0.93 + rnd() * 0.12), sx = x1 * 0.18, sy = (y0 - 0.02) * H;
      const y1 = (y0 + 0.052 + (1 - Math.abs(s)) * 0.05 + rnd() * 0.012) * H;
      const mx = (sx + x1) / 2, my = sy + (y1 - sy) * 0.3;
      const len = Math.hypot(x1 - sx, y1 - sy), needles = Math.max(12, Math.round(len / H * 210));
      const lit = 0.5 + rnd() * 0.5;
      for (let i = 0; i < needles; i++) {
        const u = i / needles, v = 1 - u;
        const px = v * v * sx + 2 * v * u * mx + u * u * x1, py = v * v * sy + 2 * v * u * my + u * u * y1;
        const dx = 2 * v * (mx - sx) + 2 * u * (x1 - mx), dy = 2 * v * (my - sy) + 2 * u * (y1 - my), ang = Math.atan2(dy, dx);
        const L = H * (0.021 - 0.009 * u) * (0.8 + rnd() * 0.4);
        const light = 15 + (u * 17 + rnd() * 6) * lit;
        g.strokeStyle = `hsl(${156 - u * 14 + rnd() * 6} ${58 - u * 10}% ${light}%)`;
        g.lineWidth = H * 0.0019;
        g.beginPath();
        for (const side of [-1, 1]) {
          const b = ang + side * (0.62 + rnd() * 0.3);
          g.moveTo(px, py); g.lineTo(px + Math.cos(b) * L, py + Math.sin(b) * L + H * 0.003);
        }
        g.stroke();
      }
      if (rnd() < 0.42) { // іній на кінчиках
        for (let i = 0; i < 9; i++) {
          const u = 0.72 + rnd() * 0.27, v = 1 - u;
          g.globalAlpha = 0.25 + rnd() * 0.45; g.fillStyle = '#e6f1ff';
          g.beginPath(); g.arc(v * v * sx + 2 * v * u * mx + u * u * x1 + (rnd() - 0.5) * H * 0.008,
            v * v * sy + 2 * v * u * my + u * u * y1 - H * 0.003 + (rnd() - 0.5) * H * 0.005, H * (0.0012 + rnd() * 0.0024), 0, TAU); g.fill();
        }
        g.globalAlpha = 1;
      }
    }
  }
  // об'єм: темніші боки, тепле світло зсередини
  g.globalCompositeOperation = 'source-atop';
  f = g.createLinearGradient(-H * 0.5, 0, H * 0.5, 0);
  f.addColorStop(0, '#02102e99'); f.addColorStop(0.32, '#02102e00'); f.addColorStop(0.62, '#02102e00'); f.addColorStop(1, '#02102eb3');
  g.fillStyle = f; g.fillRect(-H, -padT, H * 2, H * 1.03 + padT);
  g.globalCompositeOperation = 'source-over';
  gift(g, -0.27 * H, 1.075 * H, 0.135 * H, 0.1 * H, '#d3294c', '#ffcb61');
  gift(g, -0.155 * H, 1.095 * H, 0.085 * H, 0.075 * H, '#e8f0fc', '#d3294c');
  gift(g, 0.19 * H, 1.08 * H, 0.105 * H, 0.125 * H, '#ffcb61', '#0f5a3c');
  gift(g, 0.31 * H, 1.095 * H, 0.12 * H, 0.075 * H, '#2f7fd0', '#fff3d6');
  return { img: c, ox: cx, oy: padT };
}

function gift(g, x, base, w, h, paper, ribbon) {
  g.save(); g.translate(x, base);
  g.fillStyle = '#04102c66'; g.beginPath(); g.ellipse(0, 0, w * 0.62, h * 0.09, 0, 0, TAU); g.fill();
  const lid = h * 0.24, shade = (x0, y0, ww, hh) => {
    const f = g.createLinearGradient(x0, 0, x0 + ww, 0);
    f.addColorStop(0, '#ffffff2e'); f.addColorStop(0.45, '#ffffff00'); f.addColorStop(1, '#04102c80');
    g.fillStyle = f; g.fillRect(x0, y0, ww, hh);
  };
  g.fillStyle = paper; g.fillRect(-w / 2, -h, w, h); g.fillStyle = ribbon; g.fillRect(-w * 0.08, -h, w * 0.16, h); shade(-w / 2, -h, w, h);
  g.fillStyle = '#04102c55'; g.fillRect(-w / 2, -h + lid, w, h * 0.05);
  g.fillStyle = paper; g.fillRect(-w * 0.54, -h, w * 1.08, lid); g.fillStyle = ribbon; g.fillRect(-w * 0.08, -h, w * 0.16, lid); shade(-w * 0.54, -h, w * 1.08, lid);
  g.lineWidth = w * 0.055; g.strokeStyle = ribbon; g.lineJoin = 'round';
  for (const k of [-1, 1]) { g.beginPath(); g.moveTo(0, -h); g.bezierCurveTo(k * w * 0.12, -h - w * 0.3, k * w * 0.42, -h - w * 0.24, 0, -h); g.stroke(); }
  g.restore();
}

/** Гірлянда: дуги навколо ялинки. Точки у частках висоти. */
export function garland() {
  const bulbs = [], wires = [], cols = ['#ffcb61', '#ff5d73', '#7fd4ff', '#fff3d6'];
  const rows = 8;
  for (let r = 0; r < rows; r++) {
    const y = 0.13 + 0.8 * Math.pow(r / (rows - 1), 0.95), w = halfWidth(y) * 0.99, tilt = (r % 2 ? 1 : -1) * 0.012;
    const n = Math.round(5 + w * 44), wire = [];
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1)) * 2 - 1, p = { x: a * w, y: y + (1 - a * a) * (0.025 + w * 0.07) + a * tilt };
      wire.push(p);
      bulbs.push({ ...p, c: (i + r) % cols.length, ph: rand(TAU), sp: rand(0.7, 1.8), flare: 0 });
    }
    wires.push(wire);
  }
  return { bulbs, wires, cols };
}

export function drawStar(R) {
  const [c, g] = canvas(R * 2.2, R * 2.2); g.translate(c.width / 2, c.height / 2);
  const pt = i => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * 0.42 : R; return [Math.cos(a) * r, Math.sin(a) * r]; };
  for (let i = 0; i < 10; i++) { // грані, як у скляної верхівки
    const [x1, y1] = pt(i), [x2, y2] = pt(i + 1);
    g.fillStyle = i % 2 ? '#e79a24' : '#fff0b8';
    g.strokeStyle = g.fillStyle; g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(x1, y1); g.lineTo(x2, y2); g.closePath(); g.fill(); g.stroke();
  }
  return c;
}

/** Спрайт кульки з фото: d — діаметр, полотно 1.4d, центр кульки посередині. */
export function photoBall(src, d, rim) {
  const [c, g] = canvas(d * 1.4, d * 1.4), r = d / 2, [hi, mid, lo] = RIMS[rim];
  g.imageSmoothingQuality = 'high';
  g.translate(c.width / 2, c.height / 2);
  cap(g, r);
  g.save(); g.shadowColor = '#00081ecc'; g.shadowBlur = d * 0.09; g.shadowOffsetY = d * 0.035;
  g.fillStyle = mid; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore();
  let f = g.createLinearGradient(-r, -r, r, r);
  f.addColorStop(0.1, hi); f.addColorStop(0.42, mid); f.addColorStop(0.72, lo); f.addColorStop(0.95, mid);
  g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  const ir = r * 0.895;
  g.save(); g.beginPath(); g.arc(0, 0, ir, 0, TAU); g.clip();
  g.drawImage(src, -ir, -ir, ir * 2, ir * 2);
  // скло: затемнений край і відблиск, обличчя лишається чистим
  f = g.createRadialGradient(0, 0, ir * 0.74, 0, 0, ir);
  f.addColorStop(0, '#03102e00'); f.addColorStop(1, '#03102e8c');
  g.fillStyle = f; g.fillRect(-ir, -ir, ir * 2, ir * 2);
  g.restore();
  g.strokeStyle = '#ffffffb0'; g.lineCap = 'round'; g.lineWidth = d * 0.017;
  g.beginPath(); g.arc(0, 0, ir * 0.88, Math.PI * 1.12, Math.PI * 1.34); g.stroke();
  g.beginPath(); g.arc(0, 0, ir * 0.88, Math.PI * 1.39, Math.PI * 1.42); g.stroke();
  return c;
}

function cap(g, r) {
  g.strokeStyle = '#ffe19a'; g.lineWidth = r * 0.05;
  g.beginPath(); g.arc(0, -r * 1.24, r * 0.085, 0, TAU); g.stroke();
  const f = g.createLinearGradient(-r * 0.2, 0, r * 0.2, 0);
  f.addColorStop(0, '#9c641a'); f.addColorStop(0.35, '#ffe9ab'); f.addColorStop(1, '#a86a1b');
  g.fillStyle = f; g.beginPath(); g.roundRect(-r * 0.17, -r * 1.17, r * 0.34, r * 0.24, r * 0.04); g.fill();
}

/** Порожня скляна кулька — прикрашає місце, доки туди не прилетить фото. */
export function glassBall(d, kind) {
  const [c, g] = canvas(d * 1.4, d * 1.4), r = d / 2, [hi, mid, lo] = RIMS[kind];
  g.translate(c.width / 2, c.height / 2);
  cap(g, r);
  g.save(); g.shadowColor = '#00081eaa'; g.shadowBlur = d * 0.08; g.shadowOffsetY = d * 0.03;
  let f = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.05, 0, 0, r);
  f.addColorStop(0, hi); f.addColorStop(0.4, mid); f.addColorStop(1, lo);
  g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore();
  f = g.createRadialGradient(r * 0.3, r * 0.5, 0, r * 0.3, r * 0.5, r * 0.5);
  f.addColorStop(0, hi + '77'); f.addColorStop(1, hi + '00');
  g.fillStyle = f; g.beginPath(); g.arc(0, 0, r * 0.97, 0, TAU); g.fill();
  g.fillStyle = '#ffffffd0'; g.beginPath(); g.ellipse(-r * 0.4, -r * 0.45, r * 0.17, r * 0.09, -0.8, 0, TAU); g.fill();
  return c;
}

/** Намальовані обличчя для демо. */
export function demoFace(i) {
  const S = 360, [c, g] = canvas(S, S), rnd = seeded(i * 7919 + 13), pick = a => a[Math.floor(rnd() * a.length)];
  for (let k = 0; k < 4; k++) rnd();
  const bg = pick(['#7b2d43', '#25506b', '#8a5a2b', '#3d3a72', '#2f6b57', '#a0463a']);
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  g.fillStyle = '#ffffff22'; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(rnd() * S, rnd() * S, 8 + rnd() * 26, 0, TAU); g.fill(); }
  const people = rnd() < 0.35 ? [-72, 72] : [0], k = people.length > 1 ? 0.8 : 1.12;
  for (const dx of people) {
    g.save(); g.translate(S / 2 + dx, S * 0.54); g.scale(k, k); g.rotate((rnd() - 0.5) * 0.2);
    const skin = pick(['#f3c9a5', '#e8b48c', '#f7d7bd', '#c98d63']), hair = pick(['#3a2218', '#7a4a22', '#d9a441', '#1d1715', '#a33b20']), long = rnd() < 0.5;
    g.fillStyle = pick(['#c9304c', '#20603f', '#f0e3cf', '#274b91']); g.beginPath(); g.ellipse(0, 190, 125, 100, 0, 0, TAU); g.fill();
    if (long) { g.fillStyle = hair; g.beginPath(); g.roundRect(-84, -80, 168, 190, 70); g.fill(); }
    g.fillStyle = skin; g.fillRect(-24, 50, 48, 60); g.beginPath(); g.ellipse(0, 0, 70, 84, 0, 0, TAU); g.fill();
    g.fillStyle = hair; g.beginPath(); g.ellipse(0, -52, 76, 48, 0, Math.PI, 0); g.quadraticCurveTo(20, -30, -76, -50); g.fill();
    g.fillStyle = '#231815'; for (const e of [-26, 26]) { g.beginPath(); g.ellipse(e, -6, 7, 9, 0, 0, TAU); g.fill(); }
    g.fillStyle = '#e8556a55'; for (const e of [-42, 42]) { g.beginPath(); g.arc(e, 22, 14, 0, TAU); g.fill(); }
    g.fillStyle = '#8c1f33'; g.beginPath(); g.arc(0, 26, 26, 0, Math.PI); g.fill();
    g.fillStyle = '#fff'; g.fillRect(-19, 26, 38, 8);
    if (rnd() < 0.5) {
      g.fillStyle = '#d3294c'; g.beginPath(); g.moveTo(-72, -58); g.quadraticCurveTo(-10, -190, 92, -112); g.quadraticCurveTo(60, -100, 70, -58); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-80, -72, 160, 28, 14); g.fill(); g.beginPath(); g.arc(94, -108, 17, 0, TAU); g.fill();
    }
    g.restore();
  }
  return c;
}

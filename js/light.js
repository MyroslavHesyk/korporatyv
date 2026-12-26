import * as api from './api.js';
import { drawBackdrop, drawStar, drawTree, garland, glassBall, glow, rand } from './art.js';
import { makeSlots } from './layout.js';
import { softLight } from './lantern.js';
import { MODES, TEMPOS, colorAt, hash } from './lights.js';
import { drawQr } from './qr.js';

const $ = s => document.querySelector(s), TAU = Math.PI * 2, params = new URLSearchParams(location.search), demo = params.has('demo'), [code = '', key = ''] = demo ? ['DEMO23', ''] : location.hash.slice(1).split('.');
const stage = $('#stage'), ctx = stage.getContext('2d'), store = `fyLight:${code}`; let cfg = {}; try { cfg = JSON.parse(localStorage[store] || '{}'); } catch { /* приватний режим */ }
const saveCfg = () => { try { localStorage[store] = JSON.stringify(cfg); } catch { /* приватний режим */ } };
let W = 1, H = 1, wide = true, now = 0, clockGap = 0, mode = 'party', tempo = 80, scene = cfg.scene || 0, base, front, bulbs = [], treeLights = [], flakes = [], bokeh = [], flash = 0, busy = false, bits = [];
const warm = softLight('#ffb24d'), spark = glow('#ffd98a', 48), cache = new Map(), lamp = c => { const k = c.map(v => v >> 5).join(); let g = cache.get(k); if (!g) { g = glow('#' + c.map(v => v.toString(16).padStart(2, '0')).join(''), 64); if (cache.size > 300) cache.clear(); cache.set(k, g); } return g; };
const serverNow = () => Date.now() / 1000 + clockGap;

/* ---------- декорації ---------- */
function resize() {
  const k = Math.max(0.5, Math.min(devicePixelRatio || 1, 2560 / Math.max(1, innerWidth))); W = stage.width = Math.round(innerWidth * k); H = stage.height = Math.round(innerHeight * k); wide = W / H > 1.1;
  base = document.createElement('canvas'); base.width = W; base.height = H; back(base.getContext('2d')); front = document.createElement('canvas'); front.width = W; front.height = H; arch(front.getContext('2d'));
  flakes = Array.from({ length: 150 }, () => ({ x: rand(W), y: rand(H), z: rand(0.25, 1), p: rand(TAU) })); bokeh = Array.from({ length: 46 }, (_, i) => ({ x: rand(W), y: rand(H), r: H * rand(0.03, 0.12), v: rand(0.2, 0.8), p: rand(TAU), i }));
}
function back(g) {
  if (scene === 0) { g.drawImage(drawBackdrop(W, H, H * 0.86), 0, 0); }
  else if (scene === 1) { const f = g.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, W * 0.7); f.addColorStop(0, '#7a2a35'); f.addColorStop(0.45, '#4a1230'); f.addColorStop(1, '#190620'); g.fillStyle = f; g.fillRect(0, 0, W, H); for (let i = 0; i < 13; i++) { const x = i / 12 * W, q = g.createLinearGradient(x - W * 0.05, 0, x + W * 0.05, 0); q.addColorStop(0, '#00000000'); q.addColorStop(0.5, '#ff9a6a1f'); q.addColorStop(1, '#00000040'); g.fillStyle = q; g.fillRect(x - W * 0.05, 0, W * 0.1, H); } const s = g.createLinearGradient(0, H * 0.9, 0, H); s.addColorStop(0, '#2a0a20'); s.addColorStop(1, '#12041a'); g.fillStyle = s; g.fillRect(0, H * 0.9, W, H); }
  else { g.drawImage(drawBackdrop(W, H, H * 0.86), 0, 0); const f = g.createLinearGradient(0, 0, 0, H * 0.7); f.addColorStop(0, '#020a1edd'); f.addColorStop(1, '#04183000'); g.fillStyle = f; g.fillRect(0, 0, W, H); }
  // ялинки обабіч, щоб люди стояли в центрі арки
  treeLights = []; const L = garland(); for (const [x, h] of wide ? [[0.085, 0.72], [0.915, 0.72]] : [[0.05, 0.34], [0.95, 0.34]]) { const s = H * h, y = H * 0.93 - s * 1.02, t = drawTree(s); g.drawImage(t.img, W * x - t.ox, y - t.oy); L.bulbs.forEach((b, i) => treeLights.push({ x: W * x + b.x * s, y: y + b.y * s, s: s * 0.05, i })); const { d, slots } = makeSlots(24); slots.forEach((q, i) => { const o = glassBall(d * s * 0.62, (i * 7 + (i >> 2)) % 4); g.drawImage(o, W * x + q.x * s - o.width / 2, y + q.y * s - o.height / 2); }); const st = drawStar(s * 0.06); g.drawImage(st, W * x - st.width / 2, y - s * 0.012 - st.height / 2); }
}
/** Арка зі смерекових гілок: дві стійки та дуга вгорі. */
function arch(g) {
  const R = W * (wide ? 0.292 : 0.4), cx = W / 2, y0 = H * 1.02, ys = H * (wide ? 0.5 : 0.36), ry = H * (wide ? 0.415 : 0.27), pts = [], add = (x, y, a) => pts.push([x, y, a]);
  for (let y = y0; y > ys; y -= H * 0.006) add(cx - R, y, -Math.PI / 2); for (let i = 0; i <= 260; i++) { const a = Math.PI + i / 260 * Math.PI; add(cx + Math.cos(a) * R, ys + Math.sin(a) * ry, a + Math.PI / 2); } for (let y = ys; y < y0; y += H * 0.006) add(cx + R, y, Math.PI / 2);
  let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, T = H * 0.062; g.lineCap = 'round'; g.save(); g.shadowColor = '#02081acc'; g.shadowBlur = H * 0.03; g.strokeStyle = '#08301f'; g.lineWidth = T * 0.8; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); g.restore();
  for (const [cols, len, n] of [[['#0a3d2a', '#0c4a30'], 1.15, 3], [['#14683f', '#1a7a4a', '#0f5a3c'], 0.95, 3], [['#2f9a5e', '#4bb878', '#1f8a55'], 0.62, 2]]) for (const [x, y, a] of pts) for (let k = 0; k < n; k++) { const q = a + (rnd() - 0.5) * 3.4, l = T * len * (0.5 + rnd() * 0.6), ox = (rnd() - 0.5) * T * 0.7, oy = (rnd() - 0.5) * T * 0.7; g.strokeStyle = cols[Math.floor(rnd() * cols.length)]; g.lineWidth = H * 0.0021; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(q) * l * 0.6, y + oy + Math.sin(q) * l * 0.6 + T * 0.05, x + ox + Math.cos(q) * l, y + oy + Math.sin(q) * l + T * 0.12); g.stroke(); if (rnd() < 0.03) { g.fillStyle = '#ffffffb8'; g.beginPath(); g.arc(x + ox + Math.cos(q) * l * 0.8, y + oy + Math.sin(q) * l * 0.8, H * 0.003, 0, TAU); g.fill(); } }
  bulbs = []; const step = Math.round(pts.length / (wide ? 64 : 48)); for (let i = Math.floor(step / 2), n = 0; i < pts.length; i += step, n++) { const [x, y, a] = pts[i], s = (n % 2 ? 1 : -1) * T * 0.42; bulbs.push({ x: x + Math.cos(a + Math.PI / 2) * s, y: y + Math.sin(a + Math.PI / 2) * s, n }); if (n % 3 === 1) { const o = glassBall(H * (n % 2 ? 0.046 : 0.036), n % 4); g.drawImage(o, x - Math.cos(a + Math.PI / 2) * s * 0.7 - o.width / 2, y - Math.sin(a + Math.PI / 2) * s * 0.7 - o.height / 2); } }
  // бант на вершині
  const bx = cx, by = ys - ry, b = H * 0.075; g.save(); g.translate(bx, by); const f = g.createLinearGradient(0, -b * 0.6, 0, b); f.addColorStop(0, '#ff5a78'); f.addColorStop(1, '#a01235'); g.fillStyle = f; g.strokeStyle = '#6d0a24'; g.lineWidth = b * 0.03; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(d * b * 0.5, -b * 0.95, d * b * 1.6, -b * 0.75, d * b * 1.35, 0); g.bezierCurveTo(d * b * 1.5, b * 0.6, d * b * 0.5, b * 0.5, 0, 0); g.fill(); g.stroke(); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(d * b * 0.35, b * 0.8, d * b * 0.85, b * 1.35); g.lineTo(d * b * 0.5, b * 1.3); g.lineTo(d * b * 0.32, b * 1.55); g.quadraticCurveTo(d * b * 0.1, b * 0.7, 0, 0); g.fill(); g.stroke(); } g.fillStyle = '#ff7a92'; g.beginPath(); g.ellipse(0, 0, b * 0.24, b * 0.28, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
}

/* ---------- кадр ---------- */
function frame(ms) {
  const dt = Math.min(0.05, Math.max(0, ms / 1000 - now)) || 0.016; now = ms / 1000; const s = serverNow(), blit = (im, x, y, z, a) => { ctx.globalAlpha = a; ctx.drawImage(im, x - z / 2, y - z / 2, z, z); };
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(base, 0, 0); if (scene === 2) aurora();
  ctx.globalCompositeOperation = 'lighter';
  if (scene === 1) for (const b of bokeh) { b.y -= b.v * H * 0.03 * dt; if (b.y < -b.r) b.y = H + b.r; ctx.globalAlpha = 0.1 + 0.12 * Math.sin(now * b.v + b.p) ** 2; ctx.fillStyle = ['#ffc766', '#ff8a5c', '#ffe6a8'][b.i % 3]; ctx.beginPath(); ctx.arc(b.x + Math.sin(now * 0.3 + b.p) * W * 0.01, b.y, b.r, 0, TAU); ctx.fill(); }
  blit(warm, W / 2, H * 0.42, H * 1.35, 0.3 + 0.05 * Math.sin(now * 1.3)); beams(s); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(front, 0, 0); ctx.globalCompositeOperation = 'lighter';
  for (const b of bulbs) { const c = colorAt(mode, tempo, s, 100 + b.n), k = 0.75 + 0.25 * Math.sin(now * 3 + b.n); blit(lamp(c), b.x, b.y, H * 0.085 * k, 0.95); }
  for (const b of treeLights) blit(lamp(colorAt(mode, tempo, s, 300 + b.i)), b.x, b.y, b.s * 1.2, 0.55 + 0.4 * Math.sin(now * 2 + b.i * 1.7)); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#fff'; for (const f of flakes) { f.y += (20 + f.z * 60) * dt * H / 900; f.x += Math.sin(now * 0.6 + f.p) * H * 0.012 * dt; if (f.y > H + 6) { f.y = -6; f.x = rand(W); } ctx.globalAlpha = scene === 1 ? 0.15 : 0.3 + f.z * 0.45; ctx.beginPath(); ctx.arc(f.x, f.y, H * (0.001 + f.z * 0.0024), 0, TAU); ctx.fill(); }
  for (let i = bits.length; i--;) { const b = bits[i]; b.t += dt; if (b.t > b.l) { bits.splice(i, 1); continue; } b.vy += H * 0.5 * dt; b.vx *= 1 - dt; b.x += b.vx * dt; b.y += b.vy * dt; ctx.globalAlpha = Math.min(1, (b.l - b.t) * 2); ctx.fillStyle = b.c; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r + b.t * 6); ctx.scale(1, Math.cos(b.t * 9)); ctx.fillRect(-b.s, -b.s * 0.6, b.s * 2, b.s * 1.2); ctx.restore(); }
  if (flash > 0) { flash -= dt; const a = Math.min(1, flash / 0.7); ctx.globalAlpha = a * 0.5; ctx.fillStyle = '#fff6e4'; ctx.fillRect(0, 0, W, H); } ctx.globalAlpha = 1; requestAnimationFrame(frame);
}
function beams(s) { for (let i = 0; i < 6; i++) { const c = colorAt(mode, Math.min(tempo, 60), s, 500 + i), side = i < 3 ? -1 : 1, x = W / 2 + side * W * (0.5 - (i % 3) * 0.05), a = Math.PI / 2 + side * (0.62 + 0.24 * Math.sin(now * (0.35 + i * 0.05) + i * 2)), l = H * 1.5, g = ctx.createLinearGradient(x, -H * 0.05, x + Math.cos(a) * l, Math.sin(a) * l); g.addColorStop(0, `rgba(${c},.3)`); g.addColorStop(1, `rgba(${c},0)`); ctx.globalAlpha = 0.6; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, -H * 0.05); ctx.lineTo(x + Math.cos(a - 0.07) * l, Math.sin(a - 0.07) * l); ctx.lineTo(x + Math.cos(a + 0.07) * l, Math.sin(a + 0.07) * l); ctx.fill(); } }
function aurora() { ctx.globalCompositeOperation = 'lighter'; for (let k = 0; k < 3; k++) { const col = ['60,255,170', '70,200,255', '190,110,255'][k], n = 60; for (let i = 0; i < n; i++) { const u = i / n, x = u * W, y = H * (0.2 + k * 0.07) + Math.sin(u * 5 + now * 0.22 + k * 2) * H * 0.07 + Math.sin(u * 13 - now * 0.31 + k) * H * 0.025, h = H * (0.24 + 0.1 * Math.sin(u * 9 + now * 0.5 + k * 3)), g = ctx.createLinearGradient(0, y - h, 0, y + H * 0.03); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.8, `rgba(${col},${0.17 + 0.08 * Math.sin(u * 17 + now * 0.9)})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.fillRect(Math.floor(x), y - h, Math.floor((i + 1) / n * W) - Math.floor(x), h + H * 0.03); } } ctx.globalCompositeOperation = 'source-over'; }

/* ---------- керування ---------- */
let netT; function net(m, ms) { clearTimeout(netT); $('#net').hidden = !m; if (m) $('#net').textContent = m; if (ms) netT = setTimeout(() => net(''), ms); }
function bang(t, text) { const el = $('#big'); el.className = ''; void el.offsetWidth; el.textContent = t; el.className = text ? 'hit text' : 'hit'; }
const year = () => { const d = new Date(); return d.getMonth() >= 10 ? d.getFullYear() + 1 : d.getMonth() ? 0 : d.getFullYear(); };
function caption(title) { const t = cfg.t1 || title || 'Наше свято'; $('#title').textContent = t; $('#title').classList.toggle('long', t.length > 16); $('#line').textContent = cfg.t2 ?? (year() ? `З Новим ${year()} роком!` : 'Разом ми світимося яскравіше'); }
function marks() { document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode)); document.querySelectorAll('[data-tempo]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.tempo === tempo)); }
async function set(m, t) { const was = [mode, tempo]; mode = m; tempo = t; marks(); if (!demo) try { await api.lightSet(code, key, m, t); } catch { [mode, tempo] = was; marks(); net('Телефони не перемкнулися: немає зв’язку. Спробуйте ще раз', 4000); } }
const pause = ms => new Promise(r => setTimeout(r, ms));
const actions = {
  async photo() { if (busy) return; busy = true; for (const n of ['3', '2', '1']) { bang(n); await pause(950); } bang('Усміхніться!', true); await pause(850); flash = 1.9; await pause(1300); const c = ['#ffcb61', '#e8395c', '#3f9bf0', '#35b277', '#fff']; for (let i = 0; i < 150; i++) bits.push({ x: W * (i % 2 ? 0.2 : 0.8) + rand(-20, 20), y: H * 0.95, vx: (i % 2 ? 1 : -1) * rand(0, 0.45) * W, vy: -rand(0.5, 1.15) * H, t: 0, l: rand(1.8, 3.2), s: H * rand(0.006, 0.013), c: c[i % 5], r: rand(TAU) }); busy = false; }, // спалах екрана ще й підсвічує людей
  scene() { pickScene((scene + 1) % 3); }, text() { $('#t1').value = $('#title').textContent; $('#t2').value = $('#line').textContent; $('#dlg').returnValue = 'no'; $('#dlg').showModal(); },
  qr() { const d = document.body.dataset; d.qr = d.qr === 'off' ? 'on' : 'off'; $('[data-act=qr]').setAttribute('aria-pressed', d.qr !== 'off'); }, full() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); },
};
function pickScene(n) { scene = cfg.scene = n; saveCfg(); resize(); }
$('#dlg').addEventListener('close', () => { if ($('#dlg').returnValue !== 'yes') return; cfg.t1 = $('#t1').value.trim(); cfg.t2 = $('#t2').value.trim(); saveCfg(); caption(title); }); $('#dlg').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); $('#dlg').close('yes'); } });
for (const [id, list, attr] of [['#modes', MODES, 'mode'], ['#tempos', TEMPOS, 'tempo']]) for (const [k, t] of Object.entries(list)) { const b = document.createElement('button'); b.dataset[attr] = k; b.textContent = t; $(id).append(b); }
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.closest('dialog')) return; b.blur(); if (b.dataset.mode) set(b.dataset.mode, tempo); else if (b.dataset.tempo) set(mode, +b.dataset.tempo); else if (b.dataset.act) actions[b.dataset.act](); });
document.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || $('#dlg').open) return; const act = { KeyF: 'full', KeyQ: 'qr' }[e.code], n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (act) actions[act](); if (n >= 0) pickScene(n); if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); actions.photo(); } });
let idle; const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 3000); }; addEventListener('pointermove', wake); addEventListener('keydown', wake); let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(resize, 200); });
let title = '';
async function boot() {
  caption(''); marks(); $('[data-act=qr]').setAttribute('aria-pressed', true); drawQr($('#qr'), new URL(`s/${demo ? 'light.html' : ''}?${code}`, location.href.split(/[?#]/)[0]).href); resize(); wake(); requestAnimationFrame(frame);
  const lock = () => navigator.wakeLock?.request('screen').catch(() => {}); lock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) lock(); }); if (demo) return caption(title = 'Новорічний вечір'); $('#hub').href = `party.html${location.search}#${code}.${key}`;
  for (let i = 0; i < 20; i++) try { await api.setGame(code, key, 'light'); const t = Date.now(), e = await api.lightGet(code), t2 = Date.now(); clockGap = e.now - (t + t2) / 2000; title = e.title; mode = e.light; tempo = TEMPOS[e.tempo] ? e.tempo : 80; if (tempo !== e.tempo) set(mode, tempo); caption(title); marks(); document.title = `${title}: вогні`; break; } catch (e) { if (e.message === 'not_host') { net('Цей захід видалено або посилання неповне. Відкрийте екран зі списку заходів'); break; } await pause(3000); }
}
boot();

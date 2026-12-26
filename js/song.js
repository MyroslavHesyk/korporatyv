import * as api from './api.js';
import { drawBackdrop, glow, rand } from './art.js';
import { DEMO, findChorus, gainFor, peaks, slice, synth } from './song-audio.js';
import { allSongs, audioOf, dropSong, pack, putInfo, putSong, unpack } from './song-store.js';
import { SONGS, nameFromFile } from './songs.js';

const $ = s => document.querySelector(s), TAU = Math.PI * 2, params = new URLSearchParams(location.search), demo = params.has('demo');
const [code = '', key = ''] = demo ? [] : location.hash.slice(1).split('.'), sleep = ms => new Promise(r => setTimeout(r, ms)), LEN = 25;

/* ---------- гра ---------- */
let songs = [], cur = null, state = 'idle', job = 0, ac = null, out = null, an = null, src = null, t0 = 0, dur = 1;
const audio = () => { if (!ac) { ac = new AudioContext(); out = ac.createGain(); an = ac.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = 0.75; out.connect(an).connect(ac.destination); } ac.resume(); return ac; };
const decode = async s => s.demo ? synth(s.demo) : audio().decodeAudioData(await (s.blob || await audioOf(s.id)).arrayBuffer());

const LABEL = { empty: 'Додати свої пісні', idle: 'Перша пісня', loading: 'Ставимо платівку…', reverse: 'Зупинити', ended: 'Зіграти ще раз', original: 'Зупинити', done: 'Наступна пісня', over: 'Почати спочатку' };
function show(s) {
  state = s; document.body.dataset.state = s; const known = s === 'original' || s === 'done', number = `Пісня ${active().length - left().length} з ${active().length}`;
  const h = known ? cur.title : { idle: 'Пісня навпаки', empty: 'Пісня навпаки', over: 'Усі пісні зіграно!', loading: 'Слухаємо…', reverse: 'Що це за пісня?', ended: 'Ну що, вгадали?' }[s];
  $('#title').textContent = h; $('#title').classList.toggle('long', h.length > 16);
  $('#artist').textContent = known ? cur.artist : { over: 'Жодна не повторилася. Можна почати коло заново', idle: 'Вгадайте пісню, що грає задом наперед', empty: 'Введіть код готової бібліотеки або додайте свої пісні' }[s] || number;
  $('#main').textContent = LABEL[s]; $('#main').disabled = s === 'loading'; $('#orig').disabled = s === 'loading' || s === 'original'; $('#next').disabled = s === 'loading';
  $('#orig').textContent = s === 'done' ? 'Оригінал ще раз' : 'Зіграти оригінал'; $('#next').textContent = s === 'done' ? 'Ще раз навпаки' : 'Наступна пісня'; $('#next').dataset.act = s === 'done' ? 'again' : 'next';
}
function stopSound(fade = 0.12) { if (!src) return; const { node, g } = src; src = null; node.onended = null; g.gain.cancelScheduledValues(ac.currentTime); g.gain.setTargetAtTime(0, ac.currentTime, fade / 3); node.stop(ac.currentTime + fade * 2); }
function playBuffer(buf, gain, offset, onEnd) {
  stopSound(); audio(); const node = ac.createBufferSource(), g = ac.createGain(); node.buffer = buf; g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(gain, ac.currentTime + 0.12); node.connect(g).connect(out); node.start(0, offset);
  node.onended = () => { src = null; onEnd(); }; src = { node, g }; t0 = ac.currentTime - offset; dur = buf.duration;
}
const progress = () => src ? Math.min(1, (ac.currentTime - t0) / dur) : state === 'ended' ? 1 : 0;
const range = (s, d) => { const len = Math.min(s.len, d); return [Math.min(s.from, d - len), Math.min(s.from, d - len) + len]; };

async function next() {
  if (!songs.length) return demo ? 0 : library(); if (state === 'loading') return;
  const pool = left(); if (!pool.length) { stopSound(); job++; cur = null; return show('over'); } // сама гра нічого не повторює
  const s = pool[Math.floor(Math.random() * pool.length)], id = ++job; stopSound(); audio(); cur = s; mark([...played(), s.id]); show('loading');
  try {
    const [buf] = await Promise.all([decode(s), sleep(1100)]); if (id !== job) return; const [a, b] = range(s, buf.duration); Object.assign(run, { buf, gain: gainFor(buf, a, b), rev: slice(ac, buf, a, b, true), a, b }); reverse();
  } catch { songs = songs.filter(x => x !== s); show(songs.length ? 'idle' : 'empty'); net(`Не вдалося відкрити «${s.title}». Додайте цей файл ще раз у бібліотеці`, 7000); }
}
const run = {};
function reverse() { show('reverse'); playBuffer(run.rev, run.gain, 0, () => show('ended')); }
function original() { show('original'); confetti(); playBuffer(run.buf, run.gain, run.a, () => show('done')); }
/* ---------- що вже грало на цьому заході ---------- */
const PLAYED = `fyPlayed:${demo ? 'demo' : code}`; let memory = [];
const played = () => { try { return demo ? memory : JSON.parse(localStorage[PLAYED] || '[]'); } catch { return memory; } };
function mark(list) { memory = list; if (!demo) try { localStorage[PLAYED] = JSON.stringify(list); } catch { /* приватний режим: пам'ятаємо до закриття вкладки */ } }
const active = () => songs.filter(s => !s.off), left = () => { const p = new Set(played()); return active().filter(s => !p.has(s.id)); };

const actions = {
  main() { ({ over() { mark([]); next(); }, empty: library, idle: next, done: next, ended: reverse, loading() {}, reverse() { stopSound(); show('ended'); }, original() { stopSound(0.6); show('done'); } })[state](); },
  again() { if (cur && run.rev && state !== 'loading') reverse(); }, original() { if (cur && run.buf && !['loading', 'original', 'idle'].includes(state)) original(); }, next,
  full() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); },
  library, close() { $('#lib').close(); }, folder() { $('#f-folder').click(); }, files() { $('#f-files').click(); },
  async pack() { if (!songs.length) return; note('Готуємо файл…'); try { const a = document.createElement('a'); a.href = URL.createObjectURL(await pack(songs)); a.download = 'nabir.pisni'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 120000); note('Набір збережено. На іншому комп’ютері перетягніть цей файл у бібліотеку'); } catch { note('Не вдалося зібрати файл. Можливо, на диску мало місця'); } },
  reset() { mark([]); if (state === 'over') show('idle'); note('Тепер у грі знову всі пісні'); },
};
document.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (a && !a.disabled) { a.blur(); actions[a.dataset.act](); } });
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || $('#lib').open) return; const act = { KeyF: 'full', KeyR: 'again', KeyO: 'original', KeyN: 'next' }[e.code]; if (act && !e.target.closest?.('input')) actions[act]();
  if (e.code === 'Space' && state !== 'empty' && e.target === document.body) { e.preventDefault(); actions.main(); }
});

/* ---------- бібліотека ---------- */
const save = s => { if (!s.demo) putInfo(s).catch(() => {}); }, note = t => { $('#progress').textContent = t; };
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let heard = null; // останній розкодований запис, щоб прослуховування не чекало щоразу
function library() { stopSound(); if (state === 'reverse') show('ended'); if (state === 'original') show('done'); list(); $('#lib').showModal(); }
$('#lib').addEventListener('close', () => { stopSound(); heard = null; if (['idle', 'empty'].includes(state) || !songs.includes(cur)) { cur = null; show(songs.length ? 'idle' : 'empty'); } });
function list() {
  const ul = $('#songs'); ul.replaceChildren(...songs.map(row)); requestAnimationFrame(() => ul.querySelectorAll('canvas').forEach(c => c.paint()));
  const has = k => songs.some(s => s.title === k.title), n = SONGS.filter(has).length; $('#wish summary').textContent = `Рекомендований список: додано ${n} з ${SONGS.length}`;
  $('#wish ul').replaceChildren(...SONGS.map(k => { const li = document.createElement('li'); li.textContent = `${k.artist} – ${k.title}`; li.classList.toggle('has', has(k)); return li; }));
}
function row(s) {
  const li = document.createElement('li'); li.innerHTML = '<input class="t" aria-label="Назва" placeholder="Назва"><input class="a" aria-label="Виконавець" placeholder="Виконавець"><button class="del">Видалити</button><canvas aria-label="Уривок пісні. Перетягніть, щоб змінити"></canvas><div class="row"><span></span><select class="field" aria-label="Довжина уривка" style="width:auto;padding:7px 10px;font-size:15px"></select><button class="find">Знайти приспів</button><button class="p1">Слухати</button><button class="p2">Навпаки</button></div>';
  const q = x => li.querySelector(x), c = q('canvas'), info = () => { q('span').textContent = `Уривок ${mmss(s.from)}–${mmss(s.from + s.len)} з ${mmss(s.dur)}`; };
  q('.t').value = s.title; q('.a').value = s.artist; q('.t').onchange = e => { s.title = e.target.value.trim() || s.title; save(s); }; q('.a').onchange = e => { s.artist = e.target.value.trim(); save(s); };
  for (const n of [...new Set([15, 20, 25, 30, 40, 60, s.len])].sort((a, b) => a - b)) q('select').add(new Option(`${Math.round(n)} с`, n, n === s.len, n === s.len));
  c.paint = () => { const k = devicePixelRatio || 1, W = c.width = c.clientWidth * k, H = c.height = 56 * k, g = c.getContext('2d'), n = s.peaks.length, a = s.from / s.dur * W, b = (s.from + s.len) / s.dur * W; g.fillStyle = '#ffcb6130'; g.fillRect(a, 0, b - a, H); for (let i = 0; i < n; i++) { const x = i / n * W, h = Math.max(1, s.peaks[i] * H * 0.9); g.fillStyle = x >= a && x <= b ? '#ffcb61' : '#6f8cc4'; g.fillRect(x, (H - h) / 2, Math.max(1, W / n * 0.7), h); } g.fillStyle = '#fff'; g.fillRect(a, 0, 2 * k, H); g.fillRect(b - 2 * k, 0, 2 * k, H); info(); };
  const move = t => { s.from = Math.max(0, Math.min(s.dur - s.len, t)); c.paint(); }; let grab = null;
  c.onpointerdown = e => { const t = e.offsetX / c.clientWidth * s.dur; c.setPointerCapture(e.pointerId); if (t < s.from || t > s.from + s.len) move(t - s.len / 2); grab = t - s.from; }; c.onpointermove = e => { if (grab !== null) move(e.offsetX / c.clientWidth * s.dur - grab); }; c.onpointerup = c.onpointercancel = () => { if (grab !== null) { grab = null; save(s); } };
  q('select').onchange = e => { s.len = Math.min(+e.target.value, s.dur); move(s.from); save(s); };
  const buffer = async () => { if (heard?.s !== s) heard = { s, buf: await decode(s) }; return heard.buf; };
  const listen = async rev => { const b = li.querySelector(rev ? '.p2' : '.p1'); if (li.dataset.on) { stopSound(); return off(); } try { audio(); const buf = await buffer(), [x, y] = range(s, buf.duration); document.querySelectorAll('#songs li').forEach(o => o.off?.()); li.dataset.on = 1; b.textContent = 'Зупинити'; playBuffer(slice(ac, buf, x, y, rev), gainFor(buf, x, y), 0, off); } catch { note(`Не вдалося відкрити «${s.title}»`); } };
  const off = li.off = () => { delete li.dataset.on; q('.p1').textContent = 'Слухати'; q('.p2').textContent = 'Навпаки'; }; q('.p1').onclick = () => listen(false); q('.p2').onclick = () => listen(true);
  q('.find').onclick = async e => { const b = e.target; b.disabled = true; try { move(findChorus(await buffer(), s.len)); save(s); } finally { b.disabled = false; } };
  if (s.lib) { const b = q('.del'), t = () => { b.textContent = s.off ? 'Повернути в гру' : 'Не грати'; li.style.opacity = s.off ? 0.5 : 1; }; t(); b.onclick = () => { s.off = !s.off; save(s); t(); }; return li; }
  let sure = 0; q('.del').onclick = async e => { if (!sure) { e.target.textContent = 'Точно видалити?'; sure = setTimeout(() => { sure = 0; e.target.textContent = 'Видалити'; }, 3000); return; } clearTimeout(sure); await dropSong(s.id); songs = songs.filter(x => x !== s); stopSound(); list(); }; return li;
}
let adding = false;
async function add(files) {
  const good = [...files].filter(f => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|opus|flac|pisni)$/i.test(f.name)).sort((a, b) => a.name.localeCompare(b.name, 'uk')); if (adding) return; if (!good.length) return note('Тут немає аудіофайлів. Підходять MP3, M4A, WAV, OGG');
  adding = true; const bad = []; let n = 0, same = 0; navigator.storage?.persist?.().catch(() => {}); audio();
  try {
    for (const [i, f] of good.entries()) {
      note(`Додаємо ${i + 1} з ${good.length}: ${f.name}`); await sleep(20);
      try {
        const set = /\.pisni$/i.test(f.name) ? await unpack(f) : null;
        if (set) { for (const [s, blob] of set) { if (songs.some(x => x.id === s.id)) { same++; continue; } Object.assign(s, { added: Date.now() + n }); await putSong(s, blob); songs.push(s); n++; } list(); continue; }
        const id = `${f.name}:${f.size}`; if (songs.some(x => x.id === id)) { same++; continue; }
        const bytes = await f.arrayBuffer(), blob = new Blob([bytes], { type: f.type || 'audio/mpeg' }), buf = await ac.decodeAudioData(bytes); // Blob копіює байти до того, як декодер їх забере
        const len = Math.min(LEN, Math.floor(buf.duration)) || 1, s = { id, ...nameFromFile(f.name), dur: buf.duration, len, from: findChorus(buf, len), peaks: peaks(buf), added: Date.now() + n };
        await putSong(s, blob); songs.push(s); n++; list();
      } catch (e) { bad.push(f.name); if (e?.name === 'QuotaExceededError') { note('У браузері скінчилося місце для пісень. Звільніть місце на диску або додайте менше файлів'); return; } }
    }
    note(`Додано пісень: ${n}.${same ? ` Уже були: ${same}.` : ''}${bad.length ? ` Не вдалося прочитати: ${bad.join(', ')}` : ' Перевірте уривки: послухайте, чи гра правильно знайшла приспів'}`);
  } finally { adding = false; }
}
for (const id of ['#f-files', '#f-folder']) $(id).onchange = e => { add(e.target.files); e.target.value = ''; };
async function dropped(dt) { // папку з перетягування треба обійти самому
  const walk = async en => en.isFile ? [await new Promise((ok, no) => en.file(ok, no))] : (async () => { const rd = en.createReader(), o = []; for (;;) { const part = await new Promise((ok, no) => rd.readEntries(ok, no)); if (!part.length) return o; for (const p of part) o.push(...await walk(p)); } })();
  const list = [...dt.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean); return list.length ? (await Promise.all(list.map(walk))).flat() : [...dt.files];
}
document.addEventListener('dragover', e => { if (!e.dataTransfer?.types.includes('Files') || demo) return; e.preventDefault(); if (!$('#lib').open) library(); $('#drop').classList.add('over'); });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) $('#drop').classList.remove('over'); });
document.addEventListener('drop', async e => { if (demo) return; e.preventDefault(); $('#drop').classList.remove('over'); const f = await dropped(e.dataTransfer).catch(() => []); add(f); });

/* ---------- малюнок ---------- */
const stage = $('#stage'), ctx = stage.getContext('2d'), wv = $('#wave'), bits = [], halo = glow('#ffcb61', 256); let W = 1, H = 1, dpr = 1, wide = true, now = 0, sky, D = {}, angle = 0, speed = 0, arm = 0, disc, freq = new Uint8Array(256), beat = 0;
function resize() {
  dpr = Math.max(0.5, Math.min(devicePixelRatio || 1, 2560 / Math.max(1, innerWidth))); W = stage.width = Math.round(innerWidth * dpr); H = stage.height = Math.round(innerHeight * dpr); wide = W / H > 1.1; sky = drawBackdrop(W, H, H * 0.88);
  D = wide ? { x: W * 0.27, y: H * 0.49, r: Math.min(H * 0.36, W * 0.2) } : { x: W * 0.5, y: H * 0.27, r: Math.min(H * 0.18, W * 0.34) };
  const r = D.r, c = disc = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = Math.ceil(r * 2.04); g.translate(c.width / 2, c.height / 2); g.fillStyle = '#0b0d18'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  for (let i = 0; i < 46; i++) { g.strokeStyle = i % 9 === 0 ? '#05060c' : `rgba(150,170,220,${0.07 + (i * 37 % 10) / 90})`; g.lineWidth = i % 9 === 0 ? r * 0.012 : r * 0.004; g.beginPath(); g.arc(0, 0, r * (0.4 + i * 0.0127), 0, TAU); g.stroke(); }
  const cv = wv.getBoundingClientRect(); wv.width = cv.width * dpr; wv.height = cv.height * dpr;
}
function frame(ms) {
  const dt = Math.min(0.05, Math.max(0, ms / 1000 - now)) || 0.016; now = ms / 1000; const on = !!src && !$('#lib').open, rev = state === 'reverse', known = state === 'original' || state === 'done', { x, y, r } = D, p = progress();
  speed += ((on ? (rev ? -3.4 : 3.4) : state === 'loading' ? -1.2 : 0) - speed) * (1 - Math.exp(-dt * 2.6)); angle += speed * dt; arm += ((on || state === 'loading' ? 1 : 0) - arm) * (1 - Math.exp(-dt * 4));
  if (an) an.getByteFrequencyData(freq); else freq.fill(0); let bass = 0; for (let i = 1; i < 8; i++) bass += freq[i]; beat += ((on ? bass / 7 / 255 : 0) - beat) * 0.35;
  ctx.globalAlpha = 1; ctx.drawImage(sky, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.16 + beat * 0.4; const hs = r * (3.4 + beat * 0.8); ctx.drawImage(halo, x - hs / 2, y - hs / 2, hs, hs); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  // промені гучності навколо платівки
  const n = 84; ctx.lineCap = 'round'; ctx.lineWidth = r * 0.028; for (let i = 0; i < n; i++) { const a = i / n * TAU - Math.PI / 2, f = Math.abs(((i + n / 2) % n) - n / 2) / (n / 2), v = on ? freq[Math.floor(2 + Math.pow(f, 1.5) * 120)] / 255 : 0, l = r * (0.012 + v * 0.3); ctx.strokeStyle = known ? ['#ffcb61', '#ff6b86', '#7fd0ff'][i % 3] : i % 2 ? '#ffcb61' : '#ff9d5c'; ctx.globalAlpha = 0.35 + v * 0.65; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 1.07, y + Math.sin(a) * r * 1.07); ctx.lineTo(x + Math.cos(a) * (r * 1.07 + l), y + Math.sin(a) * (r * 1.07 + l)); ctx.stroke(); } ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(x, y); ctx.drawImage(disc, -disc.width / 2, -disc.height / 2);
  for (const k of [0, Math.PI]) { const f = ctx.createConicGradient(k - 0.9, 0, 0); f.addColorStop(0, '#dfe8ff00'); f.addColorStop(0.07, '#dfe8ff38'); f.addColorStop(0.14, '#dfe8ff00'); f.addColorStop(1, '#dfe8ff00'); ctx.fillStyle = f; ctx.beginPath(); ctx.arc(0, 0, r * 0.985, 0, TAU); ctx.fill(); }
  ctx.rotate(angle); ctx.fillStyle = known ? '#ffcb61' : '#d3294c'; ctx.beginPath(); ctx.arc(0, 0, r * 0.37, 0, TAU); ctx.fill(); ctx.strokeStyle = known ? '#8a5310' : '#ffd0a0'; ctx.lineWidth = r * 0.012; ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, TAU); ctx.stroke();
  ctx.fillStyle = known ? '#3a1d00' : '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `400 ${r * 0.44}px "Yeseva One",serif`; if (!known) ctx.scale(-1, 1); ctx.fillText(known ? '♪' : '?', 0, r * 0.02); ctx.restore();
  ctx.fillStyle = '#e8eefc'; ctx.beginPath(); ctx.arc(x, y, r * 0.022, 0, TAU); ctx.fill();
  // голка: у реверсі їде від центру назовні
  const px = x + r * 1.12, py = y - r * 0.92, g = r * (rev || state === 'loading' ? 0.45 + 0.45 * p : 0.9 - 0.45 * p), tx = x + g * 0.8 * arm + r * 1.2 * (1 - arm), ty = y + g * 0.6 * arm + r * 0.45 * (1 - arm); ctx.lineCap = 'round'; ctx.strokeStyle = '#04102c80'; ctx.lineWidth = r * 0.05; ctx.beginPath(); ctx.moveTo(px + r * 0.03, py + r * 0.04); ctx.lineTo(tx + r * 0.03, ty + r * 0.04); ctx.stroke(); ctx.strokeStyle = '#d7e0f2'; ctx.lineWidth = r * 0.036; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
  const q = Math.atan2(ty - py, tx - px); ctx.save(); ctx.translate(tx, ty); ctx.rotate(q); ctx.fillStyle = '#ffcb61'; ctx.beginPath(); ctx.roundRect(-r * 0.11, -r * 0.042, r * 0.15, r * 0.084, r * 0.02); ctx.fill(); ctx.restore(); ctx.fillStyle = '#8fa3cc'; ctx.beginPath(); ctx.arc(px, py, r * 0.085, 0, TAU); ctx.fill(); ctx.fillStyle = '#e8eefc'; ctx.beginPath(); ctx.arc(px, py, r * 0.045, 0, TAU); ctx.fill();
  for (let i = bits.length; i--;) { const b = bits[i]; b.t += dt; if (b.t > b.l) { bits.splice(i, 1); continue; } b.vy += H * 0.7 * dt; b.vx *= 1 - dt * 1.2; b.vy *= 1 - dt * 0.9; b.x += b.vx * dt; b.y += b.vy * dt; ctx.globalAlpha = Math.min(1, (b.l - b.t) * 2); ctx.fillStyle = b.c; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r + b.t * 6); ctx.scale(1, Math.cos(b.t * 9 + b.r)); ctx.fillRect(-b.s, -b.s * 0.6, b.s * 2, b.s * 1.2); ctx.restore(); } ctx.globalAlpha = 1;
  wave(p, known); requestAnimationFrame(frame);
}
function wave(p, known) {
  const g = wv.getContext('2d'), w = wv.width, h = wv.height; g.clearRect(0, 0, w, h); if (!cur?.peaks || ['idle', 'empty', 'loading'].includes(state)) return;
  const all = cur.peaks, N = all.length; let v = known ? all : all.slice(Math.floor(run.a / run.buf.duration * N), Math.max(2, Math.ceil(run.b / run.buf.duration * N))); if (!known) v = [...v].reverse(); const n = 72; if (state === 'done') p = 0;
  for (let i = 0; i < n; i++) { const e = Math.max(0.05, v[Math.min(v.length - 1, Math.floor(i / n * v.length))]) * h * 0.94, x = i / n * w; g.fillStyle = i / n < p ? '#ffcb61' : '#ffffff4d'; g.beginPath(); g.roundRect(x, (h - e) / 2, w / n * 0.62, e, w / n * 0.3); g.fill(); }
}
function confetti() { for (let i = 0; i < 150; i++) { const a = rand(TAU), v = rand(0.15, 0.95) * H; bits.push({ x: D.x, y: D.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - H * 0.3, t: 0, l: rand(1.4, 3), s: H * rand(0.006, 0.014), c: ['#ffcb61', '#e8395c', '#3f9bf0', '#35b277', '#fff'][i % 5], r: rand(TAU) }); } }
function net(m, ms) { $('#net').hidden = !m; if (m) $('#net').textContent = m; if (ms) setTimeout(() => net(''), ms); }
let idle; const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 3000); }; addEventListener('pointermove', wake); addEventListener('keydown', wake);
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(resize, 200); });

/** Підтягує уривки із закритої бібліотеки. Після першого разу вони вже в браузері, інтернет не потрібен. */
async function sync() {
  const lib = api.songKey(); if (!lib) return;
  const tell = t => { if (['idle', 'empty', 'over'].includes(state)) $('#artist').textContent = t; };
  try {
    const list = await api.songList(lib), ids = new Set(list.map(s => 'lib:' + s.id)); let missing = list.filter(s => !songs.some(x => x.id === 'lib:' + s.id)), n = missing.length, failed = 0, done = 0;
    for (const s of songs.filter(s => s.lib && !ids.has(s.id))) { await dropSong(s.id); songs = songs.filter(x => x !== s); }
    await Promise.all([0, 1, 2].map(async () => {
      for (let s; (s = missing.shift());) try {
        const blob = new Blob([Uint8Array.from(atob(await api.songAudio(lib, s.id)), c => c.charCodeAt(0))], { type: 'audio/mpeg' }), info = { id: 'lib:' + s.id, lib: true, title: s.title, artist: s.artist, dur: s.dur, len: s.cut, from: 0, peaks: s.peaks, added: Date.now() };
        await putSong(info, blob).catch(() => { info.blob = blob; }); songs.push(info); if (state === 'empty') show('idle'); tell(`Готуємо пісні: ${++done} з ${n}`);
      } catch { failed++; }
    }));
    if (failed) { net(`Не завантажено пісень: ${failed}. Пробуємо ще раз`, 5000); setTimeout(sync, 6000); }
    if (['idle', 'empty'].includes(state)) show(songs.length ? 'idle' : 'empty');
  } catch (e) { if (e.message === 'bad_lib') return net('Ключ бібліотеки пісень не підходить. Відкрийте посилання з правильним ключем', 8000); if (!songs.length) net('Не вдалося отримати пісні: немає зв’язку. Пробуємо ще раз', 5000); setTimeout(sync, 8000); }
}
$('#code').onsubmit = async e => {
  e.preventDefault(); const pin = $('#pin').value.replace(/[\s-]/g, ''), b = $('#code button'); if (!pin) return $('#pin').focus(); b.disabled = true;
  try { await api.songList(pin); api.songKey(pin); $('#pin').value = ''; $('#pin').blur(); net(''); await sync(); }
  catch (err) { net(err.message === 'bad_lib' ? 'Такого коду немає. Перевірте цифри' : 'Немає зв’язку. Спробуйте ще раз', 6000); } finally { b.disabled = false; }
};
async function boot() {
  if (demo) { songs = await Promise.all(DEMO.map(async (d, i) => { const buf = await synth(d); return { id: 'd' + i, title: d.title, artist: d.artist, demo: d, dur: buf.duration, len: LEN, from: 0, peaks: peaks(buf) }; })); $('[data-act=library]').hidden = true; }
  else { $('#hub').href = `party.html${location.search}#${code}.${key}`; try { songs = await allSongs(); } catch { net('Браузер не дає зберігати пісні. Відкрийте сайт у звичайному, не приватному вікні'); } }
  await Promise.race([document.fonts.load('400 40px "Yeseva One"', '?Їa'), sleep(2500)]).catch(() => {}); show(songs.length ? 'idle' : 'empty'); resize(); wake(); requestAnimationFrame(frame);
  const lock = () => navigator.wakeLock?.request('screen').catch(() => {}); lock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) lock(); });
  if (!demo) sync();
  if (!demo) for (let i = 0; i < 20; i++) try { await api.setGame(code, key, 'song'); break; } catch (e) { if (e.message === 'not_host') { net('Цей захід видалено або посилання неповне. Відкрийте екран зі списку заходів'); break; } await sleep(3000); }
}
boot();

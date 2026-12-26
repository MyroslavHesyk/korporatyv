import * as api from './api.js';
import { follow, goTo, guestCode } from './follow.js';

const $ = s => document.querySelector(s);
const code = guestCode();
const demo = code === 'DEMO23';
const video = $('#video'), photo = $('#photo'), g = photo.getContext('2d'), S = 720;
let stream = null, img = null, crop = { x: 0, y: 0, z: 1 }, shotId = '', fromGallery = false;

const LEAD = {
  start: 'Зробіть селфі, і воно стане кулькою на великій ялинці',
  live: 'Усміхніться! Обличчя має бути всередині кульки',
  edit: 'Перетягніть фото, щоб обличчя було по центру',
  send: 'Чіпляємо на гачок…',
  done: 'Кулька полетіла! Дивіться на великий екран',
};
function step(name) { document.body.dataset.step = name; $('#lead').textContent = LEAD[name]; $('#error').hidden = true; }
function fail(text) { $('#error').textContent = text; $('#error').hidden = false; }
function closed(text) { document.body.classList.add('closed'); fail(text); }

function deviceId() {
  try { return localStorage.fyDevice ||= crypto.randomUUID(); } catch { return ''; }
}

/* ---------- камера ---------- */
function stopCamera() { stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; }
async function openCamera() {
  // Вбудовані браузери месенджерів часто не дають камеру напряму — тоді відкриваємо системну.
  if (!navigator.mediaDevices?.getUserMedia) return $('#camera').click();
  $('#open').disabled = true;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1280 } } });
    video.srcObject = stream; await video.play(); step('live');
  } catch {
    stopCamera(); fail('Браузер не дав доступу до камери. Натисніть «Зробити селфі» ще раз — відкриється камера телефона');
    $('#open').onclick = () => $('#camera').click();
  } finally { $('#open').disabled = false; }
}
function shoot() {
  const w = video.videoWidth, h = video.videoHeight; if (!w) return;
  const c = document.createElement('canvas'), s = Math.min(w, h); c.width = c.height = s;
  c.getContext('2d').drawImage(video, (w - s) / 2, (h - s) / 2, s, s, 0, 0, s, s);
  stopCamera(); navigator.vibrate?.(30); fromGallery = false; edit(c);
}
async function pickFile(input) {
  const file = input.files[0]; input.value = ''; if (!file) return;
  const el = new Image(), url = URL.createObjectURL(file); el.src = url;
  try {
    await el.decode();
    // зменшуємо одразу: знімки по 48 Мп гальмують перетягування
    const k = Math.min(1, 1800 / Math.max(el.naturalWidth, el.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(el.naturalWidth * k); c.height = Math.round(el.naturalHeight * k);
    c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
    fromGallery = true; edit(c);
  } catch { fail('Не вдалося відкрити це фото. Виберіть інше або зробіть селфі'); }
  finally { URL.revokeObjectURL(url); }
}

/* ---------- кадрування ---------- */
function edit(source) { img = source; crop = { x: 0, y: 0, z: 1 }; $('#zoom').value = 1; shotId = crypto.randomUUID(); draw(); step('edit'); }
function draw() {
  const k = S / Math.min(img.width, img.height) * crop.z, w = img.width * k, h = img.height * k;
  const mx = (w - S) / 2, my = (h - S) / 2;
  crop.x = Math.max(-mx, Math.min(mx, crop.x)); crop.y = Math.max(-my, Math.min(my, crop.y));
  g.imageSmoothingQuality = 'high'; g.fillStyle = '#12306b'; g.fillRect(0, 0, S, S);
  g.drawImage(img, (S - w) / 2 + crop.x, (S - h) / 2 + crop.y, w, h);
}
function setZoom(z) { z = Math.max(1, Math.min(3, z)); const r = z / crop.z; crop.x *= r; crop.y *= r; crop.z = z; $('#zoom').value = z; draw(); }
const fingers = new Map();
photo.addEventListener('pointerdown', e => { if (document.body.dataset.step !== 'edit') return; photo.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e); });
photo.addEventListener('pointermove', e => {
  const p = fingers.get(e.pointerId); if (!p) return;
  const k = S / photo.clientWidth, n = fingers.size;
  crop.x += (e.clientX - p.clientX) * k / n; crop.y += (e.clientY - p.clientY) * k / n;
  if (n === 2) {
    const o = [...fingers.values()].find(f => f.pointerId !== e.pointerId), d = f => Math.hypot(f.clientX - o.clientX, f.clientY - o.clientY);
    setZoom(crop.z * d(e) / Math.max(1, d(p)));
  }
  fingers.set(e.pointerId, e); draw();
});
for (const t of ['pointerup', 'pointercancel']) photo.addEventListener(t, e => fingers.delete(e.pointerId));

/* ---------- надсилання ---------- */
const ERR = {
  no_event: 'Цей захід уже завершено. Запитайте у ведучого новий QR-код',
  device_limit: 'З цього телефона вже надіслано 20 фото. Дайте місце на ялинці іншим',
  tree_full: 'На ялинці не лишилося місця: там уже 600 кульок',
};
async function send() {
  $('#name').blur(); step('send');
  let q = 0.86, data; // 720×720 зазвичай 60–120 КБ; строкаті фото стискаємо сильніше
  do { data = photo.toDataURL('image/jpeg', q).split(',')[1]; q -= 0.12; } while (data.length > 300000 && q > 0.3);
  try {
    if (demo) await new Promise(r => setTimeout(r, 900));
    else for (let i = 0; ; i++) {
      try { await api.addPhoto(code, shotId, $('#name').value, data, deviceId()); break; }
      catch (e) { if (ERR[e.message] || i === 2) throw e; await new Promise(r => setTimeout(r, 1200 * (i + 1))); } // той самий shotId: дубля не буде
    }
    navigator.vibrate?.([20, 60, 40]); step('done');
    if (demo) $('#lead').textContent = 'Це демо, тож фото нікуди не надіслано. На заході кулька з’явиться на екрані';
  } catch (e) { step('edit'); fail(ERR[e.message] || 'Фото не надіслано: слабкий інтернет. Воно збереглося, спробуйте ще раз'); }
}

$('#open').onclick = openCamera;
$('#shoot').onclick = shoot;
$('#stop').onclick = () => { stopCamera(); step('start'); };
$('#again').onclick = () => { step('start'); if (!fromGallery) $('#open').click(); };
$('#more').onclick = () => step('start');
$('#send').onclick = send;
$('#zoom').oninput = e => setZoom(+e.target.value);
$('[data-pick]').onclick = () => $('#gallery').click();
for (const id of ['#camera', '#gallery']) $(id).onchange = e => pickFile(e.target);
addEventListener('pagehide', stopCamera);

(async () => {
  if (demo) return;
  if (!code) return closed('Відскануйте QR-код на екрані заходу');
  try {
    const ev = await api.getEvent(code);
    if (!ev) return closed(ERR.no_event);
    if (ev.game !== 'tree') return goTo(ev.game, code);
    $('#title').textContent = ev.title; document.title = ev.title;
  } catch { /* назва не критична: фото можна зняти, а надсилання має власні повтори */ }
  // посеред зйомки людину не чіпаємо, лише на початку або коли фото вже надіслано
  follow(code, 'tree', () => ['start', 'done'].includes(document.body.dataset.step));
})();

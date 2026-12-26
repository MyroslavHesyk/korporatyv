// Гучність голосу з мікрофона, 0…1. Звук нікуди не пишеться і не надсилається: лишається тільки число.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Межі в дБ відносно максимуму мікрофона. Якщо на заході машинки їдуть занадто легко, підніміть QUIET, якщо важко — опустіть LOUD.
const QUIET = -38, LOUD = -13, CURVE = 1.6;

/** db → 0…1. Тихий фон конкретного телефона піднімає нижню межу, щоб шум залу не віз машинку сам. */
export function toLevel(db, floor) {
  const low = clamp(floor + 12, QUIET, -28);
  return Math.pow(clamp((db - low) / (LOUD - low), 0, 1), CURVE);
}

export class Voice {
  constructor() { this.level = 0; this.db = -100; this.floor = -55; this.learn = true; this.taps = []; this.tapMode = false; this.dead = false; }
  async open() {
    this.close();
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('no_mic');
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC(); this.ctx.resume();     // одразу в натисканні, інакше iPhone лишить звук на паузі
    // без обробки: шумозаглушення сприймає крик як шум, а автопідсилення рівняє шепіт із криком
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    this.stream.getAudioTracks()[0].onended = () => { this.dead = true; };
    this.an = this.ctx.createAnalyser(); this.an.fftSize = 2048; this.buf = new Float32Array(2048);
    this.ctx.createMediaStreamSource(this.stream).connect(this.an); this.dead = false; this.tapMode = false;
  }
  close() { this.stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); this.stream = null; this.ctx?.close().catch(() => {}); this.ctx = null; this.an = null; }
  tap() { this.taps.push(performance.now()); }
  /** Викликати ~20 разів на секунду. */
  read(dt) {
    let v = 0;
    if (this.tapMode) {
      const now = performance.now(); this.taps = this.taps.filter(t => now - t < 1000); v = Math.min(0.7, this.taps.length / 9);
    } else if (this.an) {
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); // після дзвінка чи згортання
      this.an.getFloatTimeDomainData(this.buf); let s = 0; for (const x of this.buf) s += x * x;
      this.db = 10 * Math.log10(s / this.buf.length + 1e-10);
      if (this.learn && this.db > -95) this.floor = clamp(this.floor + (this.db < this.floor ? (this.db - this.floor) * 0.15 : 0.6 * dt), -75, -38);
      v = toLevel(this.db, this.floor);
    }
    this.level = v > this.level ? this.level + (v - this.level) * 0.6 : Math.max(v, this.level - dt * 2.2); // паузи на вдих не зупиняють машинку миттєво
    return this.level;
  }
}

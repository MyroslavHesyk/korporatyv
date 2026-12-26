// Сила трясіння телефона, 0…1. Запасний варіант — швидкі натискання.
const QUIET = 2.5, FULL = 19; // м/с²: спокійна рука та щосили. На заході важко — зменште FULL, легко — збільште.
export class Shaker {
  constructor() { this.level = 0; this.power = 0; this.seen = 0; this.taps = []; this.tapMode = false; this.g = [0, 0, 0]; this.on = e => this.feel(e); }
  /** Викликати просто в натисканні: iPhone питає дозвіл лише тоді. */
  async open() {
    const D = window.DeviceMotionEvent; if (!D) throw new Error('no_motion');
    if (D.requestPermission && await D.requestPermission() !== 'granted') throw new Error('denied');
    removeEventListener('devicemotion', this.on); addEventListener('devicemotion', this.on);
    const was = this.seen; for (let i = 0; i < 15; i++) { await new Promise(r => setTimeout(r, 100)); if (this.seen > was + 1) return; } throw new Error('no_sensor');
  }
  close() { removeEventListener('devicemotion', this.on); }
  feel(e) {
    let a = e.acceleration, v; if (a && a.x != null) v = [a.x, a.y, a.z]; else { a = e.accelerationIncludingGravity; if (!a || a.x == null) return; const q = [a.x, a.y, a.z]; this.g = this.g.map((s, i) => s * 0.9 + q[i] * 0.1); v = q.map((s, i) => s - this.g[i]); }
    this.seen++; this.last = performance.now(); const p = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; this.power += (p - this.power) * 0.12;
  }
  tap() { this.taps.push(performance.now()); }
  read(dt) {
    const now = performance.now(); let v;
    if (this.tapMode) { this.taps = this.taps.filter(t => now - t < 1000); v = Math.min(0.7, this.taps.length / 9); }
    else { if (now - (this.last || 0) > 400) this.power *= Math.exp(-dt * 5); v = Math.min(1, Math.max(0, (Math.sqrt(this.power) - QUIET) / (FULL - QUIET))); }
    return this.level += (v - this.level) * Math.min(1, dt * 9);
  }
}

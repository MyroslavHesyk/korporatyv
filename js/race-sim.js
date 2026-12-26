// Гонка без бази: для демо екрана (race.html?demo=24) і демо телефона (s/race.html?DEMO23).
import { LOOKS } from './cars.js';
const NAMES = ['Оля', 'Андрій', 'Марічка', 'Тарас', 'Софія', 'Бухгалтерія', 'Їжак Євген', 'Ґанна', 'Дід Мороз', 'Юля', 'Максим', 'Відділ продажів', 'Ірина', 'Богдан', 'Соломія', 'Пан Директор', 'Катя', 'Олег', 'Настя', 'Ростислав'];
const clock = () => performance.now() / 1000;

export class RaceSim {
  constructor(bots) { this.r = { round: 0, state: 'lobby', start: 0, seconds: 60 }; this.list = []; this.last = clock(); for (let i = 0; i < bots; i++) this.addBot(); }
  get target() { return this.r.seconds * 0.65; }
  addBot() { const i = this.list.length; this.list.push({ n: i + 1, bot: true, name: NAMES[i % NAMES.length] + (i >= NAMES.length ? ' ' + (1 + Math.floor(i / NAMES.length)) : ''), look: (i * 7 + Math.floor(i / 5)) % LOOKS, power: 0.4 + Math.random() * 0.38, ph: Math.random() * 9, score: 0, level: 0, fin: null, on: true }); }
  step() {
    const now = clock(); let dt = Math.min(5, now - this.last); this.last = now; const run = now - this.r.start;
    for (const b of this.list) if (b.bot) {
      if (this.r.state !== 'run' || run < 0) { b.level = Math.max(0, Math.sin(now * 1.3 + b.ph)) * 0.4; continue; }
      b.level = Math.max(0, Math.min(1, b.power + Math.sin(now * 0.45 + b.ph) * 0.3 + (Math.random() - 0.5) * 0.3));
      this.put(b, b.score + b.level * Math.min(dt, run), run);
    }
  }
  put(b, score, run) { if (b.fin != null) return; b.score = Math.min(this.target, Math.max(b.score, score)); if (b.score >= this.target) b.fin = run; }
  rank() { return [...this.list].sort((a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || b.score - a.score || a.n - b.n); }
  async state() { this.step(); return { round: this.r.round, state: this.r.state, seconds: this.r.seconds, run: clock() - this.r.start, target: this.target, racers: this.list.map(b => ({ ...b })) }; }
  async start(seconds) { this.r = { round: this.r.round + 1, state: 'run', start: clock() + 6, seconds }; this.last = clock(); for (const b of this.list) Object.assign(b, { score: 0, level: 0, fin: null }); }
  async stop(state) { this.r.state = state; }
  async kick(n) { this.list = this.list.filter(b => b.n !== n); }
  async join(name, look) { if (this.me) return Object.assign(this.me, { name, look }); this.list.push(this.me = { n: 999, name, look, score: 0, level: 0, fin: null, on: true }); }
  async tick(round, score, level) {
    this.step(); const run = clock() - this.r.start, me = this.me;
    if (me) { me.level = level; if (this.r.state === 'run' && run > 0 && round === this.r.round) this.put(me, Math.min(score, run + 0.5), run); }
    if (this.r.state === 'run' && (run > this.r.seconds * 1.35 || this.list.filter(b => b.fin != null).length >= 3 && me?.fin != null)) this.r.state = 'done';
    return { game: 'race', round: this.r.round, state: this.r.state, run, seconds: this.r.seconds, target: this.target, total: this.list.length, joined: !!me, kicked: false, place: me ? this.rank().indexOf(me) + 1 : null, score: me?.score, finished: me?.fin != null };
  }
}

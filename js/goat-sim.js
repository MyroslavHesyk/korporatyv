// Козоферма без бази: goat.html?demo=16 і s/goat.html?DEMO23.
import { LOOKS } from './goat.js';
const NAMES = ['Оля', 'Андрій', 'Марічка', 'Тарас', 'Софія', 'Бухгалтерія', 'Їжак Євген', 'Ґанна', 'Дід Мороз', 'Юля', 'Максим', 'Ірина', 'Богдан', 'Соломія', 'Пан Директор', 'Катя', 'Олег', 'Настя', 'Ростислав', 'Христина'], clock = () => performance.now() / 1000;
export class GoatSim {
  constructor(n) { this.r = { round: 0, state: 'lobby', start: 0, target: 10 }; this.last = clock(); this.list = Array.from({ length: n }, (_, i) => ({ n: i + 1, bot: true, name: NAMES[i % NAMES.length] + (i >= NAMES.length ? ' ' + (1 + Math.floor(i / NAMES.length)) : ''), look: (i * 11 + 3) % LOOKS, pw: 0.13 + Math.random() * 0.11, score: 0, mood: 0.2, streak: 0, run: 0, oops: 0, fin: null, on: true })); }
  step() {
    const now = clock(), dt = Math.min(5, now - this.last), run = now - this.r.start; this.last = now; if (this.r.state !== 'run' || run < 0) { for (const b of this.list) if (b.bot) b.mood = 0.3; return; }
    for (const b of this.list) if (b.bot && b.fin == null) { if (Math.random() < dt * 0.09) { b.oops++; b.run = 0; b.mood = Math.max(0, b.mood - 0.4); } b.run += dt * 7; b.streak = Math.max(b.streak, Math.round(b.run)); b.mood = Math.min(1, b.mood + dt * 0.11); this.pour(b, b.score + b.pw * (0.75 + b.mood * 0.5) * Math.min(dt, run) * (0.7 + Math.random() * 0.6), run); }
  }
  pour(b, v, run) { if (b.fin != null) return; b.score = Math.min(this.r.target, Math.max(b.score, v)); if (b.score >= this.r.target) b.fin = run; }
  rank() { return [...this.list].sort((a, b) => (a.fin ?? 1e9) - (b.fin ?? 1e9) || b.score - a.score || a.n - b.n); }
  async state() { this.step(); return { round: this.r.round, state: this.r.state, target: this.r.target, run: clock() - this.r.start, players: this.list.map(b => ({ ...b })) }; }
  async start(target) { this.r = { round: this.r.round + 1, state: 'run', start: clock() + 6, target }; this.last = clock(); for (const b of this.list) Object.assign(b, { score: 0, mood: 0.2, streak: 0, run: 0, oops: 0, fin: null }); }
  async stop(s) { this.r.state = s; } async kick(n) { this.list = this.list.filter(b => b.n !== n); }
  async join(name, look) { if (this.me) Object.assign(this.me, { name, look }); else this.list.push(this.me = { n: 999, name, look, score: 0, mood: 0, streak: 0, oops: 0, fin: null, on: true }); }
  async tick(round, score, mood, streak, oops) { this.step(); const run = clock() - this.r.start, me = this.me; if (me) { Object.assign(me, { mood, streak, oops }); if (this.r.state === 'run' && run > 0 && round === this.r.round) this.pour(me, Math.min(score, run * 0.5 + 0.3), run); if (this.r.state === 'run' && (me.fin != null && run > me.fin + 3 || run > 100)) this.r.state = 'done'; } return { game: 'goat', round: this.r.round, state: this.r.state, run, target: this.r.target, total: this.list.length, joined: !!me, kicked: false, place: me ? this.rank().indexOf(me) + 1 : null, score: me?.score, finished: me?.fin != null }; }
}

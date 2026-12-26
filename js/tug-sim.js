// Перетягування без бази: tug.html?demo=40 і s/tug.html?DEMO23.
const NAMES = ['Оля', 'Андрій', 'Марічка', 'Тарас', 'Софія', 'Бухгалтерія', 'Їжак Євген', 'Ґанна', 'Дід Мороз', 'Юля', 'Максим', 'Ірина', 'Богдан', 'Соломія', 'Пан Директор', 'Катя', 'Олег', 'Настя', 'Ростислав', 'Христина'];
const clock = () => performance.now() / 1000;
export class TugSim {
  constructor(n) { this.r = { round: 0, state: 'lobby', start: 0, winner: '', wins: [0, 0] }; this.last = clock(); this.list = Array.from({ length: n }, (_, i) => ({ n: i + 1, bot: true, name: NAMES[i % NAMES.length] + (i >= NAMES.length ? ' ' + (1 + Math.floor(i / NAMES.length)) : ''), team: i % 2 ? 'r' : 'l', pw: 0.35 + Math.random() * 0.4, ph: Math.random() * 9, score: 0, level: 0, on: true })); }
  step() { const now = clock(), dt = Math.min(5, now - this.last), run = now - this.r.start; this.last = now; for (const b of this.list) if (b.bot) { if (this.r.state !== 'run' || run < 0) { b.level = Math.max(0, Math.sin(now * 1.2 + b.ph)) * 0.3; continue; } const side = Math.sin(now * 0.33 + (b.team === 'l' ? 0 : 2.4)) * 0.2; b.level = Math.max(0, Math.min(1, b.pw + side + (Math.random() - 0.5) * 0.3)); b.score += b.level * Math.min(dt, run); } }
  async state() { this.step(); return { round: this.r.round, state: this.r.state, run: clock() - this.r.start, winner: this.r.winner, wins: [...this.r.wins], players: this.list.map(b => ({ ...b })) }; }
  async start() { Object.assign(this.r, { round: this.r.round + 1, state: 'run', start: clock() + 6, winner: '' }); for (const b of this.list) b.score = 0; }
  async stop(state, w) { if (state === 'done' && this.r.state === 'run') { this.r.state = 'done'; this.r.winner = w; this.r.wins[w === 'l' ? 0 : 1]++; } else if (state !== 'done') { this.r.state = 'lobby'; if (state === 'zero') this.r.wins = [0, 0]; } }
  async kick(n) { this.list = this.list.filter(b => b.n !== n); }
  async join(name, team) { if (this.me) Object.assign(this.me, { name, team }); else this.list.push(this.me = { n: 999, name, team, score: 0, level: 0, on: true }); return { team }; }
  async tick(round, score, level) {
    this.step(); const run = clock() - this.r.start, me = this.me; if (me) { me.level = level; if (this.r.state === 'run' && run > 0 && round === this.r.round) me.score = Math.max(me.score, Math.min(score, run + 0.5)); }
    const avg = t => { const q = this.list.filter(b => b.team === t); return q.reduce((s, b) => s + b.score, 0) / Math.max(1, q.length); }; if (this.r.state === 'run' && run > 25) this.stop('done', avg('l') > avg('r') ? 'l' : 'r');
    const mates = this.list.filter(b => b.team === me?.team).sort((a, b) => b.score - a.score), c = t => this.list.filter(b => b.team === t).length;
    return { game: 'tug', round: this.r.round, state: this.r.state, run, winner: this.r.winner, l: c('l'), r: c('r'), joined: !!me, kicked: false, team: me?.team, place: mates.indexOf(me) + 1, score: me?.score };
  }
}

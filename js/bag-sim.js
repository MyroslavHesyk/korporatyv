// Торбинка без бази: bag.html?demo=26 і s/bag.html?DEMO23.
const NAMES = ['Оля', 'Андрій', 'Марічка', 'Тарас', 'Софія', 'Бухгалтерія', 'Їжак Євген', 'Ґанна', 'Юля', 'Максим', 'Ірина', 'Богдан', 'Соломія', 'Пан Директор', 'Катя', 'Олег', 'Настя', 'Ростислав', 'Христина', 'Матвій', 'Леся', 'Назар', 'Віра', 'Остап', 'Дарина', 'Микола'], clock = () => performance.now() / 1000;
export class BagSim {
  constructor(n) { this.list = Array.from({ length: n }, (_, i) => ({ n: i + 1, name: NAMES[i % NAMES.length] + (i >= NAMES.length ? ' ' + (1 + Math.floor(i / NAMES.length)) : ''), won: null, on: true })); this.round = 0; this.picked = null; this.at = 0; }
  async state() { return { round: this.round, picked: this.picked, wait: this.at - clock(), names: this.list.map(p => ({ ...p })) }; }
  async draw(again) { const pool = this.list.filter(p => again || p.won == null); if (!this.list.length) throw new Error('empty_bag'); if (!pool.length) throw new Error('all_won'); const p = this.rig && this.me || pool[Math.floor(Math.random() * pool.length)]; this.round++; this.picked = p.n; p.won = this.round; this.at = clock() + 7; }
  async reset(all) { this.picked = null; if (all) for (const p of this.list) p.won = null; } async kick(n) { this.list = this.list.filter(p => p.n !== n); }
  async join(name) { if (this.me) this.me.name = name; else this.list.push(this.me = { n: 999, name, won: null, on: true }); }
  async tick() { const wait = this.at - clock(), p = this.list.find(q => q.n === this.picked); return { game: 'bag', round: this.round, drawing: this.picked != null, wait, joined: !!this.me, kicked: false, mine: !!this.me && this.picked === 999, who: wait <= 0 && p ? p.name : null, won: this.me?.won != null, total: this.list.length }; }
}

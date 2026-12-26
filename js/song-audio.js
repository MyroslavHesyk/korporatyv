// Обробка звуку просто в браузері: пошук приспіву, реверс, мелодії для демо.
const mono = (buf, a = 0, b = buf.length) => { const o = new Float32Array(b - a); for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = a; i < b; i++) o[i - a] += d[i] / buf.numberOfChannels; } return o; };

/** Уривок [from, to] у секундах, розвернутий або звичайний, із плавними краями. */
export function slice(ctx, buf, from, to, reverse) {
  const sr = buf.sampleRate, a = Math.max(0, Math.floor(from * sr)), n = Math.max(1, Math.min(buf.length, Math.floor(to * sr)) - a), out = ctx.createBuffer(buf.numberOfChannels, n, sr), f = Math.min(Math.floor(sr * 0.15), n >> 1);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = out.getChannelData(c); d.set(buf.getChannelData(c).subarray(a, a + n)); if (reverse) d.reverse();
    for (let i = 0; i < f; i++) { d[i] *= i / f; d[n - 1 - i] *= i / f; }
  }
  return out;
}

/** Гучність за ділянками 0…1 для малюнка хвилі. */
export function peaks(buf, n = 800) {
  const m = mono(buf), o = new Array(n), s = m.length / n; let top = 1e-6;
  for (let i = 0; i < n; i++) { let e = 0, k = 0; for (let j = Math.floor(i * s); j < (i + 1) * s; j += 7) { e += m[j] * m[j]; k++; } o[i] = Math.sqrt(e / Math.max(1, k)); top = Math.max(top, o[i]); }
  return o.map(v => Math.round(v / top * 100) / 100);
}
/** Множник, що рівняє гучність різних записів. */
export function gainFor(buf, from, to) {
  const m = mono(buf, Math.floor(from * buf.sampleRate), Math.min(buf.length, Math.floor(to * buf.sampleRate))); let e = 0, p = 1e-6; for (const x of m) { e += x * x; p = Math.max(p, Math.abs(x)); }
  return Math.min(0.2 / Math.max(1e-4, Math.sqrt(e / m.length)), 0.98 / p, 6);
}

function fft(re, im) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a), h = len >> 1; for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = i; k < i + h; k++) { const xr = re[k + h] * cr - im[k + h] * ci, xi = re[k + h] * ci + im[k + h] * cr; re[k + h] = re[k] - xr; im[k + h] = im[k] - xi; re[k] += xr; im[k] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
}
/**
 * Приспів: ділянка, чия гармонія найбільше повторюється в пісні й звучить гучніше за решту.
 * Повертає початок у секундах. Це здогад, ведучий може посунути його в бібліотеці.
 */
export function findChorus(buf, len) {
  const HOP = 0.5, dur = buf.duration, N = Math.floor(dur / HOP) - 1, L = Math.round(len / HOP); if (N < L * 2.2) return Math.max(0, (dur - len) / 2);
  const step = Math.max(1, Math.round(buf.sampleRate / 5500)), src = mono(buf), sr = buf.sampleRate / step, x = new Float32Array(Math.floor(src.length / step));
  for (let i = 0; i < x.length; i++) { let s = 0; for (let j = 0; j < step; j++) s += src[i * step + j]; x[i] = s / step; }
  const F = 4096, bin = new Int8Array(F / 2).fill(-1); for (let k = 1; k < F / 2; k++) { const f = k * sr / F; if (f > 110 && f < 1500) bin[k] = ((Math.round(12 * Math.log2(f / 440)) % 12) + 12) % 12; }
  const ch = [], en = new Float32Array(N);
  for (let t = 0; t < N; t++) {
    const re = new Float32Array(F), im = new Float32Array(F), a = Math.floor(t * HOP * sr); let e = 0;
    for (let i = 0; i < F; i++) { const v = x[a + i] || 0; e += v * v; re[i] = v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / F)); } fft(re, im);
    const c = new Float32Array(12); for (let k = 1; k < F / 2; k++) if (bin[k] >= 0) c[bin[k]] += Math.hypot(re[k], im[k]);
    const mean = c.reduce((p, v) => p + v, 0) / 12; let q = 0; for (let i = 0; i < 12; i++) { c[i] -= mean; q += c[i] * c[i]; } q = Math.sqrt(q) || 1; for (let i = 0; i < 12; i++) c[i] /= q; ch.push(c); en[t] = Math.sqrt(e / F);
  }
  const M = N - L, rep = new Float32Array(M), loud = new Float32Array(M), best = Array.from({ length: M }, () => [0, 0]);
  for (let lag = L; lag < N; lag++) { // подібність уздовж діагоналі: чи звучить те саме через lag кроків
    let s = 0; const dot = i => { let v = 0; for (let k = 0; k < 12; k++) v += ch[i][k] * ch[i + lag][k]; return v; };
    for (let i = 0; i + lag < N; i++) { s += dot(i); if (i >= L) s -= dot(i - L); const a = i - L + 1; if (a >= 0) for (const p of [a, a + lag]) if (p < M) { const b = best[p]; if (s > b[0]) { b[1] = b[0]; b[0] = s; } else if (s > b[1]) b[1] = s; } }
  }
  let run = 0; for (let i = 0; i < N; i++) { run += en[i]; if (i >= L) run -= en[i - L]; if (i - L + 1 >= 0 && i - L + 1 < M) loud[i - L + 1] = run; } for (let i = 0; i < M; i++) rep[i] = best[i][0] + 0.6 * best[i][1];
  const unit = v => { const lo = Math.min(...v), hi = Math.max(...v); return v.map(q => (q - lo) / (hi - lo || 1)); }, r = unit(rep), e = unit(loud);
  let at = 0, top = -1; for (let i = Math.floor(N * 0.08); i < Math.min(M, N * 0.93 - L); i++) { const s = r[i] * 0.55 + e[i] * 0.45; if (s > top) { top = s; at = i; } }
  // приспів зазвичай починається зі стрибка гучності: шукаємо його трохи раніше й до третини уривка далі
  const avg = (a, b) => { let v = 0, n = 0; for (let k = Math.max(0, a); k < Math.min(N, b); k++) { v += en[k]; n++; } return n ? v / n : 0; }; let rise = avg(at, at + L) * 0.15, start = at;
  for (let i = Math.max(1, at - 4); i <= Math.min(M - 1, at + Math.floor(L / 3)); i++) { const d = avg(i, i + 4) - avg(i - 4, i); if (d > rise) { rise = d; start = i; } }
  return Math.max(0, start * HOP);
}

/* ---------- демо: народні мелодії, записані нотами ---------- */
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, hz = n => { const m = n.match(/^([A-G])(b?)(\d)$/); return 440 * 2 ** ((N[m[1]] - (m[2] ? 1 : 0) + (m[3] - 4) * 12 - 9) / 12); };
const SHCH = 'Bb4:1 A4:.5 Bb4:.5 G4:1 ';
export const DEMO = [
  { title: 'Щедрик', artist: 'Микола Леонтович', beat: 0.36, notes: SHCH.repeat(4) + 'D5:1 C5:.5 D5:.5 Bb4:1 '.repeat(4) + 'G5:1 G5:.5 F5:.5 Eb5:1 D5:1 D5:.5 C5:.5 Bb4:1 C5:1 C5:.5 D5:.5 C5:1 G4:3 ' + SHCH.repeat(4) },
  { title: 'Тиха ніч', artist: 'Франц Грубер', beat: 0.5, notes: 'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 C4:3' },
  { title: 'Jingle Bells', artist: 'Джеймс Пірпонт', beat: 0.3, notes: 'E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2 E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4' },
];
export async function synth({ notes, beat }) {
  const list = notes.trim().split(/\s+/).map(s => s.split(':')), total = list.reduce((p, [, d]) => p + +d * beat, 0) + 1.5, ctx = new OfflineAudioContext(2, Math.ceil(total * 44100), 44100); let t = 0.05;
  for (const [n, d] of list) { const len = +d * beat, f = hz(n); [[1, 0.2], [2, 0.09], [3, 0.05], [4.2, 0.03], [0.5, 0.12]].forEach(([k, v]) => { const o = ctx.createOscillator(), g = ctx.createGain(), end = t + Math.max(0.7, len * 1.4) / Math.sqrt(k); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0004, end); o.connect(g).connect(ctx.destination); o.start(t); o.stop(end); }); t += len; }
  return ctx.startRendering();
}

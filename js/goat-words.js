export const litres = v => v.toFixed(2).replace('.', ',') + ' л';
export const HEAD = ['Лівою, правою!', 'Дій, дій, козо!', 'Молочні ріки!', 'Ніжніше, вона все пам’ятає!', 'Тримайте ритм!', 'Хто там мекає?', 'Коза любить старанних!', 'Ще крапелиночку!'];
/** Коза мекає: пилка з тремоло, без жодних файлів. */
export function bleat(ac, vol = 0.12, at = 0, pitch = 1) {
  const t = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter(), len = 0.62; o.type = 'sawtooth'; o.frequency.setValueAtTime(390 * pitch, t); o.frequency.linearRampToValueAtTime(430 * pitch, t + 0.12); o.frequency.linearRampToValueAtTime(330 * pitch, t + len);
  f.type = 'bandpass'; f.frequency.value = 1150 * pitch; f.Q.value = 1.1; l.frequency.value = 13; lg.gain.value = vol * 0.55; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + 0.05); a.gain.setValueAtTime(vol, t + len - 0.15); a.gain.linearRampToValueAtTime(0, t + len); l.connect(lg).connect(a.gain); o.connect(f).connect(a).connect(ac.destination); o.start(t); l.start(t); o.stop(t + len); l.stop(t + len - 0.1);
}

// Рекомендований набір. Записи пісень захищені авторським правом, тож у репозиторії їх немає:
// ведучий додає власні файли, вони лишаються в його браузері. Список допомагає побачити, чого бракує,
// і дає файлу гарну назву. third: слова, за якими впізнаємо файл, якщо назва звучить інакше.
export const SONGS = [
  ['Червоний мак', 'Kolibri, Zlata Ko'],
  ['Мужчина', 'Альона Омаргалієва', 'цей мужчина'],
  ['Не п’яна – закохана', 'Альона Омаргалієва', 'не пяна'],
  ['Олег', 'ШУГАР', 'в неї є олег', 'олєг', 'shugar oleg'],
  ['Німесил', 'ШУГАР', 'німе сил', 'нема сил', 'nimesyl'],
  ['Паралельні', 'DOROFEEVA, Dantes', 'paralelni'],
  ['Цей сон', 'Степан Гіга'],
  ['Золото Карпат', 'Степан Гіга'],
  ['Червона рута', 'Софія Ротару'],
  ['Гай, зелений гай', 'Назарій Яремчук', 'зелений гай'],
  ['Яворина', 'Степан Гіга'],
  ['Хартбіт', 'DOROFEEVA', 'heartbeat', 'hartbit'],
  ['Думи', 'Артем Пивоваров, DOROFEEVA', 'dumy'],
  ['Тьотя', 'ШУГАР'],
  ['Гуси', 'Wellboy', 'husy'],
  ['Stefania', 'KALUSH Orchestra', 'стефанія'],
  ['Обійми', 'Океан Ельзи'],
  ['Без бою', 'Океан Ельзи'],
  ['Старі фотографії', 'Скрябін', 'старі фотки'],
  ['Місця щасливих людей', 'Скрябін'],
  ['Весна', 'Воплі Відоплясова'],
  ['Квіти у волоссі', 'Бумбокс'],
  ['Дикі танці', 'Руслана', 'wild dances'],
  ['Вовчиця', 'Олег Винник'],
  ['Королева ночі', 'Оля Полякова'],
  ['Олені', 'ТІК'],
  ['Так просто', 'Ірина Білик'],
].map(([title, artist, ...third]) => ({ title, artist, third }));

const norm = t => ` ${t.toLowerCase().normalize('NFC').replace(/['’ʼ`"«»]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
/** Назва й виконавець із назви файла: «01. ШУГАР - Олег (Official Video) [320].mp3» → Олег, ШУГАР. */
export function nameFromFile(file) {
  let s = file.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ').replace(/[([{][^)\]}]*[)\]}]/g, ' ').replace(/^\s*\d{1,3}\s*[.)-]\s*/, '').replace(/\b(official|video|audio|lyrics?|music|premiere|прем[’'ʼ]?єра|кліп|mp3|hd|4k|320|kbps|\w+\.(com|net|org|ua|me))\b/gi, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–—|]+|[\s\-–—|]+$/g, '');
  const n = norm(s), hit = SONGS.map(k => ({ k, w: Math.max(...[k.title, ...k.third].map(t => n.includes(norm(t)) ? t.length : 0)) })).filter(h => h.w)
    // коротка назва на кшталт «Олег» чи «Весна» має збігтися разом із виконавцем або бути всією назвою
    .filter(h => h.w > 5 || n.trim() === norm(h.k.title).trim() || h.k.artist.split(', ').some(a => n.includes(norm(a))) || h.k.third.some(t => t.length > 5 && n.includes(norm(t)))).sort((a, b) => b.w - a.w)[0];
  if (hit) return { title: hit.k.title, artist: hit.k.artist };
  const p = s.split(/\s+[-–—|]\s+/); return p.length > 1 ? { artist: p[0], title: p.slice(1).join(' – ') } : { title: s || file, artist: '' };
}

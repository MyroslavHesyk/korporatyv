// Рекомендований набір. Записи пісень захищені авторським правом, тож у репозиторії їх немає:
// ведучий додає власні файли, вони лишаються в його браузері. Список допомагає побачити, чого бракує,
// і дає файлу гарну назву. third: слова, за якими впізнаємо файл, якщо назва звучить інакше.
export const SONGS = [
  ['Мужчина', 'Альона Омаргалієва', 'цей мужчина'],
  ['Jingle Bell Rock', 'Bobby Helms'],
  ['Stefania', 'KALUSH Orchestra', 'стефанія'],
  ['Червоний мак', 'Kolibri, Zlata Ko'],
  ['All I Want for Christmas Is You', 'Mariah Carey'],
  ['Дикі танці', 'Руслана', 'wild dances'],
  ['Last Christmas', 'Wham!'],
  ['О, Панно!', 'Артем Пивоваров, The Вуса, Дурнєв, Леви на джипі, Куцевалов', 'о панно'],
  ['Файне місто Тернопіль', 'Брати Гадюкіни', 'файне мiсто тернопiль'],
  ['Квіти в волоссі', 'Бумбокс', 'квiти в волоссi', 'квіти у волоссі'],
  ['Весна', 'Воплі Відоплясова'],
  ['Гай, зелений гай', 'Назарій і Дмитро Яремчуки', 'зелений гай'],
  ['Стожари', 'Назарій і Дмитро Яремчуки'],
  ['Не п’яна – закохана', 'Альона Омаргалієва', 'не пяна'],
  ['Німесил', 'ШУГАР', 'німе сил', 'нема сил', 'nimesyl'],
  ['Обійми', 'Океан Ельзи'],
  ['Паралельні', 'DOROFEEVA, Dantes', 'paralelni'],
  ['Місця щасливих людей', 'Скрябін'],
  ['Старі фотографії', 'Скрябін', 'старі фотки'],
  ['Червона рута', 'Софія Ротару'],
  ['Цей сон', 'Степан Гіга'],
  ['Яворина', 'Степан Гіга'],
  ['Золото Карпат', 'Степан Гіга'],
  ['Вчителька', 'ТіК'],
  ['Олені', 'ТІК'],
  ['Олег', 'ШУГАР', 'в неї є олег', 'олєг', 'shugar oleg'],
  ['Тьотя', 'ШУГАР'],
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

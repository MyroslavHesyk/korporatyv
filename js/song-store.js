// Пісні ведучого живуть у його браузері (IndexedDB) і нікуди не надсилаються.
let db;
const open = () => db ??= new Promise((ok, no) => {
  const r = indexedDB.open('igry-pisni', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('info', { keyPath: 'id' }); r.result.createObjectStore('audio'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); };
});
async function tx(mode, run) { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(['info', 'audio'], mode); let q; t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); q = run(t.objectStore('info'), t.objectStore('audio')); }); }
export const allSongs = async () => (await tx('readonly', i => i.getAll())).sort((a, b) => a.added - b.added);
export const audioOf = id => tx('readonly', (i, a) => a.get(id));
export const putInfo = s => tx('readwrite', i => i.put(s));
export const putSong = (s, blob) => tx('readwrite', (i, a) => { a.put(blob, s.id); return i.put(s); });
export const dropSong = id => tx('readwrite', (i, a) => { a.delete(id); return i.delete(id); });

/* Набір одним файлом, щоб перенести пісні з уривками на інший комп'ютер: [довжина заголовка][заголовок JSON][записи поспіль]. */
const MAGIC = 'PISNI1\n';
export async function pack(list) {
  const blobs = []; for (const s of list) blobs.push(await audioOf(s.id));
  const head = new TextEncoder().encode(JSON.stringify(list.map((s, i) => ({ ...s, size: blobs[i].size, type: blobs[i].type }))));
  return new Blob([MAGIC, new Uint32Array([head.length]), head, ...blobs]);
}
export async function unpack(file) { // null, якщо це не набір
  const m = MAGIC.length; if (await file.slice(0, m).text() !== MAGIC) return null;
  const n = new DataView(await file.slice(m, m + 4).arrayBuffer()).getUint32(0, true); let at = m + 4 + n;
  return JSON.parse(await file.slice(m + 4, at).text()).map(({ size, type, ...s }) => { const blob = file.slice(at, at + size, type); at += size; return [s, blob]; });
}

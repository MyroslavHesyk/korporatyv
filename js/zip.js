// Мінімальний ZIP без стиснення (JPEG уже стиснений).
const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc32 = b => { let c = ~0; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };

export async function makeZip(files) {
  const parts = [], central = []; let offset = 0;
  for (const { name, blob } of files) {
    const data = new Uint8Array(await blob.arrayBuffer()), fn = new TextEncoder().encode(name), crc = crc32(data);
    const common = v => { // поля, спільні для локального й центрального заголовків
      v.setUint16(2, 0x0800, true); v.setUint16(6, 0, true); v.setUint16(8, 0x21, true); // UTF-8, дата 1980-01-01
      v.setUint32(10, crc, true); v.setUint32(14, data.length, true); v.setUint32(18, data.length, true); v.setUint16(22, fn.length, true);
    };
    const local = new Uint8Array(30), l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); common(new DataView(local.buffer, 4));
    const cen = new Uint8Array(46), c = new DataView(cen.buffer);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); common(new DataView(cen.buffer, 6)); c.setUint32(42, offset, true);
    parts.push(local, fn, data); central.push(cen, fn); offset += 30 + fn.length + data.length;
  }
  const size = central.reduce((s, p) => s + p.length, 0), end = new Uint8Array(22), e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}

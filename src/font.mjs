// Minimal TrueType reader: just enough to measure text, so shapes fit their words.
export class Font {
  constructor(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.v = v;
    const tables = {};
    for (let i = 0, n = v.getUint16(4); i < n; i++) {
      const o = 12 + i * 16;
      const tag = String.fromCharCode(...[0, 1, 2, 3].map((k) => v.getUint8(o + k)));
      tables[tag] = v.getUint32(o + 8);
    }
    this.unitsPerEm = v.getUint16(tables.head + 18);
    this.hmtx = tables.hmtx;
    this.nHMetrics = v.getUint16(tables.hhea + 34);
    this.cmap = null;
    for (let i = 0, n = v.getUint16(tables.cmap + 2); i < n; i++) {
      const sub = tables.cmap + v.getUint32(tables.cmap + 4 + i * 8 + 4);
      if (v.getUint16(sub) === 4) this.cmap = sub;
    }
    this.cache = new Map();
  }

  glyph(code) {
    const { v, cmap } = this;
    const segX2 = v.getUint16(cmap + 6);
    for (let i = 0; i < segX2; i += 2) {
      const end = v.getUint16(cmap + 14 + i);
      if (code > end) continue;
      const start = v.getUint16(cmap + 16 + segX2 + i);
      if (code < start) return 0;
      const delta = v.getUint16(cmap + 16 + 2 * segX2 + i);
      const roPos = cmap + 16 + 3 * segX2 + i;
      const ro = v.getUint16(roPos);
      if (ro === 0) return (code + delta) & 0xffff;
      const g = v.getUint16(roPos + ro + 2 * (code - start));
      return g === 0 ? 0 : (g + delta) & 0xffff;
    }
    return 0;
  }

  width(text, size) {
    let total = 0;
    for (const ch of String(text)) {
      let w = this.cache.get(ch);
      if (w === undefined) {
        const g = Math.min(this.glyph(ch.codePointAt(0)), this.nHMetrics - 1);
        w = this.v.getUint16(this.hmtx + g * 4) / this.unitsPerEm;
        this.cache.set(ch, w);
      }
      total += w;
    }
    return total * size;
  }

  wrap(text, size, maxWidth) {
    const lines = [];
    for (const para of String(text).split('\n')) {
      let line = '';
      for (const word of para.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (line && this.width(next, size) > maxWidth) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
    }
    return lines;
  }
}

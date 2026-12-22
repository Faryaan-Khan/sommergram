// A deliberately small Markdown dialect: what a report chapter needs and nothing else.
export function parseBlocks(text) {
  const lines = text.split('\n');
  const out = [];
  let i = 0;
  const special = (l) => /^(#{1,4}\s|\s*([-*]|\d+[.)])\s|>|```|\||\{\{|<!--)/.test(l) || !l.trim();
  while (i < lines.length) {
    const l = lines[i], n = i + 1;
    let m;
    if (!l.trim()) { i++; continue; }
    if (l.startsWith('<!--')) { while (i < lines.length && !lines[i].includes('-->')) i++; i++; continue; }
    if ((m = l.match(/^(#{1,4})\s+(.*?)\s*(\{-\})?\s*$/))) { out.push({ t: 'heading', level: m[1].length, text: m[2], unnumbered: !!m[3], line: n }); i++; continue; }
    if ((m = l.match(/^\{\{(table|diagram|image|pagebreak|references)(?::([^|}]+))?(?:\|([^}]*))?\}\}\s*$/))) {
      out.push({ t: m[1], key: m[2]?.trim(), caption: m[3]?.trim(), line: n }); i++; continue;
    }
    if (l.startsWith('```')) {
      const code = []; i++;
      while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++]);
      i++; out.push({ t: 'code', text: code.join('\n'), line: n }); continue;
    }
    if (l.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++].trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|')));
      const caption = lines[i]?.match(/^Table:\s*(.+)$/)?.[1];
      if (caption) i++;
      out.push({ t: 'mdtable', head: rows[0], rows: rows.slice(1).filter((r) => !r.every((c) => /^:?-+:?$/.test(c))), caption, line: n });
      continue;
    }
    if (l.startsWith('>')) {
      const quote = [];
      while (i < lines.length && lines[i].startsWith('>')) quote.push(lines[i++].replace(/^>\s?/, ''));
      out.push({ t: 'quote', text: quote.join(' '), line: n }); continue;
    }
    if ((m = l.match(/^(\s*)([-*]|\d+[.)])\s+(.*)$/))) {
      const items = [], ordered = /\d/.test(m[2]);
      while (i < lines.length) {
        const k = lines[i].match(/^(\s*)([-*]|\d+[.)])\s+(.*)$/);
        if (k) {
          const level = Math.min(2, Math.floor(k[1].length / 2));
          if (level === 0 && /\d/.test(k[2]) !== ordered) break;
          items.push({ level, text: k[3], ordered: /\d/.test(k[2]) }); i++;
        } else if (lines[i].trim() && /^\s+/.test(lines[i])) items.at(-1).text += ' ' + lines[i++].trim();
        else break;
      }
      out.push({ t: 'list', ordered, items, line: n }); continue;
    }
    const para = [l.trim()]; i++;
    while (i < lines.length && !special(lines[i])) para.push(lines[i++].trim());
    out.push({ t: 'para', text: para.join(' '), line: n });
  }
  return out;
}

// Splits text into runs: **bold**, *italic*, `code`, [@citation], {{ref:...}}, [link](url), [TODO ...].
export function parseInline(text) {
  const re = /\*\*(.+?)\*\*|(?<![\w*])\*([^*\s][^*]*?)\*(?!\w)|`([^`]+)`|\[@([\w:.-]+(?:\s*;\s*@[\w:.-]+)*)\]|\{\{ref:([^}]+)\}\}|\[([^\]]+)\]\((https?:[^)\s]+)\)|(\[TODO[^\]]*\])/g;
  const runs = [];
  let at = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > at) runs.push({ text: text.slice(at, m.index) });
    if (m[1] !== undefined) runs.push(...parseInline(m[1]).map((x) => ({ ...x, bold: true })));
    else if (m[2] !== undefined) runs.push(...parseInline(m[2]).map((x) => ({ ...x, italic: true })));
    else if (m[3] !== undefined) runs.push({ text: m[3], code: true });
    else if (m[4] !== undefined) runs.push({ cite: m[4].split(';').map((k) => k.trim().replace(/^@/, '')) });
    else if (m[5] !== undefined) runs.push({ ref: m[5].trim() });
    else if (m[6] !== undefined) runs.push({ text: m[6], link: m[7] });
    else runs.push({ text: m[8], todo: true });
    at = re.lastIndex;
  }
  if (at < text.length) runs.push({ text: text.slice(at) });
  return runs;
}

export const blockTexts = (b) => {
  if (b.t === 'list') return b.items.map((i) => i.text);
  if (b.t === 'mdtable') return [...b.head, ...b.rows.flat(), b.caption ?? ''];
  return b.text !== undefined && b.t !== 'code' ? [b.text] : [];
};

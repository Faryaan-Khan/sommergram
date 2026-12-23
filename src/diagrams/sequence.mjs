import { runtime } from '../runtime.mjs';
import { flatMessages } from '../model.mjs';
import { esc } from './graphviz.mjs';

const INK = '#1f2933', LINE = '#52606d', FILL = '#eef3f8';
const HALO = 'stroke="white" stroke-width="3" paint-order="stroke"'; // keeps words readable where they cross a line
const SIZE = 10, HEAD_H = 58, MARGIN = 14, MIN_GAP = 104;

export async function sequence(s) {
  const { font } = await runtime();
  // A draft can be drawn before every participant is listed. The checker reports the missing ones.
  const listed = s.participants.length ? s.participants : [...new Set([...flatMessages(s.messages)].flatMap((m) => [m.from, m.to]).filter(Boolean))].map((name) => ({ name }));
  const parts = (listed.length ? listed : [{ name: '[TODO: participants]' }]).map((p) => ({ ...p, lines: font.wrap(p.name, 10.5, 104) }));
  const index = new Map(parts.map((p, i) => [p.name, i]));
  for (const p of parts) p.w = Math.max(58, ...p.lines.map((l) => font.width(l, 10.5))) + 18;

  // Column spacing grows until every label fits between the lifelines it joins.
  const gaps = parts.slice(1).map((p, i) => Math.max(MIN_GAP, (p.w + parts[i].w) / 2 + 16));
  const all = [...flatMessages(s.messages)];
  for (const m of all) {
    const [a, b] = [index.get(m.from), index.get(m.to)].sort((x, y) => x - y);
    if (a === undefined || b === undefined) continue;
    m._lines = font.wrap(m.text, SIZE, a === b ? 130 : Math.max(150, 130 * (b - a)));
    const need = Math.max(...m._lines.map((l) => font.width(l, SIZE))) + (a === b ? 44 : 26);
    if (a === b) { if (a < gaps.length) gaps[a] = Math.max(gaps[a], need + 10); continue; }
    const have = gaps.slice(a, b).reduce((x, y) => x + y, 0);
    if (need > have) for (let i = a; i < b; i++) gaps[i] += (need - have) / (b - a);
  }
  // Guards sit between the first two lifelines, clear of the activation bars.
  const guards = [...allGuards(s.messages)].map((g) => font.width(`[${g}]`, SIZE));
  if (gaps.length && guards.length) gaps[0] = Math.max(gaps[0], Math.max(...guards) + 24);
  const x = [];
  parts.forEach((p, i) => x.push(i === 0 ? MARGIN + 22 + p.w / 2 : x[i - 1] + gaps[i - 1]));
  const lastSelf = all.filter((m) => m.from === m.to && index.get(m.from) === parts.length - 1);
  const extra = Math.max(0, ...lastSelf.map((m) => Math.max(...m._lines.map((l) => font.width(l, SIZE))) + 44 - parts.at(-1).w / 2));
  const width = x.at(-1) + parts.at(-1).w / 2 + extra + MARGIN + 22;

  const body = [], frames = [], active = parts.map(() => []);
  let y = MARGIN + HEAD_H + 14;
  const text = (tx, ty, str, o = '') => `<text x="${r(tx)}" y="${r(ty)}" ${o}>${esc(str)}</text>`;
  const touch = (i, yy) => {
    const last = active[i].at(-1);
    if (last && last.open) last.y2 = yy; else active[i].push({ y1: yy, y2: yy, open: true });
  };

  const walk = (items, depth) => {
    for (const m of items) {
      if (m.fragment) {
        const top = y; y += 22;
        const seps = [];
        (m.branches ?? []).forEach((b, bi) => {
          if (bi) { seps.push(y); y += 6; }
          seps.push({ guard: b.guard, y: y + (bi ? 6 : -8) });
          if (bi) y += 10;
          walk(b.messages ?? [], depth + 1);
        });
        y += 6;
        frames.push({ top, bottom: y, depth, kind: m.fragment, seps });
        y += 12;
        continue;
      }
      const a = index.get(m.from), b = index.get(m.to);
      if (a === undefined || b === undefined) continue;
      y += m._lines.length * 12 + 4;
      const back = m.type === 'return';
      const dash = back ? ' stroke-dasharray="5 3"' : '';
      const mark = m.type === 'async' || back ? 'open' : 'solid';
      if (a === b) {
        touch(a, y);
        m._lines.forEach((l, i) => body.push(text(x[a] + 36, y - (m._lines.length - 1) * 12 + i * 12 + 6, l, HALO)));
        body.push(`<path d="M${r(x[a] + 4)} ${r(y - 2)}h24v14h-23" fill="none" stroke="${LINE}" marker-end="url(#${mark})"/>`);
        y += 16;
        touch(a, y);
      } else {
        touch(a, y); touch(b, y);
        const dir = b > a ? 1 : -1;
        const mid = (x[a] + x[b]) / 2;
        m._lines.forEach((l, i) => body.push(text(mid, y - 5 - (m._lines.length - 1 - i) * 12, l, `text-anchor="middle" ${HALO}`)));
        body.push(`<line x1="${r(x[a] + 4 * dir)}" y1="${r(y)}" x2="${r(x[b] - 5 * dir)}" y2="${r(y)}" stroke="${LINE}"${dash} marker-end="url(#${mark})"/>`);
        if (back) { const last = active[a].at(-1); if (last) last.open = false; }
        y += 10;
      }
    }
  };
  walk(s.messages, 0);
  const bottom = y + 10, height = bottom + MARGIN;

  const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${r(width)}" height="${r(height)}" viewBox="0 0 ${r(width)} ${r(height)}" font-family="Liberation Sans, Arial, sans-serif" font-size="${SIZE}" fill="${INK}">`,
    `<defs><marker id="solid" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 1L10 5L0 9z" fill="${LINE}"/></marker>`,
    `<marker id="open" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M1 1L9 5L1 9" fill="none" stroke="${LINE}" stroke-width="1.5"/></marker></defs>`,
    `<rect width="${r(width)}" height="${r(height)}" fill="white"/>`];
  parts.forEach((p, i) => {
    svg.push(`<line x1="${r(x[i])}" y1="${MARGIN + HEAD_H}" x2="${r(x[i])}" y2="${r(bottom)}" stroke="#9aa5b1" stroke-dasharray="4 3"/>`, head(p, x[i]));
    for (const b of active[i]) svg.push(`<rect x="${r(x[i] - 4)}" y="${r(b.y1 - 4)}" width="8" height="${r(Math.max(12, b.y2 - b.y1 + 8))}" fill="white" stroke="${LINE}"/>`);
  });
  for (const f of frames) {
    const inset = 4 + f.depth * 7, x1 = inset, x2 = width - inset, w = font.width(f.kind, SIZE) + 16;
    svg.push(`<rect x="${x1}" y="${r(f.top)}" width="${r(x2 - x1)}" height="${r(f.bottom - f.top)}" fill="none" stroke="${LINE}"/>`,
      `<path d="M${x1} ${r(f.top)}h${r(w)}v9l-6 6h-${r(w - 6)}z" fill="${FILL}" stroke="${LINE}"/>`, text(x1 + 6, f.top + 11, f.kind, 'font-weight="bold"'));
    for (const sp of f.seps) {
      if (typeof sp === 'number') svg.push(`<line x1="${x1}" y1="${r(sp)}" x2="${r(x2)}" y2="${r(sp)}" stroke="${LINE}" stroke-dasharray="6 4"/>`);
      else if (sp.guard) {
        const g = `[${sp.guard}]`, gx = Math.max(x[0] + 10, x1 + w + 8);
        svg.push(text(gx, sp.y, g, HALO));
      }
    }
  }
  svg.push(...body, '</svg>');
  for (const m of all) delete m._lines;
  return { svg: svg.join(''), width, height };

  function head(p, cx) {
    const names = p.lines.map((l, i) => text(cx, MARGIN + HEAD_H - 5 - (p.lines.length - 1 - i) * 12, l, 'text-anchor="middle" font-size="10.5"')).join('');
    const top = MARGIN + HEAD_H - 14 - p.lines.length * 12;
    const g = (d) => `<g fill="${FILL}" stroke="${INK}" stroke-width="1.2">${d}</g>${names}`;
    if (p.kind === 'actor') return g(`<circle cx="${r(cx)}" cy="${top - 14}" r="5" fill="none"/><path fill="none" d="M${r(cx)} ${top - 9}v10M${r(cx - 8)} ${top - 5}h16M${r(cx)} ${top + 1}l-6 8M${r(cx)} ${top + 1}l6 8"/>`);
    if (p.kind === 'database') return g(`<path d="M${r(cx - 13)} ${top - 12}v16a13 4 0 0 0 26 0v-16"/><ellipse cx="${r(cx)}" cy="${top - 12}" rx="13" ry="4"/>`);
    const h = p.lines.length * 12 + 12;
    return `<rect x="${r(cx - p.w / 2)}" y="${MARGIN + HEAD_H - h}" width="${r(p.w)}" height="${h}" fill="${FILL}" stroke="${LINE}"/>` + p.lines.map((l, i) => text(cx, MARGIN + HEAD_H - h + 15 + i * 12, l, 'text-anchor="middle" font-size="10.5"')).join('');
  }
}

function* allGuards(items) {
  for (const it of items ?? []) for (const b of it.branches ?? []) { if (b.guard) yield b.guard; yield* allGuards(b.messages); }
}

const r = (n) => Math.round(n * 10) / 10;

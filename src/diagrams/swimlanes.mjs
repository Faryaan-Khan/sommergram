// Activity diagrams with swimlanes: one column per lane, one row per step, right-angled flows.
import { runtime } from '../runtime.mjs';
import { esc } from './graphviz.mjs';

const INK = '#1f2933', LINE = '#52606d', FILL = '#eef3f8', NOTE = '#f7f7f4', EDGE = '#9aa5b1';
const SIZE = 10.5, LINE_H = 13, GAP = 24, HEAD = 26, PAD = 10, GUTTER = 22;

export async function swimlanes(a) {
  const { font, bold } = await runtime();
  const lanes = [...new Set(a.nodes.map((n) => n.lane).filter(Boolean))];
  const textW = Math.min(130, Math.max(84, 430 / lanes.length - 2 * GUTTER - 20));
  const byId = new Map(a.nodes.map((n) => [n.id, shape({ ...n, lane: n.lane ?? lanes[0] })]));
  const nodes = order(a, byId);
  const laneW = lanes.map((l) => Math.max(bold.width(l, 11) + 24, ...nodes.filter((n) => n.lane === l).map((n) => n.w + 2 * GUTTER)));
  const left = lanes.map((_, i) => PAD + laneW.slice(0, i).reduce((x, y) => x + y, 0));
  let y = PAD + HEAD + 18;
  for (const [i, n] of nodes.entries()) {
    n.row = i; n.col = lanes.indexOf(n.lane);
    n.x = left[n.col] + laneW[n.col] / 2;
    n.y = y + n.h / 2;
    y += n.h + GAP;
  }
  const width = PAD * 2 + laneW.reduce((p, q) => p + q, 0), bottom = y - GAP + 14, height = bottom + PAD;

  const used = new Map(nodes.map((n) => [n.id, new Set()])), tracks = new Map(), lines = [], labels = [];
  const track = (key) => { const k = tracks.get(key) ?? 0; tracks.set(key, k + 1); return k * 5; };
  const blocked = (n, from, to) => nodes.some((o) => o.col === n.col && o.row > Math.min(from, to) && o.row < Math.max(from, to));
  // Straight flows claim their sides first, so detours route around them.
  const flows = a.flows.map((f) => ({ ...f, A: byId.get(f.from), B: byId.get(f.to) })).filter((f) => f.A && f.B)
    .map((f) => ({ ...f, straight: f.A.col === f.B.col && f.B.row > f.A.row && !blocked(f.A, f.A.row, f.B.row) }))
    .sort((p, q) => q.straight - p.straight);
  for (const { A, B, guard, straight } of flows) {
    const sides = used.get(A.id);
    let pts;
    if (straight) {
      sides.add('bottom');
      pts = [[A.x, A.y + A.h / 2], [B.x, B.y - B.h / 2]];
    } else {
      const facing = B.col > A.col ? 'right' : B.col < A.col ? 'left' : sides.has('right') ? 'left' : 'right';
      const side = !sides.has(facing) ? facing : !sides.has('bottom') ? 'bottom' : facing === 'right' ? 'left' : 'right';
      sides.add(side);
      const edge = side === 'bottom' ? [A.x, A.y + A.h / 2] : [A.x + (side === 'right' ? A.w : -A.w) / 2, A.y];
      const lead = side === 'bottom' ? [[A.x, A.y + A.h / 2 + GAP / 2]] : [];
      const level = lead[0]?.[1] ?? A.y;
      if (B.col !== A.col && B.row > A.row && !blocked(B, A.row, B.row)) pts = [edge, ...lead, [B.x, level], [B.x, B.y - B.h / 2]];
      else {
        // Run down the free strip at the side of the target's lane, then turn into the target.
        const s = B.col === A.col ? (side === 'left' ? -1 : 1) : B.col > A.col ? -1 : 1;
        const gx = B.x + s * (laneW[B.col] / 2 - 8 - track(`${B.col}:${s}`));
        pts = [edge, ...lead, [gx, level], [gx, B.y], [B.x + (s * B.w) / 2, B.y]];
      }
    }
    lines.push(`<polyline points="${pts.map((p) => p.map(r).join(',')).join(' ')}" fill="none" stroke="${LINE}" marker-end="url(#arrow)"/>`);
    if (guard) {
      const t = `[${guard}]`, w = font.width(t, 9.5), [p, q] = pts;
      const [tx, ty] = p[0] === q[0] ? [p[0] + 5, p[1] + 13] : q[0] > p[0] ? [p[0] + 5, p[1] - 5] : [p[0] - 5 - w, p[1] - 5];
      labels.push(`<text x="${r(tx)}" y="${r(ty)}" font-size="9.5" stroke="white" stroke-width="3" paint-order="stroke">${esc(t)}</text>`);
    }
  }

  const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${r(width)}" height="${r(height)}" viewBox="0 0 ${r(width)} ${r(height)}" font-family="Liberation Sans, Arial, sans-serif" font-size="${SIZE}" fill="${INK}">`,
    `<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M1 1L9 5L1 9" fill="none" stroke="${LINE}" stroke-width="1.5"/></marker></defs>`,
    `<rect width="${r(width)}" height="${r(height)}" fill="white"/>`];
  lanes.forEach((l, i) => out.push(
    `<rect x="${r(left[i])}" y="${PAD}" width="${r(laneW[i])}" height="${r(bottom - PAD)}" fill="none" stroke="${EDGE}"/>`,
    `<rect x="${r(left[i])}" y="${PAD}" width="${r(laneW[i])}" height="${HEAD}" fill="#d5e1ed" stroke="${EDGE}"/>`,
    `<text x="${r(left[i] + laneW[i] / 2)}" y="${PAD + 17}" text-anchor="middle" font-weight="bold" font-size="11">${esc(l)}</text>`));
  out.push(...lines, ...nodes.map(draw), ...labels, '</svg>');
  return { svg: out.join(''), width, height };

  function shape(n) {
    if (n.type === 'start' || n.type === 'end') return { ...n, w: 18, h: 18, lines: [] };
    if (n.type === 'fork' || n.type === 'join') return { ...n, w: textW, h: 5, lines: [] };
    if (n.type === 'merge') return { ...n, w: 22, h: 22, lines: [] };
    const decision = n.type === 'decision';
    const l = font.wrap(n.text ?? '', SIZE, decision ? textW * 0.62 : textW), w = Math.max(...l.map((t) => font.width(t, SIZE)));
    return decision ? { ...n, lines: l, w: Math.min(textW + 24, w * 1.35 + 34), h: l.length * LINE_H * 1.5 + 22 } : { ...n, lines: l, w: w + 22, h: l.length * LINE_H + 13 };
  }

  function draw(n) {
    const { x, y: cy, w, h } = n, words = (dy = 0) => n.lines.map((t, i) => `<text x="${r(x)}" y="${r(cy + dy + 3.7 + (i - (n.lines.length - 1) / 2) * LINE_H)}" text-anchor="middle">${esc(t)}</text>`).join('');
    if (n.type === 'start') return `<circle cx="${r(x)}" cy="${r(cy)}" r="8"/>`;
    if (n.type === 'end') return `<circle cx="${r(x)}" cy="${r(cy)}" r="8.5" fill="white" stroke="${INK}"/><circle cx="${r(x)}" cy="${r(cy)}" r="5"/>`;
    if (n.type === 'fork' || n.type === 'join') return `<rect x="${r(x - w / 2)}" y="${r(cy - h / 2)}" width="${r(w)}" height="${h}"/>`;
    if (n.type === 'decision' || n.type === 'merge') return `<path d="M${r(x)} ${r(cy - h / 2)}L${r(x + w / 2)} ${r(cy)}L${r(x)} ${r(cy + h / 2)}L${r(x - w / 2)} ${r(cy)}z" fill="${NOTE}" stroke="${LINE}"/>${words()}`;
    return `<rect x="${r(x - w / 2)}" y="${r(cy - h / 2)}" width="${r(w)}" height="${r(h)}" rx="9" fill="${FILL}" stroke="${LINE}"/>${words()}`;
  }
}

// Reading order: follow each branch to its end before the next, but wait for all branches at a merge.
function order(a, byId) {
  const outs = (id) => a.flows.filter((f) => f.from === id && byId.has(f.to)).map((f) => f.to);
  const back = new Set(), state = new Map();
  const visit = (id) => {
    state.set(id, 1);
    for (const t of outs(id)) { if (state.get(t) === 1) back.add(`${id}>${t}`); else if (!state.has(t)) visit(t); }
    state.set(id, 2);
  };
  const starts = [...a.nodes.filter((n) => n.type === 'start'), ...a.nodes].map((n) => n.id);
  for (const id of starts) if (!state.has(id)) visit(id);
  const waiting = new Map(a.nodes.map((n) => [n.id, a.flows.filter((f) => f.to === n.id && byId.has(f.from) && !back.has(`${f.from}>${f.to}`)).length]));
  const stack = a.nodes.filter((n) => !waiting.get(n.id)).map((n) => n.id).reverse(), done = [];
  while (stack.length) {
    const id = stack.pop();
    done.push(byId.get(id));
    for (const t of outs(id).filter((x) => !back.has(`${id}>${x}`)).reverse()) {
      waiting.set(t, waiting.get(t) - 1);
      if (waiting.get(t) === 0) stack.push(t);
    }
  }
  return done;
}

const r = (n) => Math.round(n * 10) / 10;

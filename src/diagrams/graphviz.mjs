import { runtime } from '../runtime.mjs';

const FONT = 'Arial'; // Graphviz knows Arial's metrics; Liberation Sans, used to draw, shares them.
const INK = '#1f2933', LINE = '#52606d', FILL = '#eef3f8', HEAD = '#d5e1ed', NOTE = '#f7f7f4';

const q = (s) => `"${String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const attrs = (o) => `[${Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${v?.html ? `<${v.html}>` : q(v)}`).join(' ')}]`;

const header = (g = {}, n = {}, e = {}) => [
  'digraph G {',
  `graph ${attrs({ fontname: FONT, fontsize: 11, fontcolor: INK, bgcolor: 'white', pad: 0.1, nodesep: 0.35, ranksep: 0.55, ...g })};`,
  `node ${attrs({ fontname: FONT, fontsize: 10.5, fontcolor: INK, color: LINE, fillcolor: FILL, style: 'filled', penwidth: 1, ...n })};`,
  `edge ${attrs({ fontname: FONT, fontsize: 9.5, fontcolor: INK, color: LINE, arrowsize: 0.75, penwidth: 1, ...e })};`,
];

async function wrapped(text, size, width) {
  const { font } = await runtime();
  return font.wrap(text, size, width).join('\n');
}

// Tries both directions and keeps the one whose text prints larger on an A4 page.
async function renderBest(make, decorate) {
  const [a, b] = [await render(make('TB'), decorate), await render(make('LR'), decorate)];
  const scale = (d) => Math.min(1, 451 / d.width, 620 / d.height);
  return scale(b) > scale(a) * 1.08 ? b : a;
}

async function render(lines, decorate) {
  const { viz } = await runtime();
  const dot = [...lines, '}'].join('\n');
  let svg = viz.renderString(dot, { format: 'svg', engine: 'dot' });
  if (decorate) svg = svg.replace(/<\/g>\s*<\/svg>\s*$/, `${decorate(viz.renderJSON(dot, { engine: 'dot' }))}</g></svg>`);
  return finish(svg);
}

function finish(svg) {
  const m = svg.match(/<svg width="([\d.]+)pt" height="([\d.]+)pt"/);
  return { svg: svg.slice(svg.indexOf('<svg')).replaceAll('font-family="Arial"', 'font-family="Liberation Sans, Arial, sans-serif"'), width: +m[1], height: +m[2] };
}

export async function useCase(model, include) {
  const cases = pick(model.useCases, include);
  const ids = new Set(cases.map((u) => u.id));
  const used = new Set(cases.flatMap((u) => u.actors));
  const actors = model.actors.filter((a) => used.has(a.name));
  const out = header({ rankdir: 'LR', ranksep: 1.1, nodesep: 0.22 }, {}, { arrowhead: 'none' });
  for (const a of actors) {
    out.push(`${q('actor:' + a.name)} ${attrs({ label: await wrapped(a.name, 10.5, 90), shape: 'box', style: 'filled', fillcolor: 'white', color: 'white', labelloc: 'b', height: 0.95, width: 0.9 })};`);
  }
  out.push('subgraph cluster_system {', `label=${q(model.meta.system ?? model.meta.title)}; labelloc=t; style=filled; fillcolor="white"; color=${q(LINE)}; margin=16; fontsize=11.5;`);
  for (const u of cases) out.push(`${q(u.id)} ${attrs({ label: await wrapped(u.name, 10.5, 118), shape: 'ellipse', margin: '0.08,0.05' })};`);
  out.push('}');
  for (const u of cases) {
    for (const name of u.actors) {
      const a = actors.find((x) => x.name === name);
      if (!a) continue;
      const pair = [q('actor:' + name), q(u.id)];
      if (a.kind === 'secondary' || a.kind === 'system') pair.reverse();
      out.push(`${pair.join(' -> ')};`);
    }
    // UML 2.5.1: include points at the included case, extend points at the extended (base) case.
    // The shared or optional case is placed in the column to the right, so these arrows stay inside the boundary.
    const style = { style: 'dashed', fontsize: 9 };
    for (const t of u.includes) if (ids.has(t)) out.push(`${q(u.id)} -> ${q(t)} ${attrs({ ...style, arrowhead: 'vee', label: ' «include» ' })};`);
    for (const t of u.extends) if (ids.has(t)) out.push(`${q(t)} -> ${q(u.id)} ${attrs({ ...style, dir: 'back', arrowtail: 'vee', label: ' «extend» ' })};`);
  }
  return render(out, (json) => {
    return json.objects.filter((o) => o.name.startsWith('actor:')).map((o) => {
      const [x, y] = o.pos.split(',').map(Number);
      const top = -(y + (+o.height * 72) / 2) + 2;
      return `<g fill="none" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"><circle cx="${x}" cy="${top + 7}" r="6"/>`
        + `<path d="M${x} ${top + 13}V${top + 28}M${x - 11} ${top + 18}H${x + 11}M${x} ${top + 28}L${x - 9} ${top + 40}M${x} ${top + 28}L${x + 9} ${top + 40}"/></g>`;
    }).join('');
  });
}

const VIS = { public: '+', private: '-', protected: '#', package: '~' };

const EMPTY = '<TR><TD HEIGHT="8" CELLPADDING="0"></TD></TR>';

export async function classes(model, include) {
  const list = pick(model.classes, include, 'name');
  const names = new Set(list.map((c) => c.name));
  const out = [];
  const row = (s) => `<TR><TD ALIGN="LEFT" BALIGN="LEFT">${s}</TD></TR>`;
  for (const c of list) {
    const stereo = c.stereotype ? `<FONT POINT-SIZE="9">«${esc(c.stereotype)}»</FONT><BR/>` : '';
    const name = c.abstract ? `<I>${esc(c.name)}</I>` : esc(c.name);
    const a = c.attributes.map((x) => `${VIS[x.visibility ?? 'private']} ${esc(x.name)}${x.type ? `: ${esc(x.type)}` : ''}`).join('<BR ALIGN="LEFT"/>');
    const o = c.operations.map((x) => `${VIS[x.visibility ?? 'public']} ${esc(x.name)}(${esc(x.params ?? '')})${x.returns ? `: ${esc(x.returns)}` : ''}`).join('<BR ALIGN="LEFT"/>');
    out.push(`${q(c.name)} [label=<<TABLE BORDER="0" CELLBORDER="1" CELLSPACING="0" CELLPADDING="5" COLOR="${LINE}" BGCOLOR="white"><TR><TD BGCOLOR="${HEAD}">${stereo}<B>${name}</B></TD></TR>${a ? row(a + '<BR ALIGN="LEFT"/>') : EMPTY}${o ? row(o + '<BR ALIGN="LEFT"/>') : EMPTY}</TABLE>>];`);
  }
  for (const r of model.classRelations) {
    if (!names.has(r.from) || !names.has(r.to)) continue;
    const base = { taillabel: r.fromMultiplicity ? ` ${r.fromMultiplicity} ` : undefined, headlabel: r.toMultiplicity ? ` ${r.toMultiplicity} ` : undefined, label: r.label ? ` ${r.label} ` : undefined, labeldistance: 1.7 };
    if (r.type === 'inheritance' || r.type === 'realization') {
      // Drawn parent-first so the parent sits above; the hollow triangle stays on the parent.
      out.push(`${q(r.to)} -> ${q(r.from)} ${attrs({ dir: 'back', arrowtail: 'empty', arrowsize: 1.1, style: r.type === 'realization' ? 'dashed' : undefined })};`);
    } else if (r.type === 'composition' || r.type === 'aggregation') {
      out.push(`${q(r.from)} -> ${q(r.to)} ${attrs({ ...base, dir: 'back', arrowtail: r.type === 'composition' ? 'diamond' : 'odiamond', arrowsize: 1.1 })};`);
    } else if (r.type === 'dependency') {
      out.push(`${q(r.from)} -> ${q(r.to)} ${attrs({ ...base, style: 'dashed', arrowhead: 'vee' })};`);
    } else out.push(`${q(r.from)} -> ${q(r.to)} ${attrs({ ...base, arrowhead: r.navigable ? 'vee' : 'none' })};`);
  }
  return renderBest((rankdir) => [...header({ rankdir, nodesep: 0.4, ranksep: 0.6 }, { shape: 'plain', style: '' }), ...out]);
}

// Each child has one (or zero-or-one) parent; each parent has zero-or-many (or zero-or-one) children.
function crowsFeet(json) {
  const point = (s) => { const [x, y] = s.split(',').map(Number); return [x, -y]; };
  return (json.edges ?? []).map((e) => {
    const pts = e.pos.split(' ').map(point), ends = e.class.split(' ');
    return end(pts[0], pts[1], ends[0]) + end(pts.at(-1), pts.at(-2), ends[1]);
  }).join('');
  function end([x, y], [px, py], kind) {
    const len = Math.hypot(px - x, py - y) || 1, ux = (px - x) / len, uy = (py - y) / len;
    const at = (along, across) => `${(x + ux * along - uy * across).toFixed(1)} ${(y + uy * along + ux * across).toFixed(1)}`;
    const bar = (d) => `M${at(d, -5)}L${at(d, 5)}`;
    const ring = (d) => { const [cx, cy] = at(d, 0).split(' '); return `<circle cx="${cx}" cy="${cy}" r="3.6" fill="white"/>`; };
    const path = { one: bar(5) + bar(9), optional: bar(5), many: `M${at(0, -5.5)}L${at(11, 0)}L${at(0, 5.5)}` }[kind];
    return `<g fill="none" stroke="${LINE}" stroke-width="1.2"><path d="${path}"/>${kind === 'optional' ? ring(12) : kind === 'many' ? ring(14.6) : ''}</g>`;
  }
}

export async function er(model, include) {
  const list = pick(model.tables, include, 'name');
  const names = new Set(list.map((t) => t.name));
  const out = [];
  for (const t of list) {
    const rows = t.columns.map((c, i) => {
      const key = [c.pk && 'PK', c.fk && 'FK'].filter(Boolean).join(', ');
      return `<TR><TD ALIGN="LEFT">${key ? `<B>${key}</B>` : ' '}</TD><TD ALIGN="LEFT">${c.pk ? `<U>${esc(c.name)}</U>` : esc(c.name)}</TD><TD ALIGN="LEFT" PORT="c${i}">${esc(c.type)}</TD></TR>`;
    }).join('');
    out.push(`${q(t.name)} [label=<<TABLE BORDER="0" CELLBORDER="1" CELLSPACING="0" CELLPADDING="4" COLOR="${LINE}" BGCOLOR="white"><TR><TD COLSPAN="3" BGCOLOR="${HEAD}"><B>${esc(t.name)}</B></TD></TR>${rows}</TABLE>>];`);
  }
  for (const t of list) {
    for (const c of t.columns) {
      if (!c.fk) continue;
      const parent = c.fk.split('.')[0];
      if (!names.has(parent)) continue;
      const single = c.unique || (c.pk && t.columns.filter((x) => x.pk).length === 1);
      out.push(`${q(parent)} -> ${q(t.name)} ${attrs({ arrowhead: 'none', class: `${c.null ? 'optional' : 'one'} ${single ? 'optional' : 'many'}`, label: c.relation ? ` ${c.relation} ` : undefined })};`);
    }
  }
  return renderBest((rankdir) => [...header({ rankdir, nodesep: 0.45, ranksep: 0.8 }, { shape: 'plain', style: '', fontsize: 10 }), ...out], crowsFeet);
}

export async function activity(a) {
  const out = header({ nodesep: 0.4, ranksep: 0.38 });
  const node = async (n) => {
    const shape = {
      start: { label: '', shape: 'circle', width: 0.2, height: 0.2, fixedsize: 'true', fillcolor: INK, color: INK },
      end: { label: '', shape: 'doublecircle', width: 0.16, height: 0.16, fixedsize: 'true', fillcolor: INK, color: INK },
      decision: { label: await wrapped(n.text ?? '', 10, 90), shape: 'diamond', margin: '0.02,0.02', fontsize: 10, fillcolor: NOTE },
      merge: { label: '', shape: 'diamond', width: 0.28, height: 0.28, fixedsize: 'true', fillcolor: NOTE },
      fork: { label: '', shape: 'box', width: 1.4, height: 0.06, fixedsize: 'true', fillcolor: INK, color: INK },
      join: { label: '', shape: 'box', width: 1.4, height: 0.06, fixedsize: 'true', fillcolor: INK, color: INK },
    }[n.type] ?? { label: await wrapped(n.text ?? '', 10.5, 130), shape: 'box', style: 'rounded,filled', margin: '0.12,0.07' };
    return `${q(n.id)} ${attrs(shape)};`;
  };
  for (const n of a.nodes) out.push(await node(n));
  for (const f of a.flows) out.push(`${q(f.from)} -> ${q(f.to)} ${attrs({ label: f.guard ? ` [${f.guard}] ` : undefined, arrowhead: 'vee' })};`);
  return render(out);
}

export async function architecture(model) {
  const { components, links } = model.architecture;
  const out = header({ nodesep: 0.45, ranksep: 0.6, compound: 'true' }, {}, { arrowhead: 'vee' });
  const groups = [...new Set(components.map((c) => c.group).filter(Boolean))];
  const node = async (c) => {
    const title = (await wrapped(c.name, 10.5, 140)).split('\n').map(esc).join('<BR/>');
    const tech = c.technology ? `<BR/><FONT POINT-SIZE="9">[${(await wrapped(c.technology, 9, 140)).split('\n').map(esc).join('<BR/>')}]</FONT>` : '';
    const shape = { database: 'cylinder', person: 'box', external: 'box', component: 'box' }[c.kind ?? 'component'] ?? 'box';
    return `${q(c.id)} ${attrs({ label: { html: `<B>${title}</B>${tech}` }, shape, style: c.kind === 'external' ? 'filled,dashed' : 'filled', fillcolor: c.kind === 'external' ? NOTE : FILL, margin: '0.16,0.1' })};`;
  };
  for (const [i, g] of groups.entries()) {
    out.push(`subgraph cluster_${i} {`, `label=${q(g)}; labelloc=t; labeljust=l; color="#9aa5b1"; style="rounded"; margin=14;`);
    for (const c of components.filter((x) => x.group === g)) out.push(await node(c));
    out.push('}');
  }
  for (const c of components.filter((x) => !x.group)) out.push(await node(c));
  for (const l of links) out.push(`${q(l.from)} -> ${q(l.to)} ${attrs({ label: l.label ? ` ${await wrapped(l.label, 9.5, 110)} ` : undefined })};`);
  return render(out);
}

function pick(list, include, key = 'id') {
  return include?.length ? list.filter((x) => include.includes(x[key])) : list;
}

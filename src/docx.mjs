import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  AlignmentType, BorderStyle, Bookmark, Document, ExternalHyperlink, Footer, Header, HeadingLevel, ImageRun, InternalHyperlink, LevelFormat,
  NumberFormat, Packer, PageBreak, PageNumber, PageReference, Tab, Paragraph, ShadingType, SimpleField, Table, TableCell, TableOfContents, TableRow,
  TextRun, VerticalAlign, WidthType, SectionType,
} from 'docx';
import { estimatePageNumbers } from 'docx/layout';
import { drawDiagram } from './diagrams/index.mjs';
import { diagramKeys, requirements } from './model.mjs';
import { parseBlocks, parseInline, blockTexts } from './markdown.mjs';
import { runtime } from './runtime.mjs';

const A4 = { width: 11906, height: 16838 };
const HEADINGS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4];
const cm = (n) => Math.round(n * 567);
const MIN_TEXT_PT = 6.5;

export async function buildDocx(project, { draft = false } = {}) {
  const { model: m, chapters, dir } = project;
  const { toPng } = await runtime();
  const st = { font: 'Times New Roman', size: 12, lineSpacing: 1.5, margins: { top: 2.54, bottom: 2.54, left: 2.54, right: 2.54 }, numberedHeadings: true, justify: false, citations: 'ieee', ...m.style };
  st.margins = { top: 2.54, bottom: 2.54, left: 2.54, right: 2.54, ...m.style.margins };
  const textW = A4.width - cm(st.margins.left) - cm(st.margins.right);
  const textH = A4.height - cm(st.margins.top) - cm(st.margins.bottom);
  const notes = [];
  const parsed = chapters.map((c) => ({ front: /^(\d+-)?front-/.test(c.name), blocks: parseBlocks(c.text) }));

  // First pass: number figures, tables and citations in reading order.
  const label = new Map(), citeNo = new Map();
  let figs = 0, tabs = 0;
  for (const b of parsed.flatMap((c) => c.blocks)) {
    if (b.t === 'diagram' || b.t === 'image') label.set(`${b.t}:${b.key}`, { word: 'Figure', n: ++figs });
    if (b.t === 'table') for (const k of b.key === 'use-cases' ? m.useCases.map((u) => u.id) : [b.key]) label.set(`table:${k}`, { word: 'Table', n: ++tabs });
    if (b.t === 'table' && b.key === 'use-cases' && m.useCases.length) label.set('table:use-cases', label.get(`table:${m.useCases[0].id}`));
    if (b.t === 'mdtable' && b.caption) b.n = ++tabs;
    for (const t of blockTexts(b)) for (const r of parseInline(t)) for (const k of r.cite ?? []) if (!citeNo.has(k)) citeNo.set(k, citeNo.size + 1);
  }
  const source = new Map(m.references.map((r) => [r.key, r]));
  const cite = (keys) => st.citations === 'apa'
    ? `(${keys.map((k) => `${source.get(k)?.short ?? k}, ${source.get(k)?.year ?? 'n.d.'}`).join('; ')})`
    : keys.map((k) => `[${citeNo.get(k)}]`).join(', ');

  const inline = (text, extra = {}) => parseInline(text).map((r) => {
    if (r.cite) return new TextRun({ text: cite(r.cite), ...extra });
    if (r.ref) {
      const l = label.get(r.ref);
      return new InternalHyperlink({ anchor: anchor(r.ref), children: [new TextRun({ text: l ? `${l.word} ${l.n}` : r.ref, ...extra })] });
    }
    const run = new TextRun({ text: r.code ? r.text : curly(r.text), bold: r.bold || extra.bold, italics: r.italic, ...(r.code ? { font: 'Courier New', size: Math.round((extra.size ?? st.size * 2) * 0.88) } : {}), ...(r.todo ? { highlight: 'yellow' } : {}), ...(extra.size && !r.code ? { size: extra.size } : {}), ...(r.link ? { style: 'Hyperlink' } : {}) });
    return r.link ? new ExternalHyperlink({ link: r.link, children: [run] }) : run;
  });
  const anchor = (key) => key.replace(/[^\w]/g, '_').slice(0, 38);
  const para = (text, o = {}) => new Paragraph({ children: inline(text), alignment: st.justify ? AlignmentType.JUSTIFIED : undefined, ...o });
  const captions = [];
  const caption = (word, n, title, keys, above) => {
    captions.push({ word, n, title, id: anchor(keys) });
    const run = [new TextRun(`${word} `), new SimpleField(`SEQ ${word} \\* ARABIC`, String(n))];
    return new Paragraph({ style: 'Caption', keepNext: above, children: [new Bookmark({ id: anchor(keys), children: run }), ...inline(`: ${title}`)] });
  };

  // --- tables ------------------------------------------------------------
  const cellSize = Math.max(17, Math.round(st.size * 2 * 0.8));
  const rule = { style: BorderStyle.SINGLE, size: 4, color: 'A9B4BF' };
  const borders = { top: rule, bottom: rule, left: rule, right: rule };
  const cell = (content, w, o = {}) => new TableCell({
    width: { size: w, type: WidthType.DXA }, borders, verticalAlign: VerticalAlign.TOP, margins: { top: 55, bottom: 55, left: 90, right: 90 },
    shading: o.shade ? { type: ShadingType.CLEAR, fill: o.shade, color: 'auto' } : undefined,
    children: (Array.isArray(content) ? content : [content ?? '']).map((t) => new Paragraph({ style: 'TableText', keepNext: o.keep, children: inline(String(t), { size: cellSize, bold: o.bold }) })),
  });
  const grid = (head, rows, shares) => {
    const total = shares.reduce((a, b) => a + b, 0), w = shares.map((s) => Math.floor((textW * s) / total));
    return new Table({ width: { size: w.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: w, layout: 'fixed', rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: head.map((h, i) => cell(h, w[i], { bold: true, shade: 'D5E1ED', keep: true })) }),
      ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, w[i])) })),
    ] });
  };
  const facts = (pairs) => {
    const w = [Math.floor(textW * 0.23), Math.floor(textW * 0.77)];
    return new Table({ width: { size: w[0] + w[1], type: WidthType.DXA }, columnWidths: w, layout: 'fixed', rows: pairs.filter(([, v]) => v && v.length).map(([k, v], i, all) => new TableRow({ cantSplit: true, children: [cell(k, w[0], { bold: true, shade: 'EEF3F8', keep: i < all.length - 1 }), cell(v, w[1], { keep: i < all.length - 1 })] })) });
  };
  const name = (id) => { const u = m.useCases.find((x) => x.id === id); return u ? `${id} ${u.name}` : id; };
  const useCaseTable = (u) => facts([
    ['ID and name', `**${u.id}** ${u.name}`], ['Actors', u.actors.join(', ')], ['Requirements', u.requirements.join(', ')], ['Trigger', u.trigger],
    ['Preconditions', u.precondition], ['Main scenario', u.main.map((s, i) => `${i + 1}. ${s}`)],
    ['Alternatives', u.alternatives.flatMap((a, i) => { const tag = `${a.at ?? '?'}${String.fromCharCode(97 + u.alternatives.slice(0, i).filter((x) => x.at === a.at).length)}`; return [`${tag}. ${a.when}:`, ...(a.steps ?? []).map((s, j) => `${tag}${j + 1}. ${s}`)]; })],
    ['Postconditions', u.postcondition], ['Includes', u.includes.map(name).join(', ')], ['Extends', u.extends.map(name).join(', ')],
  ]);
  const tableDefs = {
    functional: ['Functional requirements', () => grid(['ID', 'Requirement', 'Priority', 'Source'], m.functional.map((r) => [r.id, [`**${r.title}.** ${r.statement}`, ...(r.acceptance ? [`*Accepted when:* ${r.acceptance}`] : [])], r.priority, r.source ?? '']), [9, 58, 12, 17])],
    'non-functional': ['Non-functional requirements', () => grid(['ID', 'Requirement', 'Measure and target', 'Verified by', 'Priority'], m.nonFunctional.map((r) => [r.id, [`${r.category ? `**${r.category}.** ` : ''}${r.statement}`], [`${r.metric}:`, `**${r.target}**`], r.verification ?? '', r.priority]), [11, 38, 24, 22, 12])],
    stakeholders: ['Stakeholders', () => grid(['Stakeholder', 'Interest in the system'], m.stakeholders.map((s) => [s.name, s.interest]), [28, 72])],
    actors: ['Actors', () => grid(['Actor', 'Type', 'Description'], m.actors.map((a) => [a.name, a.kind ?? 'primary', a.description ?? '']), [22, 15, 63])],
    components: ['Components and the requirements they deliver', () => grid(['Component', 'Technology', 'Responsibility', 'Requirements'], m.architecture.components.map((c) => [c.name, c.technology ?? '', c.responsibility ?? '', c.requirements.join(', ')]), [20, 18, 38, 24])],
    'data-dictionary': ['Data dictionary', () => grid(['Table', 'Column', 'Type', 'Rules', 'Description'], m.tables.flatMap((t) => t.columns.map((c, i) => [i ? '' : `**${t.name}**`, c.name, c.type ?? '', [c.pk && 'Primary key', c.fk && `References ${c.fk}`, c.unique && 'Unique', !c.null && !c.pk && 'Required'].filter(Boolean).join('; '), c.description ?? ''])), [17, 17, 20, 23, 23])],
    tests: ['Test cases', () => grid(['ID', 'Test and steps', 'Expected result', 'Actual result', 'Status'], m.tests.map((t) => [[t.id, `(${t.requirements.join(', ')})`], [`**${t.title}**`, ...t.steps.map((s, i) => `${i + 1}. ${s}`)], t.expected, t.actual ? `${t.actual}${t.date ? ` (${t.date})` : ''}` : 'Not yet run', t.status]), [12, 37, 25, 18, 12])],
    traceability: ['Requirements traceability matrix', () => grid(['Requirement', 'Use cases', 'Components', 'Tests', 'Test status'], requirements(m).map((r) => {
      const tests = m.tests.filter((t) => t.requirements.includes(r.id));
      return [r.id, m.useCases.filter((u) => u.requirements.includes(r.id)).map((u) => u.id).join(', ') || '–', m.architecture.components.filter((c) => c.requirements.includes(r.id)).map((c) => c.name).join(', ') || '–', tests.map((t) => t.id).join(', ') || '–', summary(tests)];
    }), [16, 18, 32, 18, 16])],
    glossary: ['Glossary', () => grid(['Term', 'Meaning'], m.glossary.map((g) => [g.term, g.definition]), [25, 75])],
  };

  // --- figures -----------------------------------------------------------
  const picture = (data, type, w, h, title, key) => {
    const maxW = textW / 20, full = textH / 20 - 60;
    let k = Math.min(1, maxW / w, full / h);
    // A slightly smaller figure can share its page with the text that introduces it.
    const shared = (full * 0.8) / h;
    if (shared < k && shared >= 0.68) k = shared;
    return { k, blocks: [
      new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 160, after: 60, line: 240, lineRule: 'auto' }, children: [new ImageRun({ type, data, transformation: { width: (w * k * 96) / 72, height: (h * k * 96) / 72 }, altText: { name: key, title, description: title } })] }),
      caption('Figure', label.get(key).n, title, key, false),
    ] };
  };

  let listNo = 0;
  const listConfigs = [];
  const missing = (b) => [new Paragraph({ children: [new TextRun({ text: `[TODO: ${b.t} "${b.key}" is not available yet]`, highlight: 'yellow' })] })];
  const drawable = diagramKeys(m);
  const render = async (b) => {
    // Only a draft gets this far with something missing.
    if (b.t === 'diagram' && !drawable.has(b.key)) return missing(b);
    if (b.t === 'table' && !tableDefs[b.key] && b.key !== 'use-cases' && !m.useCases.some((u) => u.id === b.key)) return missing(b);
    if (b.t === 'image' && !existsSync(join(dir, b.key))) return missing(b);
    switch (b.t) {
      case 'heading': {
        const lvl = b.level - 1, numbered = st.numberedHeadings && !b.unnumbered;
        return [new Paragraph({ heading: HEADINGS[lvl], pageBreakBefore: lvl === 0, keepNext: true, numbering: numbered ? { reference: 'headings', level: lvl } : undefined, children: inline(b.text) })];
      }
      case 'para': return [para(b.text)];
      case 'quote': return [para(b.text, { indent: { left: 720, right: 720 } })];
      case 'pagebreak': return [new Paragraph({ children: [new PageBreak()] })];
      case 'code': return b.text.split('\n').map((l, i, a) => new Paragraph({ style: 'Code', keepNext: i < a.length - 1 && a.length < 30, children: [new TextRun(l || ' ')] }));
      case 'list': {
        const reference = `list${++listNo}`;
        listConfigs.push({ reference, levels: [0, 1, 2].map((level) => ({ level, format: b.items.find((i) => i.level === level)?.ordered ? LevelFormat.DECIMAL : LevelFormat.BULLET, text: b.items.find((i) => i.level === level)?.ordered ? `%${level + 1}.` : ['•', '–', '•'][level], alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567 * (level + 1), hanging: 340 } } } })) });
        return b.items.map((i) => new Paragraph({ children: inline(i.text), numbering: { reference, level: i.level }, spacing: { after: 60 } }));
      }
      case 'mdtable': return [...(b.caption ? [caption('Table', b.n, b.caption, `mdtable:${b.n}`, true)] : []), grid(b.head, b.rows, columnShares(b)), gap()];
      case 'table': {
        if (b.key === 'use-cases' || m.useCases.some((u) => u.id === b.key)) {
          return m.useCases.filter((u) => b.key === 'use-cases' || u.id === b.key).flatMap((u) => [caption('Table', label.get(`table:${u.id}`).n, `Use case ${u.id}, ${u.name}`, `table:${u.id}`, true), useCaseTable(u), gap()]);
        }
        const [title, make] = tableDefs[b.key];
        return [caption('Table', label.get(`table:${b.key}`).n, b.caption || title, `table:${b.key}`, true), make(), gap()];
      }
      case 'diagram': {
        const d = await drawDiagram(m, b.key);
        const { k, blocks } = picture(toPng(d.svg, Math.min(3200, d.width * 3.2)), 'png', d.width, d.height, b.caption || d.title, `diagram:${b.key}`);
        const pt = 10 * k;
        if (pt < MIN_TEXT_PT) notes.push(`${b.key}: its text prints at about ${pt.toFixed(1)} pt, which is hard to read. Split it into smaller views.`);
        return blocks;
      }
      case 'image': {
        const data = readFileSync(join(dir, b.key)), s = imageSize(data);
        return picture(data, s.type, (s.width * 72) / 96, (s.height * 72) / 96, b.caption || b.key, `image:${b.key}`).blocks;
      }
      case 'references': {
        const list = st.citations === 'apa' ? [...m.references].sort((x, y) => x.short.localeCompare(y.short)) : [...m.references].sort((x, y) => (citeNo.get(x.key) ?? 1e9) - (citeNo.get(y.key) ?? 1e9));
        return list.map((r, i) => new Paragraph({ children: st.citations === 'apa' ? inline(r.text) : [new TextRun(`[${citeNo.get(r.key) ?? i + 1}]\t`), ...inline(r.text)], indent: { left: 567, hanging: 567 }, tabStops: [{ type: 'left', position: 567 }], spacing: { after: 100, line: 276, lineRule: 'auto' } }));
      }
    }
    throw new Error(`Cannot render a ${b.t} block.`);
  };
  const gap = () => new Paragraph({ children: [], spacing: { after: 120, line: 240, lineRule: 'auto' } });

  const front = [], body = [];
  for (const c of parsed) {
    for (const [i, b] of c.blocks.entries()) {
      if (c.front && b.t === 'heading' && b.level === 1) front.push(new Paragraph({ style: 'FrontHeading', pageBreakBefore: front.length > 0, children: inline(b.text) }));
      else (c.front ? front : body).push(...await render(b, i));
    }
  }
  // Filled in here, so the lists are complete before Word ever updates them.
  const captionList = (word) => new TableOfContents(`${word}s`, {
    hyperlink: true, captionLabelIncludingNumbers: word,
    contentChildren: captions.filter((c) => c.word === word).map((c) => new Paragraph({
      style: 'TableofFigures', tabStops: [{ type: 'right', position: textW, leader: 'dot' }],
      children: [new InternalHyperlink({ anchor: c.id, children: [new TextRun(`${word} ${c.n}: ${plainText(c.title)}`), new TextRun({ children: [new Tab()] }), new PageReference(c.id)] })],
    })),
  });
  const tocTitle = (t, brk) => new Paragraph({ style: 'FrontHeading', pageBreakBefore: brk, spacing: { before: brk ? 0 : 240, after: 0 }, children: [new TextRun(t)] });
  front.push(tocTitle('Table of contents', front.length > 0), new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-3' }));
  if (figs) front.push(tocTitle('List of figures', true), captionList('Figure'));
  if (tabs) front.push(tocTitle('List of tables', figs === 0), captionList('Table'));

  const page = (extra = {}) => ({ size: A4, margin: { top: cm(st.margins.top), bottom: cm(st.margins.bottom), left: cm(st.margins.left), right: cm(st.margins.right) }, ...extra });
  const small = (children, alignment = AlignmentType.CENTER) => new Paragraph({ alignment, spacing: { line: 240, lineRule: 'auto', after: 0 }, children });
  const footer = () => new Footer({ children: [small([new TextRun({ children: [PageNumber.CURRENT], size: 18 })])] });
  const header = () => new Header({ children: [small([new TextRun({ text: `${draft ? 'DRAFT – ' : ''}${m.meta.title}`, size: 18, color: '52606D' })], AlignmentType.RIGHT)] });
  const none = { headers: { default: new Header({ children: [new Paragraph('')] }) }, footers: { default: new Footer({ children: [new Paragraph('')] }) } };

  const base = { font: st.font, size: st.size * 2 };
  const h = (size, before, after) => ({ run: { font: st.font, size, bold: true, color: '000000' }, paragraph: { spacing: { before, after, line: 264, lineRule: 'auto' }, keepNext: true } });
  const doc = new Document({
    title: m.meta.title, creator: (m.meta.authors ?? []).map((a) => a.name).join(', '), description: m.meta.subtitle, pageNumbers: estimatePageNumbers,
    styles: {
      default: {
        document: { run: base, paragraph: { spacing: { line: Math.round(240 * st.lineSpacing), lineRule: 'auto', after: 140 } } },
        heading1: h(st.size * 2 + 8, 0, 240), heading2: h(st.size * 2 + 4, 300, 120), heading3: h(st.size * 2, 220, 100), heading4: { ...h(st.size * 2, 180, 80), run: { font: st.font, size: st.size * 2, bold: true, italics: true, color: '000000' } },
      },
      paragraphStyles: [
        { id: 'FrontHeading', name: 'Front Heading', basedOn: 'Normal', next: 'Normal', run: { size: st.size * 2 + 8, bold: true }, paragraph: { spacing: { after: 240, line: 264, lineRule: 'auto' }, keepNext: true } },
        { id: 'Caption', name: 'caption', basedOn: 'Normal', next: 'Normal', run: { size: st.size * 2 - 4, bold: true, color: '000000' }, paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 100, after: 140, line: 252, lineRule: 'auto' } } },
        { id: 'TableText', name: 'Table Text', basedOn: 'Normal', run: { size: cellSize }, paragraph: { spacing: { before: 0, after: 20, line: 245, lineRule: 'auto' }, alignment: AlignmentType.LEFT } },
        { id: 'Code', name: 'Code', basedOn: 'Normal', run: { font: 'Courier New', size: 18 }, paragraph: { spacing: { after: 0, line: 240, lineRule: 'auto' }, shading: { type: ShadingType.CLEAR, fill: 'F4F6F8', color: 'auto' } } },
        ...[1, 2, 3].map((n) => ({ id: `TOC${n}`, name: `toc ${n}`, basedOn: 'Normal', next: 'Normal', run: n === 1 ? { bold: true } : {}, paragraph: { spacing: { after: 40, line: 276, lineRule: 'auto', before: n === 1 ? 80 : 0 }, indent: { left: 280 * (n - 1) } } })),
        { id: 'TableofFigures', name: 'table of figures', basedOn: 'Normal', next: 'Normal', paragraph: { spacing: { after: 40, line: 276, lineRule: 'auto' } } },
      ],
    },
    numbering: { config: [
      { reference: 'headings', levels: [0, 1, 2, 3].map((level) => ({ level, format: LevelFormat.DECIMAL, text: Array.from({ length: level + 1 }, (_, i) => `%${i + 1}`).join('.'), alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: [567, 680, 794, 907][level], hanging: [567, 680, 794, 907][level] } } } })) },
      ...listConfigs,
    ] },
    sections: [
      { properties: { page: page() }, ...none, children: cover(m, st, draft) },
      { properties: { type: SectionType.NEXT_PAGE, page: page({ pageNumbers: { start: 1, formatType: NumberFormat.LOWER_ROMAN } }) }, headers: { default: new Header({ children: [new Paragraph('')] }) }, footers: { default: footer() }, children: front },
      { properties: { type: SectionType.NEXT_PAGE, page: page({ pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } }) }, headers: { default: header() }, footers: { default: footer() }, children: body },
    ],
  });
  return { buffer: await Packer.toBuffer(doc), figures: figs, tables: tabs, notes };
}

function cover(m, st, draft) {
  const line = (text, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: o.after ?? 100, before: o.before ?? 0, line: 288, lineRule: 'auto' }, children: [new TextRun({ text, size: (o.size ?? st.size) * 2, bold: o.bold, ...(/\[TODO\b/.test(text) ? { highlight: 'yellow' } : {}) })] });
  const x = m.meta, out = [new Paragraph({ spacing: { before: 1500, after: 0 }, children: [] })];
  if (draft) out.push(line('DRAFT – NOT READY TO SUBMIT', { bold: true, after: 400 }));
  if (x.institution) out.push(line(x.institution, { size: st.size + 3, bold: true }));
  if (x.department) out.push(line(x.department, { after: 1200 }));
  out.push(line(x.title ?? 'Untitled', { size: st.size + 12, bold: true, before: 800, after: 160 }));
  if (x.subtitle) out.push(line(x.subtitle, { size: st.size + 2, after: 900 }));
  for (const a of x.authors ?? []) out.push(line(a.id ? `${a.name} (${a.id})` : a.name));
  if (x.degree) out.push(line(x.degree, { before: 500 }));
  if (x.module) out.push(line(x.module));
  if (x.supervisor) out.push(line(`Supervisor: ${x.supervisor}`, { before: 500 }));
  if (x.date) out.push(line(x.date, { before: 200 }));
  return out;
}

function summary(tests) {
  if (!tests.length) return 'No test';
  if (tests.some((t) => t.status === 'Fail')) return 'Fail';
  if (tests.some((t) => t.status === 'Blocked')) return 'Blocked';
  const done = tests.filter((t) => t.status === 'Pass').length;
  return done === tests.length ? 'Pass' : done ? `${done} of ${tests.length} passed` : 'Planned';
}

// Typographic quotes. Runs are split at formatting, so a quote at the start of a run opens.
const curly = (t) => t.replace(/(^|[\s([{–—])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s([{–—“])'/g, '$1‘').replace(/'/g, '’');
const plainText = (t) => parseInline(t).map((r) => r.text ?? '').join('');

function columnShares(b) {
  return b.head.map((h, i) => Math.min(60, Math.max(10, h.length + 2, ...b.rows.map((r) => Math.sqrt((r[i] ?? '').length) * 4))));
}

export function imageSize(b) {
  if (b.readUInt32BE(0) === 0x89504e47) return { type: 'png', width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.readUInt16BE(0) === 0xffd8) {
    for (let i = 2; i < b.length - 9;) {
      const mark = b[i + 1];
      if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return { type: 'jpg', height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  throw new Error('An image is not a readable PNG or JPEG file.');
}

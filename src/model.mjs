import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gaps, shape } from './shape.mjs';

const LISTS = ['glossary', 'stakeholders', 'actors', 'useCases', 'classes', 'classRelations', 'tables',
  'activities', 'sequences', 'tests', 'references', 'views'];

export class ModelError extends Error {}

export function loadProject(dir) {
  const file = join(dir, 'model.json');
  if (!existsSync(file)) throw new ModelError(`No model.json in ${dir}. Run "init ${dir}" first.`);
  let raw;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    throw new ModelError(`model.json is not valid JSON: ${e.message}`);
  }
  const chapterDir = join(dir, 'chapters');
  const chapters = existsSync(chapterDir)
    ? readdirSync(chapterDir).filter((f) => f.endsWith('.md')).sort()
      .map((name) => ({ name, text: readFileSync(join(chapterDir, name), 'utf8').replace(/\r\n/g, '\n') }))
    : [];
  return { dir, model: normalise(raw), chapters };
}

export function normalise(input) {
  const { model: raw, wrong } = shape(input);
  if (wrong.length) throw new ModelError(`model.json has ${wrong.length === 1 ? 'a value' : `${wrong.length} values`} of the wrong kind:\n${wrong.slice(0, 20).map((w) => `  ${w}`).join('\n')}${wrong.length > 20 ? '\n  ...' : ''}`);
  const m = { ...raw, meta: raw.meta ?? {}, style: raw.style ?? {} };
  for (const k of LISTS) m[k] = asList(raw, k);
  m.functional = asList(raw.requirements ?? {}, 'functional');
  m.nonFunctional = asList(raw.requirements ?? {}, 'nonFunctional');
  const arch = raw.architecture ?? {};
  m.architecture = { ...arch, components: asList(arch, 'components'), links: asList(arch, 'links') };
  for (const u of m.useCases) for (const k of ['actors', 'requirements', 'main', 'alternatives', 'includes', 'extends']) u[k] = asList(u, k);
  for (const c of m.classes) { c.attributes = asList(c, 'attributes'); c.operations = asList(c, 'operations'); }
  for (const t of m.tables) t.columns = asList(t, 'columns');
  for (const a of m.activities) { a.nodes = asList(a, 'nodes'); a.flows = asList(a, 'flows'); }
  for (const s of m.sequences) { s.participants = asList(s, 'participants'); s.messages = asList(s, 'messages'); }
  for (const c of m.architecture.components) c.requirements = asList(c, 'requirements');
  for (const t of m.tests) { t.requirements = asList(t, 'requirements'); t.steps = asList(t, 'steps'); t.status ??= 'Planned'; }
  for (const v of m.views) v.include = asList(v, 'include');
  return m;
}

function asList(obj, key) {
  const v = obj[key];
  if (v === undefined || v === null) return [];
  return v;
}

// Puts a visible [TODO] where required text is missing. Only drafts and single diagrams need it,
// because the checker stops a final build that has gaps.
export function markGaps(m) {
  for (const g of gaps(m)) g.fill();
  return m;
}

// Every message in a sequence, including those nested in alt/opt/loop fragments.
export function* flatMessages(items) {
  for (const it of items ?? []) {
    if (it.fragment) for (const b of it.branches ?? []) yield* flatMessages(b.messages);
    else yield it;
  }
}

export const requirements = (m) => [...m.functional, ...m.nonFunctional];

// The diagrams a model can produce, by the key used in {{diagram:key}}.
export function diagramKeys(m) {
  const d = new Map();
  if (m.useCases.length) d.set('use-case', { kind: 'use-case', title: 'Use case diagram' });
  if (m.classes.length) d.set('class', { kind: 'class', title: 'Class diagram' });
  if (m.tables.length) d.set('er', { kind: 'er', title: 'Entity-relationship diagram' });
  if (m.architecture.components.length) d.set('architecture', { kind: 'architecture', title: m.architecture.title ?? 'System architecture' });
  for (const v of m.views) d.set(v.id, { kind: v.kind, title: v.title, include: v.include });
  for (const a of m.activities) d.set(a.id, { kind: 'activity', title: a.title, item: a });
  for (const s of m.sequences) d.set(s.id, { kind: 'sequence', title: s.title, item: s });
  return d;
}

export const TABLE_KEYS = ['functional', 'non-functional', 'stakeholders', 'actors', 'use-cases', 'data-dictionary',
  'tests', 'traceability', 'glossary', 'components'];

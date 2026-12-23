// Finds places where the requirements, diagrams, tests and prose disagree.
// Errors block the final build. Warnings are for the author to judge.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { diagramKeys, flatMessages, requirements, TABLE_KEYS } from './model.mjs';
import { gaps } from './shape.mjs';
import { countClaims, NUMBER } from './counts.mjs';
import { blockTexts, parseBlocks, parseInline } from './markdown.mjs';

const VAGUE = ['user-friendly', 'user friendly', 'easy to use', 'easily', 'intuitive', 'fast', 'quick', 'quickly', 'efficient', 'efficiently',
  'robust', 'flexible', 'seamless', 'seamlessly', 'modern', 'state-of-the-art', 'adequate', 'appropriate', 'as needed', 'if possible', 'as possible',
  'etc', 'and so on', 'several', 'various', 'reasonable', 'minimal', 'high performance', 'highly', 'optimal', 'simple', 'good', 'better', 'best'];
const VAGUE_RE = new RegExp(`(?<![\\w-])(${VAGUE.map((w) => w.replace(/[-]/g, '\\-')).join('|')})(?![\\w-])`, 'i');
// A target needs a number, or an absolute such as "all pages" that no vague word undoes.
const ABSOLUTE = /\b(?:zero|none|no|never|all|every|each|always|both)\b/i;
const measurable = (t) => /\d/.test(t) || new RegExp(`\\b(?:${NUMBER})\\b`, 'i').test(t) || (ABSOLUTE.test(t) && !VAGUE_RE.test(t));
const ID = { functional: /^FR-\d{2,}$/, nonFunctional: /^NFR-\d{2,}$/, useCases: /^UC-\d{2,}$/, activities: /^AD-\d{2,}$/, sequences: /^SD-\d{2,}$/, tests: /^TC-\d{2,}$/, views: /^VW-\d{2,}$/ };
const PRIORITY = ['Must', 'Should', 'Could', "Won't"];
const STATUS = ['Planned', 'Pass', 'Fail', 'Blocked'];
const RELATIONS = ['association', 'aggregation', 'composition', 'inheritance', 'realization', 'dependency'];

// Every text in the model, with the ID or name of the entry that holds it.
function* modelTexts(value, path = '') {
  if (typeof value === 'string') yield [path, value];
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) {
    if (!path && k === 'requirements') continue; // the two lists inside it are also m.functional and m.nonFunctional
    const called = [v?.id, v?.name, v?.term].find((x) => x && !/\[TODO\b/.test(x));
    const name = Array.isArray(value) ? called ?? `${path}[${k}]` : path ? `${path}.${k}` : k;
    yield* modelTexts(v, String(name));
  }
}

export function check({ dir, model: m, chapters }) {
  const found = [];
  const error = (code, where, message, fix) => found.push({ severity: 'error', code, where, message, fix });
  const warn = (code, where, message, fix) => found.push({ severity: 'warning', code, where, message, fix });

  // --- identity -----------------------------------------------------------
  if (!m.meta.title) error('META', 'meta', 'The report has no title.', 'Set meta.title.');
  if (!m.meta.authors?.length) error('META', 'meta', 'The report has no author.', 'Set meta.authors.');
  for (const k of ['institution', 'supervisor', 'date']) if (!m.meta[k]) warn('META', 'meta', `The cover has no ${k}.`, `Set meta.${k}, or ignore this if your template does not need it.`);

  for (const g of gaps(m)) if (!g.reported) error('MISSING', g.where, `"${g.at}" is empty.`, 'Fill it in, because the report prints it.');

  const ids = new Map();
  for (const [list, re] of Object.entries(ID)) {
    for (const x of m[list]) {
      if (!x.id || !re.test(x.id)) error('ID', x.id ?? list, `"${x.id ?? 'missing'}" is not a valid ID here.`, `Use the pattern ${re.source.replace(/[\^$\\]/g, '').replace('d{2,}', '01')}.`);
      else if (ids.has(x.id)) error('ID', x.id, 'This ID is used twice.', 'Give each item its own ID.');
      ids.set(x.id, x);
    }
  }
  for (const [list, key] of [['actors', 'name'], ['classes', 'name'], ['tables', 'name']]) {
    const seen = new Set();
    for (const x of m[list]) {
      if (!x[key]) error('NAME', list, `An entry in ${list} has no name.`, 'Name it.');
      if (seen.has(x[key])) error('NAME', x[key], `"${x[key]}" appears twice in ${list}.`, 'Merge or rename them.');
      seen.add(x[key]);
    }
  }
  const reqs = requirements(m), reqIds = new Set(reqs.map((r) => r.id));
  const actorNames = new Set(m.actors.map((a) => a.name));
  const classByName = new Map(m.classes.map((c) => [c.name, c]));
  const known = (where, list, set, what) => { for (const x of list) if (!set.has(x)) error('LINK', where, `Refers to ${what} "${x}", which does not exist.`, `Add it, or correct the reference.`); };

  // --- requirements ------------------------------------------------------
  if (!m.functional.length) error('REQ', 'requirements', 'There are no functional requirements.', 'Add at least one.');
  if (!m.nonFunctional.length) error('REQ', 'requirements', 'There are no non-functional requirements.', 'Add at least one.');
  for (const r of reqs) {
    const s = r.statement ?? '';
    if (!s) { error('REQ', r.id, 'Has no statement.', 'Write one "The system shall ..." sentence.'); continue; }
    const shalls = (s.match(/\bshall\b/gi) ?? []).length;
    if (!shalls) warn('REQ-FORM', r.id, 'Does not use "shall".', 'Write it as "The system shall ...", so it reads as a requirement.');
    if (shalls > 1) warn('REQ-FORM', r.id, 'Contains more than one "shall".', 'Split it, so each requirement can pass or fail on its own.');
    const v = s.match(VAGUE_RE);
    if (v) warn('REQ-VAGUE', r.id, `"${v[1]}" cannot be tested.`, 'Replace it with something a tester could observe or measure.');
    if (!PRIORITY.includes(r.priority)) warn('REQ-PRIORITY', r.id, 'Has no MoSCoW priority.', `Use one of ${PRIORITY.join(', ')}.`);
  }
  for (const r of m.nonFunctional) {
    if (!r.category) warn('NFR', r.id, 'Has no quality category.', 'Name one, such as Performance efficiency or Security.');
    if (!r.metric || !r.target) error('NFR-METRIC', r.id, 'Has no measurable target.', 'Give a metric (what is measured) and a target (the value that passes).');
    else if (!measurable(r.target)) warn('NFR-METRIC', r.id, `The target "${r.target}" has no value to compare against.`, 'State a number or an absolute, such as "all pages".');
    if (!r.verification) warn('NFR', r.id, 'Does not say how it will be verified.', 'Name the test, inspection or analysis.');
  }

  // --- traceability ------------------------------------------------------
  const inUseCase = new Set(m.useCases.flatMap((u) => u.requirements));
  const inTest = new Set(m.tests.flatMap((t) => t.requirements));
  const inComponent = new Set(m.architecture.components.flatMap((c) => c.requirements));
  for (const r of m.functional) if (r.priority !== "Won't" && m.useCases.length && !inUseCase.has(r.id)) error('TRACE-UC', r.id, 'No use case covers it.', 'Add it to a use case, or remove it if nobody needs it.');
  for (const r of reqs) {
    if (r.priority === "Won't") continue;
    if (!inTest.has(r.id)) error('TRACE-TEST', r.id, 'No test covers it.', 'Add a test case that would show whether it is met.');
    if (m.architecture.components.length && !inComponent.has(r.id)) warn('TRACE-DESIGN', r.id, 'No architecture component is responsible for it.', 'List it under the component that delivers it.');
  }
  for (const c of m.architecture.components) known(c.name ?? c.id, c.requirements, reqIds, 'requirement');

  // --- use cases ---------------------------------------------------------
  const ucIds = new Set(m.useCases.map((u) => u.id));
  for (const u of m.useCases) {
    known(u.id, u.requirements, reqIds, 'requirement');
    known(u.id, u.actors, actorNames, 'actor');
    known(u.id, [...u.includes, ...u.extends], ucIds, 'use case');
    const included = m.useCases.some((x) => x.includes.includes(u.id));
    if (!u.actors.length && !included && !u.extends.length) error('UC-ACTOR', u.id, 'No actor takes part in it.', 'Name the actor who starts it.');
    if (!u.requirements.length) warn('TRACE-UC', u.id, 'It does not satisfy any requirement.', 'Link the requirement, or question whether the use case is needed.');
    if (u.main.length < 2) error('UC-STEPS', u.id, 'The main scenario has fewer than two steps.', 'Write the steps as alternating actor and system actions.');
    for (const a of u.alternatives) if (!(a.at >= 1 && a.at <= u.main.length)) error('UC-ALT', u.id, `An alternative branches from step ${a.at}, but the main scenario has ${u.main.length} steps.`, 'Correct the step number.');
    if (!u.alternatives.length) warn('UC-ALT', u.id, 'It has no alternative or failure path.', 'Say what happens when a step goes wrong.');
  }
  const usedActors = new Set(m.useCases.flatMap((u) => u.actors));
  if (m.useCases.length) for (const a of m.actors) if (!usedActors.has(a.name)) warn('UC-ACTOR', a.name, 'This actor takes part in no use case.', 'Connect it to a use case, or remove it.');

  // --- classes and tables ------------------------------------------------
  for (const r of m.classRelations) {
    known(`${r.from} to ${r.to}`, [r.from, r.to], classByName, 'class');
    if (!RELATIONS.includes(r.type)) error('CLASS', `${r.from} to ${r.to}`, `"${r.type}" is not a relationship type.`, `Use one of ${RELATIONS.join(', ')}.`);
    if (['association', 'aggregation', 'composition'].includes(r.type) && !(r.fromMultiplicity && r.toMultiplicity)) warn('CLASS', `${r.from} to ${r.to}`, 'Multiplicity is missing at one or both ends.', 'Add values such as 1, 0..1 or 0..*.');
  }
  const linked = new Set(m.classRelations.flatMap((r) => [r.from, r.to]));
  if (m.classes.length > 1) for (const c of m.classes) if (!linked.has(c.name)) warn('CLASS', c.name, 'This class is connected to nothing.', 'Add its relationship, or leave it out of the diagram.');
  const tableByName = new Map(m.tables.map((t) => [t.name, t]));
  for (const t of m.tables) {
    if (!t.columns.some((c) => c.pk)) error('ER-KEY', t.name, 'The table has no primary key.', 'Mark the key column with "pk": true.');
    for (const c of t.columns) {
      if (!c.type) warn('ER-TYPE', `${t.name}.${c.name}`, 'The column has no type.', 'Add one.');
      if (!c.fk) continue;
      const [pt, pc] = c.fk.split('.');
      const target = tableByName.get(pt)?.columns.find((x) => x.name === pc);
      if (!target) error('ER-FK', `${t.name}.${c.name}`, `The foreign key points to "${c.fk}", which does not exist.`, 'Correct it, in the form Table.column.');
      else if (target.type && c.type && target.type !== c.type) error('ER-FK', `${t.name}.${c.name}`, `Its type (${c.type}) differs from ${c.fk} (${target.type}).`, 'Make the two types match.');
    }
  }
  if (m.tables.length) {
    for (const c of m.classes) if (c.table && !tableByName.has(c.table)) error('CLASS-TABLE', c.name, `It is stored in table "${c.table}", which does not exist.`, 'Add the table, or correct the name.');
    for (const c of m.classes) if (c.stereotype === 'entity' && !c.table) warn('CLASS-TABLE', c.name, 'This entity class does not say which table stores it.', 'Set "table".');
    const stored = new Set(m.classes.map((c) => c.table).filter(Boolean));
    if (stored.size) for (const t of m.tables) if (!stored.has(t.name) && !t.joinTable) warn('CLASS-TABLE', t.name, 'No class is stored in this table.', 'Add "table" to its class, or mark it "joinTable": true.');
  }

  // --- activity diagrams -------------------------------------------------
  for (const a of m.activities) {
    if (a.useCase) known(a.id, [a.useCase], ucIds, 'use case'); else warn('LINK', a.id, 'It is not tied to a use case.', 'Set "useCase".');
    const nodes = new Map(a.nodes.map((n) => [n.id, n]));
    known(a.id, a.flows.flatMap((f) => [f.from, f.to]), nodes, 'node');
    const outs = (id) => a.flows.filter((f) => f.from === id), ins = (id) => a.flows.filter((f) => f.to === id);
    const starts = a.nodes.filter((n) => n.type === 'start');
    if (starts.length !== 1) error('AD', a.id, `It has ${starts.length} start nodes.`, 'Use exactly one.');
    if (!a.nodes.some((n) => n.type === 'end')) error('AD', a.id, 'It has no end node.', 'Add one.');
    const reach = new Set(starts.map((n) => n.id));
    for (const id of reach) for (const f of outs(id)) reach.add(f.to);
    for (const n of a.nodes) {
      const label = `${a.id} "${n.text ?? n.id}"`;
      if (starts.length && !reach.has(n.id)) error('AD-FLOW', label, 'It cannot be reached from the start.', 'Connect it.');
      if (n.type !== 'end' && !outs(n.id).length) error('AD-FLOW', label, 'The flow stops here.', 'Lead it to another node or to an end node.');
      if (n.type === 'decision') {
        if (outs(n.id).length < 2) error('AD-DECISION', label, 'The decision has fewer than two ways out.', 'Add the other branch.');
        if (outs(n.id).some((f) => !f.guard)) error('AD-DECISION', label, 'A branch has no guard.', 'Label every branch with its condition.');
      } else if (n.type !== 'fork' && outs(n.id).length > 1) error('AD-FLOW', label, 'Several flows leave a node that is not a decision or a fork.', 'Put a decision or a fork here.');
      if (n.type === 'join' && ins(n.id).length < 2) error('AD-FLOW', label, 'The join has fewer than two incoming flows.', 'Connect the parallel branches.');
    }
  }

  // --- sequence diagrams -------------------------------------------------
  const compNames = new Set(m.architecture.components.map((c) => c.name));
  for (const s of m.sequences) {
    if (s.useCase) known(s.id, [s.useCase], ucIds, 'use case'); else warn('LINK', s.id, 'It is not tied to a use case.', 'Set "useCase".');
    const names = new Set(s.participants.map((p) => p.name));
    for (const p of s.participants) {
      if (p.kind === 'actor' ? !actorNames.has(p.name) : !classByName.has(p.name) && !compNames.has(p.name) && !actorNames.has(p.name)) error('SD-PARTICIPANT', s.id, `"${p.name}" is not an actor, class or component in this model.`, 'Use the same name as the other diagrams, or add it there.');
    }
    const msgs = [...flatMessages(s.messages)];
    if (!msgs.length) error('SD', s.id, 'It has no messages.', 'Add them.');
    known(s.id, msgs.flatMap((x) => [x.from, x.to]), names, 'participant');
    for (const x of msgs) {
      const call = x.type !== 'return' && x.text?.match(/^(\w+)\(/)?.[1];
      const cls = classByName.get(x.to);
      if (call && cls && !cls.operations.some((o) => o.name === call)) error('SD-OPERATION', s.id, `${x.to} has no operation "${call}", but the diagram calls it.`, `Add the operation to ${x.to}, or change the message.`);
    }
    if (s.useCase && ucIds.has(s.useCase)) {
      const acting = ids.get(s.useCase).actors;
      for (const p of s.participants) if (p.kind === 'actor' && acting.length && !acting.includes(p.name)) error('SD-PARTICIPANT', s.id, `${p.name} acts here but not in ${s.useCase}.`, 'Make the diagram and the use case agree.');
    }
  }

  // --- architecture ------------------------------------------------------
  const compIds = new Set(m.architecture.components.map((c) => c.id));
  known('architecture', m.architecture.links.flatMap((l) => [l.from, l.to]), compIds, 'component');

  // --- tests -------------------------------------------------------------
  for (const t of m.tests) {
    known(t.id, t.requirements, reqIds, 'requirement');
    if (!t.requirements.length) error('TEST', t.id, 'It tests no requirement.', 'Link one.');
    if (!t.steps.length || !t.expected) error('TEST', t.id, 'It has no steps or no expected result.', 'Write both, so someone else could run it.');
    if (!STATUS.includes(t.status)) error('TEST', t.id, `"${t.status}" is not a status.`, `Use one of ${STATUS.join(', ')}.`);
    if (['Pass', 'Fail'].includes(t.status) && !(t.actual && t.date)) error('TEST-EVIDENCE', t.id, `It is marked ${t.status} without an actual result and a date.`, 'Record what really happened and when. If it has not been run, set it to Planned.');
  }

  // --- views -------------------------------------------------------------
  for (const v of m.views) {
    const src = { 'use-case': ucIds, class: classByName, er: tableByName }[v.kind];
    if (!src) error('VIEW', v.id, `"${v.kind}" is not a kind of view.`, 'Use use-case, class or er.'); else known(v.id, v.include, src, v.kind);
  }

  // --- prose -------------------------------------------------------------
  const diagrams = diagramKeys(m), placed = new Set(), placedTables = new Set(), cited = new Set(), refs = [];
  const refKeys = new Set(m.references.map((r) => r.key));
  if (!chapters.length) error('TEXT', 'chapters', 'There are no chapters.', 'Write them in the chapters folder.');
  for (const ch of chapters) {
    const blocks = parseBlocks(ch.text);
    let prev;
    for (const b of blocks) {
      const where = `${ch.name}:${b.line}`;
      if (b.t === 'diagram') { if (!diagrams.has(b.key)) error('PLACE', where, `There is no diagram "${b.key}".`, `Available: ${[...diagrams.keys()].join(', ')}.`); placed.add(b.key); }
      if (b.t === 'table') { if (!TABLE_KEYS.includes(b.key) && !ucIds.has(b.key)) error('PLACE', where, `There is no table "${b.key}".`, `Available: ${TABLE_KEYS.join(', ')}, or a use case ID.`); placedTables.add(b.key); }
      if (b.t === 'image') {
        if (!existsSync(join(dir, b.key))) error('PLACE', where, `The image "${b.key}" was not found.`, 'Put it in the report folder.');
        else if (!/\.(png|jpe?g)$/i.test(b.key)) error('PLACE', where, `"${b.key}" is not a PNG or JPEG.`, 'Convert it.');
        if (!b.caption) warn('PLACE', where, 'The image has no caption.', 'Add one after a | character.');
      }
      if (b.t === 'heading' && prev?.t === 'heading' && b.level > prev.level + 1) warn('TEXT', where, 'The heading skips a level.', 'Go down one level at a time.');
      if (b.t === 'para' && b.text.includes('{{') && /\{\{(table|diagram|image)/.test(b.text)) error('PLACE', where, 'A table or diagram marker must be on a line of its own.', 'Move it to its own line.');
      for (const text of blockTexts(b)) {
        for (const run of parseInline(text)) {
          for (const k of run.cite ?? []) { cited.add(k); if (!refKeys.has(k)) error('CITE', where, `Cites "${k}", which is not in the reference list.`, 'Add the source to references.'); }
          if (run.ref) refs.push([where, run.ref]);
          if (run.todo) error('TODO', where, `Unfinished: ${run.text}`, 'Fill it in with real information from the author.');
        }
        for (const id of text.match(/\b(?:NFR|FR|UC|TC|AD|SD)-\d{2,}\b/g) ?? []) if (!ids.has(id)) error('LINK', where, `Mentions ${id}, which does not exist.`, 'Correct the ID.');
      }
      if (['para', 'quote', 'list'].includes(b.t)) for (const text of blockTexts(b)) {
        for (const c of countClaims(text, m)) warn('COUNT', where, `Says "${c.said}", but the model has ${c.actual}.`, 'Correct the number, or ignore this if you mean only some of them.');
      }
      prev = b;
    }
  }
  for (const [where, text] of modelTexts(m)) {
    for (const run of parseInline(text)) if (run.todo) error('TODO', where, `Unfinished: ${run.text}`, 'Fill it in with real information from the author.');
  }
  if (!m.references.length) {
    for (const ch of chapters) for (const b of parseBlocks(ch.text)) if (b.t === 'references') warn('CITE', `${ch.name}:${b.line}`, 'The reference list is empty.', 'Add the sources that were used, or remove this chapter.');
  }
  const imageKeys = new Set(chapters.flatMap((c) => parseBlocks(c.text)).filter((b) => b.t === 'image').map((b) => b.key));
  const mentioned = new Set();
  for (const [where, ref] of refs) {
    const [kind, ...rest] = ref.split(':'), key = rest.join(':');
    const ok = kind === 'diagram' ? placed.has(key) : kind === 'table' ? placedTables.has(key) || (ucIds.has(key) && placedTables.has('use-cases')) : kind === 'image' && imageKeys.has(key);
    if (!ok) error('PLACE', where, `Refers to ${ref}, which is not in the report.`, 'Place it, or correct the reference.');
    mentioned.add(ref);
  }
  if (chapters.length) {
    for (const [k, d] of diagrams) {
      const inView = m.views.some((v) => v.kind === d.kind && placed.has(v.id));
      if (!placed.has(k) && !inView) warn('PLACE', k, `The diagram "${d.title}" is not in the report.`, `Add {{diagram:${k}}} to a chapter.`);
      else if (placed.has(k) && !mentioned.has(`diagram:${k}`)) warn('PLACE', k, 'The text never refers to this figure.', `Mention it with {{ref:diagram:${k}}} and say what it shows.`);
    }
    for (const r of m.references) if (!cited.has(r.key)) warn('CITE', r.key, 'This source is listed but never cited.', 'Cite it where you used it, or remove it.');
  }
  for (const r of m.references) if (!r.text || !r.short || !r.year) error('CITE', r.key ?? 'references', 'The source is incomplete.', 'Give key, short, year and text.');

  return found.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1));
}

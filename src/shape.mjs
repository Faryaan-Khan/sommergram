// What each part of model.json must look like. Checked before anything else reads the model,
// so a value of the wrong kind is explained instead of crashing or printing "undefined".
// text: optional. need: must be there. id: must be there, and the checker already reports it by name.
const text = 'text', need = 'need', id = 'id', number = 'number', flag = 'flag', texts = ['text'], either = 'either';
const message = { from: text, to: text, text, type: text, fragment: text };
message.branches = [{ guard: text, messages: [message] }];

const SHAPE = {
  meta: { title: id, subtitle: text, system: text, authors: [{ name: need, id: text }], institution: text, department: text, degree: text, module: text, supervisor: text, date: text },
  style: { font: text, size: number, lineSpacing: number, margins: { top: number, bottom: number, left: number, right: number }, numberedHeadings: flag, justify: flag, citations: text },
  glossary: [{ term: need, definition: need }],
  stakeholders: [{ name: need, interest: need }],
  actors: [{ name: id, kind: text, description: text }],
  requirements: {
    functional: [{ id, title: need, statement: id, priority: text, source: text, acceptance: text }],
    nonFunctional: [{ id, category: text, statement: id, metric: id, target: id, verification: text, priority: text }],
  },
  useCases: [{ id, name: need, actors: texts, requirements: texts, trigger: either, precondition: either, main: texts, alternatives: [{ at: number, when: need, steps: texts }], postcondition: either, includes: texts, extends: texts }],
  activities: [{ id, title: need, useCase: text, nodes: [{ id, type: text, text, lane: text }], flows: [{ from: text, to: text, guard: text }] }],
  sequences: [{ id, title: need, useCase: text, participants: [{ name: need, kind: text }], messages: [message] }],
  architecture: { title: text, components: [{ id, name: need, kind: text, technology: text, group: text, responsibility: text, requirements: texts }], links: [{ from: text, to: text, label: text }] },
  classes: [{ name: id, stereotype: text, abstract: flag, table: text, attributes: [{ name: need, type: text, visibility: text }], operations: [{ name: need, params: text, returns: text, visibility: text }] }],
  classRelations: [{ from: text, to: text, type: text, fromMultiplicity: text, toMultiplicity: text, label: text, navigable: flag }],
  tables: [{ name: id, joinTable: flag, columns: [{ name: need, type: text, pk: flag, fk: text, null: flag, unique: flag, description: text, relation: text }] }],
  views: [{ id, kind: text, title: need, include: texts }],
  tests: [{ id, title: need, requirements: texts, steps: texts, expected: id, actual: text, date: text, status: text }],
  references: [{ key: text, short: id, year: text, text: id }],
};

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const example = (s) => JSON.stringify(isObject(s) ? Object.fromEntries(Object.entries(s).slice(0, 2).map(([k, v]) => [k, typeof v === 'string' ? '...' : []])) : '...');

// Returns the model with numbers turned into text where text is expected, and what is wrong with it in words.
export function shape(raw) {
  const wrong = [];
  const walk = (v, s, at) => {
    if (v === undefined || v === null) return v;
    if (Array.isArray(s)) {
      if (!Array.isArray(v)) { wrong.push(`"${at}" must be a list, such as [${example(s[0])}].`); return v; }
      return v.map((x, i) => {
        if (x === null) { wrong.push(`"${at}[${i}]" is empty.`); return x; }
        return walk(x, s[0], `${at}[${i}]`);
      });
    }
    if (isObject(s)) {
      if (!isObject(v)) { wrong.push(`"${at}" must be an object, such as ${example(s)}.`); return v; }
      return { ...v, ...Object.fromEntries(Object.keys(s).filter((k) => k in v).map((k) => [k, walk(v[k], s[k], at ? `${at}.${k}` : k)])) };
    }
    if (s === number) { if (typeof v !== 'number') wrong.push(`"${at}" must be a number, without quotes.`); return v; }
    if (s === flag) { if (typeof v !== 'boolean') wrong.push(`"${at}" must be true or false, without quotes.`); return v; }
    if (s === either && Array.isArray(v)) return walk(v, texts, at);
    if (typeof v === 'number') return String(v);
    if (typeof v !== 'string') wrong.push(at.endsWith('.fk') ? `"${at}" must name the column it points to, in the form "table.column".` : `"${at}" must be text.`);
    return v;
  };
  const model = isObject(raw) ? walk(raw, SHAPE, '') : (wrong.push('It must be an object, starting with {.'), {});
  return { model, wrong };
}

// Every required text that is missing, and what to write in a draft so that the gap shows.
export function gaps(model) {
  const found = [];
  const walk = (v, s, at, name) => {
    if (v === undefined || v === null || typeof s === 'string') return;
    if (Array.isArray(s)) { v.forEach((x, i) => walk(x, s[0], `${at}[${i}]`, x?.id || x?.name || name)); return; }
    for (const [k, kind] of Object.entries(s)) {
      if ((kind === need || kind === id) && !String(v[k] ?? '').trim()) found.push({ where: name, at: at ? `${at}.${k}` : k, field: k, reported: kind === id, fill: () => { v[k] = `[TODO: ${k}]`; } });
      else walk(v[k], kind, at ? `${at}.${k}` : k, name);
    }
  };
  for (const [k, s] of Object.entries(SHAPE)) walk(k === 'requirements' ? { functional: model.functional, nonFunctional: model.nonFunctional } : model[k], s, k, k);
  return found;
}

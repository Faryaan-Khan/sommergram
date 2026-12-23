// What the tool can do, shared by the command line and the MCP server.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from './check.mjs';
import { buildDocx } from './docx.mjs';
import { drawDiagram } from './diagrams/index.mjs';
import { diagramKeys, loadProject, markGaps, ModelError } from './model.mjs';
import { runtime } from './runtime.mjs';

const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const line = (f) => `${f.severity === 'error' ? 'ERROR  ' : 'warning'} ${f.code} [${f.where}] ${f.message} ${f.fix}`;

export const actions = {
  init(dir) {
    if (existsSync(join(dir, 'model.json'))) throw new ModelError(`${dir} already has a model.json. Nothing was changed.`);
    const starter = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'vendor', 'starter.json'), 'utf8'));
    mkdirSync(join(dir, 'chapters'), { recursive: true });
    writeFileSync(join(dir, 'model.json'), JSON.stringify(starter.model, null, 2) + '\n');
    for (const [name, text] of Object.entries(starter.chapters)) if (!existsSync(join(dir, 'chapters', name))) writeFileSync(join(dir, 'chapters', name), text);
    return `Created ${dir} with model.json and ${Object.keys(starter.chapters).length} chapters.`;
  },

  check(dir) {
    const findings = check(loadProject(dir)), errors = findings.filter((f) => f.severity === 'error').length, warnings = findings.length - errors;
    return { findings, errors, warnings, text: [...findings.map(line), ...(findings.length ? [''] : []), `${count(errors, 'error')}, ${count(warnings, 'warning')}.`].join('\n') };
  },

  diagramKeys: (dir) => [...diagramKeys(loadProject(dir).model).keys()],

  async draw(dir, key) {
    const { model } = loadProject(dir);
    if (!diagramKeys(model).has(key)) throw new ModelError(`There is no diagram "${key}". Available: ${[...diagramKeys(model).keys()].join(', ') || 'none yet'}.`);
    const d = await drawDiagram(markGaps(model), key), png = (await runtime()).toPng(d.svg, d.width * 2), out = join(dir, 'build', 'diagrams');
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, `${key}.svg`), d.svg);
    writeFileSync(join(out, `${key}.png`), png);
    return { path: join(out, `${key}.png`), png };
  },

  async build(dir, draft) {
    const c = this.check(dir);
    if (c.errors && !draft) return { ok: false, text: `${c.findings.filter((f) => f.severity === 'error').map(line).join('\n')}\n\nNot built: ${count(c.errors, 'error')}. Fix them, or build a draft to see the report as it stands.` };
    const project = loadProject(dir);
    markGaps(project.model);
    const r = await buildDocx(project, { draft });
    const out = join(dir, 'build', draft ? 'report-draft.docx' : 'report.docx');
    mkdirSync(dirname(out), { recursive: true });
    try { writeFileSync(out, r.buffer); } catch (e) {
      if (['EBUSY', 'EPERM', 'EACCES'].includes(e.code)) throw new ModelError(`Could not write ${out}. Close it in Word, then try again.`);
      throw e;
    }
    return { ok: true, text: [`Built ${out}`, `${count(r.figures, 'figure')}, ${count(r.tables, 'table')}, ${count(c.errors, 'error')}, ${count(c.warnings, 'warning')}.`, ...r.notes.map((n) => `Hard to read: ${n}`)].join('\n') };
  },
};

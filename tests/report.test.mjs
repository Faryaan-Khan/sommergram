import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import JSZip from 'jszip';
import { check } from '../src/check.mjs';
import { countClaims } from '../src/counts.mjs';
import { loadProject, normalise } from '../src/model.mjs';
import { parseBlocks, parseInline } from '../src/markdown.mjs';

const CLI = 'skills/project-report/scripts/report.mjs', EXAMPLE = 'examples/lost-and-found';
const run = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8' });
const example = () => ({ raw: JSON.parse(readFileSync(join(EXAMPLE, 'model.json'), 'utf8')), chapters: loadProject(EXAMPLE).chapters });
const temp = () => mkdtempSync(join(tmpdir(), 'report ')); // a space, as in many Windows paths
// Breaks the sample in one way and returns the codes of what the checker then says.
function broken(change, severity = 'error') {
  const p = example(); change(p.raw, p);
  return check({ dir: EXAMPLE, model: normalise(p.raw), chapters: p.chapters }).filter((f) => f.severity === severity).map((f) => f.code);
}

test('the sample report has no errors or warnings', () => {
  const p = example();
  assert.deepEqual(check({ dir: EXAMPLE, model: normalise(p.raw), chapters: p.chapters }), []);
});

const errors = {
  'a cover that still has a TODO': [(m) => { m.meta.authors[0].name = '[TODO: author name]'; }, 'TODO'],
  'a table entry that still has a TODO': [(m) => { m.requirements.functional[0].acceptance = 'Shown in [TODO: how long]'; }, 'TODO'],
  'a use case alternative with no condition': [(m) => { delete m.useCases[1].alternatives[0].when; }, 'MISSING'],
  'a requirement with no title': [(m) => { m.requirements.functional[0].title = ' '; }, 'MISSING'],
  'a requirement no test covers': [(m) => { m.tests = m.tests.filter((t) => t.id !== 'TC-04'); m.x = 1; }, 'TRACE-TEST'],
  'a functional requirement no use case covers': [(m) => { m.useCases[2].requirements = []; }, 'TRACE-UC'],
  'a non-functional requirement with no target': [(m) => { delete m.requirements.nonFunctional[0].target; }, 'NFR-METRIC'],
  'a reference to a missing requirement': [(m) => { m.tests[0].requirements = ['FR-99']; }, 'LINK'],
  'a repeated ID': [(m) => { m.tests[1].id = 'TC-01'; }, 'ID'],
  'a passed test with no evidence': [(m) => { m.tests[0].status = 'Pass'; }, 'TEST-EVIDENCE'],
  'a call to an operation the class lacks': [(m) => { m.classes.find((c) => c.name === 'FoundItem').operations.shift(); }, 'SD-OPERATION'],
  'a sequence participant that is in no other model': [(m) => { m.classes = m.classes.filter((c) => c.name !== 'Notifier'); }, 'SD-PARTICIPANT'],
  'a foreign key to nowhere': [(m) => { m.tables[3].columns[1].fk = 'found_item.number'; }, 'ER-FK'],
  'a foreign key of another type': [(m) => { m.tables[3].columns[1].type = 'BIGINT'; }, 'ER-FK'],
  'a table with no key': [(m) => { delete m.tables[0].columns[0].pk; }, 'ER-KEY'],
  'a class stored in a missing table': [(m) => { m.classes[0].table = 'people'; }, 'CLASS-TABLE'],
  'a decision branch with no guard': [(m) => { delete m.activities[0].flows.find((f) => f.guard === 'no').guard; }, 'AD-DECISION'],
  'an activity that goes nowhere': [(m) => { m.activities[0].flows.pop(); }, 'AD-FLOW'],
  'an alternative from a missing step': [(m) => { m.useCases[1].alternatives[0].at = 9; }, 'UC-ALT'],
  'unfinished text': [(m, p) => { p.chapters[1].text += '\n\n[TODO: add the cost]\n'; }, 'TODO'],
  'a citation of an unlisted source': [(m, p) => { p.chapters[1].text += '\n\nAs shown [@nobody2020].\n'; }, 'CITE'],
  'prose that names a missing item': [(m, p) => { p.chapters[1].text += '\n\nSee FR-42.\n'; }, 'LINK'],
  'a diagram that does not exist': [(m, p) => { p.chapters[1].text += '\n\n{{diagram:SD-09}}\n'; }, 'PLACE'],
};
for (const [name, [change, code]] of Object.entries(errors)) test(`finds ${name}`, () => assert.ok(broken(change).includes(code)));

test('warns about words that cannot be tested', () => assert.ok(broken((m) => { m.requirements.functional[0].statement = 'The system shall be user-friendly.'; }, 'warning').includes('REQ-VAGUE')));
test('does not flag vague words inside longer words', () => assert.ok(!broken((m) => { m.requirements.functional[0].statement = 'The system shall reject a goodwill breakfast order.'; }, 'warning').includes('REQ-VAGUE')));
test('a well-formed Won\'t requirement needs no test', () => assert.deepEqual(broken((m) => { m.requirements.functional.push({ id: 'FR-09', title: 'Chat', statement: 'The system shall offer chat.', priority: "Won't" }); }), []));

const targetFlagged = (target) => broken((m) => { m.requirements.nonFunctional[0].target = target; }, 'warning').includes('NFR-METRIC');
test('a target needs a number or an absolute that no vague word undoes', () => {
  for (const t of ['every page loads fast', 'all users find it easy to use', 'no good reason to wait', 'small', 'usually another try']) assert.ok(targetFlagged(t), t);
  for (const t of ['every page', 'all pages', 'no failures', 'zero', 'two seconds or less', '99.5% or more', 'every page loads fast, within 2 s']) assert.ok(!targetFlagged(t), t);
});

test('compares totals in the text with the model', () => {
  const m = normalise(example().raw), said = (t) => countClaims(t, m).map((c) => c.said);
  // The sample has 8 functional and 5 non-functional requirements, 7 use cases, 13 test cases.
  assert.deepEqual(said('It has twelve functional requirements.'), ['twelve functional requirements']);
  assert.deepEqual(said('Twelve functional and **six** non-functional requirements'), ['Twelve functional requirements', 'six non-functional requirements']);
  assert.deepEqual(said('There are 14 requirements, 9 use cases and twenty-one test cases.'), ['14 requirements', '9 use cases', 'twenty-one test cases']);
  for (const t of ['eight functional and five non-functional requirements', '13 requirements and seven use cases', 'thirteen test cases', 'The first two use cases', 'two of the use cases', 'these three requirements',
    'at least two requirements', 'Table 4 requirements', 'one use case', 'FR-02 requirements', 'IEEE 29148 requirements', 'three quality requirements']) assert.deepEqual(said(t), [], t);
});

test('a value of the wrong kind is explained, not a crash', () => {
  const cases = [[(m) => { m.meta.authors = 'Ann Lee'; }, /"meta\.authors" must be a list/], [(m) => { m.tables[1].columns[1].fk = true; }, /"table\.column"/], [(m) => { m.classes[0].operations = ['approve()']; }, /"classes\[0\]\.operations\[0\]" must be an object/],
    [(m) => { m.tests = ['x']; }, /"tests\[0\]" must be an object/], [(m) => { m.style.size = '12'; }, /"style\.size" must be a number/], [(m) => { m.useCases[0].alternatives[0].steps = 'x'; }, /steps" must be a list/], [(m) => { m.meta.degree = true; }, /"meta\.degree" must be text/]];
  for (const [change, words] of cases) assert.throws(() => broken(change), words);
  assert.deepEqual(broken((m) => { m.meta.date = 2026; m.tests[0].expected = 5; }), []);
});

test('a draft shows missing text as unfinished', async () => {
  const dir = join(temp(), 'r'), { raw } = example();
  delete raw.useCases[1].alternatives[0].when; delete raw.sequences[0].participants; raw.sequences[1] = { ...raw.sequences[1], participants: [], messages: [] }; delete raw.activities[0].title; delete raw.tables[1].columns[2].name; delete raw.references[0].text; delete raw.requirements.nonFunctional[0].category; delete raw.classes[0].operations[0].name;
  cpSync(join(EXAMPLE, 'chapters'), join(dir, 'chapters'), { recursive: true });
  writeFileSync(join(dir, 'model.json'), JSON.stringify(raw));
  assert.equal(run('build', dir).status, 1);
  const r = run('build', dir, '--draft');
  assert.equal(r.status, 0, r.stderr);
  const xml = await (await JSZip.loadAsync(readFileSync(join(dir, 'build', 'report-draft.docx')))).file('word/document.xml').async('string');
  assert.doesNotMatch(xml, /undefined|\[object/);
  assert.match(xml, /\[TODO: when\]/);
});

test('markdown: markers, tables, lists and inline styles', () => {
  const b = parseBlocks('# A {-}\n\ntext\nmore\n\n{{image:a b.png|Home, page}}\n\n| x | y |\n|---|---|\n| 1 | a \\| b |\nTable: T\n\n1. one\n   two\n  - in\n');
  assert.deepEqual(b.map((x) => x.t), ['heading', 'para', 'image', 'mdtable', 'list']);
  assert.equal(b[0].unnumbered, true);
  assert.equal(b[2].caption, 'Home, page');
  assert.deepEqual(b[3].rows, [['1', 'a | b']]);
  assert.deepEqual(b[4].items.map((i) => [i.level, i.text]), [[0, 'one two'], [1, 'in']]);
  assert.deepEqual(parseInline('a **b** `c*d*` [@k; @l] 2 * 3 * 4').map((r) => r.text ?? r.cite), ['a ', 'b', ' ', 'c*d*', ' ', ['k', 'l'], ' 2 * 3 * 4']);
});

test('builds the sample in a folder with a space, and the document holds together', async () => {
  const dir = join(temp(), 'my report');
  cpSync(EXAMPLE, dir, { recursive: true, filter: (f) => !f.endsWith('build') });
  const r = run('build', dir);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.doesNotMatch(r.stdout, /Hard to read/);
  const zip = await JSZip.loadAsync(readFileSync(join(dir, 'build', 'report.docx')));
  const xml = await zip.file('word/document.xml').async('string');
  assert.equal(Object.keys(zip.files).filter((f) => /media\/.+\.png$/.test(f)).length, 7);
  assert.doesNotMatch(xml, /\{\{|undefined|\[object|NaN/);
  const marks = new Set([...xml.matchAll(/<w:bookmarkStart[^>]*w:name="([^"]+)"/g)].map((m) => m[1]));
  for (const [, a] of xml.matchAll(/w:anchor="([^"]+)"/g)) assert.ok(marks.has(a), `link to missing bookmark ${a}`);
});

test('refuses a final build with errors, allows a draft, and keeps existing work on init', () => {
  const dir = join(temp(), 'r');
  assert.equal(run('init', dir).status, 0);
  assert.equal(run('build', dir).status, 1);
  assert.ok(!existsSync(join(dir, 'build', 'report.docx')));
  assert.equal(run('build', dir, '--draft').status, 0);
  writeFileSync(join(dir, 'chapters', '10-introduction.md'), 'mine');
  assert.equal(run('init', dir).status, 1);
  assert.equal(readFileSync(join(dir, 'chapters', '10-introduction.md'), 'utf8'), 'mine');
});

test('a draft builds from the untouched sample with a gap in it', () => {
  const dir = join(temp(), 'r');
  cpSync(EXAMPLE, dir, { recursive: true, filter: (f) => !f.endsWith('build') });
  writeFileSync(join(dir, 'chapters', '10-introduction.md'), '# Introduction\n\n[TODO: write this]\n');
  assert.equal(run('build', dir).status, 1);
  assert.equal(run('build', dir, '--draft').status, 0);
  assert.ok(existsSync(join(dir, 'build', 'report-draft.docx')));
});

test('warns about a reference list with nothing in it', () => {
  const p = example(); p.raw.references = [];
  const chapters = p.chapters.map((c) => ({ ...c, text: c.text.replace(/\[@[^\]]+\]/g, '') }));
  assert.deepEqual(check({ dir: EXAMPLE, model: normalise(p.raw), chapters }).map((f) => [f.severity, f.code]), [['warning', 'CITE']]);
});

test('explains bad input in plain words', () => {
  const dir = temp();
  assert.match(run('check', dir).stderr, /No model\.json/);
  writeFileSync(join(dir, 'model.json'), '{ "meta": ');
  assert.match(run('check', dir).stderr, /not valid JSON/);
  assert.match(run('fly', dir).stderr, /Unknown command/);
});

test('the MCP server creates, edits, draws and builds, and stays inside the report', () => {
  const home = temp();
  const calls = [['guide', { topic: 'start' }], ['create_report', { folder: 'r' }], ['write_report_file', { folder: 'r', file: 'model.json', content: readFileSync(join(EXAMPLE, 'model.json'), 'utf8') }],
    ['draw_diagram', { folder: 'r', diagram: 'use-case' }], ['build_report', { folder: 'r', draft: true }], ['build_report', { folder: 'r' }],
    ['read_report_file', { folder: 'r', file: '../secret.md' }], ['read_report_file', { folder: '../..' }], ['write_report_file', { folder: 'r', file: 'model.json', content: '{' }], ['check_report', { folder: 'none' }]];
  const input = [{ id: 0, method: 'initialize', params: { protocolVersion: '2025-06-18' } }, { method: 'notifications/initialized' }, { id: 1, method: 'tools/list' }, ...calls.map(([name, args], i) => ({ id: i + 2, method: 'tools/call', params: { name, arguments: args } }))];
  const r = spawnSync(process.execPath, [CLI, 'mcp'], { encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, SOMMERGRAM_HOME: home }, input: input.map((m) => JSON.stringify({ jsonrpc: '2.0', ...m })).join('\n') + '\n' });
  const out = r.stdout.trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(out.length, calls.length + 2);
  assert.equal(out[0].result.protocolVersion, '2025-06-18');
  assert.equal(out[1].result.tools.length, 7);
  assert.deepEqual(out.slice(2).map((m) => !!m.result.isError), [false, false, false, false, false, true, true, true, true, true]);
  assert.equal(out[5].result.content[1].mimeType, 'image/png');
  assert.ok(existsSync(join(home, 'r', 'build', 'report-draft.docx')));
});

test('every manifest carries the same name and version', () => {
  const read = (f) => JSON.parse(readFileSync(f, 'utf8')), { name, version } = read('package.json');
  for (const f of ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json', 'gemini-extension.json']) assert.deepEqual([f, read(f).name, read(f).version], [f, name, version]);
  assert.equal(read('.claude-plugin/marketplace.json').plugins[0].name, name);
});

test('every copy of the skill carries the licences of what is inside it', () => {
  const skill = 'skills/project-report', all = readFileSync(join(skill, 'THIRD-PARTY-LICENSES.txt'), 'utf8'), table = readFileSync('THIRD-PARTY.md', 'utf8');
  assert.equal(readFileSync(join(skill, 'LICENSE'), 'utf8'), readFileSync('LICENSE', 'utf8'));
  for (const words of ['Eclipse Public License - v 2.0', 'Mozilla Public License Version 2.0', 'SIL OPEN FONT LICENSE', 'fflate', 'nanoid', 'Graphviz', 'Expat', 'tiny-skia', 'rustybuzz']) assert.ok(all.includes(words), words);
  const { devDependencies: used } = JSON.parse(readFileSync('package.json', 'utf8'));
  for (const name of ['docx', '@viz-js/viz', '@resvg/resvg-wasm']) assert.ok(table.split('\n').some((l) => l.includes(name) && l.includes(`| ${used[name]} |`)), `THIRD-PARTY.md has another version of ${name}`);
  assert.match(all, new RegExp(`Viz\\.js ${used['@viz-js/viz']} `));
  assert.match(all, new RegExp(`resvg-js ${used['@resvg/resvg-wasm']} `));
  assert.match(readFileSync(CLI, 'utf8'), /THIRD-PARTY-LICENSES\.txt[\s\S]*stream-browserify/);
});

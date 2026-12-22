import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import JSZip from 'jszip';
import { check } from '../src/check.mjs';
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

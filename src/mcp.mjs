// A small MCP server over stdio, for assistants that cannot run a skill's script themselves.
// It reads and writes only model.json and chapters/*.md inside a report folder.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { actions } from './actions.mjs';
import { ModelError } from './model.mjs';

const SKILL = join(dirname(fileURLToPath(import.meta.url)), '..');
const HOME = process.env.SOMMERGRAM_HOME || join(homedir(), 'sommergram');
const GUIDES = { start: 'SKILL.md', model: 'references/model.md', chapters: 'references/chapters.md', 'writing-rules': 'references/writing-rules.md' };
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

const folder = { type: 'string', description: `Name of the report folder. A plain name is kept in ${HOME}; a full path is used as given.` };
const tool = (name, description, properties, required, readOnlyHint = false) => ({ name, description, inputSchema: { type: 'object', properties, required, additionalProperties: false }, annotations: { readOnlyHint, destructiveHint: false, openWorldHint: false } });
const TOOLS = [
  tool('guide', 'Read this first, topic "start". It explains how to write a software engineering project report with these tools. Other topics give the model format, the chapter markers and the writing rules.', { topic: { type: 'string', enum: Object.keys(GUIDES) } }, ['topic'], true),
  tool('create_report', 'Create a report folder with an empty model and starter chapters. Never overwrites a report.', { folder }, ['folder']),
  tool('read_report_file', 'Read model.json or a chapter. Leave out file to list what is there.', { folder, file: { type: 'string', description: 'model.json or chapters/<name>.md' } }, ['folder'], true),
  tool('write_report_file', 'Replace model.json or a chapter with new content.', { folder, file: { type: 'string', description: 'model.json or chapters/<name>.md' }, content: { type: 'string' } }, ['folder', 'file', 'content']),
  tool('check_report', 'Find gaps and contradictions between requirements, diagrams, tests and text.', { folder }, ['folder'], true),
  tool('draw_diagram', 'Draw one diagram and return the picture. Leave out diagram to list the keys.', { folder, diagram: { type: 'string', description: 'For example use-case, class, er, architecture, AD-01 or SD-01' } }, ['folder']),
  tool('build_report', 'Write the Word report. A final build needs zero errors; a draft does not.', { folder, draft: { type: 'boolean' } }, ['folder']),
];

const where = (name) => {
  if (typeof name !== 'string' || !name.trim()) throw new ModelError('Say which report folder.');
  if (isAbsolute(name)) return resolve(name);
  if (/[\\/]|^\.+$/.test(name)) throw new ModelError('Use a plain folder name or a full path.');
  return join(HOME, name);
};
const inside = (dir, file) => {
  if (!/^(model\.json|chapters\/[\w][\w .-]*\.md)$/.test(file)) throw new ModelError('Only model.json and chapters/<name>.md can be used.');
  if (!existsSync(join(dir, 'model.json'))) throw new ModelError(`There is no report in ${dir}. Use create_report first.`);
  return join(dir, file);
};
const text = (t) => ({ content: [{ type: 'text', text: t }] });

async function call(name, a) {
  if (name === 'guide') {
    if (!GUIDES[a.topic]) throw new ModelError(`Topics: ${Object.keys(GUIDES).join(', ')}.`);
    const lead = a.topic === 'start' ? 'You are using this through MCP tools. Instead of the commands below, call create_report, check_report, draw_diagram and build_report, edit with read_report_file and write_report_file, and read the references with guide.\n\n' : '';
    return text(lead + readFileSync(join(SKILL, GUIDES[a.topic]), 'utf8').replace(/^---\n[\s\S]*?\n---\n/, ''));
  }
  const dir = where(a.folder);
  switch (name) {
    case 'create_report': return text(actions.init(dir));
    case 'read_report_file': {
      if (a.file) return text(readFileSync(inside(dir, a.file), 'utf8'));
      inside(dir, 'model.json');
      return text(['model.json', ...readdirSync(join(dir, 'chapters')).filter((f) => f.endsWith('.md')).sort().map((f) => `chapters/${f}`)].join('\n'));
    }
    case 'write_report_file': {
      const path = inside(dir, a.file);
      if (a.file === 'model.json') try { JSON.parse(a.content); } catch (e) { throw new ModelError(`Not saved. The content is not valid JSON: ${e.message}`); }
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, a.content);
      return text(`Saved ${path}`);
    }
    case 'check_report': return text(actions.check(dir).text);
    case 'draw_diagram': {
      if (!a.diagram) return text(actions.diagramKeys(dir).join('\n') || 'The model has no diagrams yet.');
      const d = await actions.draw(dir, a.diagram);
      return { content: [{ type: 'text', text: d.path }, { type: 'image', mimeType: 'image/png', data: Buffer.from(d.png).toString('base64') }] };
    }
    case 'build_report': { const r = await actions.build(dir, !!a.draft); return { ...text(r.text), isError: !r.ok }; }
  }
  throw new ModelError(`Unknown tool "${name}".`);
}

export async function serve(version) {
  const send = (m) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`);
  for await (const line of createInterface({ input: process.stdin })) {
    if (!line.trim()) continue;
    let m;
    try { m = JSON.parse(line); } catch { send({ id: null, error: { code: -32700, message: 'Parse error' } }); continue; }
    if (m.id === undefined) continue; // a notification
    const p = m.params ?? {};
    if (m.method === 'initialize') send({ id: m.id, result: { protocolVersion: VERSIONS.includes(p.protocolVersion) ? p.protocolVersion : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: 'sommergram', version }, instructions: 'Writes software engineering project reports with matching requirements, diagrams and tests. Call guide with topic "start" first.' } });
    else if (m.method === 'ping') send({ id: m.id, result: {} });
    else if (m.method === 'tools/list') send({ id: m.id, result: { tools: TOOLS } });
    else if (m.method === 'tools/call') {
      try { send({ id: m.id, result: await call(p.name, p.arguments ?? {}) }); } catch (e) { send({ id: m.id, result: { ...text(e.message), isError: true } }); }
    } else send({ id: m.id, error: { code: -32601, message: 'Method not found' } });
  }
}

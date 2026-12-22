#!/usr/bin/env node
import { resolve } from 'node:path';
import { actions } from './actions.mjs';
import { serve } from './mcp.mjs';
import { ModelError } from './model.mjs';

const VERSION = process.env.BUNDLED_VERSION;
const HELP = `sommergram ${VERSION}: software engineering project reports

  init <folder>              create a report folder with an empty model and chapters
  check <folder> [--json]    find gaps and contradictions
  diagrams <folder>          draw every diagram as SVG and PNG
  build <folder> [--draft]   write the Word report (a final build needs zero errors)
  mcp                        run as an MCP server, for assistants without a terminal
`;
const FLAGS = { init: [], check: ['--json'], diagrams: [], build: ['--draft'] };

async function main([command, folder, ...flags]) {
  if (!command || ['help', '--help', '-h'].includes(command)) return void console.log(HELP);
  if (command === '--version') return void console.log(VERSION);
  if (command === 'mcp') return serve(VERSION);
  if (!FLAGS[command]) throw new ModelError(`Unknown command "${command}".\n\n${HELP}`);
  if (!folder || folder.startsWith('--')) throw new ModelError(`Say which folder, for example: ${command} report`);
  const bad = flags.find((f) => !FLAGS[command].includes(f));
  if (bad) throw new ModelError(`"${command}" has no option "${bad}".`);
  const dir = resolve(folder);
  if (command === 'init') console.log(actions.init(dir));
  if (command === 'check') {
    const { text, ...r } = actions.check(dir);
    console.log(flags.length ? JSON.stringify(r, null, 2) : text);
    process.exitCode = r.errors ? 1 : 0;
  }
  if (command === 'diagrams') for (const key of actions.diagramKeys(dir)) console.log((await actions.draw(dir, key)).path);
  if (command === 'build') {
    const r = await actions.build(dir, flags.includes('--draft'));
    console.log(r.text);
    process.exitCode = r.ok ? 0 : 1;
  }
}

main(process.argv.slice(2)).catch((e) => {
  console.error(e instanceof ModelError ? e.message : e.stack);
  process.exitCode = 1;
});

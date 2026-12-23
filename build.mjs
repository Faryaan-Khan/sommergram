// Bundles the source and its libraries into the skill folder, so users install nothing.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));

const require = createRequire(import.meta.url);
const out = 'skills/project-report/scripts', vendor = join(out, 'vendor');
mkdirSync(vendor, { recursive: true });
await build({
  entryPoints: ['src/cli.mjs'], outfile: join(out, 'report.mjs'), bundle: true, platform: 'node', format: 'esm', target: 'node18', minify: true, define: { 'process.env.BUNDLED_VERSION': JSON.stringify(version) }, legalComments: 'eof',
  // Node 18 has no global crypto, which the diagram library needs.
  banner: { js: "/*! The licences of the libraries in this file are in ../THIRD-PARTY-LICENSES.txt */\nimport { createRequire as __cr } from 'node:module'; import { webcrypto as __wc } from 'node:crypto'; globalThis.crypto ??= __wc; const require = __cr(import.meta.url);" },
});
copyFileSync(join(dirname(require.resolve('@resvg/resvg-wasm')), 'index_bg.wasm'), join(vendor, 'resvg.wasm'));
for (const f of readdirSync('assets/fonts')) copyFileSync(join('assets/fonts', f), join(vendor, f));
const chapters = {};
for (const f of readdirSync('assets/starter/chapters').sort()) chapters[f] = readFileSync(join('assets/starter/chapters', f), 'utf8');
writeFileSync(join(vendor, 'starter.json'), JSON.stringify({ model: JSON.parse(readFileSync('assets/starter/model.json', 'utf8')), chapters }));

// Every copy of the skill carries the licences, however it is installed.
const text = (f) => readFileSync(f, 'utf8').trim(), rule = '='.repeat(78);
const npm = (name) => { const { version: v } = JSON.parse(text(`node_modules/${name}/package.json`)); return `${name} ${v} (https://www.npmjs.com/package/${name})\n${rule}\n\n${text(`node_modules/${name}/LICENSE`)}`; };
copyFileSync('LICENSE', join(out, '..', 'LICENSE'));
writeFileSync(join(out, '..', 'THIRD-PARTY-LICENSES.txt'), [
  'Licences of the software and fonts included in the scripts folder. The skill itself is under the MIT License in LICENSE.\nThe notice for the code that docx adapts from stream-browserify is at the end of scripts/report.mjs.',
  ...['docx', 'fflate', 'nanoid'].map((n) => `${rule}\n${npm(n)}`),
  `${rule}\nPretext, inside docx (https://github.com/chenglou/pretext)\n${rule}\n\n${text('assets/notices/pretext.txt')}`,
  text('assets/notices/viz.txt'),
  `${rule}\nresvg\n${rule}\n\n${text('assets/notices/resvg.txt')}`,
  `${rule}\nLiberation Sans (scripts/vendor/*.ttf)\n${rule}\n\n${text('assets/fonts/LiberationSans-OFL.txt')}`,
].join('\n\n') + '\n');
console.log('Bundled into', out);

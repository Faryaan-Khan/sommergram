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
  entryPoints: ['src/cli.mjs'], outfile: join(out, 'report.mjs'), bundle: true, platform: 'node', format: 'esm', target: 'node18', minify: true, define: { 'process.env.BUNDLED_VERSION': JSON.stringify(version) }, legalComments: 'none',
  // Node 18 has no global crypto, which the diagram library needs.
  banner: { js: "import { createRequire as __cr } from 'node:module'; import { webcrypto as __wc } from 'node:crypto'; globalThis.crypto ??= __wc; const require = __cr(import.meta.url);" },
});
copyFileSync(join(dirname(require.resolve('@resvg/resvg-wasm')), 'index_bg.wasm'), join(vendor, 'resvg.wasm'));
for (const f of readdirSync('assets/fonts')) copyFileSync(join('assets/fonts', f), join(vendor, f));
const chapters = {};
for (const f of readdirSync('assets/starter/chapters').sort()) chapters[f] = readFileSync(join('assets/starter/chapters', f), 'utf8');
writeFileSync(join(vendor, 'starter.json'), JSON.stringify({ model: JSON.parse(readFileSync('assets/starter/model.json', 'utf8')), chapters }));
console.log('Bundled into', out);

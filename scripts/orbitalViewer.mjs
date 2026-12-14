// node scripts/orbitalViewer.mjs <output.html> from the repository root.
// Offline copy of the development review page, with the same motion and two source GLBs.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const path = process.argv[2];
if (!path?.endsWith('.html')) throw new Error('Supply an output .html path outside the repo');
const { outputFiles } = await build({
  entryPoints: ['orbital.js'], bundle: true, minify: true, write: false, format: 'esm',
});
const models = ['orbital-r8', 'ring-gate-2127'];
const assets = Object.fromEntries(models.map(name => [
  name, readFileSync(`asset/models/ring-gate-2127/${name}.glb`, 'base64'),
]));
const html = readFileSync('orbital.html', 'utf8').replace('<script type="module" src="/orbital.js">', () =>
  `<script type="module">window.assets=${JSON.stringify(assets)};\n${outputFiles[0].text}\n`);
writeFileSync(path, html, {flag: 'wx'});

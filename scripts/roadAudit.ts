// Road audit A1 (2026-12-04): reads every road surface, road marking and terrain mesh from the live DEV rotation scene and writes
// artifacts/road-audit/geometry-findings.md, one line per finding (checks and tolerances: scripts/roadAuditCore.ts). Finds only.
// With a Vite DEV server up:  node --experimental-strip-types scripts/roadAudit.ts [cityUrl]   (default $CITY2127_URL or http://127.0.0.1:5173/)
// Re-run the checks on a saved extraction:  node --experimental-strip-types scripts/roadAudit.ts --from=<road-geometry.json>
// The extraction is kept in ~/city2127-evidence/road-audit/road-geometry.json (scripts/roadSweep.ts reads it to place sectors).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, newCityPage } from './capture.mjs';
import { evidenceDir } from './evidence.mjs';
import { audit, findingsMarkdown, type Mesh } from './roadAuditCore.ts';

/** The rotation scene (the only product); its road set is a superset of the standalone page's (west-homes-frontage). */
export const AUDIT_QUERY = '?rotation&nopanel&hour=12&reviewTime=20';

/** Runs in the page: world-space triangles of visible road surfaces (by material), markings (by object name) and terrain. */
export function extractRoadGeometry() {
  const scene = (window as unknown as { cityScene: import('three').Scene }).cityScene, out: Mesh[] = [];
  const surface = new Set(['road', 'sidewalk', 'urban-fill-street']), marking = /(seams|rails|lines|guides?|crossing|markings)$/i;
  const shown = (o: import('three').Object3D | null) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    const mesh = o as import('three').Mesh;
    if (!mesh.isMesh || (mesh as unknown as { isInstancedMesh?: boolean }).isInstancedMesh || !shown(mesh)) return;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const kind = surface.has(material.name) ? 'surface' : material.name === 'landscape' ? 'ground' : marking.test(mesh.name) && !/glow/i.test(mesh.name) ? 'marking' : null;
    if (!kind) return;
    const pos = mesh.geometry.attributes.position, idx = mesh.geometry.index, n = idx ? idx.count : pos.count, tris: number[] = [];
    const v = new (mesh.position.constructor as typeof import('three').Vector3)();
    for (let k = 0; k < n; k++) { v.fromBufferAttribute(pos, idx ? idx.getX(k) : k).applyMatrix4(mesh.matrixWorld); tris.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)); }
    if (tris.length) out.push({ name: mesh.name || mesh.parent?.name || '(unnamed)', material: material.name || '(unnamed)', offset: material.polygonOffset ? material.polygonOffsetFactor : 0, kind, tris });
  });
  return out;
}

export async function readScene(city: string) {
  const browser = await launchBrowser(), errors: string[] = [];
  try {
    const page = await newCityPage(browser, { width: 960, height: 540 }, errors);
    await page.goto(new URL(AUDIT_QUERY, city).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('canvas')?.dataset.fps, null, { timeout: 120000 });
    await page.waitForTimeout(4000); // lot models and the ground repaint settle after the first diagnostics
    return { meshes: await page.evaluate(extractRoadGeometry) as Mesh[], errors };
  } finally { await browser.close(); }
}

const isMain = process.argv[1]?.endsWith('roadAudit.ts');
if (isMain) {
  const from = process.argv.find(a => a.startsWith('--from='))?.slice(7);
  const city = process.argv.slice(2).find(a => !a.startsWith('--')) ?? process.env.CITY2127_URL ?? 'http://127.0.0.1:5173/';
  const git = (args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  let meshes: Mesh[], extracted: string;
  if (from) { meshes = JSON.parse(readFileSync(from, 'utf8')).meshes; extracted = from; }
  else {
    const read = await readScene(city);
    meshes = read.meshes; extracted = join(evidenceDir('road-audit'), 'road-geometry.json');
    writeFileSync(extracted, JSON.stringify({ url: new URL(AUDIT_QUERY, city).href, commit: git(['rev-parse', 'HEAD']), meshes, pageErrors: read.errors }));
  }
  const started = performance.now(), { findings } = audit(meshes);
  const counts = (kind: Mesh['kind']) => `${meshes.filter(m => m.kind === kind).length} meshes, ${meshes.filter(m => m.kind === kind).reduce((n, m) => n + m.tris.length / 9, 0)} triangles`;
  mkdirSync('artifacts/road-audit', { recursive: true });
  writeFileSync('artifacts/road-audit/geometry-findings.md', findingsMarkdown(findings, {
    scene: AUDIT_QUERY, commit: git(['rev-parse', '--short', 'HEAD']), 'road surfaces': counts('surface'), markings: counts('marking'), terrain: counts('ground'),
    'lot footprints': 'docs/QUESTION_ROTATION_PLAN.md §2 (scripts/roadAuditCore.ts FOOTPRINTS)', findings: String(findings.length),
  }));
  const tally = findings.reduce<Record<string, number>>((t, f) => (t[f.check] = (t[f.check] ?? 0) + 1, t), {});
  console.log(`artifacts/road-audit/geometry-findings.md  ${findings.length} findings ${JSON.stringify(tally)}  (${((performance.now() - started) / 1000).toFixed(1)} s; extraction ${extracted})`);
}

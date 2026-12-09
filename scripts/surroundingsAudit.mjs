// Fixed before/after angles of the rotation models' surroundings (surroundings-27), UI hidden, one page per option set:
//   npm run dev -- --port 5180   then   node --experimental-strip-types scripts/surroundingsAudit.mjs <round> [Q01A …] [--hour=12]
// aerial: the lot and its streets from 125 m up; street: eye height from the guest anchor's side; headline: the tour's own stop camera.
// Images: $CITY2127_EVIDENCE_ROOT/surroundings-27/<round>/<id>-<angle>.jpg; the poses used go to poses.json beside them.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, newCityPage } from './capture.mjs';
import { evidenceDir } from './evidence.mjs';
import { GUEST_ANCHORS } from '../src/guestAnchors.ts';
import { HOLOGRAMS } from '../survey/src/shared/hologram.ts';

const args = process.argv.slice(2), round = args.find(a => !a.startsWith('--') && !/^Q0\d[ABC]$/.test(a)) ?? 'before';
const only = args.filter(a => /^Q0\d[ABC]$/.test(a)), hour = args.find(a => a.startsWith('--hour='))?.slice(7) ?? '12';
const base = process.env.CITY2127_URL ?? 'http://127.0.0.1:5180/', dir = evidenceDir(`surroundings-27/${round}`);
const git = a => execFileSync('git', a, { encoding: 'utf8' }).trim();
/** Hand-set angles where the generated ones are blocked; the first round that names one fixes it for every later round. */
const OWN = {
  Q01A: { street: [[-436, 4.2, 4], [-446, 13, -70], 58], anchor: [[-398, 34, -18], [-446, 2, -66], 42] },
  // Q08B's generated aerial cropped the ring street in front of the forecourt, the very edge the forecourt has to reach.
  Q08B: { aerial: [[563, 178, -402], [577.2, 0, -268], 48], street: [[566, 4, -354], [588, 10, -270], 58], anchor: [[520, 40, -325], [577, 2, -272], 42] },
  Q08A: { anchor: [[639, 22, -298.5], [605.4, 1, -292.1], 46], walk: [[532.3, 24, -353.5], [541.7, 0, -304.2], 52] }, Q08C: { anchor: [[603.1, 22, -339.1], [584.1, 1, -312.5], 46], plots: [[558.4, 22, -361.3], [572.9, 0, -318.7], 52] },
  Q05A: { anchor: [[-201, 2.9, -126.5], [-199.1, 1.4, -136.5], 58] }, // under the crowns
  Q01B: { land: [[-395, 95, 20], [-447, 0, -72], 48], quay: [[-506, 10, -44], [-478, 0, -66], 52], steps: [[-428, 14, -6], [-441, 0, -36], 56] },
  Q01C: { land: [[-395, 95, 20], [-447, 0, -72], 48], quay: [[-428, 16, -12], [-446, 0, -52], 50], anchor: [[-494, 16, -78], [-464, 2, -98], 46] }, // the quay from the city side
  Q09A: { street: [[0, 2.6, -262], [34, 7, -300], 58], anchor: [[-12, 34, -356], [38, 2, -306], 42] },
  Q09B: { anchor: [[12, 26, -366], [36, 0, -326], 46], court: [[17, 4.4, -345], [45, 2.4, -322], 58] }, Q09C: { anchor: [[12, 26, -366], [36, 0, -326], 46] },
};
/** Every later round repeats the poses of the round called `before`, whatever the anchors and tour stops have become. */
const beforeFile = join(evidenceDir('surroundings-27/before'), 'poses.json'), frozen = round !== 'before' && existsSync(beforeFile) ? JSON.parse(readFileSync(beforeFile, 'utf8')) : {};
const file = join(dir, 'poses.json'), log = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const browser = await launchBrowser();
try {
  for (const option of 'ABC') {
    const ids = Array.from({ length: 9 }, (_, i) => `Q0${i + 1}${option}`).filter(id => !only.length || only.includes(id));
    if (!ids.length) continue;
    const errors = [], page = await newCityPage(browser, { width: 1600, height: 900 }, errors);
    await page.goto(`${base}?rotation&nopanel&hour=${hour}&reviewTime=20&jump=${Array.from({ length: 9 }, (_, i) => `Q0${i + 1}:${option}`).join(',')}`);
    for (const id of ids) await page.waitForFunction(name => window.cityScene?.getObjectByName(name)?.visible, HOLOGRAMS[id].root, { timeout: 180000 });
    await page.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' });
    await page.waitForTimeout(15000);
    for (const id of ids) {
      const [stop] = await page.evaluate(q => window.cityTourStops(q), { [id.slice(0, 3)]: option });
      const { at, look } = GUEST_ANCHORS[id], d = Math.hypot(look[0] - at[0], look[1] - at[2]), ux = (look[0] - at[0]) / d, uz = (look[1] - at[2]) / d;
      const [tx, , tz] = stop.target, [px, , pz] = stop.position, r = Math.hypot(px - tx, pz - tz), vx = (px - tx) / r, vz = (pz - tz) / r;
      const poses = {
        aerial: [[tx + vx * 105, 125, tz + vz * 105], [tx, 0, tz], 48],
        street: [[at[0] - ux * 9, at[1] + 1.9, at[2] - uz * 9], [at[0] + ux * 12, at[1] + 3.2, at[2] + uz * 12], 58],
        anchor: [[at[0] - ux * 13, at[1] + 8, at[2] - uz * 13], [at[0] + ux * 2, at[1] + 1, at[2] + uz * 2], 46],
        headline: [stop.position, stop.target, stop.fov ?? 42], ...OWN[id], ...frozen[id]?.poses,
      };
      for (const [angle, [p, t, fov]] of Object.entries(poses)) {
        await page.evaluate(([p, t, fov]) => window.cityPose(p, t, fov, .5), [p, t, fov]);
        // The `anchor` angle pins where the guest character stands now (magenta) and, in a later round, where it stood before (white).
        await page.evaluate(async ([show, now, was]) => {
          const T = await import('/node_modules/.vite/deps/three.js'), scene = window.cityScene;
          scene.getObjectByName('audit-pins')?.removeFromParent();
          if (!show) return;
          const pins = new T.Group(); pins.name = 'audit-pins'; scene.add(pins);
          for (const [p, color] of [[now, '#ff00aa'], ...(was && was.join() !== now.join() ? [[was, '#ffffff']] : [])]) {
            const m = new T.Mesh(new T.ConeGeometry(.7, 5, 12).rotateX(Math.PI).translate(0, 2.5, 0), new T.MeshBasicMaterial({ color, toneMapped: false }));
            m.position.set(...p); pins.add(m);
          }
        }, [angle === 'anchor', at, frozen[id]?.anchor]);
        await page.waitForTimeout(1800);
        await page.screenshot({ path: join(dir, `${id}-${angle}.jpg`), type: 'jpeg', quality: 88 });
      }
      log[id] = { poses, anchor: at, hour, commit: git(['rev-parse', 'HEAD']), dirty: git(['status', '--porcelain', '--untracked-files=no']) !== '' };
      console.log(id, HOLOGRAMS[id].root);
    }
    if (errors.length) console.log('page errors', [...new Set(errors)]);
    await page.close();
  }
} finally { await browser.close(); writeFileSync(file, `${JSON.stringify(log, null, 1)}\n`); }

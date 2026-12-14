// node run.mjs cellA cellB ...  — runs the named cells back to back on one big screen and one iPad.
import { launch, openScreen, openIpad, ipadKit, cell, waitClean, state, tour, sleep, consoleApi, bootScreen, SURVEY } from './rig.mjs';
import { cells } from './cells.mjs';

const names = process.argv.slice(2);
const rig = {};
const browser = await launch();
console.log('booting screen…');
await openScreen(browser, rig);
console.log(`screen booted in ${rig.screenBootS}s, errors: ${rig.screenErrors.length}`);
await openIpad(browser, rig);
const results = [];
for (const name of names) {
  const c = cell(name, rig), k = ipadKit(rig);
  rig.screenErrors.length = 0; rig.ipadErrors.length = 0;
  let verdict;
  try {
    const clean0 = await waitClean(rig, 240);
    if (!clean0.ok) c.log(`not clean at start: ${JSON.stringify(clean0)}`);
    verdict = await cells[name]({ rig, k, c, state, tour, sleep, consoleApi, waitClean, openIpad: q => openIpad(browser, rig, q), bootScreen, SURVEY });
  } catch (error) {
    await c.shot('error');
    verdict = { pass: false, notes: `threw: ${error.message}` };
  }
  verdict.screenErrors = [...rig.screenErrors]; verdict.ipadErrors = [...rig.ipadErrors];
  if (verdict.screenErrors.length || verdict.ipadErrors.length) verdict.pass = false;
  c.done(verdict); results.push({ name, ...verdict });
  await sleep(1500);
}
console.log(JSON.stringify(results.map(r => [r.name, r.pass, r.notes]), null, 1));
await browser.close();

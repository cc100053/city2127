// Question rotation lot runtime (QUESTION_ROTATION_PLAN 2.2), Q02, Q03 and Q09 so far: each of Q02's three models owns its own lot (LOTS
// in layout.ts) and a rotation run shows exactly the one its Q02 option names, the other two lots standing vacant. Q09's three options
// share the SW lot: A is the calendar hall (owner 2026-12-01), B the reconfigurable hall, C the airship module shelf (owner 2026-12-04;
// the earlier event shelf stands down in every rotation run). Q03's share the drawer housing lot: A is the drawer housing, B the engawa
// car housing (owner 2026-12-03), C has no model yet (owner 2026-11-19), so the housing fades and its loop road stays. Q07's share the pod-frame tower lot (the retired housing U site): A is the tensegrity floors, B the pod-frame
// tower and C the strata tower (owner 2026-12-01), one model shown at a time. Q05's share the NE PARK lot: A is the reverse air conditioner on its own cooled lawn and B
// the breathing giant leaf on its own shaded lawn and C the snow-cloud fountain over its own snowfield, each standing in place of
// the NE park. Version4 runs never engage it, so
// their city stays as built: the hydro terrace, drawer housing and pod tower as fixed background, the bay flower vacant, the farm on
// the energy vote, SW on its Meter band, the NE park.
import type { Object3D, Scene } from 'three';
import { fadeFinishes, ownFinishes, type EnergyRuntime } from './energyRuntime.ts';
import type { CommonsPlazaRuntime } from './siteBuilders/commonsPlaza.ts';
import type { SharingDistrict } from './districtMeters.ts';
import { LOTS } from './layout.ts';
import { q03Model, q05Model, q07Model, q09Model, Q09_STAGGER } from './rotationLayout.ts';
import { NEW_LOT_MODELS, NEW_LOT_OPTIONS, NEW_LOT_QUESTIONS, type NewLotOption } from './newRotationLots.ts';
import { BAY_FLOWER_SHOWN } from './bayFlower.ts';
import { FUSION_PLANT_ROOT } from './fusionPlant.ts';
import { Q04_COURT } from './q04Court.ts';
import { VACANT_FILL } from './urbanFill.ts';
import { SITE_TRANSITION_SECONDS } from './siteBuilders/siteRuntime.ts';

/** What each Q02 lot shows; `farm` undefined hands the farm back to the energy vote. Rotation runs never show the farm: Q02-C is the
 *  fusion plant (owner 2026-12-04), so the farm stays a version4 energy carrier and its DEV scene. */
export type Q02Models = { hydro: boolean; flower: boolean; fusion: boolean; farm: boolean | undefined };

/** Q02 option → its one shown model (A hydro terrace, B bay flower, C fusion plant); no or an unknown option → the version4 city. */
export function q02Models(option: string | undefined, flowerDefault = false): Q02Models {
  if (option === 'A' || option === 'B' || option === 'C') return { hydro: option === 'A', flower: option === 'B', fusion: option === 'C', farm: false };
  return { hydro: true, flower: flowerDefault, fusion: false, farm: undefined };
}

/** Q09 option → whether the SW Meter site (the earlier event shelf) stands down: every rotation option shows its own model on the lot
 *  (q09Model); no or an unknown option hands the lot back to the SW Meter band (false). */
export const q09Vacant = (option: string | undefined) => q09Model(option) !== undefined;

/** Q03 option → whether the drawer housing stands: A and no or an unknown option show it (the version4 city); B shows the engawa car
 *  housing in its place, C the glowing-eave garden housing. */
export const q03Housing = (option: string | undefined) => q03Model(option) === 'drawer';

/** Q07 option → whether the pod-frame tower stands: B and no or an unknown option show it (the version4 city); A and C show their
 *  own model on the lot instead (q07Model). */
export const q07Tower = (option: string | undefined) => option !== 'A' && option !== 'C';

export { q03Model, q05Model, q07Model, q09Model };

/** The Q05 shared park surround (C-R2b): ring walk, link walks and planting round the NE PARK plinth, loaded by main.ts under this
 *  name. It is the same for the NE park and all three Q05 models, so LotRuntime never fades it. */
export const PARK_SURROUND = 'q05-park-surround-2127';

/** Scene names main.ts gives the Q07-A and Q07-C GLB roots once loaded (the folder names, like the pod-frame tower's). */
export const TENSEGRITY_FLOORS = 'q06a-tensegrity-floors-2127';
export const STRATA_TOWER = 'q06c-strata-tower-2127';
/** Scene name main.ts gives the Q03-B engawa car housing's GLB root once loaded. */
export const ENGAWA_HOUSING = 'q03b-engawa-car-housing-2127';
/** Scene name main.ts gives the Q03-C glowing-eave garden housing's GLB root once loaded. */
export const GARDEN_EAVE_HOUSING = 'q03c-garden-eave-housing-2127';
/** Scene names main.ts gives the Q09 GLB roots once loaded: A the calendar hall, B the reconfigurable hall, C the airship module shelf. */
export const CALENDAR_HALL = 'q08a-calendar-hall-2127';
export const RECONFIG_HALL = 'q08b-reconfigurable-hall-2127';
export const AIRSHIP_SHELF = 'q08c-module-shelf-2127';
const Q09_ROOTS = { hall: CALENDAR_HALL, reconfig: RECONFIG_HALL, shelf: AIRSHIP_SHELF } as const;
type Q09Model = keyof typeof Q09_ROOTS;

/** One lot's model fading over the shared 3-second site transition. It touches the scene only once set, and gives its meshes their
 *  own materials (ownFinishes) only once the model has loaded, so a version4 run keeps the shared materials. */
/** The fixed street pieces that lead only to the SW Meter site (src/streetKit.ts eventShelfAccess), and its civic light mast (src/cityRig.ts). */
/** Sharing courts (src/districtMeters.ts) on the moved Q06-A lot, world [x, z]. */
const Q06A_COURTS = [[-385, 290], [-460, 290]] as const;
const SW_ACCESS = ['event-shelf-drive', 'event-shelf-forecourt', 'event-shelf-access-guides', 'civic-mast-sw',
  // The frozen NW AUTO HUB's walk, ramp and landing (src/streetKit.ts automationHubAccess): the moved halls stand on its ground. Its spur
  // from the avenue stays as the halls' service drive (rex 2026-12-05: their ground had no road in).
  'automation-hub-walk', 'automation-hub-ramp', 'automation-hub-landing'] as const;

class LotFade {
  private amount: number; private from: number; private to: number; private start = 0; private engaged = false;
  private targets?: Object3D[]; private finishes?: ReturnType<typeof ownFinishes>; private applied = -1;
  private readonly find: () => { targets: Object3D[]; loaded: boolean } | undefined;
  private readonly seconds: number;
  constructor(find: () => { targets: Object3D[]; loaded: boolean } | undefined, initial: number, seconds = SITE_TRANSITION_SECONDS) {
    this.find = find; this.seconds = seconds; this.amount = this.from = this.to = initial;
  }
  set(to: number, now: number, immediate: boolean) {
    if (!immediate && this.engaged && to === this.to) return;
    this.engaged = true; this.from = immediate ? to : this.amount; this.to = to; this.start = now; this.applied = -1;
  }
  get shown() { return this.to; }
  get drawn() { return this.targets?.some(target => target.visible) ?? false; }
  /** The drawn amount (0 … 1) at the last update. */
  get level() { return this.amount; }
  update(now: number, reducedMotion: boolean) {
    if (!this.engaged) return;
    const t = reducedMotion ? 1 : Math.min(1, Math.max(0, (now - this.start) / this.seconds)), eased = t * t * (3 - 2 * t);
    this.amount = this.from + (this.to - this.from) * eased;
    if (!this.finishes) {
      const found = this.find();
      if (!found) return;
      this.targets = found.targets;
      if (found.loaded) { this.finishes = found.targets.flatMap(ownFinishes); this.applied = -1; }
    }
    if (this.amount === this.applied) return;
    this.applied = this.amount;
    for (const target of this.targets!) target.visible = this.amount > .001;
    if (this.finishes) fadeFinishes(this.finishes, this.amount);
  }
}

// Q06 spends the first half of the normal change window retiring the old site, then the second half opening the next.
const Q06_PHASE_SECONDS = SITE_TRANSITION_SECONDS / 2;

export class LotRuntime {
  private readonly hydro: LotFade;
  private readonly flower: LotFade;
  private readonly fusion: LotFade;
  private readonly fusionVacancy: LotFade;
  private readonly housing: LotFade;
  private readonly engawa: LotFade;
  private readonly gardenEave: LotFade;
  private readonly tower: LotFade;
  private readonly floors: LotFade;
  private readonly strata: LotFade;
  private readonly q09Fades: Record<Q09Model, LotFade>;
  private readonly reverseAc: LotFade;
  private readonly breathingLeaf: LotFade;
  private readonly snowCloud: LotFade;
  private readonly nePark: LotFade;
  private readonly autoHub: LotFade;
  private readonly newModels;
  private readonly q06Models;
  private q06Option?: NewLotOption;
  private q06Request?: { option?: NewLotOption; at: number; immediate: boolean; awaitingAsset: boolean };
  private engaged = false;
  private q03Engaged = false;
  private q07Engaged = false;
  private q05Engaged = false;
  private q09Engaged = false;
  private readonly swAccess: () => Object3D[];
  private q09?: string;
  /** When each Q09 model's fade-in started (−Infinity: shown as built), for its arrival motion. */
  private readonly q09Arrived: Record<Q09Model, number> = { hall: -Infinity, reconfig: -Infinity, shelf: -Infinity };
  private readonly energy?: Pick<EnergyRuntime, 'setFarmOverride'>;
  private readonly commons?: Pick<CommonsPlazaRuntime, 'setVacant'>;
  private readonly flowerDefault: boolean;
  private readonly sharing?: Pick<SharingDistrict, 'courtAt' | 'setCourtKeep'>;
  /** `flowerDefault`: the version4 bay flower state (DEV `?bayFlower=1` shows it, see bayFlowerShown); `commons` the SW focal runtime;
   *  `sharing` the frozen sharing district, whose court on the NE PARK lot follows the NE park (it stands under the Q05 tower's lawn). */
  constructor(scene: Scene, energy?: Pick<EnergyRuntime, 'setFarmOverride'>, flowerDefault = false, commons?: Pick<CommonsPlazaRuntime, 'setVacant'>,
    sharing?: Pick<SharingDistrict, 'courtAt' | 'setCourtKeep'>) {
    this.energy = energy; this.flowerDefault = flowerDefault; this.commons = commons; this.sharing = sharing;
    sharing?.setCourtKeep(sharing.courtAt(Q04_COURT.x, Q04_COURT.z), 0); // the Q04 neighbours' court stands there (src/q04Court.ts)
    this.swAccess = () => SW_ACCESS.flatMap(name => scene.getObjectByName(name) ?? []);
    const hiddenModel = (id: string, seconds = SITE_TRANSITION_SECONDS) => {
      let root: Object3D | undefined;
      return new LotFade(() => {
        root ??= scene.getObjectByName(id);
        return root && { targets: [root], loaded: true };
      }, 0, seconds);
    };
    this.newModels = NEW_LOT_QUESTIONS.flatMap(question => NEW_LOT_OPTIONS.map(option => ({
      question, option, fade: hiddenModel(NEW_LOT_MODELS[question][option].id, question === 'Q06' ? Q06_PHASE_SECONDS : undefined),
    })));
    this.q06Models = this.newModels.filter(model => model.question === 'Q06').map(model => ({
      ...model, ready: () => Boolean(scene.getObjectByName(NEW_LOT_MODELS.Q06[model.option].id)),
    }));
    // Looked up until each GLB has loaded (the roots once, then only their own subtrees).
    let hydro: Object3D | undefined, flower: Object3D | undefined, housing: Object3D | undefined, tower: Object3D | undefined;
    let floors: Object3D | undefined, strata: Object3D | undefined;
    let reverseAc: Object3D | undefined, breathingLeaf: Object3D | undefined, snowCloud: Object3D | undefined, nePark: Object3D | undefined;
    this.hydro = new LotFade(() => {
      hydro ??= scene.getObjectByName('q02a-hydro-terrace');
      return hydro && { targets: [hydro], loaded: !!hydro.getObjectByName('q02a-hydro-terrace-glb') };
    }, 1);
    this.flower = new LotFade(() => {
      flower ??= scene.getObjectByName('q02b-bay-flower');
      // Pivot (2026-12-04): the shore station moved offshore with the flower (src/lotPlacement.ts q02b), so it shows and hides with it.
      const nodes = [...BAY_FLOWER_SHOWN, 'Q02B_ShoreStation'].map(name => flower?.getObjectByName(name));
      return nodes.every(Boolean) ? { targets: nodes as Object3D[], loaded: true } : undefined;
    }, flowerDefault ? 1 : 0);
    // Q02-C fusion plant: main.ts names it once loaded and baked; hidden until a rotation run shows it.
    let fusion: Object3D | undefined;
    this.fusion = new LotFade(() => {
      fusion ??= scene.getObjectByName(FUSION_PLANT_ROOT);
      return fusion && { targets: [fusion], loaded: true };
    }, 0);
    // The Q02-C lot's pod parks and yards (src/urbanFill.ts VACANT_FILL) stand while the plant does not, and fade against it.
    let vacancy: Object3D | undefined;
    this.fusionVacancy = new LotFade(() => {
      vacancy ??= scene.getObjectByName(VACANT_FILL);
      return vacancy && { targets: [vacancy], loaded: true };
    }, 1);
    // main.ts names the drawer housing (with its foundation pad) only once its GLB has loaded and baked, so a found root is complete.
    this.housing = new LotFade(() => {
      housing ??= scene.getObjectByName('drawer-housing-2127');
      return housing && { targets: [housing], loaded: true };
    }, 1);
    // Q03-B engawa car housing on the same lot: main.ts names it once loaded; hidden until a rotation run shows it.
    let engawa: Object3D | undefined;
    this.engawa = new LotFade(() => {
      engawa ??= scene.getObjectByName(ENGAWA_HOUSING);
      return engawa && { targets: [engawa], loaded: true };
    }, 0);
    // Q03-C glowing-eave garden housing on the same lot: main.ts names it once loaded; hidden until a rotation run shows it.
    let gardenEave: Object3D | undefined;
    this.gardenEave = new LotFade(() => {
      gardenEave ??= scene.getObjectByName(GARDEN_EAVE_HOUSING);
      return gardenEave && { targets: [gardenEave], loaded: true };
    }, 0);
    // Likewise the pod-frame tower: main.ts names it once its GLB has loaded and baked.
    this.tower = new LotFade(() => {
      tower ??= scene.getObjectByName('pod-frame-tower-2127');
      return tower && { targets: [tower], loaded: true };
    }, 1);
    // Q07-A tensegrity floors and Q07-C strata tower on the same lot: main.ts names each once loaded; hidden until a rotation run shows it.
    this.floors = new LotFade(() => {
      floors ??= scene.getObjectByName(TENSEGRITY_FLOORS);
      return floors && { targets: [floors], loaded: true };
    }, 0);
    this.strata = new LotFade(() => {
      strata ??= scene.getObjectByName(STRATA_TOWER);
      return strata && { targets: [strata], loaded: true };
    }, 0);
    // Q09's three models on the SW lot: main.ts names each once loaded; hidden until a rotation run shows it in place of the shelf.
    this.q09Fades = Object.fromEntries((Object.keys(Q09_ROOTS) as Q09Model[]).map(model => {
      let root: Object3D | undefined;
      return [model, new LotFade(() => {
        root ??= scene.getObjectByName(Q09_ROOTS[model]);
        return root && { targets: [root], loaded: true };
      }, 0)];
    })) as Record<Q09Model, LotFade>;
    // The reverse air conditioner: main.ts names it once its GLB has loaded and baked; it stands hidden until a rotation run shows Q05-A.
    this.reverseAc = new LotFade(() => {
      reverseAc ??= scene.getObjectByName('q05a-reverse-ac-2127');
      return reverseAc && { targets: [reverseAc], loaded: true };
    }, 0);
    // Likewise the breathing giant leaf, hidden until a rotation run shows Q05-B.
    this.breathingLeaf = new LotFade(() => {
      breathingLeaf ??= scene.getObjectByName('q05b-breathing-leaf-2127');
      return breathingLeaf && { targets: [breathingLeaf], loaded: true };
    }, 0);
    // And the snow-cloud fountain, hidden until a rotation run shows Q05-C.
    this.snowCloud = new LotFade(() => {
      snowCloud ??= scene.getObjectByName('q05c-snow-cloud-2127');
      return snowCloud && { targets: [snowCloud], loaded: true };
    }, 0);
    // The NE park they replace (the frozen tier-0 Meter site); its own finishes once the park's tree GLB is in, so the trees fade too.
    // 2027→2127 pivot (rex 2026-12-04): Q09's halls took the frozen NW AUTO HUB's ground (src/lotPlacement.ts q09), so a rotation run
    // puts the hub away; version4 views keep it.
    let autoHub: Object3D | undefined;
    this.autoHub = new LotFade(() => {
      autoHub ??= scene.getObjectByName('survey-site-nw');
      return autoHub && { targets: [autoHub], loaded: true };
    }, 1);
    this.nePark = new LotFade(() => {
      nePark ??= scene.getObjectByName('survey-site-ne');
      return nePark && { targets: [nePark], loaded: !!nePark.getObjectByName('park-tree-glb-instances') };
    }, 1);
  }
  /** Shows the Q02 lots for `option` (a rotation run's shown option), fading from `now` (held until then when ahead) unless `immediate`;
   *  undefined after a rotation run restores the version4 city, and before one leaves the scene untouched. */
  setQ02(option: string | undefined, now: number, immediate: boolean) {
    if (option === undefined && !this.engaged) return;
    this.engaged = option !== undefined || this.engaged;
    const models = q02Models(option, this.flowerDefault);
    this.hydro.set(models.hydro ? 1 : 0, now, immediate);
    this.flower.set(models.flower ? 1 : 0, now, immediate);
    this.fusion.set(models.fusion ? 1 : 0, now, immediate);
    this.fusionVacancy.set(models.fusion ? 0 : 1, now, immediate);
    this.energy?.setFarmOverride(models.farm, now, immediate);
  }
  /** Shows Q09 `option`'s model on the SW lot (A the calendar hall, B the reconfigurable hall, C the airship module shelf) from `now`
   *  unless `immediate`: the arriving model starts once the leaving one is half faded (Q09_STAGGER) and then plays its arrival (its
   *  own clock from `q09Arrival`). Undefined after a rotation run hands SW back to its Meter band (the earlier event shelf), and
   *  before one leaves it untouched. */
  setQ08(option: string | undefined, now: number, immediate: boolean) {
    if (option === undefined && !this.q09Engaged) return;
    this.q09Engaged = option !== undefined || this.q09Engaged;
    const was = q09Model(this.q09), next = q09Model(option);
    this.q09 = option;
    const delay = !immediate && was !== next ? Q09_STAGGER.arriveAfter : 0;
    if (next && (immediate || was !== next)) this.q09Arrived[next] = immediate ? -Infinity : now + delay;
    this.commons?.setVacant(q09Vacant(option), now, immediate);
    this.autoHub.set(q09Vacant(option) ? 0 : 1, now, true);
    for (const model of Object.keys(this.q09Fades) as Q09Model[]) {
      if (model === next) this.q09Fades[model].set(1, now + delay, immediate);
      else this.q09Fades[model].set(0, now, immediate);
    }
  }
  /** Shows Q03 `option`'s model on the drawer-housing lot (A the drawer housing, B the engawa car housing, C the glowing-eave garden
   *  housing) over the shared transition from `now`
   *  unless `immediate`. Undefined after a rotation run restores the housing, and before one leaves it untouched. */
  setQ03(option: string | undefined, now: number, immediate: boolean) {
    if (option === undefined && !this.q03Engaged) return;
    this.q03Engaged = true;
    const shown = q03Model(option);
    this.housing.set(shown === 'drawer' ? 1 : 0, now, immediate);
    this.engawa.set(shown === 'engawa' ? 1 : 0, now, immediate);
    this.gardenEave.set(shown === 'eave' ? 1 : 0, now, immediate);
  }
  /** Shows Q07 `option`'s model on the pod-tower lot (A the tensegrity floors, B the pod-frame tower, C the strata tower) over the
   *  shared transition from `now` unless `immediate`. Undefined after a rotation run restores the tower, and before one leaves it untouched. */
  setQ06(option: string | undefined, now: number, immediate: boolean) {
    if (option === undefined && !this.q07Engaged) return;
    this.q07Engaged = true;
    const shown = q07Model(option);
    this.tower.set(shown === 'tower' ? 1 : 0, now, immediate);
    this.floors.set(shown === 'floors' ? 1 : 0, now, immediate);
    this.strata.set(shown === 'strata' ? 1 : 0, now, immediate);
  }
  /** Shows Q05 `option`'s model in place of the NE park (A the reverse air conditioner, B the breathing giant leaf, C the snow-cloud
   *  fountain) over the shared transition from `now` unless `immediate`. Undefined after a rotation run restores the park, and
   *  before one leaves it untouched. */
  setQ05(option: string | undefined, now: number, immediate: boolean) {
    if (option === undefined && !this.q05Engaged) return;
    this.q05Engaged = true;
    const shown = q05Model(option);
    this.reverseAc.set(shown === 'tower' ? 1 : 0, now, immediate);
    this.breathingLeaf.set(shown === 'leaf' ? 1 : 0, now, immediate);
    this.snowCloud.set(shown === 'cloud' ? 1 : 0, now, immediate);
    this.nePark.set(shown ? 0 : 1, now, immediate);
  }
  /** These lots exist only in rotation runs. Legacy views restore the empty foreground immediately. */
  setNewLots(shown: Readonly<Record<string, string>> | undefined, now: number, immediate: boolean) {
    for (const { question, option, fade } of this.newModels) {
      if (question === 'Q06') continue;
      const next = shown?.[question] === option ? 1 : 0;
      if (next || fade.shown) fade.set(next, now, immediate);
      else if (immediate && fade.level) fade.set(0, now, true);
    }
    const option = NEW_LOT_OPTIONS.find(id => id === shown?.Q06);
    if (immediate || option !== this.q06Option) {
      this.q06Option = option;
      const target = this.q06Models.find(model => model.option === option);
      this.q06Request = { option, at: now, immediate, awaitingAsset: target !== undefined && !target.ready() };
    }
  }

  private startQ06Change(now: number, reducedMotion: boolean) {
    const request = this.q06Request;
    if (!request) return;
    const incoming = this.q06Models.find(model => model.option === request.option);
    const settle = request.immediate || reducedMotion;
    // Keep the shown model and its bridge usable while a live target is still loading.
    if (!settle && now < request.at) {
      if (incoming?.ready()) request.awaitingAsset = false;
      return;
    }
    if (!settle && incoming && !incoming.ready()) {
      request.awaitingAsset = true;
      return;
    }
    const at = settle || request.awaitingAsset ? now : request.at;
    const outgoing = this.q06Models.filter(model => model !== incoming);
    const stagger = !settle && outgoing.some(model => model.fade.drawn);
    for (const model of outgoing) model.fade.set(0, at, settle);
    incoming?.fade.set(1, at + (stagger ? Q06_PHASE_SECONDS : 0), settle);
    this.q06Request = undefined;
  }
  /** A Q09 model's drawn fade level and when its fade-in started (−Infinity: shown as built), for its arrival motion. */
  q09Arrival(model: Q09Model) { return { level: this.q09Fades[model].level, openAt: this.q09Arrived[model] }; }
  /** The calendar hall's arrival (its walls fall open and the audience comes in, src/calendarHall.ts). */
  hallState() { return this.q09Arrival('hall'); }
  getDiagnostics() {
    return { hydro: this.hydro.shown, flower: this.flower.shown, fusion: this.fusion.shown, housing: this.housing.shown, engawa: this.engawa.shown, gardenEave: this.gardenEave.shown, tower: this.tower.shown, floors: this.floors.shown,
      strata: this.strata.shown, hall: this.q09Fades.hall.shown, reconfig: this.q09Fades.reconfig.shown, airshipShelf: this.q09Fades.shelf.shown, reverseAc: this.reverseAc.shown,
      breathingLeaf: this.breathingLeaf.shown, snowCloud: this.snowCloud.shown,
      newLots: Object.fromEntries(NEW_LOT_QUESTIONS.map(question => [question, this.newModels
        .filter(model => model.question === question && model.fade.drawn).map(model => model.option)])) };
  }
  update(now: number, reducedMotion: boolean) {
    this.hydro.update(now, reducedMotion);
    this.flower.update(now, reducedMotion);
    this.fusion.update(now, reducedMotion);
    this.fusionVacancy.update(now, reducedMotion);
    this.housing.update(now, reducedMotion);
    this.engawa.update(now, reducedMotion);
    this.gardenEave.update(now, reducedMotion);
    this.tower.update(now, reducedMotion);
    this.floors.update(now, reducedMotion);
    this.strata.update(now, reducedMotion);
    for (const fade of Object.values(this.q09Fades)) fade.update(now, reducedMotion);
    this.reverseAc.update(now, reducedMotion);
    this.breathingLeaf.update(now, reducedMotion);
    this.snowCloud.update(now, reducedMotion);
    this.nePark.update(now, reducedMotion);
    this.autoHub.update(now, reducedMotion);
    // The old SW lot's access drive, forecourt and light mast serve only the event shelf: a Q09 option moves the halls away, so they go with it;
    // the stood-down hub's access goes too, since the halls now stand on its ground.
    if (this.q09Engaged) for (const access of this.swAccess()) access.visible = !q09Vacant(this.q09);
    this.startQ06Change(now, reducedMotion);
    for (const { fade } of this.newModels) fade.update(now, reducedMotion);
    if (this.q05Engaged) this.sharing?.setCourtKeep(this.sharing.courtAt(LOTS['ne-park'].x, LOTS['ne-park'].z), this.nePark.level);
    // Two old sharing courts stand where the Q06-A refuge moved to: one cut through its track. They go while it stands.
    const refuge = this.q06Models.find(model => model.option === 'A')!.fade.level;
    for (const [x, z] of Q06A_COURTS) this.sharing?.setCourtKeep(this.sharing.courtAt(x, z), 1 - refuge);
  }
}

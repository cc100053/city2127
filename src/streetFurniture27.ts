// 2027 Odaiba road furniture (Pass 8): signals, signs, street lights and kerbside furniture, placed from the bake
// (asset/models/odaiba2027/furniture27.json, scripts/bake2027Furniture.mjs) and drawn with the shared JP street kit (src/jpStreetKit27.ts).
// Repeated models are InstancedMeshes (one per part and material); unique sign faces are one merged mesh on the sign atlas.
// `update(t, camera)` runs the signal controllers (src/signals27.ts) on the lamp lenses' instance colours, and hides the small kerbside
// parts from high and far cameras; `night(dark)` lights the luminaires (off by day), `setStreetLights('on' | 'off' | 'auto')` overrides.
import * as T from 'three';
import layoutJson from '../asset/models/odaiba2027/furniture27.json' with { type: 'json' };
import { city2027Map, groundAt, Ground } from './city2027Map.ts';
import { createSignalControl, SIGNAL_TIMING, type IntersectionData, type HeadData } from './signals27.ts';
import * as K from './jpStreetKit27.ts';

type XZ = readonly [number, number];
export type FurnitureLayout = typeof layoutJson & { intersections: IntersectionData[] };
export const FURNITURE_2027 = layoutJson as unknown as FurnitureLayout;

/** A lamp Empty of the 2027 GLBs (LAMP27_road / _pedestrian / _bollard / _deck): world foot, height, its kind. */
export type LampPose = { position: T.Vector3; quaternion: T.Quaternion; height: number; kind: string };
export type LightType = 'single' | 'double' | 'walkway' | 'garden';

/** Nearest asphalt within `reach` m of (x, z) on the plan map, as a unit direction, or null. */
function towardRoad(x: number, z: number, reach = 14): [number, number] | null {
  let best: [number, number] | null = null, dist = Infinity;
  for (let r = 2; r <= reach; r += 2) for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (groundAt(px, pz) === Ground.Road && r < dist) { dist = r; best = [Math.cos(a), Math.sin(a)]; }
    if (best) return best;
  }
  return best;
}
/** The guideway's deck as plan segments with their heights (the plan map's rail lines). */
const railSegments = () => (city2027Map().rails ?? []).flatMap(r => r.p.slice(1).map((q, i) => [r.p[i], q] as const));
/** Distance in plan from (x, z) to the guideway and the deck height there, or null when farther than `reach`. */
export function underGuideway(x: number, z: number, reach = 7) {
  let best: { d: number; y: number } | null = null;
  for (const [a, b] of railSegments()) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L));
    const d = Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z);
    if (d < reach && (!best || d < best.d)) best = { d, y: a[2] + (b[2] - a[2]) * u };
  }
  return best;
}
/** Every pole the furniture stands on (signals and signs), plan [x, z]. */
export function furniturePoles(layout = FURNITURE_2027): XZ[] {
  return [...layout.intersections.flatMap(j => j.poles.map(p => [p.x, p.z] as XZ)),
    ...[layout.directionSigns, layout.speedSigns, layout.stopSigns, layout.noEntry, layout.busStops].flat().map(s => [s.x, s.z] as XZ)];
}
/** Which street lights stay and as which type: a road light in a median (asphalt on both sides within 8 m) is the double type; lights
 *  within 2.5 m of a signal or sign pole, standing under the guideway deck or within 6 m of a kept light of the same type are left out. */
export function planLights(lamps: readonly LampPose[], layout = FURNITURE_2027) {
  const poles = furniturePoles(layout), kept: (LampPose & { type: LightType; arm: [number, number] | null })[] = [], dropped: { pose: LampPose; why: string }[] = [];
  // The bake's mesh probes (scripts/bake2027Furniture.mjs): lamps on asphalt or inside a building are left out, the rest stand on the surface.
  const probed = (layout as { lamps?: { snap: number[][]; drop: (number | string)[][] } }).lamps;
  const match = <R extends readonly unknown[]>(list: readonly R[] | undefined, x: number, z: number) => list?.find(r => Math.hypot((r[0] as number) - x, (r[1] as number) - z) < .05);
  for (const source of lamps) {
    const { x, z } = source.position;
    const gone = match(probed?.drop, x, z);
    if (gone) { dropped.push({ pose: source, why: String(gone[2]) }); continue; }
    const snap = match(probed?.snap, x, z), lamp = snap ? { ...source, position: source.position.clone().setY(snap[2] as number) } : source;
    if (poles.some(([px, pz]) => Math.hypot(px - x, pz - z) < 2.5)) { dropped.push({ pose: lamp, why: 'signal or sign pole' }); continue; }
    const rail = underGuideway(x, z, 6.5);
    if (rail && rail.y - 1.8 - lamp.position.y < lamp.height + 1) { dropped.push({ pose: lamp, why: 'under the guideway' }); continue; }
    let type: LightType = lamp.kind === 'bollard' ? 'garden' : lamp.kind === 'pedestrian' || lamp.kind === 'deck' || lamp.height < 6 ? 'walkway' : 'single';
    let arm: [number, number] | null = null;
    if (type === 'single') {
      arm = towardRoad(x, z);
      const both = arm && [4, 6, 8].some(r => groundAt(x - arm![0] * r, z - arm![1] * r) === Ground.Road);
      if (both) type = 'double';
      if (!arm) type = 'walkway';
    }
    if (kept.some(k => k.type === type && k.position.distanceTo(lamp.position) < 6)) { dropped.push({ pose: lamp, why: 'too close to another light' }); continue; }
    kept.push({ ...lamp, type, arm });
  }
  return { kept, dropped };
}

const yawQ = (yaw: number) => new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw);
const at = (x: number, y: number, z: number, yaw = 0, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), yawQ(yaw), new T.Vector3(sx, sy, sz));
/** Instanced part: one geometry, one material, a matrix per instance (bounds computed so it culls by its spread). */
function instances(name: string, geometry: T.BufferGeometry, material: T.Material, matrices: readonly T.Matrix4[], shadow = true) {
  const mesh = new T.InstancedMesh(geometry, material, Math.max(1, matrices.length));
  mesh.name = name; mesh.count = matrices.length;
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  mesh.computeBoundingBox(); mesh.computeBoundingSphere();
  return mesh;
}
/** A matrix placing a unit arm (+x, 1 m) from (x, y, z) along plan direction `dir` for `length` metres. */
const armMatrix = (x: number, y: number, z: number, dir: XZ, length: number) =>
  new T.Matrix4().compose(new T.Vector3(x, y, z), yawQ(Math.atan2(-dir[1], dir[0])), new T.Vector3(length, 1, 1));

export async function createFurniture2027(lamps: readonly LampPose[], layout = FURNITURE_2027) {
  if (typeof document !== 'undefined') await Promise.all(['700 48px "IBM Plex Sans JP"', '600 48px "IBM Plex Sans JP"']
    .map(f => document.fonts.load(f, '台場青海有明豊洲新橋東京テレポート駅お台場海浜公園レインボーブリッジ止まれ湾岸線臨海副都心入口空港中央羽田方面都営バス周辺案内図現在地丁目').catch(() => [])));
  const root = new T.Group(); root.name = 'z27-street-furniture';
  const detail = new T.Group(); detail.name = 'z27-street-furniture-detail';
  const signals = K.signalParts(), poles = K.poleParts(), lights = K.lightParts(), atlas = K.createAtlas();
  const control = createSignalControl(layout.intersections);

  // ── Signal poles, arms, heads ──
  const poleM: T.Matrix4[] = [], footM: T.Matrix4[] = [], armM: T.Matrix4[] = [], vehM: T.Matrix4[] = [], arrowUnitM: T.Matrix4[] = [], pedM: T.Matrix4[] = [], buttonM: T.Matrix4[] = [];
  const lensM: T.Matrix4[] = [], arrowM: T.Matrix4[] = [], pedTopM: T.Matrix4[] = [], pedBottomM: T.Matrix4[] = [];
  /** Each lit part: which junction and head drive it, and which lamp of the head it is. */
  const lensOf: { j: string; head: HeadData; lamp: 0 | 1 | 2 }[] = [], arrowOf: { j: string; head: HeadData }[] = [], pedOf: { j: string; head: HeadData }[] = [];
  const nameFaces: T.BufferGeometry[] = [];
  for (const j of layout.intersections) {
    const byId = new Map(j.heads.map(h => [h.id, h]));
    for (const p of j.poles) {
      poleM.push(at(p.x, p.y, p.z, 0, 1, p.height, 1)); footM.push(at(p.x, p.y, p.z));
      for (const arm of p.arms) if (arm.length > .2) armM.push(armMatrix(p.x, arm.y, p.z, arm.dir as XZ, arm.length));
      for (const id of p.heads) {
        const h = byId.get(id)!;
        if (h.approach) {
          // A head on a short bracket (tee, arm 0) stands 0.35 m out from its pole towards the traffic.
          const ox = (h.arm ?? 0) > .2 ? 0 : Math.sin(h.yaw) * .35, oz = (h.arm ?? 0) > .2 ? 0 : Math.cos(h.yaw) * .35;
          const m = at(h.x + ox, h.y, h.z + oz, h.yaw);
          vehM.push(m);
          K.LAMP_X.forEach((lx, lamp) => { lensM.push(m.clone().multiply(new T.Matrix4().makeTranslation(lx, 0, 0))); lensOf.push({ j: j.id, head: h, lamp: lamp as 0 | 1 | 2 }); });
          if (h.arrow) { arrowUnitM.push(m); arrowM.push(m); arrowOf.push({ j: j.id, head: h }); }
        } else {
          const m = at(p.x + Math.sin(h.yaw) * .28, h.y, p.z + Math.cos(h.yaw) * .28, h.yaw);
          pedM.push(m); pedTopM.push(m); pedBottomM.push(m); pedOf.push({ j: j.id, head: h });
          if (h.button) buttonM.push(at(p.x - Math.sin(h.yaw) * .16, p.y + 1.15, p.z - Math.cos(h.yaw) * .16, h.yaw + Math.PI));
        }
      }
    }
    // Name plate on the arm of the junction's widest approach, beside its head, facing the same drivers.
    if (j.name) {
      const widest = [...j.approaches].sort((a, b) => b.width - a.width)[0], head = widest && byId.get(widest.signal);
      const pole = head && j.poles.find(p => p.heads.includes(head.id));
      if (head && pole && pole.arms[0]) {
        const arm = pole.arms[0], k = Math.min(1.3, arm.length * .45), r = atlas.region(512, 160, K.drawName(j.name.ja, j.name.en));
        const g = K.face(1.5, .47, r).applyMatrix4(at(pole.x + arm.dir[0] * k, arm.y + .45, pole.z + arm.dir[1] * k, head.yaw));
        nameFaces.push(g, K.back(1.5, .47).applyMatrix4(at(pole.x + arm.dir[0] * k, arm.y + .45, pole.z + arm.dir[1] * k, head.yaw)));
      }
    }
  }
  root.add(instances('JP_SIGNAL_POLE', poles.pole, K.MAT.steel, poleM), instances('JP_SIGNAL_FOOTING', poles.footing, K.MAT.concrete, footM, false),
    instances('JP_SIGNAL_ARM', poles.arm, K.MAT.steel, armM), instances('JP_SIGNAL_VEHICLE', signals.vehicle, K.MAT.housing, vehM),
    instances('JP_SIGNAL_ARROW', signals.arrowUnit, K.MAT.housing, arrowUnitM), instances('JP_SIGNAL_PEDESTRIAN', signals.ped, K.MAT.housing, pedM));
  detail.add(instances('JP_SIGNAL_BUTTON', signals.button, new T.MeshStandardMaterial({ color: '#e8c64a', roughness: .5 }), buttonM, false));
  const lens = instances('JP_SIGNAL_LENS', signals.disc, signals.lens, lensM, false);
  const arrowLens = instances('JP_SIGNAL_ARROW_LENS', signals.arrow, signals.lens, arrowM, false);
  const pedTop = instances('JP_SIGNAL_PED_STOP', signals.pedTop, signals.pedLens, pedTopM, false);
  const pedBottom = instances('JP_SIGNAL_PED_WALK', signals.pedBottom, signals.pedLens, pedBottomM, false);
  for (const m of [lens, arrowLens, pedTop, pedBottom]) { m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(Math.max(1, m.count) * 3), 3); root.add(m); }

  // ── Signs ──
  const faces: T.BufferGeometry[] = nameFaces.filter(g => g.attributes.uv), backs: T.BufferGeometry[] = nameFaces.filter(g => !g.attributes.uv), postM: T.Matrix4[] = [], regular = new Map<string, { face: T.BufferGeometry; back: T.BufferGeometry; m: T.Matrix4[] }>();
  const reg = (key: string, w: number, h: number, shape: 'rect' | 'circle' | 'down', draw: ReturnType<typeof K.drawRegulatory>) => {
    let r = regular.get(key);
    if (!r) { const region = atlas.region(256, 256, draw); r = { face: K.face(w, h, region, shape), back: K.back(w, h, shape), m: [] }; regular.set(key, r); }
    return r;
  };
  const post = (x: number, y: number, z: number, h: number) => postM.push(at(x, y, z, 0, 1, h, 1));
  for (const s of layout.stopSigns) { post(s.x, s.y, s.z, 2.3); reg('stop', .8, .7, 'down', K.drawRegulatory('stop')).m.push(at(s.x, s.y + 2.05, s.z, s.yaw).multiply(new T.Matrix4().makeTranslation(0, 0, .05))); }
  for (const s of layout.walkSigns) {
    post(s.x, s.y, s.z, 2.6);
    for (const turn of [0, Math.PI]) reg('crossing', .6, .6, 'rect', K.drawRegulatory('crossing')).m.push(at(s.x, s.y + 2.3, s.z, s.yaw + turn).multiply(new T.Matrix4().makeTranslation(0, 0, .05)));
  }
  for (const s of layout.noEntry) { post(s.x, s.y, s.z, 2.6); reg('noEntry', .6, .6, 'circle', K.drawRegulatory('noEntry')).m.push(at(s.x, s.y + 2.3, s.z, s.yaw).multiply(new T.Matrix4().makeTranslation(0, 0, .05))); }
  for (const s of layout.speedSigns) {
    post(s.x, s.y, s.z, 2.9);
    reg(`speed${s.limit}`, .6, .6, 'circle', K.drawRegulatory('speed', String(s.limit))).m.push(at(s.x, s.y + 2.6, s.z, s.yaw).multiply(new T.Matrix4().makeTranslation(0, 0, .05)));
    if (s.noParking) reg('noStopping', .6, .6, 'circle', K.drawRegulatory('noStopping')).m.push(at(s.x, s.y + 1.92, s.z, s.yaw).multiply(new T.Matrix4().makeTranslation(0, 0, .05)));
  }
  // 自転車及び歩行者専用 on the pedestrian-signal poles of crossings over the wider roads (10 m or more), facing along the footway.
  for (const j of layout.intersections) for (const cw of j.crosswalks) {
    if (cw.span[1] - cw.span[0] < 10) continue;
    const p = j.poles.find(pole => pole.kind === 'pedestrian' && pole.heads.some(id => cw.heads.includes(id)));
    if (p) reg('bikeWalk', .6, .6, 'circle', K.drawRegulatory('bikeWalk')).m.push(at(p.x, p.y + 2.05, p.z, Math.atan2(-cw.s[0], -cw.s[1])).multiply(new T.Matrix4().makeTranslation(0, 0, .12)));
  }
  // Direction signs (逆L型): pole, arm over the lanes, blue board 3.6 × 2.16 m with its bottom 5 m up.
  const tallPost = K.merge([[new T.CylinderGeometry(.11, .14, 1, 12), new T.Matrix4().makeTranslation(0, .5, 0)]]);
  const tallM: T.Matrix4[] = [], signArmM: T.Matrix4[] = [];
  for (const s of layout.directionSigns) {
    tallM.push(at(s.x, s.y, s.z, 0, 1, 7.4, 1)); footM.push(at(s.x, s.y, s.z));
    signArmM.push(armMatrix(s.x, s.y + 7.0, s.z, s.armDir as unknown as XZ, s.arm + 1.6), armMatrix(s.x, s.y + 5.6, s.z, s.armDir as unknown as XZ, s.arm + 1.6));
    const r = atlas.region(640, 384, K.drawGuide(s.entries as K.GuideEntry[])), place = at(s.x + s.armDir[0] * s.arm, s.y + 6.3, s.z + s.armDir[1] * s.arm, s.yaw);
    faces.push(K.face(3.6, 2.16, r).applyMatrix4(place)); backs.push(K.back(3.6, 2.16, 'rect', .08).applyMatrix4(place));
  }
  // Shuto Expressway: a gantry across the open cutting (posts on the ground behind its wall tops, a two-chord beam 7.1–7.8 m over the
  // floor), its boards side by side over the carriageway hung under the beam, 4.7 m clear above the lanes.
  const beam = K.merge([[new T.BoxGeometry(1, .45, .45), new T.Matrix4().makeTranslation(.5, 0, 0)], [new T.BoxGeometry(1, .3, .3), new T.Matrix4().makeTranslation(.5, -.55, 0)]]);
  const beamM: T.Matrix4[] = [];
  for (const e of layout.expressway) {
    if (e.kind === 'gantry' && 'span' in e && e.span && e.across) {
      const across = e.across as unknown as XZ, [s0, s1] = e.span as unknown as XZ;
      // Posts stand on the ground behind the wall tops and carry the beam (its top 7 m over the floor) a metre or so above them.
      const postY = ('postY' in e && e.postY ? e.postY : [0, 0]) as unknown as XZ;
      [s0, s1].forEach((s, i) => tallM.push(at(e.x + across[0] * s, postY[i], e.z + across[1] * s, 0, 1.4, Math.max(.4, e.y + 7.8 - postY[i]), 1.4)));
      const from = [e.x + across[0] * s0, e.z + across[1] * s0] as const;
      beamM.push(new T.Matrix4().compose(new T.Vector3(from[0], e.y + 7.55, from[1]), yawQ(Math.atan2(-across[1], across[0])), new T.Vector3(s1 - s0, 1, 1)));
      const n = e.boards.length, w = Math.min(4.44, (s1 - s0 - 1) / n - .3), h = w / 2.4, mid = (s0 + s1) / 2;
      e.boards.forEach((b, i) => {
        const r = atlas.region(768, 320, K.drawExpressway(b as Parameters<typeof K.drawExpressway>[0]));
        // In Japan the boards read from the left: the first board over the left lanes (+across is the driver's left).
        const lat = mid + (n - 1 - 2 * i) * (w + .3) / 2, place = at(e.x + across[0] * lat, e.y + 6.84 - h / 2, e.z + across[1] * lat, e.yaw);
        faces.push(K.face(w, h, r).applyMatrix4(place)); backs.push(K.back(w, h, 'rect', .1).applyMatrix4(place));
      });
    } else {
      tallM.push(at(e.x, e.y, e.z, 0, 1, 4.2, 1));
      const b = e.boards[0], r = atlas.region(768, 384, K.drawExpressway(b as Parameters<typeof K.drawExpressway>[0])), place = at(e.x, e.y + 3.1, e.z, e.yaw);
      faces.push(K.face(3.2, 1.6, r).applyMatrix4(place)); backs.push(K.back(3.2, 1.6, 'rect', .08).applyMatrix4(place));
    }
  }
  // Bus stops: plate pole, shelter and the area map beside it.
  const shelter = K.shelterParts(), shelterM: T.Matrix4[] = [];
  for (const s of layout.busStops) {
    post(s.x, s.y, s.z, 2.7);
    const r = atlas.region(256, 256, K.drawBusStop(s.ja, s.en)), place = at(s.x, s.y + 2.35, s.z, s.yaw);
    faces.push(K.face(.56, .56, r, 'circle').applyMatrix4(place.clone().multiply(new T.Matrix4().makeTranslation(0, 0, .05)))); backs.push(K.back(.56, .56, 'circle').applyMatrix4(place.clone().multiply(new T.Matrix4().makeTranslation(0, 0, .05))));
    shelterM.push(at(s.shelter.x, s.shelter.y, s.shelter.z, s.shelter.yaw));
    const map = s.map, mr = atlas.region(512, 640, K.drawAreaMap((x, z) => groundAt(x, z), [map.x, map.z], [
      { ja: 'フジテレビ', at: [5, 2] }, { ja: '台場駅', at: [-238, 80] }, { ja: 'アクアシティ', at: [-64, -115] }, { ja: 'ダイバーシティ', at: [115, 180] },
      { ja: 'ヒルトン', at: [-323, 58] }, { ja: 'グランドニッコー', at: [-235, 181] }, { ja: '海浜公園', at: [-246, -108] }, { ja: 'テレポート駅', at: [447, -74] }]));
    for (const dx of [-.55, .55]) postM.push(at(map.x + Math.cos(map.yaw) * dx, map.y, map.z - Math.sin(map.yaw) * dx, 0, 1, 1.9, 1));
    const mp = at(map.x, map.y + 1.3, map.z, map.yaw);
    faces.push(K.face(1.1, 1.38, mr).applyMatrix4(mp)); backs.push(K.back(1.1, 1.38, 'rect', .06).applyMatrix4(mp), K.back(1.1, 1.38, 'rect', .06).applyMatrix4(at(map.x, map.y + 1.3, map.z, map.yaw + Math.PI)));
  }
  // 駐車場 P at the car parks' entrance markers of the GLBs (PROP27_psign) arrive with the lamps' Empties: see `parkingSigns`.
  root.add(instances('JP_SIGN_POST_TALL', tallPost, K.MAT.steel, tallM), instances('JP_SIGN_ARM', poles.arm, K.MAT.steel, signArmM),
    instances('JP_SIGN_EXPRESSWAY_GANTRY', beam, K.MAT.steel, beamM), instances('JP_SIGN_POST', K.signPost(), K.MAT.steel, postM),
    instances('JP_BUS_SHELTER', shelter.frame, K.MAT.steel, shelterM), instances('JP_BUS_SHELTER_ROOF', shelter.roof, K.MAT.shelterRoof, shelterM),
    instances('JP_BUS_SHELTER_GLASS', shelter.glass, K.MAT.shelterGlass, shelterM, false));
  for (const [key, r] of regular) root.add(instances(`JP_SIGN_REGULATORY_${key}`, r.face, atlas.material, r.m, false), instances(`JP_SIGN_REGULATORY_${key}_back`, r.back, K.MAT.signBack, r.m));
  // Unique faces (direction, expressway, name plates, bus stop plates, maps): one mesh on the atlas; their backs in metal.
  const backGeo = K.merge(backs.map(g => [g]));
  const uniqueFaces = new T.Mesh(mergeWithUv(faces), atlas.material); uniqueFaces.name = 'JP_SIGN_FACES';
  const uniqueBacks = new T.Mesh(backGeo, K.MAT.signBack); uniqueBacks.name = 'JP_SIGN_BACKS'; uniqueBacks.castShadow = true;
  root.add(uniqueFaces, uniqueBacks);

  // ── Kerbside ──
  const bay = K.fenceBay(), fenceM: T.Matrix4[] = [];
  for (const f of layout.fences) for (let i = 1; i < f.posts.length; i++) {
    const [ax, ay, az] = f.posts[i - 1], [bx, , bz] = f.posts[i], len = Math.hypot(bx - ax, bz - az);
    fenceM.push(new T.Matrix4().compose(new T.Vector3(ax, ay, az), yawQ(Math.atan2(-(bz - az), bx - ax)), new T.Vector3(len / 2, 1, 1)));
  }
  detail.add(instances('JP_GUARDRAIL', bay, K.MAT.fence, fenceM), instances('JP_BOLLARD', K.bollard(), K.MAT.bollard, layout.bollards.map(([x, y, z]) => at(x, y, z))));

  // ── Street lights ──
  const plan = planLights(lamps, layout), byType: Record<LightType, T.Matrix4[]> = { single: [], double: [], walkway: [], garden: [] };
  for (const l of plan.kept) {
    const unit = l.type === 'garden' ? .9 : l.type === 'walkway' ? 4.5 : 10, k = l.height / unit;
    const yaw = l.arm ? Math.atan2(-l.arm[1], l.arm[0]) : 0;
    byType[l.type].push(new T.Matrix4().compose(l.position, yawQ(yaw), new T.Vector3(1, k, 1).multiplyScalar(l.type === 'garden' ? 1 : 1)));
  }
  const lightRoot = new T.Group(); lightRoot.name = 'z27-street-lights';
  lightRoot.add(instances('JP_STREETLIGHT_SINGLE', lights.single, K.MAT.lampPole, byType.single), instances('JP_STREETLIGHT_SINGLE_head', lights.singleHead, K.MAT.luminaire, byType.single, false),
    instances('JP_STREETLIGHT_DOUBLE', lights.double, K.MAT.lampPole, byType.double), instances('JP_STREETLIGHT_DOUBLE_head', lights.doubleHead, K.MAT.luminaire, byType.double, false),
    instances('JP_STREETLIGHT_WALKWAY', lights.walkway, K.MAT.lampPole, byType.walkway), instances('JP_STREETLIGHT_WALKWAY_head', lights.walkwayHead, K.MAT.luminaire, byType.walkway, false),
    instances('JP_STREETLIGHT_GARDEN', lights.garden, K.MAT.lampPole, byType.garden, false), instances('JP_STREETLIGHT_GARDEN_head', lights.gardenHead, K.MAT.luminaire, byType.garden, false));
  root.add(lightRoot, detail);

  // ── Control ──
  const RED = new T.Color('#ff2a1a'), YELLOW = new T.Color('#ffb21a'), GREEN = new T.Color('#1fe0a0'), PED_RED = new T.Color('#ff3020'), PED_GREEN = new T.Color('#2fe8a8');
  const LIT = 3.2, OFF = .06, c = new T.Color();
  const put = (mesh: T.InstancedMesh, i: number, color: T.Color, on: boolean) => { c.copy(color).multiplyScalar(on ? LIT : OFF); mesh.setColorAt(i, c); };
  let lightMode: 'auto' | 'on' | 'off' = 'auto', dark = 0;
  const lampLevel = () => (lightMode === 'on' ? 1 : lightMode === 'off' ? 0 : T.MathUtils.smoothstep(dark, .25, .6));
  let lastKey = '';
  function update(t: number, camera?: T.Camera) {
    // States change in whole steps (and the walk light flashes at 2 Hz): recolour only when one changed.
    const states = lensOf.map(l => control.head(l.j, l.head, t));
    const peds = pedOf.map(p => control.head(p.j, p.head, t) as { ped: 'walk' | 'flash' | 'stop' });
    const flashOn = Math.floor(t * SIGNAL_TIMING.flashHz * 2) % 2 === 0;
    const key = `${states.map(s => ('aspect' in s ? s.aspect[0] + (s.arrow ? 1 : 0) : '')).join('')}|${peds.map(p => p.ped[0]).join('')}|${flashOn}`;
    if (key !== lastKey) {
      lastKey = key;
      lensOf.forEach((l, i) => { const s = states[i] as { aspect: string }; put(lens, i, [GREEN, YELLOW, RED][l.lamp], s.aspect === ['green', 'yellow', 'red'][l.lamp]); });
      arrowOf.forEach((a, i) => put(arrowLens, i, GREEN, (control.head(a.j, a.head, t) as { arrow: boolean }).arrow));
      peds.forEach((p, i) => { put(pedTop, i, PED_RED, p.ped === 'stop'); put(pedBottom, i, PED_GREEN, p.ped === 'walk' || (p.ped === 'flash' && flashOn)); });
      for (const m of [lens, arrowLens, pedTop, pedBottom]) if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    // LOD: fences, bollards and push buttons only within 450 m and below 260 m of height.
    if (camera) detail.visible = camera.position.y < 260 && Math.hypot(camera.position.x - 150, camera.position.z - 300) < 1400;
  }
  update(0);
  return {
    root, control, lights: plan, atlas,
    update,
    /** 0 noon … 1 night: luminaires off by day, lit after dusk (or as `setStreetLights` says); signs pick up a little headlight glow. */
    night(d: number) { dark = d; K.MAT.luminaire.emissiveIntensity = 3.4 * lampLevel(); atlas.material.emissiveIntensity = .02 + .12 * T.MathUtils.smoothstep(d, .3, .9); },
    /** Night-mode hook: force the street lights on or off, or back to the hour ('auto'). */
    setStreetLights(mode: 'auto' | 'on' | 'off') { lightMode = mode; this.night(dark); },
  };
}

/** Merges sign faces keeping their atlas uvs. */
function mergeWithUv(list: T.BufferGeometry[]) {
  const position: number[] = [], normal: number[] = [], uv: number[] = [];
  for (const g of list) {
    const n = g.index ? g.toNonIndexed() : g;
    if (!n.attributes.normal) n.computeVertexNormals();
    position.push(...(n.attributes.position.array as Float32Array)); normal.push(...(n.attributes.normal.array as Float32Array)); uv.push(...(n.attributes.uv.array as Float32Array));
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(position, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return out;
}

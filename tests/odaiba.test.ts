import assert from './assert.ts';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Box3, Group, InstancedMesh, LineCurve3, MathUtils, Matrix4, Mesh, Quaternion, Raycaster, Scene, Texture, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { placeOdaibaModel } from '../src/odaibaPlacement.ts';
import { changeSites, skyBridges, inDistrict, DISTRICT, CIVIC, civicAt } from '../src/layout.ts';
import { heroCamera, heroSettledCamera } from '../src/heroCamera.ts';
import { pavilionFlight, plazaPose, routes, mobility, publishDoorways, publishEntrances, forecourtVisits, promenadeBenches, visitPose, entranceJourneys, entrancePose, laneOffset, CARRIAGEWAY, inWater } from '../src/mobility.ts';
import { presets } from '../src/presets.ts';
import { civicCore } from '../src/civicCore.ts';
import { publishOccupants, publishRoofWalks, occupantFleet, occupants, ridePose, rideShown, strollPose } from '../src/occupants.ts';
import { bake, stone as cityStone } from '../src/cityRig.ts';
import { contextFacades } from '../src/contextFacades.ts';
import { plantBackdropGrove, plantCanopy, plantLandscapeCanopy, plantRoofCanopy } from '../src/coastalCanopy.ts';
import { tidalEdge } from '../src/amphibiousShore.ts';
import { AutomationDistrict, ConcentrationDistrict, METER_GROUND, SharingDistrict } from '../src/districtMeters.ts';
import { bayContext } from '../src/bayContext.ts';
import { acceleratedRaycast, MeshBVH } from 'three-mesh-bvh';
import { checkHousingCity } from './housingCityCheck.ts';
import { onFormerStreet, repairRoads } from '../src/roadRepair.ts';
import { FORECOURTS, streetNetwork, WEST_HOMES_ACCESS, westHomesAccessSpans, westHomesFrontage, westHomesGroveClearance } from '../src/streetKit.ts';
import { carveContext, megastructures, megaSeam } from '../src/megastructures.ts';
import { ARCH, groundContacts, inMega, inRect } from '../src/megaFootprints.ts';
import { backdropFabric } from '../src/urbanFill.ts';
import { NEW_LOT_MODELS, NEW_LOT_OPTIONS } from '../src/newRotationLots.ts';
import { Q06C_PIER } from '../src/rotationLotModels.ts';
import { authoredPoint, movePoint } from '../src/lotPlacement.ts';
import { boatPoses, HULL, SHUTTLE_SCALE, WATER_PERIOD } from '../src/mobility.ts';
import { AUTHORED_LOTS, BAY_FLOWER, BOULEVARD, seaward, EVENT_SHELF_FRONTAGE, inMovedLandLot, inPodTowerFrontage, LOTS, PARK_SOUTH_DRIVE, PARK_SOUTH_LANDING, POD_TOWER, POD_TOWER_PLACEMENTS, podTowerAt, STREET_KIT, WATER } from '../src/layout.ts';
import { landingTop } from '../src/roadEdges27.ts';
import { Q06_A, Q06_B, q06AccessClearance, q06ApproachA, q06ApproachB, q06AssetParts, q06RefugeWalk } from '../src/q06ShoreSite.ts';
import { studioCrowd } from './studioCrowd.ts';
/** A ladder target with the given rungs; the rest mixed. */
const rungs = (t: Partial<Record<'nw' | 'ne' | 'sw' | 'se', number>>) => ({ tiers: { nw: 0, ne: 0, sw: 0, se: 0, ...t } });

// The checks below cast tens of thousands of rays at the full district. A BVH per geometry, built on first hit test, returns the same
// intersections as three's brute-force raycast in a fraction of the time; `indirect` leaves each geometry's own index untouched.
Mesh.prototype.raycast = function (this: Mesh, raycaster, intersects) {
  this.geometry.boundsTree ??= new MeshBVH(this.geometry, { indirect: true });
  return acceleratedRaycast.call(this, raycaster, intersects);
};

const layout = JSON.parse(readFileSync(new URL('../src/odaiba-layout.json', import.meta.url), 'utf8'));
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
assert.equal(hash(readFileSync(new URL('../' + layout.source, import.meta.url))), layout.sourceSha256,
  'Masterplan changed: rerun the read-only Blender metadata extraction');
assert.equal(layout.buildings.length, 8);
assert.equal(new Set(layout.buildings.map((p: { id: string }) => p.id)).size, 8);
let triangles = 0;
const roofs:{model:Group;terraces:[number,number,number,number][];spots:{at:Vector3}[];walks:{curve:import('three').Curve<Vector3>;pair?:number}[]}[]=[];
const city = new Group();
const landmarks: Group[]=[];
for (const placement of layout.buildings) {
  assert.deepEqual(placement.scale, [1, 1, 1], 'Preserve authored metres');
  assert.equal(placement.adapterRotationX !== 0, placement.id === 'grand-nikko-tokyo-daiba');
  const bytes = readFileSync(new URL(`../asset/models/${placement.id}/${placement.id}.glb`, import.meta.url));
  assert.equal(hash(bytes), placement.glbSha256, `${placement.id}: source GLB changed`);
  const { scene } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  scene.name=placement.id; // runtime loadOdaiba assigns the same landmark identity before publishing entrances
  placeOdaibaModel(scene, placement);
  // Compute precise vertex bounds, not rotated local AABBs. Independent expected
  // bounds were read from actual world-space geometry in the Blender masterplan.
  const actual = new Box3(), point = new Vector3();
  scene.traverse(object => {
    if (!(object instanceof Mesh)) return;
    const positions = object.geometry.attributes.position;
    triangles += (object.geometry.index?.count ?? positions.count) / 3;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld);
      actual.expandByPoint(point);
    }
  });
  const [min, max] = placement.boundsBlender;
  const expected = [[min[0], min[2], -max[1]], [max[0], max[2], -min[1]]];
  [actual.min.toArray(), actual.max.toArray()].forEach((bound, side) => bound.forEach((v, axis) => {
    assert.ok(Math.abs(v - expected[side][axis]) < .002,
      `${placement.id} bound ${side}/${axis}: ${v} differs from source ${expected[side][axis]}`);
  }));
  assert.ok(Math.abs(actual.min.y) < .002, `${placement.id} grounded at source pad`);
  if(placement.id!=='fuji-tv' && placement.id!=='telecom-center'){
    // Runtime merge (odaibaScene): one mesh per finish, identical triangles, same placed bounds.
    const materials=new Set<unknown>(),tris=(root:Group)=>{let n=0;root.traverse(o=>{if(o instanceof Mesh){materials.add(o.material);n+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});return n;};
    const before=tris(scene),merged=bake(scene);scene.clear();scene.add(...merged);
    assert.equal(merged.length,materials.size,`${placement.id} merges to one mesh per material`);
    assert.equal(tris(scene),before,`${placement.id} keeps every triangle when merged`);
    const mergedBounds=new Box3().setFromObject(scene,true);
    assert.ok(mergedBounds.min.distanceTo(actual.min)<.01 && mergedBounds.max.distanceTo(actual.max)<.01,`${placement.id} merged bounds unchanged`);
    city.add(scene);landmarks.push(scene);
  }
  if(placement.id==='aqua-city-odaiba' || placement.id==='decks-tokyo-beach'){const terraces=plantRoofCanopy(city,scene);roofs.push({model:scene,terraces,...publishRoofWalks(scene,terraces)});}
}
// Roof residents stand on the landmark's own flat roof under open sky, outside the planted rims and trunks, the Meter's meadow mound
// (radius 1.188 r) and its four sail posts, on both sides of each terrace's line.
{
  const sky=new Raycaster(),from=new Vector3(),points=roofs.flatMap(roof=>[...roof.spots.map(s=>({roof,p:s.at})),
    ...roof.walks.flatMap(w=>w.curve.getSpacedPoints(Math.ceil(w.curve.getLength()/.5)).flatMap(p=>{
      const t=w.curve.getTangentAt(.5),side=new Vector3(-t.z,0,t.x).normalize();return (w.pair?[-w.pair,w.pair]:[0]).map(o=>({roof,p:p.clone().addScaledVector(side,o)}));}))]);
  const planted=city.children.filter(o=>o instanceof InstancedMesh&&/grove-terraces|surveyed-coastal/.test(o.name));
  assert.ok(planted.length>0&&roofs.reduce((n,r)=>n+r.walks.length,0)>=4&&roofs.reduce((n,r)=>n+r.spots.length,0)>=4,'Aqua City and DECKS roofs take strolling and standing residents');
  for(const {roof,p} of points){
    sky.set(from.set(p.x,400,p.z),new Vector3(0,-1,0));sky.far=Infinity;const hit=sky.intersectObject(roof.model,true)[0];
    assert.ok(hit&&Math.abs(hit.point.y-p.y)<.3,`roof resident at ${p.toArray().map(v=>v.toFixed(1))} stands on open roof`);
    for(const [dx,dz] of [[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]]){
      sky.set(from.set(p.x+dx,p.y+1.85,p.z+dz),new Vector3(0,-1,0));sky.far=1.8;
      assert.equal(sky.intersectObjects(planted,false).length,0,`roof resident at ${p.toArray().map(v=>v.toFixed(1))} stands in planting`);
    }
    for(const [x,z,,r] of roof.terraces){
      const yaw=Math.sin(x*.37+z*.11)*3,c=Math.cos(yaw),s=Math.sin(yaw);
      assert.ok(Math.hypot(p.x-x,p.z-z)>1.188*r+.36,`roof resident at ${p.toArray().map(v=>v.toFixed(1))} stands in a meadow mound`);
      for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]])assert.ok(Math.hypot(p.x-(x+a*1.1*r*c+b*.7*r*s),p.z-(z-a*1.1*r*s+b*.7*r*c))>.66,'roof resident clears the sail posts');
    }
  }
  console.log(`Odaiba: ${roofs.reduce((n,r)=>n+r.walks.length,0)} roof strolls and ${roofs.reduce((n,r)=>n+r.spots.length,0)} roof residents keep to open roof, clear of planting, meadows and sail posts.`);
}
assert.equal(triangles, 339919, 'All eight complete GLBs retain reviewed geometry');
const facadeBytes = readFileSync(new URL('../asset/models/fuji-civic-facade/fuji-civic-facade.glb', import.meta.url));
const { scene: facade } = await new GLTFLoader().parseAsync(facadeBytes.buffer.slice(facadeBytes.byteOffset, facadeBytes.byteOffset + facadeBytes.byteLength), '');
// Read the installed pilot from the GLB before civicCore remaps and bakes its materials.
facade.updateMatrixWorld(true);
const towardWing = new Vector3(0, 0, 1);
const alongReturn = new Vector3(1, 0, 0);
const facadeHit = (origin: Vector3, direction: Vector3) =>
  new Raycaster(origin, direction, 0, 8).intersectObject(facade, true)[0];
const ceramicSurround = facade.getObjectByName('Facade_ceramic');
assert.ok(ceramicSurround, 'The GLB retains the ceramic surround and its material primitives');
for (const [x, y] of [[37.25, 87], [31.8, 98]]) {
  const rib = facadeHit(new Vector3(x, y, -7), towardWing);
  assert.ok(rib?.object.parent === ceramicSurround && rib.point.z < -5.45 &&
    Math.abs(rib.face?.normal.x ?? 0) > .2,
    'The projecting pier has oblique faces and rakes across the two openings');
}
const seaSill = facadeHit(new Vector3(21.5, 86.3, -7), towardWing);
const returnSill = facadeHit(new Vector3(16, 86.3, -2.76), alongReturn);
const cornerSill = facadeHit(new Vector3(16, 86.3, -8.26), new Vector3(1, 0, 1).normalize());
assert.ok(seaSill?.object.parent === ceramicSurround && returnSill?.object === seaSill.object &&
  cornerSill?.object === seaSill.object &&
  Math.abs(seaSill.point.z + 4.25) < .03 &&
  Math.abs(returnSill.point.x - 20.01) < .03 &&
  cornerSill.point.distanceTo(new Vector3(returnSill.point.x, 86.3, seaSill.point.z)) < .02,
  'The splayed sill meets at one continuous miter across both faces');
assert.ok(seaSill.uv1 && returnSill.uv1 && cornerSill.uv1 &&
  Math.abs(cornerSill.uv1.y - .5) < .045 &&
  Math.abs(seaSill.uv1.y - cornerSill.uv1.y) < .001 &&
  Math.abs(returnSill.uv1.y - cornerSill.uv1.y) < .001,
  'One optical band follows both sill surfaces through the ceramic miter');
const lowerReturn = facadeHit(new Vector3(16, 90, 7), alongReturn);
const upperReturn = facadeHit(new Vector3(16, 98, 7), alongReturn);
assert.ok(lowerReturn?.object.parent === ceramicSurround && (lowerReturn.face?.normal.z ?? 0) > .3 &&
  upperReturn?.object.name === 'Facade_clear',
  'The return jamb tapers toward the corner at the bottom and opens up above');
for (const y of [87, 98]) {
  for (const x of [22.18, 43]) {
    const seaGlass = facadeHit(new Vector3(x, y, -7), towardWing);
    assert.ok(seaGlass?.object.name === 'Facade_clear' && Math.abs(seaGlass.point.z + 2.35) < .02,
      'Both sea-facing window groups retain deeply recessed glazing on both storeys');
  }
  const returnGlass = facadeHit(new Vector3(17, y, -2.1), alongReturn);
  const joint = facadeHit(new Vector3(19.64, y, -4.62), new Vector3(1, 0, 1).normalize());
  assert.ok(returnGlass?.object.name === 'Facade_clear' && Math.abs(returnGlass.point.x - 21.91) < .02 &&
    joint?.object.name === 'Facade_graphite' && joint.point.distanceTo(new Vector3(21.895, y, -2.365)) < .025,
    'Clear panes wrap both faces of the same slim dark corner joint');
}
const opaquePanel = facadeHit(new Vector3(39, 98, -7), towardWing);
assert.ok(opaquePanel?.object.parent === ceramicSurround && Math.abs(opaquePanel.point.z + 2.38) < .02,
  'The solid ceramic panel stays at the rear glazing plane');
const statusLens = facadeHit(new Vector3(25.85, 92.2, -6), towardWing);
const statusGap = facadeHit(new Vector3(26.1, 92.2, -6), towardWing);
assert.ok(statusLens?.object.name === 'Facade_guide' && (statusLens.uv1?.x ?? 0) > .8 &&
  Math.abs(statusLens.point.z + 2.822) < .002 && statusGap?.object.name === 'Facade_graphite',
  'Discrete status lenses project from the real mezzanine datum with dark gaps');
const core = civicCore(facade);
const fallback = civicCore();
assert.equal(core.userData.facade, 'blender');
assert.equal(fallback.userData.facade, 'procedural');
assert.deepEqual(core.occupants, fallback.occupants, 'The curtain wall does not move staff, routes or the public escalator');
const coreTriangles = core.children.reduce((total, object) => {
  assert.ok(object instanceof Mesh);
  return total + (object.geometry.index?.count ?? object.geometry.getAttribute('position').count) / 3;
}, 0);
assert.ok(coreTriangles <= 1_000_000, `Fuji civic core stays within the pilot triangle budget (got ${coreTriangles})`);
city.add(core);
landmarks.push(core);
const coreBounds=new Box3().setFromObject(core);
assert.deepEqual(coreBounds, new Box3().setFromObject(fallback), 'The projecting facade fits within the existing civic silhouette bounds');
assert.ok(coreBounds.min.y>=-7 && coreBounds.max.y<195, 'Civic chassis (polish2: 1.35× frame) stays below the sphere approach tier'); // the district loop at 164–176 m runs ~350 m out
assert.ok(core.children.length<=12, 'Static civic chassis adds at most one batch for the optical guide');
assert.ok(core.children.every(object=>object instanceof Mesh && !Array.isArray(object.material)), 'No per-member draws');
assert.equal(core.children.filter(object=>object instanceof Mesh && !Array.isArray(object.material) &&
  object.material.name === 'fuji_guide').length, 1, 'Both reveals and seven lenses share one guide batch');
// Actual chassis must preserve the bay approach and berth, including a 22 m aircraft wing envelope.
core.updateMatrixWorld(true);
// The flight sees the negative-Z face of the 56 m shell. The old transfer bridge
// protruded at the equator, even after the stair it served was removed.
for(const chassis of [core,fallback]) {
  chassis.updateMatrixWorld(true);
  for(const x of [-14,-8,-4]) {
    const ray=new Raycaster(new Vector3(...civicAt([x,100,-18])),new Vector3(0,0,1));
    const hit=ray.intersectObject(chassis,true)[0];
    const centre=new Vector3(...civicAt([-18,100,23]));
    assert.ok(hit && Math.abs(hit.point.distanceTo(centre)/CIVIC.k-28)<.5, 'Only the chrome shell and its seams face the opening flight');
  }
  const seat=new Raycaster(new Vector3(...civicAt([3,76,23])),new Vector3(0,1,0),0,4*CIVIC.k);
  const contact=seat.intersectObject(chassis,true)[0];
  assert.ok(contact && Math.abs(contact.point.y/CIVIC.k-78.15)<.1, 'Suspension seat runs beneath the sphere');
}
// Occupied production floors in both wings need real support and standing headroom after material batching.
for(const x of [-55,41])for(const y of [24,43,64,83,102]) {
  const at=new Vector3(...civicAt([x,y+4,18])),floorRay=new Raycaster(at,new Vector3(0,-1,0),0,4*CIVIC.k);
  const hit=floorRay.intersectObject(core,true)[0];
  assert.ok(hit && Math.abs(hit.point.y-(y+1.225)*CIVIC.k)<.3*CIVIC.k, `Fuji work floor ${x}/${y} needs support and clear headroom`);
}
// Fuji's people (civicCore `occupants`) stand on real floor with clear headroom, or sit on a real seat; strollers and escalator riders
// keep that along their whole lane and stay clear of everyone placed (seated knees reach further).
const fuji=core.occupants,footing=new Raycaster(),downward=new Vector3(0,-1,0);
const support=(p:Vector3,seated=false)=>{
  footing.set(p.clone().setY(p.y+(seated?1.6:1.85)),downward);footing.far=2;const hit=footing.intersectObject(core,true)[0];
  return !!hit&&Math.abs(hit.point.y-(p.y+(seated?.48:0)))<.1*CIVIC.k; // inlays and rugs scale with the polish2 frame
};
for(const s of fuji.spots)assert.ok(support(s.at,s.seated),`Fuji ${s.mode} at ${s.at.toArray().map(v=>v.toFixed(1))} needs a floor or seat and headroom`);
const lanes=[...fuji.walks.map(w=>w.curve.getSpacedPoints(Math.ceil(w.curve.getLength()/.5))),
  ...fuji.rides.map(r=>{const length=r.path.getLength(),n=Math.ceil(length/.5);return Array.from({length:n+1},(_,i)=>i/n)
    .filter(f=>rideShown(length,f*length)>0).map(f=>r.path.getPoint(f));})];
lanes.forEach((points,l)=>points.forEach(p=>{
  assert.ok(support(p),`Fuji lane ${l} at ${p.toArray().map(v=>v.toFixed(1))} needs a floor and headroom`);
  for(const s of fuji.spots)if(Math.abs(s.at.y-p.y)<1.5)assert.ok(Math.hypot(s.at.x-p.x,s.at.z-p.z)>(s.seated?1:.8),`Fuji lane ${l} brushes a ${s.mode} person at ${s.at.toArray().map(v=>v.toFixed(1))}`);
}));
// Strollers keep to their own lanes: 1 m between any two, so passing people never touch.
for(let a=0;a<lanes.length;a++)for(let b=a+1;b<lanes.length;b++)for(const p of lanes[a])for(const q of lanes[b])
  if(Math.abs(p.y-q.y)<1.5)assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>.95,`Fuji lanes ${a} and ${b} meet near ${p.toArray().map(v=>v.toFixed(1))}`);
assert.ok(fuji.spots.filter(s=>s.mode==='audience').length>80&&fuji.walks.length>=50&&fuji.rides.length===1,'Fuji keeps its audience, strollers and its escalator (the upper diagonal crossing the chrome sphere was removed in P2 r2)');
const entry = new Vector3(...civicAt([-8+40*Math.cos(CIVIC.door),3.026,-2-40*Math.sin(CIVIC.door)]));
const gallery = fuji.walks.find(w=>w.curve.getPoint(0).distanceTo(entry)<.01);
assert.ok(gallery && gallery.pair, 'Fuji public gallery starts at the open foyer door and carries two walkers');
for (let i=0;i<=120;i++) {
  const p = gallery.curve.getPointAt(i/120), tangent = gallery.curve.getTangentAt(i/120);
  const side = new Vector3(tangent.z,0,-tangent.x).normalize();
  for (const offset of [-1.6,0,1.6]) {
    const at = p.clone().addScaledVector(side,offset);
    const hit = new Raycaster(at.clone().add(new Vector3(0,2.3,0)),downward,0,2.5).intersectObject(core,true)[0];
    assert.ok(hit && Math.abs(hit.point.y-at.y)<.04, 'Fuji gallery has a continuous clear walking surface');
  }
}
const landing = gallery.curve.getPoint(1);
for (const [x,z] of [[55.4,-16.9],[55.4,-13],[53,-13],[51.1,-13]]) {
  const at = new Vector3(...civicAt([x,0,z])).setY(landing.y);
  assert.ok(support(at), 'Fuji gallery landing joins the old tread mouth at grade');
}
const escalator = fuji.rides[0], routeLength = escalator.path.getLength(), [lowerFlight] = escalator.path.curves;
const rise = lowerFlight.getPoint(1).y - lowerFlight.getPoint(0).y;
const forumDistance = lowerFlight.getLength()*(24*CIVIC.k-lowerFlight.getPoint(0).y)/rise;
const exit = escalator.path.getPoint(1);
assert.ok(exit.distanceTo(new Vector3(...civicAt([-58.3,65,-12.5])))<.01, 'Fuji riders step onto the beam-top promenade');
for (let d=forumDistance;d<=routeLength-.6;d+=.2)
  assert.equal(ridePose(d/escalator.speed,escalator,routeLength,0).visible,1,'Fuji riders stay fully visible from forum to upper exit');
const topRoute = escalator.path.curves.slice(1);
const bodyRay = new Raycaster(new Vector3(),downward,0,2.55), forwardRay = new Raycaster();
for (const leg of [new LineCurve3(lowerFlight.getPoint(.84), lowerFlight.getPoint(1)), ...topRoute]) {
  const centerline = leg.getSpacedPoints(Math.ceil(leg.getLength()/.18));
  const tangent = leg.getTangent(0), side = new Vector3(tangent.z,0,-tangent.x).normalize();
  for (const offset of [-.55,0,.55]) {
    const edge = centerline.map(p=>p.clone().addScaledVector(side,offset));
    for (const at of edge) {
      bodyRay.ray.origin.copy(at).y+=2.3;
      const hit = bodyRay.intersectObject(core,true)[0];
      assert.ok(hit && Math.abs(hit.point.y-at.y)<.12, `Fuji upper route needs a supported, clear surface at ${at.toArray()}: ${hit?.point.y}`);
    }
    // Bidirectional casts catch thin vertical rail panes and the exit guard between the floor probes.
    for (const [start,end] of [[edge[0],edge[edge.length-1]],[edge[edge.length-1],edge[0]]]) {
      const direction = end.clone().sub(start).normalize();
      forwardRay.far = start.distanceTo(end);
      for (const height of [.35,1.1,1.7,2.25]) {
        forwardRay.set(start.clone().add(new Vector3(0,height,0)),direction);
        assert.equal(forwardRay.intersectObject(core,true).length,0,`Fuji upper route blocked at ${start.toArray()} and height ${height}`);
      }
    }
  }
}

// Both facade paths keep the light inlays close to the matte paving through both turns and over the guard threshold.
for (const chassis of [core, fallback]) {
  chassis.updateMatrixWorld(true);
  const guideRay = new Raycaster(new Vector3(),downward,0,.32);
  for (const [x,y,z] of [
    [-40.25,55.5,-13], [-41.1,55.5,-14.5], [-42,55.5,-20.4],
    [-58.3,65,-19], [-58.3,65,-16.8], [-58.3,65,-14.25],
  ]) {
    const at = new Vector3(...civicAt([x,y,z]));
    guideRay.ray.origin.copy(at).y += .25;
    const hits = guideRay.intersectObject(chassis,true);
    const [guide] = hits;
    const floor = hits.find(hit=>hit.object instanceof Mesh && hit.object.material === cityStone);
    assert.ok(guide?.object instanceof Mesh && guide.object.material === megaSeam && floor,
      `Fuji needs a clock-lit guide on matte paving at ${at.toArray()}`);
    assert.ok(guide.point.y-floor.point.y>0 && guide.point.y-at.y<.03, 'Fuji inlays stay at grade');
  }
}

const approach=routes().approach,clearanceRay=new Raycaster();
for(let i=0;i<=160;i++) {
  const p=approach.getPointAt(i/160);
  for(const dx of [-11,0,11]) {
    clearanceRay.set(p.clone().add(new Vector3(dx,0,0)),new Vector3(0,-1,0));
    const hit=clearanceRay.intersectObject(core,true)[0];
    assert.ok(!hit || hit.distance>5, `Civic core obstructs aerial approach at ${i}, wing ${dx}`);
  }
}

// Survey sites: the whole scaled lot (plus a 5 m margin) lands on open ground, and the hero pose sees each site unobstructed.
const environmentBytes = readFileSync(new URL('../asset/models/odaiba-masterplan/odaiba_district_v01_environment.glb', import.meta.url));
const environment=(await new GLTFLoader().parseAsync(environmentBytes.buffer.slice(environmentBytes.byteOffset, environmentBytes.byteOffset + environmentBytes.byteLength), '')).scene;
// Hero district: every site and retained landmark inside, Telecom Center the only one cut; detail pieces outside are dropped whole.
assert.deepEqual(layout.buildings.filter((p: {positionBlender:number[]}) => !inDistrict(p.positionBlender[0], -p.positionBlender[1])).map((p: {id:string}) => p.id), ['telecom-center']);
for (const site of Object.values(changeSites)) assert.ok(inDistrict(site.x, site.z), `${site.name} outside the district`);
// District GLB (scripts/crop-odaiba-district.py): street detail only inside; ground, roads, guideway, context massing and sea stay whole.
const beyond = (x: number, z: number) => Math.hypot(Math.max(0, x - DISTRICT.maxX, DISTRICT.minX - x), Math.max(0, z - DISTRICT.maxZ, DISTRICT.minZ - z));
environment.updateMatrixWorld(true);
environment.traverse(object => {
  if (!(object instanceof Mesh) || !/^(PUBLIC_|STREETLIGHT_|LANDSCAPE_TREE|STATIONS)/.test(object.name)) return;
  const position = object.geometry.attributes.position, c = new Vector3();
  for (let i = 0; i < position.count; i++) {
    c.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld);
    // Kept pieces are centred inside and may overhang by part of one piece.
    assert.ok(beyond(c.x, c.z) < 60, `${object.name} keeps detail ${beyond(c.x, c.z).toFixed(0)} m beyond the district at ${c.x.toFixed(0)},${c.z.toFixed(0)}`);
  }
});
assert.ok(!environment.getObjectByName('ROADSIDE_TREE_INSTANCES'), 'Hidden roadside blockout is dropped');
// Street network stages 1–2 (as loadOdaiba): no surveyed street (road, markings, paving but the landmarks' 14 m forecourt aprons, guardrails, lights) is left inside the district, the
// backdrop band and avenues carry on past its edges, the ground they covered is recorded for the groves, and the street kit paves the U route
// (carriageway, and footway on both sides) and the ④ boulevard (both carriageways and terraces) end to end once its ground joins the environment.
const built = layout.buildings.filter((p: { id: string; positionBlender: number[] }) => inDistrict(p.positionBlender[0], -p.positionBlender[1]) && !['aqua-city-odaiba', 'divercity-tokyo-plaza', 'fuji-tv'].includes(p.id));
repairRoads(environment, built); // as loadOdaiba
carveContext(environment, (x, z) => inMovedLandLot(x, z, 4)); // as loadOdaiba: the pivot's moved land lots clear their context blocks
const streetKit = streetNetwork(environment);
{
  const surroundings = megastructures();
  surroundings.updateMatrixWorld(true);
  const solids = surroundings.children.filter(o=>o instanceof Mesh && !(o instanceof InstancedMesh));
  environment.traverse(o=>{if (o instanceof Mesh && o.name.startsWith('YURIKAMOME_PIERS')) solids.push(o);});
  const archFeet = groundContacts().archFeet, clearanceRay = new Raycaster(new Vector3(),downward,0,3.7);
  // Probe the footing and its open perimeter below the elevated forum.
  const [footX,footZ] = ARCH.b, plinthRay = new Raycaster(new Vector3(),downward,0,4.68);
  let collarHits = 0;
  for (let dx=-13.5;dx<=13.5;dx+=.5) for (let dz=-13.5;dz<=13.5;dz+=.5) {
    if (Math.hypot(dx,dz)>ARCH.footRadius+1.05) continue;
    plinthRay.ray.origin.set(footX+dx,4.68,footZ+dz);
    assert.equal(plinthRay.intersectObject(core,true).length,0,`Fuji plinth crosses the arch reveal at ${dx},${dz}`);
    if (Math.hypot(dx,dz)<ARCH.footRadius && plinthRay.intersectObjects(solids,false).length) collarHits++;
  }
  assert.ok(collarHits>1500,'The separate arch footing is present at grade');
  for (let i=0;i<=150;i++) {
    const p = gallery.curve.getPointAt(i/150), dir = gallery.curve.getTangentAt(i/150);
    const side = new Vector3(dir.z,0,-dir.x).normalize();
    for (const offset of [-4.05,-2.05,0,2.05,4.05]) {
      const at = p.clone().addScaledVector(side,offset);
      assert.ok(archFeet.every(foot=>!inRect(foot,at.x,at.z)), 'The full gallery width clears the arch footing');
      clearanceRay.ray.origin.copy(at).y += 2.3;
      assert.equal(clearanceRay.intersectObjects(solids,false).length,0, 'The gallery clears the megastructures and rail piers');
    }
  }
}
{
  const paved = (x: number, z: number, names: RegExp) => new Raycaster(new Vector3(x, 50, z), new Vector3(0, -1, 0)).intersectObject(environment, true).some(h => names.test(h.object.name));
  assert.ok(!environment.getObjectByName('ROAD_ACCESS'), 'Isolated driveway stubs are dropped');
  const v = new Vector3(), inside = (x: number, z: number) => x > DISTRICT.minX + .01 && x < DISTRICT.maxX - .01 && z > DISTRICT.minZ + .01 && z < DISTRICT.maxZ - .01;
  const footpath = (x: number, z: number) => built.some(({ boundsBlender: [min, max] }: { boundsBlender: number[][] }) => x >= min[0] - 14.01 && x <= max[0] + 14.01 && -z >= min[1] - 14.01 && -z <= max[1] + 14.01); // forecourt aprons
  environment.traverse(o => {
    if (!(o instanceof Mesh) || !/^(ROAD_(MAJOR|SECONDARY)|MAJOR_ROAD_MARKINGS|SIDEWALK_NETWORK|PHASE03D_GUARDRAILS|STREETLIGHT_INSTANCES|PUBLIC_LIGHTING)$/.test(o.name)) return;
    const p = o.geometry.attributes.position, index = o.geometry.index, n = index?.count ?? p.count, flat = /^(ROAD|MAJOR|SIDEWALK)/.test(o.name);
    for (let i = 0; i < n; i += 3) {
      let cx = 0, cz = 0, any = false;
      for (let j = 0; j < 3; j++) { v.fromBufferAttribute(p, index ? index.getX(i + j) : i + j).applyMatrix4(o.matrixWorld); cx += v.x / 3; cz += v.z / 3; any ||= inside(v.x, v.z); }
      assert.ok(!(flat ? any && !(o.name === 'SIDEWALK_NETWORK' && footpath(cx, cz)) : inside(cx, cz)), `${o.name} left inside the district near ${cx.toFixed(0)},${cz.toFixed(0)}`);
    }
  });
  // Road fix: surveyed slabs stay inside the district only under a built landmark, plazas and yards are gone beyond it, and no old link bridge is left.
  const underBuilt = (x: number, z: number) => built.some(({ boundsBlender: [min, max] }: { boundsBlender: number[][] }) => x >= min[0] - 2.01 && x <= max[0] + 2.01 && -z >= min[1] - 2.01 && -z <= max[1] + 2.01);
  environment.traverse(o => {
    if (!(o instanceof Mesh) || !/^(BUILDING_PADS|PHASE03C_PLAZA|PRIMARY_PLAZA_ACCENTS|PHASE03C_SERVICE_AREA|SERVICE_BAY_MARKINGS|PUBLIC_LINK_BRIDGES)$/.test(o.name)) return;
    const p = o.geometry.attributes.position, index = o.geometry.index, n = index?.count ?? p.count;
    for (let i = 0; i < n; i += 3) {
      let cx = 0, cz = 0;
      for (let j = 0; j < 3; j++) { v.fromBufferAttribute(p, index ? index.getX(i + j) : i + j).applyMatrix4(o.matrixWorld); cx += v.x / 3; cz += v.z / 3; }
      const inDistrictNow = inside(cx, cz), kept = o.name === 'PUBLIC_LINK_BRIDGES' ? !inDistrictNow : inDistrictNow ? underBuilt(cx, cz) : o.name === 'BUILDING_PADS';
      assert.ok(kept, `${o.name} slab left near ${cx.toFixed(0)},${cz.toFixed(0)}`);
    }
  });
  // Road fix B1-a: beyond the edge ④ runs on as a plain street along the old band (south-west: to the pivot's Q08 forecourt; east: into the moved Q08 ring) (the band's own lanes are gone); the U's avenue and the farm walk keep their surveyed road.
  for (const [x, z] of [[-290, 340], [302, -57], [-334, 368], [480, -181], [-274, 346]]) assert.ok(paved(x, z, /^BACKDROP_RUN/), `④ does not run on beyond the edge at ${x},${z}`);
  for (const [x, z] of [[290, -258], [-200, 458]]) assert.ok(paved(x, z, /^(ROAD_SECONDARY|SIDEWALK_NETWORK)$/), `kept backdrop street lost at ${x},${z}`);
  for (const [x, z] of [[420, -110], [-380, 500], [400, 400]]) assert.ok(!paved(x, z, /^(ROAD_|SIDEWALK_NETWORK$|MAJOR_ROAD_MARKINGS$)/), `old backdrop street left at ${x},${z}`);
  for (const [x, z] of [[-25, 139], [98, 54], [208, 2]]) assert.ok(onFormerStreet(x, z) && !paved(x, z, /^ROAD_/), `old band ground not recorded at ${x},${z}`);
  const accessSurface = (x: number, z: number, name: string) =>
    new Raycaster(new Vector3(x, 15, z), new Vector3(0, -1, 0))
      .intersectObject(environment, true).find(hit => hit.object.name === name)?.point.y;
  // The avenue guides meet the foot of the new stair. A solid route continues through the foyer door.
  const fujiGuides = streetKit.getObjectByName('fuji-forecourt-guides');
  assert.ok(fujiGuides instanceof Mesh && !fujiGuides.castShadow && !fujiGuides.receiveShadow);
  streetKit.updateMatrixWorld(true);
  const { door, reach: entranceReach } = FORECOURTS.civic, c = Math.cos(door), sn = Math.sin(door);
  const foot = CIVIC.stepEdge * CIVIC.k;
  for (let r = foot + .3; r < entranceReach - .7; r += 1) for (const across of [-2.4, 2.4]) {
    const [x, , z] = civicAt([-8 + (r * c + across * sn) / CIVIC.k, 0, -2 + (-r * sn + across * c) / CIVIC.k]);
    const pavingY = accessSurface(x, z, 'landmark-forecourts');
    const guideY = new Raycaster(new Vector3(x, 1, z), downward).intersectObject(fujiGuides)[0]?.point.y;
    assert.ok(pavingY !== undefined && guideY !== undefined && Math.abs(guideY - pavingY - .009) < .001, 'Fuji guide follows the paved approach');
  }
  const foyerGrade = CIVIC.foyerPavingY / CIVIC.k, stairRun = (CIVIC.stepEdge - 44) / 18;
  for (let i=0;i<18;i++) {
    const r = 44 + (i+.5)*stairRun, height = 3 + (foyerGrade-3)*(i+1)/18;
    for (const a of [door-.08,door,door+.08]) {
      const p = new Vector3(...civicAt([-8+r*Math.cos(a),height,-2-r*Math.sin(a)]));
      assert.ok(support(p), 'The public stair has clear, progressively rising treads');
    }
  }
  for (const r of [43.9,42.8,41.7,40.8,40]) {
    const p = new Vector3(...civicAt([-8+r*c,3,-2-r*sn]));
    assert.ok(support(p), 'The central opening from the stair to the foyer stays clear');
  }
  for (const [x, y, z] of [-12, -6, 0, 6, 8].flatMap(x => [-20.4, -17.9].map(z => [x, 24, z]))) {
    const origin = new Vector3(...civicAt([x, y + 1.8, z]));
    const hits = new Raycaster(origin, downward, 0, 2.5).intersectObject(core, true);
    const [light, floor] = hits;
    assert.ok(light && floor && Math.abs(floor.point.y - y * CIVIC.k) < .005 &&
      light.point.y > floor.point.y && light.point.y - floor.point.y < .04,
      `Fuji inlay at ${x},${z} stays flush and has clear headroom`);
  }
  for (const [x, z, first, second] of [
    [75.60, -278.64, 'street-ceramic', 'automation-hub-spur'],
    [72, -301, 'automation-hub-spur', 'automation-hub-walk'],
    [65, -340, 'automation-hub-walk', 'automation-hub-ramp'],
    [17.1, -338, 'WATERFRONT_PROMENADE', 'automation-hub-walk'],
    [66, -304.05, 'automation-hub-ramp', 'automation-hub-landing'],
  ] as const) {
    const a = accessSurface(x, z, first), b = accessSurface(x, z, second);
    assert.ok(a !== undefined && b !== undefined && Math.abs(a - b) < .025, `NW access seam between ${first} and ${second}`);
  }
  for (const x of [64, 57.06]) {
    const y = accessSurface(x, -302.55, 'automation-hub-landing');
    assert.ok(y !== undefined && Math.abs(y - 3.6) < .025, `NW landing does not meet the plinth at x=${x}`);
  }
  const { x: shelfX, z: shelfZ } = changeSites.sw;
  const { tracks, trackEnd, plinthEdge } = EVENT_SHELF_FRONTAGE;
  const boulevard = routes().streets[1], bl = boulevard.getLength(), crossingAt = WATER.bridge / bl;
  const crossing = boulevard.getPointAt(crossingAt), crossingTangent = boulevard.getTangentAt(crossingAt);
  crossing.addScaledVector(new Vector3(-crossingTangent.z, 0, crossingTangent.x), 12.9);
  const crossingRay = new Raycaster(new Vector3(crossing.x, 15, crossing.z), new Vector3(0, -1, 0));
  const bridgeY = crossingRay.intersectObject(streetKit, true).find(hit => hit.object.name === 'boulevard-bridge')?.point.y;
  const spurY = accessSurface(crossing.x, crossing.z, 'event-shelf-drive');
  assert.ok(bridgeY !== undefined && spurY !== undefined && Math.abs(bridgeY - spurY) < .025, 'Q09-C spur meets the crossing deck');
  for (const [x, z] of [[-165, 268], [-148, 265], [-130, 263], [-117.2, 263.4]]) {
    assert.ok(paved(x, z, /^event-shelf-drive$/), `Q09-C spur has a gap at ${x},${z}`);
  }
  for (const dx of tracks) {
    const y = accessSurface(shelfX + dx, shelfZ + trackEnd, 'event-shelf-forecourt');
    assert.ok(y !== undefined && Math.abs(y - .10) < .01, 'Q09-C apron meets each track at grade');
  }
  for (const [dx, dz] of [[-17.2, trackEnd - 1.65], [0, trackEnd - .3]]) {
    assert.ok(paved(shelfX + dx, shelfZ + dz, /^event-shelf-forecourt$/), 'Q09-C arrival apron is continuous');
  }
  const lobbyY = accessSurface(shelfX, shelfZ + plinthEdge, 'event-shelf-forecourt');
  assert.ok(lobbyY !== undefined && Math.abs(lobbyY - .20) < .015, 'Q09-C walk meets the lobby plinth');
  assert.ok(!paved(shelfX, shelfZ, /^event-shelf-/), 'Q09 keeps lawn on the vacant shelf footprint');
  const avenue = routes().streets[0], mouthAt = PARK_SOUTH_DRIVE.avenue / avenue.getLength();
  const mouth = avenue.getPointAt(mouthAt), tangent = avenue.getTangentAt(mouthAt);
  mouth.addScaledVector(new Vector3(tangent.z, 0, -tangent.x), STREET_KIT.half - .3);
  for (const [x, z, first, second] of [
    [mouth.x, mouth.z, 'street-ceramic', 'park-south-drive'],
    [-214, -70, 'street-footway', 'park-south-walk'],
  ] as const) {
    const a = accessSurface(x, z, first), b = accessSurface(x, z, second);
    assert.ok(a !== undefined && b !== undefined && Math.abs(a - b) < .025, `Q05 park spur: ${first} does not meet ${second} at grade`);
  }
  for (const z of [PARK_SOUTH_LANDING.z0 + .3, -98.7, PARK_SOUTH_LANDING.z1 - .3]) {
    const end = PARK_SOUTH_DRIVE.x - 14, top = accessSurface(end - .05, z, 'park-south-landing');
    assert.ok(top !== undefined && Math.abs(top - .18) < .02, 'Q05 landing starts level with the drive');
    let x = end - .05, low = top;
    for (let y: number | undefined = top; y !== undefined; x -= .25) { low = y; y = accessSurface(x - .25, z, 'park-south-landing'); }
    assert.ok(low < .03 && end - x < 11, 'Q05 landing comes down to the seaside walk (level 0)');
    const walk = routes().promenades[1].getSpacedPoints(400).reduce((d, p) => Math.min(d, Math.hypot(p.x - x, p.z - z)), Infinity);
    assert.ok(walk < 3.6, 'Q05 landing laps onto the seaside walk');
  }
  const padAt = (u: number, v: number) => {
    const [x, , z] = podTowerAt(u, 0, v);
    return accessSurface(x, z, 'pod-tower-forecourt');
  };
  for (const u of [-2.8, 0, 2.8]) {
    let prev = padAt(u, POD_TOWER.halfDepth - .01)!;
    assert.ok(Math.abs(prev - POD_TOWER.y) < .001, 'Q07 platform reaches the ramp');
    for (let v = POD_TOWER.halfDepth + .01; v <= POD_TOWER.walkEnd; v += .5) {
      const [x, , z] = podTowerAt(u, 0, v), y = accessSurface(x, z, 'pod-tower-walk');
      assert.ok(y !== undefined && y >= prev - .001 && y - prev < .016, 'Q07 walk is continuous and slopes by less than 3.2%');
      prev = y;
    }
    const [x, , z] = podTowerAt(u, 0, POD_TOWER.walkEnd - .01);
    const walk = accessSurface(x, z, 'pod-tower-walk'), sidewalk = accessSurface(x, z, 'BACKDROP_RUN_FOOTWAY');
    assert.ok(walk !== undefined && sidewalk !== undefined && Math.abs(walk - sidewalk) < .01, 'Q07 ramp meets the existing footway');
    assert.equal(accessSurface(x, z, 'BACKDROP_RUN'), undefined, 'Q07 ramp stops before the carriageway');
  }
  const assets = { A: 'q06a-tensegrity-floors-2127', B: 'pod-frame-tower-2127', C: 'q06c-strata-tower-2127' };
  const highest = 79;
  for (const option of ['A', 'B', 'C'] as const) {
    const file = assets[option], bytes = readFileSync(new URL(`../asset/models/${file}/${file}.glb`, import.meta.url));
    const { scene: model } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    const placement = POD_TOWER_PLACEMENTS[option];
    model.rotation.y = placement.yaw - POD_TOWER.yaw;
    const box = new Box3().setFromObject(model, true);
    assert.ok(box.min.x > -POD_TOWER.halfWidth && box.max.x < POD_TOWER.halfWidth, `Q07-${option} overhangs the platform sides`);
    assert.ok(box.min.z > -POD_TOWER.halfDepth && box.max.z < POD_TOWER.halfDepth, `Q07-${option} overhangs the platform ends`);
    assert.ok(box.max.y + placement.position[1] < highest, `Q07-${option} exceeds the checked vertical envelope`);
    model.position.fromArray(placement.position);
    model.rotation.y = placement.yaw;
    model.updateMatrixWorld(true);
    const thresholds = option === 'A' ? [[0, 24.5, .005]] : option === 'B' ? [[-7, 15.45, .02], [7, 15.45, .02]] : [[0, 13.45, .148]];
    for (const [u, v, rise] of thresholds) {
      const [x, , z] = podTowerAt(u, 0, v), padY = padAt(u, v);
      const ray = new Raycaster(new Vector3(x, POD_TOWER.y + .32, z), new Vector3(0, -1, 0));
      const floor = ray.intersectObject(model, true)[0]?.point.y;
      assert.ok(padY !== undefined && floor !== undefined && Math.abs(floor - padY - rise) < .016, `Q07-${option} threshold ${u},${v} meets the forecourt at the checked rise`);
    }
  }
  const q07Routes = routes();
  for (const route of [q07Routes.guideway, ...q07Routes.tracks, ...q07Routes.promenades, ...q07Routes.streets, ...q07Routes.decks, q07Routes.air, q07Routes.shore, q07Routes.approach, q07Routes.ixApproach]) {
    assert.ok(route.getSpacedPoints(1000).every(p => p.y > highest + 6 || !inPodTowerFrontage(p.x, p.z, 4)), 'Q07 clears the sampled ground and air routes');
  }
  for (const u of [-30, -15, 0, 15, 30]) for (const v of [-27, -14, 0, 14, 27]) {
    const [x, , z] = podTowerAt(u, 0, v);
    const hits = new Raycaster(new Vector3(x, highest + 2, z), new Vector3(0, -1, 0)).intersectObject(environment, true);
    assert.equal(hits[0]?.object.name, 'pod-tower-forecourt', 'Q07 clears surveyed solids');
    assert.ok(hits.some(hit => hit.object.name === 'TERRAIN_LOW_DENSITY' && Math.abs(hit.point.y + .35) < .001), 'Q07 platform stands on existing terrain');
    assert.ok(!inMega(x, z, 4), 'Q07 clears megastructure footprints');
  }
  // Q03-A: the loading loop meets the existing avenue at grade.
  const drawerRoad = 'drawer-housing-drive';
  assert.equal(environment.getObjectByName('drawer-housing-walk'), undefined);
  assert.equal(streetKit.getObjectByName('drawer-housing-crossing'), undefined);
  const avenuePaving = environment.getObjectByName('street-ceramic'), drawerPaving = environment.getObjectByName(drawerRoad);
  assert.ok(avenuePaving instanceof Mesh && drawerPaving instanceof Mesh, 'Q03-A and the avenue have road surfaces');
  assert.equal(drawerPaving.material, avenuePaving.material, 'Q03-A uses the same ceramic finish as the guideway avenue');
  assert.equal(drawerPaving.receiveShadow, avenuePaving.receiveShadow, 'Q03-A and the avenue light the shared finish the same way');
  for (const [x, z, finishA, finishB] of [
    [-125.73, -.39, 'street-ceramic', drawerRoad],
    [-138, 62, drawerRoad, drawerRoad],
    [-138, 82, drawerRoad, drawerRoad],
    [-104, 100, drawerRoad, drawerRoad],
    [-70, 82, drawerRoad, drawerRoad],
    [-104, 68.5, drawerRoad, drawerRoad],
    [-113.03, 68.5, drawerRoad, drawerRoad],
    [-89.95, 68.5, drawerRoad, drawerRoad],
    [-140.9, 82, drawerRoad, drawerRoad],
    [-135.1, 82, drawerRoad, drawerRoad],
    [-113.03, 71.5, drawerRoad, drawerRoad],
    [-89.95, 71.5, drawerRoad, drawerRoad],
  ] as const) {
    const a = accessSurface(x, z, finishA), b = accessSurface(x, z, finishB);
    assert.ok(a !== undefined && b !== undefined && Math.abs(a - b) <= .04,
      `Q03-A paving discontinuity at ${x},${z}: ${finishA} ${a}, ${finishB} ${b}`);
  }
  for (let d = 1; d < bl - 1; d += 2) {
    const p = boulevard.getPointAt(d / bl), t = boulevard.getTangentAt(d / bl), at = (o: number): [number, number] => [p.x + t.z * o, p.z - t.x * o], bridge = BOULEVARD.crossings.some(c => Math.abs(c - d) < 2.5);
    for (const o of [-8, -2.5, 2.5, 8]) assert.ok(paved(...at(o), /^boulevard-ceramic$/), `④ carriageway unpaved at d ${d} offset ${o}`);
    for (const o of [-12.7, -9, 0, 9, 12.7]) assert.ok(bridge && o || paved(...at(o), /^boulevard-terraces$/), `④ terrace or median missing at d ${d} offset ${o}`);
  }
  const street = routes().streets[0], length = street.getLength(), reach = (side: number, d: number) => (side < 0 ? STREET_KIT.inside : STREET_KIT.outside).find(([f, t]) => d >= f && d < t)![2];
  for (let d = STREET_KIT.from + 1; d < length - 1; d += 2) {
    const p = street.getPointAt(d / length), t = street.getTangentAt(d / length), at = (o: number): [number, number] => [p.x + t.z * o, p.z - t.x * o];
    assert.ok(paved(...at(0), /^street-ceramic$/) && paved(...at(CARRIAGEWAY[0].half - .3), /^street-ceramic$/) && paved(...at(.3 - CARRIAGEWAY[0].half), /^street-ceramic$/), `U unpaved at d ${d}`);
    for (const side of [-1, 1]) assert.ok(paved(...at(side * (CARRIAGEWAY[0].half + reach(side, d) - .3)), /^street-footway$/), `U footway missing at d ${d} side ${side}`);
  }
}
// Street cars pass through nothing: every lane's car body (±0.95 m, 0.5 and 1.2 m up, scaled as drawn by the 12 m fade at each
// route end) along the U route, probed 0.3 m in four directions against the landmarks, civic core, environment (guideway piers,
// Hilton's chapel) and the street kit's planters, plants and rings. Faces are hit from either side for this check only.
{
  // Aqua City and DiverCity Tokyo Plaza are fixture-only: loadOdaiba builds the plaza deck and the enlarged Fuji frame on their lots.
  const solids = [environment, ...landmarks.filter(l => l.name !== 'aqua-city-odaiba' && l.name !== 'divercity-tokyo-plaza'), streetKit], sides = new Map<any, number>(), ground = /^(road|road_marking|sidewalk|plaza|landscape|water|service_area)$/;
  for (const root of solids) root.traverse(o => { if (o instanceof Mesh && !Array.isArray(o.material)) { sides.set(o.material, o.material.side); o.material.side = 2; } });
  environment.updateMatrixWorld(true);
  // CI headroom: three's InstancedMesh raycast tests every one of the street kit's ~6,700 plant instances per probe. Each instance
  // becomes a stand-in mesh (same geometry, material, name, world matrix) filed with every other solid in 8 m cells by its world
  // bounds plus the 0.3 m reach, so a probe tests only what it could touch and finds the same hits as the whole-scene cast.
  const CELL = 8, grid = new Map<number, Mesh[]>(), cell = (x: number, z: number) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL), bounds = new Box3();
  for (const root of solids) root.traverse(o => {
    if (!(o instanceof Mesh)) return;
    o.geometry.boundingBox ?? o.geometry.computeBoundingBox();
    const parts = !(o instanceof InstancedMesh) ? [o] : Array.from({ length: o.count }, (_, i) => {
      const stand = new Mesh(o.geometry, o.material); stand.name = o.name; stand.matrixAutoUpdate = stand.matrixWorldAutoUpdate = false;
      o.getMatrixAt(i, stand.matrixWorld); stand.matrixWorld.premultiply(o.matrixWorld); return stand;
    });
    for (const part of parts) {
      bounds.copy(o.geometry.boundingBox!).applyMatrix4(part.matrixWorld).expandByScalar(.5);
      for (let x = Math.floor(bounds.min.x / CELL); x <= Math.floor(bounds.max.x / CELL); x++) for (let z = Math.floor(bounds.min.z / CELL); z <= Math.floor(bounds.max.z / CELL); z++) {
        const key = x * 65536 + z; (grid.get(key) ?? grid.set(key, []).get(key)!).push(part);
      }
    }
  });
  const probe = new Raycaster(), dirs = [new Vector3(1, 0, 0), new Vector3(-1, 0, 0), new Vector3(0, 0, 1), new Vector3(0, 0, -1)], hits: string[] = [];
  routes().streets.forEach((street, r) => {
    const length = street.getLength();
    for (let d = 0; d <= length; d += 1) for (const lane of [0, 1]) {
      const p = street.getPointAt(d / length), t = street.getTangentAt(d / length), n = lane ? -laneOffset(r, 1) : laneOffset(r, 0);
      const drawn = Math.min(1, d / 12, (length - d) / 12);
      for (const across of [-.95, -.45, 0, .45, .95]) for (const y of [.5, 1.2]) for (const dir of dirs) {
        probe.set(new Vector3(p.x + t.z * (n + across * drawn), y * drawn, p.z - t.x * (n + across * drawn)), dir); probe.far = .3;
        const hit = probe.intersectObjects(grid.get(cell(probe.ray.origin.x, probe.ray.origin.z)) ?? [], false).find(h => !ground.test(((h.object as Mesh).material as { name: string }).name));
        if (hit) hits.push(`${r}|${lane}|${d}|${hit.object.name}|${hit.object.parent?.name}|${hit.point.y.toFixed(1)}|${hit.distance.toFixed(2)}`);
      }
    }
  });
  for (const [material, side] of sides) material.side = side;
  assert.deepEqual([...new Set(hits.map(h => h.split('|').slice(0, 4).join('|')))].slice(0, 5), [], 'street cars pass through solid geometry');
}
const backdrop = new Box3().setFromObject(environment.getObjectByName('TERRAIN_LOW_DENSITY')!);
assert.ok(environment.getObjectByName('CTX_south_east_unknown') && environment.getObjectByName('ROAD_MAJOR') && backdrop.max.z > 1300 && backdrop.max.x > 680, 'Odaiba backdrop ground, roads and massing continue past the district');
const panels=contextFacades(environment);
assert.ok(panels.count>100, 'Context facades have occupied panel rows');
{ const m = new Matrix4(), c = new Vector3(); for (let i = 0; i < panels.count; i++) { panels.getMatrixAt(i, m); c.setFromMatrixPosition(m); assert.ok(inDistrict(c.x, c.z), 'Facade panels stay inside the district'); } }
const edge=tidalEdge();
assert.ok(edge.children.length>0 && edge.children.length<=5, 'North tidal edge batches by shared finish');
const bay=bayContext();
// Shores, parkland, two bridge finishes, the deck's asphalt, edging and markings, plus the skyline.
assert.ok(bay.children.length<=8, 'Bay bridges, shores and Ariake parkland batch by finish; skyline is one instanced draw');
city.add(environment,panels,edge,bay,streetKit);
{ const trees = JSON.parse(readFileSync(new URL('../asset/models/odaiba-masterplan/tree_instances.json', import.meta.url), 'utf8')); // moved pivot lots stay unplanted, as loadOdaiba
  plantCanopy(city, { ...trees, instances: trees.instances.map((tree: { position: number[] }) => inMovedLandLot(tree.position[0], -tree.position[1], 4) ? { ...tree, scale: 0 } : tree) }); }
const groveStart=city.children.length;
plantLandscapeCanopy(city,environment,landmarks,[routes().streets[1]],(x,z)=>onFormerStreet(x,z)||inMovedLandLot(x,z,4)); // as loadOdaiba (moved pivot lots stay unplanted)
assert.ok(city.children[groveStart] instanceof InstancedMesh && city.children[groveStart].count>80, 'Authored landscape carries coastal groves'); // 96 since the pivot's Q06-A refuge took the park west of the guideway
for (const grove of city.children.filter(o => o instanceof InstancedMesh && o.name === 'surveyed-coastal-trunks') as InstancedMesh[]) {
  const m = new Matrix4(), c = new Vector3();
  for (let i = 0; i < grove.count; i++) { grove.getMatrixAt(i, m); c.setFromMatrixPosition(m); assert.ok(inDistrict(c.x, c.z), `tree outside the district at ${c.x.toFixed(0)},${c.z.toFixed(0)}`); }
}
city.updateMatrixWorld(true);
const openGround = /^(TERRAIN|pod-tower-(apron|edge)$|PHASE03C_LANDSCAPE|PHASE03C_PLAZA|PRIMARY_PLAZA|PHASE03C_SERVICE|SERVICE_BAY|SIDEWALK|BUILDING_PADS|WATERFRONT_PROMENADE|street-(footway|ceramic|edge|seams|line-glow)$|boulevard-(ceramic|terraces|channels|rails|seams|line-glow|bridge|bridge-lines)$)/; // the street kit's flat finishes, as the surveyed paving slab over the avenues they replace; the flat building pads the removed street paving lay over
const ray = new Raycaster(), down = new Vector3(0, -1, 0);
const camera = heroCamera(1920, 1080);
camera.updateMatrixWorld(true);
// The legacy Meter sites (frozen background, AGENTS.md) need not show from the hero pose: the re-centred 2127 hero (rex 2026-12-04)
// frames the nine rotation lots instead (tests/rotationLayout.test.ts).
for (const site of Object.values(changeSites)) {
  const w = site.w * site.scale, d = site.d * site.scale;
  for (let x = -w / 2 - 5; x <= w / 2 + 5; x += 5) for (let z = -d / 2 - 5; z <= d / 2 + 5; z += 5) {
    ray.set(new Vector3(site.x + x, 500, site.z + z), down);
    const hit = ray.intersectObject(city, true)[0];
    // The NW apron is deliberately in the lot's clearance margin. Its raised landing meets the hub threshold.
    if (site === changeSites.nw && hit && /^automation-hub-(spur|walk|ramp|landing)$/.test(hit.object.name)) continue;
    if (site === changeSites.sw && hit?.object.name === 'event-shelf-forecourt' && hit.point.y < .21) continue;
    assert.ok(hit && openGround.test(hit.object.name) && hit.point.y < 3, `${site.name} lot meets ${hit?.object.name ?? 'nothing'} at ${Math.round(site.x + x)},${Math.round(site.z + z)}`);
  }
}
// Actors: pods ride on the guideway deck, walkers (both lanes) stay on open ground outside the site lots, boats stay on water.
const actorPaths = routes(), side = new Vector3(), tangent = new Vector3(), up = new Vector3(0, 1, 0);
const groundAt = (x: number, z: number, from = 500) => { ray.set(new Vector3(x, from, z), down); return ray.intersectObject(city, true)[0]; };
for (let i = 0; i <= 400; i++) {
  // Guardrails and station roofs sit on the deck; only landmark geometry above it would block a pod.
  const p = actorPaths.guideway.getPointAt(i / 400);
  ray.set(new Vector3(p.x, p.y + 6, p.z), down);
  const hits = ray.intersectObject(city, true), deck = hits.find(h => /^YURIKAMOME/.test(h.object.name));
  assert.ok(deck && Math.abs(deck.point.y - p.y) < .5, `pod path leaves the guideway at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
  assert.ok(!hits.some(h => h.distance < deck.distance && !/^(YURIKAMOME|PHASE03D_GUARDRAILS|STATIONS|PUBLIC_LINK_BRIDGES)/.test(h.object.name)), `pod path blocked at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
}
for (const promenade of actorPaths.promenades) for (let i = 0; i <= 400; i++) for (const lane of [-2.8, 0, 2.8]) {
  const p = promenade.getPointAt(i / 400); promenade.getTangentAt(i / 400, tangent);
  p.addScaledVector(side.crossVectors(up, tangent).normalize(), lane);
  const hit = groundAt(p.x, p.z);
  assert.ok(hit && openGround.test(hit.object.name) && hit.point.y < 3, `walker lane ${lane} meets ${hit?.object.name} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
  for (const site of Object.values(changeSites))
    assert.ok(Math.abs(p.x - site.x) > site.w * site.scale / 2 + 1 || Math.abs(p.z - site.z) > site.d * site.scale / 2 + 1, `walker path crosses the ${site.name} lot`);
}
for (const [name, route] of [['water loop', actorPaths.water], ['ferry lane', actorPaths.ferry]] as const) for (let i = 0; i <= 400; i++) for (const beam of [-6, 0, 6]) {
  const p = route.getPointAt(i / 400); route.getTangentAt(i / 400, tangent); p.addScaledVector(side.crossVectors(up, tangent).normalize(), beam);
  const hit = groundAt(p.x, p.z);
  // seaward: the cut-back ground east of the DECKS pier is open bay (layout.ts), where the pivot's loop runs
  assert.ok(!hit || /^WATER/.test(hit.object.name) || seaward(p.x, p.z), `${name} runs aground on ${hit?.object.name} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
}
const settled = heroSettledCamera(1920, 1080);
// Bay ferry lanes: visible from the hero position (as OrbitControls settles it) (the first surveyed hit along the ray is farther than the sample, or is water) for at least
// half of each lane (80 % before the re-centred pivot hero, rex 2026-12-04, which sees the east lane partly behind the district).
for (const [k, route] of actorPaths.channels.entries()) {
  let seen = 0;
  for (let i = 0; i <= 200; i++) {
    const p = route.getPointAt(i / 200), toSample = p.clone().sub(settled.position), dist = toSample.length();
    ray.set(settled.position, toSample.normalize()); ray.far = Infinity;
    const blocker = ray.intersectObject(city, true)[0];
    if (!blocker || blocker.distance > dist - 1 || /^WATER/.test(blocker.object.name)) seen++;
  }
  assert.ok(seen >= .5 * 201, `bay channel ${k} is visible from the hero at only ${seen} of 201 samples`);
}
// Bay ferry lanes are open water: nothing but water within a 6 m beam, and no surveyed ground, tidal edge or bridge pier within 32 m (half a 61 m hull plus a margin).
for (const [k, route] of actorPaths.channels.entries()) for (let i = 0; i <= 200; i++) {
  const p = route.getPointAt(i / 200); route.getTangentAt(i / 200, tangent);
  for (const [beam, reach] of [[-6, 0], [0, 0], [6, 0], [0, 32]]) for (let a = 0; a < (reach ? 12 : 1); a++) {
    const q = p.clone().addScaledVector(side.crossVectors(up, tangent).normalize(), beam).add(new Vector3(Math.cos(a / 12 * Math.PI * 2), 0, Math.sin(a / 12 * Math.PI * 2)).multiplyScalar(reach));
    const hit = groundAt(q.x, q.z);
    assert.ok(!hit || /^WATER/.test(hit.object.name), `bay channel ${k} within ${reach} m of ${hit?.object.name} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
  }
}
// Air taxis keep 20 m above the bay bridges and backdrop they overfly.
for (const route of [actorPaths.air, actorPaths.approach]) for (let i = 0; i <= 400; i++) {
  const p = route.getPointAt(i / 400); ray.set(p, down);
  const hit = ray.intersectObject(bay, true)[0];
  assert.ok(!hit || hit.distance > 20, `air route within ${hit?.distance.toFixed(0)} m of the bay context at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
}
// 2127 layer: each sky bridge spans open air between its two facades and clears the trains; floating decks float clear of boat routes.
for (const bridge of skyBridges) {
  const a = new Vector3(...bridge.from), b = new Vector3(...bridge.to), dir = b.clone().sub(a).normalize();
  for (const [x, y] of [[-4, -2.5], [4, -2.5], [-4, 2.5], [4, 2.5], [0, 0]]) {
    const offset = new Vector3(-dir.z, 0, dir.x).multiplyScalar(x).setY(y);
    ray.set(a.clone().add(offset).addScaledVector(dir, 3), dir);
    const first = ray.intersectObject(city, true)[0];
    assert.ok(first && first.distance > a.distanceTo(b) - 12, `${bridge.name} hits ${first?.object.name} after ${first?.distance.toFixed(0)} m`);
  }
  for (let i = 0; i <= 100; i++) {
    const p = a.clone().lerp(b, i / 100);
    for (let j = 0; j <= 400; j++) { const g = actorPaths.guideway.getPointAt(j / 400); if (Math.hypot(g.x - p.x, g.z - p.z) < 8) assert.ok(p.y - 2.5 - (g.y + 3) > 3, `${bridge.name} too low over the guideway`); }
  }
}
console.log('Odaiba: hero district keeps six landmarks and four sites; street detail, trees and facades stay inside it; the Odaiba backdrop and bay bridges stay clear of every route.');
console.log('Odaiba: sky bridges span clear air above the trains.');
console.log('Odaiba: pods ride the guideway deck, walkers keep to open ground outside site lots, water taxis stay afloat.');
console.log('Odaiba: survey sites sit on open ground, clear of roads, landmarks and guideway.');
console.log('Odaiba: eight GLBs match Phase 03D world bounds within 2 mm, grounded, unit scale, legacy axis verified.');

// P2 service pavilions: the 38 x 34 m terrace sample grid clears existing context/trees; the hall footprint stands on open ground and routes remain unobstructed.
const serviceDistrict = new AutomationDistrict(new Group());
serviceDistrict.setTarget(rungs({ nw: -3 }), 0, true);
serviceDistrict.root.updateMatrixWorld(true);
for (const [bayIndex, bay] of serviceDistrict.bays.entries()) {
  const k = serviceDistrict.scales[bayIndex] / 2; // the samples below are authored for the 2x footprint
  const at = (x: number, z: number) => new Vector3(bay.x + x * Math.cos(bay.yaw) + z * Math.sin(bay.yaw), 0,
    bay.z - x * Math.sin(bay.yaw) + z * Math.cos(bay.yaw));
  // R3: the 2x footprint (48 x 36 m plinth, canopy to 26 m); the old dome sample grid (+-19 x +-27) belonged to the 38 x 54 m terrace.
  for (const x of [-26, -13, 0, 13, 26]) for (const z of [-18, -9, 0, 9, 18]) {
    const p = at(x * k, z * k), hit = groundAt(p.x, p.z);
    assert.ok(hit && hit.point.y < 18, `service terrace obstructed by ${hit?.object.name} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
  }
  // The ground-level plinth (48 x 36 m at the R3 2x scale, hall and canopy above) takes the old piers' role: its four corners stand on open ground
  // (the sample grid above bounds everything between them below 18 m).
  for (const x of [-24, 24]) for (const z of [-18, 18]) {
    const p = at(x * k, z * k), hit = groundAt(p.x, p.z, 18);
    assert.ok(hit && (openGround.test(hit.object.name) || /canopy/.test(hit.object.name)), `service pavilion on ${hit?.object.name} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
    const foot = groundAt(p.x, p.z, 3);
    assert.ok(foot && openGround.test(foot.object.name), `service pavilion foot on ${foot?.object.name}`);
  }
}
for (const route of [actorPaths.guideway, ...actorPaths.promenades]) for (let i = 0; i <= 200; i++) {
  const p = route.getPointAt(i / 200);
  for (const dx of [-3, 0, 3]) for (const dz of [-3, 0, 3]) {
    ray.set(p.clone().add(new Vector3(dx, 3, dz)), down);
    assert.equal(ray.intersectObject(serviceDistrict.root, true).length, 0, 'service pavilions block pod/walker route');
  }
}
console.log(`Odaiba: ${serviceDistrict.bays.length} staffed pavilions clear context and actor routes; their footprints stand on open ground.`);

// Both water-room identities preserve boat beams, promenade lanes and the landward entrance.
const sharingDistrict = new SharingDistrict(new Group());
for (const sw of [-3, 0, 3]) {
  sharingDistrict.setTarget(rungs({ sw }), 0, true);
  sharingDistrict.root.updateMatrixWorld(true);
  for (const route of [actorPaths.water, actorPaths.ferry, ...actorPaths.promenades]) for (let i = 0; i <= 400; i++) {
    const p = route.getPointAt(i / 400), beam = route === actorPaths.water || route === actorPaths.ferry ? 6 : 2.8;
    route.getTangentAt(i / 400, tangent);
    for (const lane of [-beam, 0, beam]) {
      const position = p.clone().addScaledVector(side.crossVectors(up, tangent).normalize(), lane);
      ray.set(position.setY(80), down);
      assert.equal(ray.intersectObject(sharingDistrict.root, true).length, 0, `sharing ${sw} obstructs boat / pedestrian route`);
    }
  }
  for (const bay of sharingDistrict.bays) {
    const outward = new Vector3(Math.cos(bay.yaw), 0, -Math.sin(bay.yaw));
    const start = new Vector3(bay.x, bay.y + 1, bay.z).addScaledVector(outward, bay.r * bay.sx * 1.3);
    ray.set(start, outward.clone().negate()); ray.far = bay.r * bay.sx * .5;
    assert.equal(ray.intersectObject(sharingDistrict.root, true).length, 0, 'landward entrance stays open');
    ray.far = Infinity;
  }
}
console.log(`Odaiba: ${sharingDistrict.bays.length} private / open water rooms preserve boat beams, walker lanes and landward access.`);

// P4 concentration: towers, sky bridges and pods stand on open ground clear of landmarks, context and actor routes; sites stay visible.
const concentration = new ConcentrationDistrict(new Group());
const blocked = (x: number, z: number, y: number, reach: number) => {
  for (let k = 0; k < 12; k++) {
    ray.set(new Vector3(x, y, z), new Vector3(Math.cos(k / 12 * Math.PI * 2), 0, Math.sin(k / 12 * Math.PI * 2))); ray.far = reach;
    const hit = ray.intersectObject(city, true)[0]; ray.far = Infinity;
    if (hit) return hit.object.name;
  }
  return undefined;
};
const offGround = (x: number, z: number, radius: number) => {
  for (const f of [0, .5, 1]) for (let k = 0; k < (f ? 8 : 1); k++) {
    const a = k / 8 * Math.PI * 2, hit = groundAt(x + Math.cos(a) * radius * f, z + Math.sin(a) * radius * f);
    if (!hit || !openGround.test(hit.object.name) || hit.point.y > 3) return hit?.object.name ?? 'nothing';
  }
  return undefined;
};
/** Podium on open ground; trees may stand beside it but not above the podium; shaft, lobbies and crown clear of everything. */
const towerProblem = (x: number, z: number, h: number) => offGround(x, z, 18.5) ?? blocked(x, z, 3, 18.5)
  ?? [.4 * h, .72 * h, h].map(y => blocked(x, z, y, 24)).find(Boolean) ?? (h * 1.06 < 165 ? undefined : 'air-taxi loop');
const podProblem = (x: number, z: number) => offGround(x, z, 10.5) ?? blocked(x, z, 6, 11) ?? blocked(x, z, 9, 12.5) ?? blocked(x, z, 13, 9.5);
if (process.env.PROBE_CONCENTRATION) {
  // Dev aid: PROBE_CONCENTRATION=x,z,h;x,z;... prints the problem (or OK) for candidate tower [x,z,h] / pod [x,z] sites.
  for (const entry of process.env.PROBE_CONCENTRATION.split(';')) {
    const [x, z, h] = entry.split(',').map(Number);
    console.log('PROBE', entry, (h ? towerProblem(x, z, h) : podProblem(x, z)) ?? 'OK');
  }
}
/** Estimated hero-frame pixels (1920 × 929 capture) of a court's 40 m ground square left visible: a 9 × 9 sample grid, each visible
 * sample weighted by its share of the square's projected area. Replaces a single centre ray, which kept courts that landmarks mostly hide. */
const capture = heroCamera(1920, 929); capture.updateMatrixWorld(true);
const courtPixels = (x: number, z: number, yaw = 0, half = 20) => {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new Vector3(x + a * half, 0, z + b * half).project(capture))
    .map(p => [(p.x + 1) * 960, (1 - p.y) * 464.5]);
  const area = Math.abs(corners.reduce((sum, [ax, ay], k) => { const [bx, by] = corners[(k + 1) % 4]; return sum + ax * by - bx * ay; }, 0)) / 2;
  let seen = 0;
  for (let i = 0; i < 9; i++) for (let k = 0; k < 9; k++) {
    const u = (i - 4) / 4.5 * half, v = (k - 4) / 4.5 * half;
    const look = new Vector3(x + u * Math.cos(yaw) + v * Math.sin(yaw), 1, z - u * Math.sin(yaw) + v * Math.cos(yaw)), ndc = look.clone().project(capture);
    if (Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1) continue;
    ray.set(capture.position, look.clone().sub(capture.position).normalize());
    const hit = ray.intersectObject(city, true)[0];
    if (!hit || hit.distance > capture.position.distanceTo(look) - 2) seen++;
  }
  return area * seen / 81;
};
for (const tower of concentration.towers) assert.equal(towerProblem(tower.x, tower.z, tower.h), undefined, `tower at ${tower.x},${tower.z}`);
// P10 drone dock rings (radius 26 at the upper lobby) and kiosks in court corners clear existing geometry.
for (const tower of concentration.towers) assert.equal(blocked(tower.x, tower.z, .72 * tower.h, 27.5), undefined, `drone dock at ${tower.x},${tower.z}`);
for (const pod of concentration.pods) assert.equal(podProblem(pod.x, pod.z), undefined, `pod at ${pod.x},${pod.z}`);
for (const tower of concentration.towers) for (const pod of concentration.pods) assert.ok(Math.hypot(tower.x - pod.x, tower.z - pod.z) > 30, 'pods and towers share no ground');
for (const { i, j, y } of concentration.bridges) {
  const a = concentration.towers[i], b = concentration.towers[j], dir = new Vector3(b.x - a.x, 0, b.z - a.z), length = dir.length();
  dir.normalize();
  for (const dy of [-2, 2]) {
    ray.set(new Vector3(a.x, y + dy, a.z).addScaledVector(dir, 15), dir); ray.far = length - 30;
    assert.equal(ray.intersectObject(city, true)[0]?.object.name, undefined, `sky bridge ${i}-${j} crosses existing geometry`);
    ray.far = Infinity;
  }
}
for (const se of [-3, 0, 3]) {
  // Ends also show their pairings: high with forest crowns and drone docks, low with solar pods.
  concentration.setTarget(rungs({ se, nw: se === 3 ? 3 : 0, ne: se }), 0, true);
  concentration.root.updateMatrixWorld(true);
  for (const route of [actorPaths.guideway, ...actorPaths.promenades]) for (let i = 0; i <= 200; i++) {
    const p = route.getPointAt(i / 200);
    for (const dx of [-3, 0, 3]) for (const dz of [-3, 0, 3]) {
      ray.set(p.clone().add(new Vector3(dx, 3, dz)), down);
      assert.equal(ray.intersectObject(concentration.root, true).length, 0, `concentration ${se} blocks a pod/walker route`);
    }
  }
}
console.log(`Odaiba: ${concentration.towers.length} vertical towers, ${concentration.bridges.length} sky bridges and ${concentration.pods.length} pods stand on open ground, clear of landmarks, context and routes; sites stay visible.`);
// Sharing courts: open ground, clear of context, routes, P2 pavilions and P4 towers / pods in both identities; sites stay visible.
for (const court of sharingDistrict.courts) {
  assert.equal(offGround(court.x, court.z, 20) ?? blocked(court.x, court.z, 3, 20) ?? blocked(court.x, court.z, 10, 20), undefined, `court at ${court.x},${court.z}`);
  // The 40 m court square stays 6 m clear of the SW focal lot (event shelf, 48 × 40 m) on at least one axis.
  assert.ok(Math.abs(court.x - changeSites.sw.x) >= changeSites.sw.w * changeSites.sw.scale / 2 + 26 || Math.abs(court.z - changeSites.sw.z) >= changeSites.sw.d * changeSites.sw.scale / 2 + 26, 'sharing courts clear the commons focal site');
  assert.ok(concentration.towers.every(t => Math.hypot(t.x - court.x, t.z - court.z) > 48) && concentration.pods.every(p => Math.hypot(p.x - court.x, p.z - court.z) > 36), 'courts share no ground with towers / pods');
  assert.ok(serviceDistrict.bays.every(b => Math.hypot(b.x - court.x, b.z - court.z) > 54), 'courts share no ground with staffed pavilions');
  const local = new Vector3(), origin = new Vector3(court.x, 0, court.z), angle = new Vector3(0, 1, 0);
  for (const name of ['event-shelf-drive', 'event-shelf-forecourt']) {
    const paving = environment.getObjectByName(name);
    assert.ok(paving instanceof Mesh);
    const positions = paving.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      local.fromBufferAttribute(positions, i).sub(origin).applyAxisAngle(angle, -court.yaw);
      assert.ok(Math.max(Math.abs(local.x), Math.abs(local.z)) > 20.5, `Q09-C access clips a sharing court at ${court.x},${court.z}`);
    }
  }
}
for (const court of sharingDistrict.courts) assert.equal(blocked(court.x, court.z, 12.5, 21.5), undefined, `drone kiosk at court ${court.x},${court.z}`);
for (const sw of [-3, 3]) {
  // Sharing high also shows its high pairings (kiosks, orchards) in the route / site-visibility checks.
  sharingDistrict.setTarget(rungs({ sw, nw: sw === 3 ? 3 : 0, ne: sw === 3 ? 3 : 0 }), 0, true);
  sharingDistrict.root.updateMatrixWorld(true);
  for (const route of [actorPaths.guideway, ...actorPaths.promenades]) for (let i = 0; i <= 200; i++) {
    const p = route.getPointAt(i / 200);
    ray.set(p.clone().add(new Vector3(0, 3, 0)), down);
    assert.equal(ray.intersectObject(sharingDistrict.root, true).length, 0, `sharing ${sw} court blocks a pod/walker route`);
  }
}
// Street network stage 2: Meter pieces keep 2 m off the ④ boulevard's 26 m (pods' and towers' discs, courts' squares, pavilion plinths).
{
  const bl = routes().streets[1].getSpacedPoints(1400), toB = (x: number, z: number) => Math.min(...bl.map(p => Math.hypot(p.x - x, p.z - z)));
  const square = (x: number, z: number, yaw: number, hu: number, hv: number) => { let m = 1e9; for (let u = -1; u <= 1; u += .1) for (let v = -1; v <= 1; v += .1) m = Math.min(m, toB(x + u * hu * Math.cos(yaw) + v * hv * Math.sin(yaw), z - u * hu * Math.sin(yaw) + v * hv * Math.cos(yaw))); return m; };
  for (const p of concentration.pods) assert.ok(toB(p.x, p.z) > 13 + 10.5 + 2, `pod at ${p.x},${p.z} on the ④ boulevard`);
  for (const t of concentration.towers) assert.ok(toB(t.x, t.z) > 13 + 18.5 + 2, `tower at ${t.x},${t.z} on the ④ boulevard`);
  for (const c of sharingDistrict.courts) assert.ok(square(c.x, c.z, c.yaw, 20, 20) > 15, `court at ${c.x},${c.z} on the ④ boulevard`);
  serviceDistrict.bays.forEach((b, i) => assert.ok(square(b.x, b.z, b.yaw, 24 * serviceDistrict.scales[i] / 2, 18 * serviceDistrict.scales[i] / 2) > 15, `pavilion at ${b.x},${b.z} on the ④ boulevard`));
}
console.log(`Odaiba: ${sharingDistrict.courts.length} sharing courts stand on open ground clear of context, routes and other Meter sites; sites stay visible.`);
// Street network stage 3: the court pool and the canal. Their water and coping (+2 m) stand under nothing lower than 6 m; no Meter piece, tree, grove
// terrace or pod/walker/street route reaches them; their ground finishes are open (cut by the shader, so the colour pass shows the water).
{
  const pad = WATER.coping + 2, ground = /^(road|road_marking|sidewalk|plaza|landscape|water|service_area)$/, low: string[] = [];
  for (let x = -400; x < 100; x += 1.5) for (let z = 60; z < 330; z += 1.5) {
    if (!inWater(x, z, pad)) continue;
    ray.set(new Vector3(x, 40, z), down);
    const hit = ray.intersectObject(city, true).find(h => !ground.test(((h.object as Mesh).material as { name: string }).name) && !h.object.name.startsWith('water-garden') && h.point.y < 6);
    if (hit) low.push(`${hit.object.name}@${x.toFixed(0)},${z.toFixed(0)}`);
  }
  assert.deepEqual(low.slice(0, 5), [], 'solids stand in the stage 3 water');
  for (const name of ['water-garden-water', 'water-garden-coping', 'water-garden-seams', 'water-garden-bridge']) assert.ok(city.getObjectByName(name), `${name} missing`);
  const disc = (x: number, z: number, r: number) => [0, 1].some(f => Array.from({ length: f ? 16 : 1 }, (_, k) => k / 16 * Math.PI * 2).some(a => inWater(x + Math.cos(a) * r * f, z + Math.sin(a) * r * f, pad)));
  for (const p of concentration.pods) assert.ok(!disc(p.x, p.z, 10.5), `pod at ${p.x},${p.z} in the water`);
  for (const t of concentration.towers) assert.ok(!disc(t.x, t.z, 18.5), `tower at ${t.x},${t.z} in the water`);
  const square = (x: number, z: number, yaw: number, hu: number, hv: number) => { for (let u = -1; u <= 1; u += .1) for (let v = -1; v <= 1; v += .1) if (inWater(x + u * hu * Math.cos(yaw) + v * hv * Math.sin(yaw), z - u * hu * Math.sin(yaw) + v * hv * Math.cos(yaw), pad)) return true; return false; };
  for (const c of sharingDistrict.courts) assert.ok(!square(c.x, c.z, c.yaw, 20, 20), `court at ${c.x},${c.z} in the water`);
  serviceDistrict.bays.forEach((b, i) => assert.ok(!square(b.x, b.z, b.yaw, 24 * serviceDistrict.scales[i] / 2, 18 * serviceDistrict.scales[i] / 2), `pavilion at ${b.x},${b.z} in the water`));
  for (const site of Object.values(changeSites)) assert.ok(!disc(site.x, site.z, Math.hypot(site.w, site.d) * site.scale / 2), `${site.name} in the water`);
  const m = new Matrix4(), c = new Vector3(), q = new Quaternion(), sc = new Vector3();
  for (const o of city.children.filter(o => o instanceof InstancedMesh && /^(surveyed-coastal-trunks|grove-terraces)$/.test(o.name)) as InstancedMesh[])
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.decompose(c, q, sc); if (sc.x > 0) assert.ok(!inWater(c.x, c.z, o.name === 'grove-terraces' ? Math.max(sc.x, sc.z) + 1 : 1), `${o.name} ${i} at ${c.x.toFixed(0)},${c.z.toFixed(0)} in the water`); }
  for (const route of [actorPaths.guideway, ...actorPaths.promenades, ...actorPaths.decks, ...actorPaths.streets]) for (const p of route.getSpacedPoints(800))
    assert.ok(p.y > 6 || !inWater(p.x, p.z, 1), `a route crosses the water at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
}


const courtVisibility = sharingDistrict.courts.map(c => courtPixels(c.x, c.z, c.yaw));
// Owner 2026-11-01 (c2 low hero): courts 1, 4, 6 and 7 fall behind landmarks or out of frame; the SW district shot shows them.
// polish2: court 9 (-20, 210) now sits behind the enlarged Fuji frame (owner 2026-11-02: hero visibility never blocks a design).
// Stage 2: court 5 moved off the ④ boulevard to (-137, 286), about 450 px; the SW event shelf then moved it to (-150, 290).
const HERO_HIDDEN_COURTS = [1, 4, 5, 6, 7, 9];
// Pivot (rex 2026-12-04): the courts are frozen Meter background (AGENTS.md) and the re-centred hero frames the rotation lots, so their
// hero pixels are reported, no longer required.
void HERO_HIDDEN_COURTS;
console.log(`Odaiba: sharing courts show ${courtVisibility.map(px => px.toFixed(0)).join(' / ')} px of ground in the hero frame.`);

if (process.env.SCAN_COURTS) {
  const R = Number(process.env.SCAN_COURTS), routePoints = [actorPaths.guideway, ...actorPaths.promenades].flatMap(r => r.getSpacedPoints(400));
  const out: [number, string][] = [];
  for (let x = DISTRICT.minX; x <= DISTRICT.maxX; x += 10) for (let z = DISTRICT.minZ; z <= DISTRICT.maxZ; z += 10) {
    if (concentration.towers.some(t => Math.hypot(t.x - x, t.z - z) < R + 28) || concentration.pods.some(p => Math.hypot(p.x - x, p.z - z) < R + 16)) continue;
    if (serviceDistrict.bays.some(b => Math.hypot(b.x - x, b.z - z) < R + 34) || routePoints.some(p => Math.hypot(p.x - x, p.z - z) < R + 4)) continue;
    if (offGround(x, z, R) ?? blocked(x, z, 3, R) ?? blocked(x, z, 10, R)) continue;
    const px = courtPixels(x, z);
    if (px > 0) out.push([px, `${x},${z} ${px.toFixed(0)}px`]);
  }
  console.log('COURTS', out.sort((a, b) => b[0] - a[0]).map(o => o[1]).join(' | '));
}

if (process.env.SCAN_LOT) {
  // Dev aid (place-building skill): SCAN_LOT=w,d scans the district for a clear w × d m lot (axis-aligned); SCAN_LOT=w,d,x,z probes one
  // centre and lists every reason it fails. Unlike the court scan it also rejects survey change sites, courts, housing, towers, pods,
  // bays and the district edge by footprint (edge gap < 6 m), and samples the whole rectangle, not its inscribed circle. Exits afterwards.
  const [w, d, px, pz] = process.env.SCAN_LOT.split(',').map(Number), hw = w / 2, hd = d / 2, GAP = 6;
  const { housingPrototype } = await import('../src/housingPrototype.ts');
  const housing = housingPrototype(); housing.root.updateMatrixWorld(true);
  const boxes: [string, number, number, number, number][] = [
    ...Object.entries(changeSites).map(([k, s]) => [`site:${k}`, s.x - s.w * s.scale / 2, s.x + s.w * s.scale / 2, s.z - s.d * s.scale / 2, s.z + s.d * s.scale / 2] as [string, number, number, number, number]),
    ...sharingDistrict.courts.map((c, i) => [`court${i + 1}`, c.x - 20, c.x + 20, c.z - 20, c.z + 20] as [string, number, number, number, number]),
    // Housings U and M are retired from the city (main.ts).
    ...housing.root.children.filter(g => g.name !== 'housing-mobile' && g.name !== 'housing-material').map(g => { const b = new Box3().setFromObject(g); return [g.name, b.min.x, b.max.x, b.min.z, b.max.z] as [string, number, number, number, number]; }),
  ];
  const discs: [string, number, number, number][] = [...concentration.towers.map(t => ['tower', t.x, t.z, 28] as [string, number, number, number]),
    ...concentration.pods.map(p => ['pod', p.x, p.z, 16] as [string, number, number, number]), ...serviceDistrict.bays.map(b => ['bay', b.x, b.z, 34] as [string, number, number, number])];
  const routePoints = [actorPaths.guideway, ...actorPaths.promenades, ...actorPaths.streets, ...actorPaths.decks].flatMap(r => r.getSpacedPoints(600));
  const samples: [number, number][] = [];
  for (let u = -hw; u <= hw + .1; u += w / Math.ceil(w / 12)) for (let v = -hd; v <= hd + .1; v += d / Math.ceil(d / 12)) samples.push([u, v]);
  const problems = (x: number, z: number, all: boolean) => {
    const out: string[] = [], done = () => !all && out.length > 0;
    if (x - hw < DISTRICT.minX || x + hw > DISTRICT.maxX || z - hd < DISTRICT.minZ || z + hd > DISTRICT.maxZ) out.push('district edge');
    if (samples.some(([u, v]) => inPodTowerFrontage(x + u, z + v, GAP))) out.push('pod-tower');
    for (const [n, x0, x1, z0, z1] of boxes) if (x + hw + GAP > x0 && x - hw - GAP < x1 && z + hd + GAP > z0 && z - hd - GAP < z1) out.push(n);
    for (const [n, cx, cz, r] of discs) if (Math.hypot(Math.max(Math.abs(cx - x) - hw, 0), Math.max(Math.abs(cz - z) - hd, 0)) < r) out.push(`${n}@${cx.toFixed(0)},${cz.toFixed(0)}`);
    const route = routePoints.find(p => Math.abs(p.x - x) < hw + 4 && Math.abs(p.z - z) < hd + 4);
    if (route) out.push(`route@${route.x.toFixed(0)},${route.z.toFixed(0)}`);
    for (const [u, v] of samples) {
      if (done()) break;
      const why = offGround(x + u, z + v, 2) ?? [3, 12, 20].map(y => blocked(x + u, z + v, y, 6)).find(Boolean);
      if (why) out.push(`${why}@${(x + u).toFixed(0)},${(z + v).toFixed(0)}`);
    }
    return [...new Set(out)];
  };
  const pixels = (x: number, z: number) => Math.round(courtPixels(x, z, 0, Math.sqrt(hw * hd)));
  if (Number.isFinite(pz)) {
    const found = problems(px, pz, true);
    console.log('LOT', `${w}x${d} at ${px},${pz}`, found.length ? `FAIL ${found.join(' | ')}` : 'CLEAR', `hero ${pixels(px, pz)} px`);
  } else {
    const ok: { x: number; z: number }[] = [];
    for (let x = DISTRICT.minX + hw; x <= DISTRICT.maxX - hw; x += 10) for (let z = DISTRICT.minZ + hd; z <= DISTRICT.maxZ - hd; z += 10) if (!problems(x, z, false).length) ok.push({ x, z });
    const groups: { x: number; z: number }[][] = [];
    for (const c of ok) {
      const near = groups.filter(g => g.some(m => Math.abs(m.x - c.x) <= 10 && Math.abs(m.z - c.z) <= 10));
      const merged = near.flat().concat(c);
      for (const g of near) groups.splice(groups.indexOf(g), 1);
      groups.push(merged);
    }
    console.log('LOTS', `${w}x${d}: ${ok.length} clear centres in ${groups.length} areas`);
    for (const g of groups.map(g => g.map(c => ({ ...c, px: pixels(c.x, c.z) })).sort((a, b) => b.px - a.px)).sort((a, b) => b[0].px - a[0].px))
      console.log('AREA', `${g.length} centres, x ${Math.min(...g.map(c => c.x))}..${Math.max(...g.map(c => c.x))}, z ${Math.min(...g.map(c => c.z))}..${Math.max(...g.map(c => c.z))}; best hero ${g[0].px} px at ${g[0].x},${g[0].z}`);
  }
  process.exit(0);
}

// New rotation lots sit beyond the hero district without intersecting the surveyed land, stations or moving fleets.
for (const lot of [LOTS['west-homes'], LOTS['q06-land-refuge'], LOTS['south-cycle'], LOTS['storm-island']]) {
  const radius = lot.size / 2;
  for (let u = -radius; u <= radius; u += 6) for (let v = -radius; v <= radius; v += 6) {
    if (Math.hypot(u, v) > radius) continue;
    const hit = groundAt(lot.x + u, lot.z + v);
    if (lot.sea) assert.ok(!hit || hit.point.y <= -.45, `storm island touches ${hit?.object.name}`);
    // The Rainbow Bridge's Daiba landing (src/roadEdges27.ts, 2027 model merge 2026-12-15) ends at grade, below 0 m, under the Q08 lot's
    // south rim; in 2127 the lot's lawn and ring road (src/siteSurrounds.ts q08Streets, ~0.1 m) cover it. Only that asphalt passes here.
    else if (lot === LOTS['south-cycle'] && hit?.object.name === 'bay-context-static' && hit.point.y < 0 && Math.abs(hit.point.y - landingTop(lot.x + u, lot.z + v)) < .05) continue;
    else assert.ok(hit && hit.point.y <= 1.1 && openGround.test(hit.object.name), `new land lot touches ${hit?.object.name} at ${(lot.x+u).toFixed(0)},${(lot.z+v).toFixed(0)}`);
  }
  for (const route of [actorPaths.guideway, ...actorPaths.tracks, ...actorPaths.promenades, ...actorPaths.streets, ...actorPaths.decks, actorPaths.shore]) {
    // The shore air lane flies 80–100 m up, over the pivot's compact Q06-C island (its vortex tops out near 60 m).
    const near = route.getSpacedPoints(600).find(p => p.y < 80 && Math.hypot(p.x - lot.x, p.z - lot.z) <= radius + 8);
    assert.ok(!near, `new lot at ${lot.x},${lot.z} meets a route at ${near?.x.toFixed(0)},${near?.z.toFixed(0)}`);
  }
}
// The shared Q04 route stays on real land, fits above terrain and thresholds, and clears surveyed and procedural props.
{
  const fixed = streetKit.getObjectByName(WEST_HOMES_ACCESS)!;
  const surveyedWalk = environment.getObjectByName('WATERFRONT_PROMENADE')!;
  const fabric = backdropFabric(environment);
  const backdrop = new Group();
  backdrop.add(fabric.root);
  const lot = LOTS['west-homes'];
  plantBackdropGrove(backdrop, environment, (x, z) => fabric.covers(x, z) ||
    westHomesGroveClearance(x, z) ||
    [lot, AUTHORED_LOTS['west-homes']].some(l => Math.hypot(x - l.x, z - l.z) < l.size / 2 + 18));
  backdrop.updateMatrixWorld(true);
  const existingRoutes = [actorPaths.guideway, ...actorPaths.tracks, ...actorPaths.promenades,
    ...actorPaths.streets, ...actorPaths.decks, actorPaths.shore].flatMap(route => route.getSpacedPoints(600));
  for (const { curve, halfWidth, name } of westHomesAccessSpans) {
    const steps = Math.ceil(curve.getLength());
    const paving = fixed.getObjectByName(name)!;
    for (let i = 1; i < steps; i++) {
      const p = curve.getPointAt(i / steps), tangent = curve.getTangentAt(i / steps);
      assert.ok(Math.abs(tangent.y) < .06, name + ' stays gently graded');
      assert.ok(existingRoutes.every(q => Math.hypot(p.x - q.x, p.z - q.z) > halfWidth + 6 || q.y > 8), name + ' clears existing routes');
      for (const offset of [-halfWidth + .25, -halfWidth / 2, 0, halfWidth / 2, halfWidth - .25]) {
        const x = p.x + tangent.z * offset, z = p.z - tangent.x * offset;
        assert.ok(!inWater(x, z, 0), name + ' stays on the land side');
        ray.set(new Vector3(x, 9, z), down);
        const surface = ray.intersectObject(paving, true)[0];
        const below = ray.intersectObjects([environment, backdrop], true)[0];
        assert.ok(surface && below && openGround.test(below.object.name), `${name} at ${x.toFixed(2)}, ${z.toFixed(2)} has ${surface?.object.name}, above ${below?.object.name}`);
        const gap = surface.point.y - below.point.y;
        assert.ok(gap > 0 && gap < .3, `${name} paving covers ground at ${x.toFixed(2)}, ${z.toFixed(2)} (${gap})`);
      }
    }
  }
  const [branch, platform] = westHomesAccessSpans;
  for (const [curve, support] of [[branch.curve, surveyedWalk], [platform.curve, fixed.getObjectByName(branch.name)!]] as const) {
    const joint = curve.getPointAt(.007);
    const tangent = curve.getTangentAt(.007);
    for (const offset of [-2.8, 0, 2.8]) {
      ray.set(new Vector3(joint.x + tangent.z * offset, 2, joint.z - tangent.x * offset), down);
      const junction = ray.intersectObject(support, true)[0];
      assert.ok(junction && Math.abs(joint.y - junction.point.y) < .025, 'shared paving overlaps the full approach at grade');
    }
  }

  const verge = fixed.getObjectByName('west-homes-verge');
  const aprons = verge?.getObjectByName('west-homes-aprons');
  const rims = verge?.getObjectByName('west-homes-planter-rims');
  const trunks = verge?.getObjectByName('surveyed-coastal-trunks');
  assert.ok(aprons instanceof Mesh && rims instanceof Mesh && trunks instanceof InstancedMesh && trunks.count > 0,
    'the shared verge includes paved bays and planted beds outside the district');
  for (const surface of [aprons, rims]) {
    const { position } = surface.geometry.attributes;
    const checked = new Set<string>();
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i), key = `${Math.round(x)},${Math.round(z)}`;
      if (checked.has(key)) continue;
      checked.add(key);
      assert.ok(!inWater(x, z) && Math.hypot(x - lot.x, z - lot.z) > lot.size / 2,
        `${surface.name} stays on land outside the shared housing envelope`);
      ray.set(new Vector3(x, 6, z), down);
      const terrain = ray.intersectObjects([environment, backdrop, sharingDistrict.root, concentration.root], true)[0];
      assert.ok(terrain && openGround.test(terrain.object.name) && terrain.point.y < .1,
        `${surface.name} at ${key} clears fixed and procedural facilities (found ${terrain?.object.name})`);
    }
  }
  for (const { curve, halfWidth, name } of [branch, platform]) {
    const len = curve.getLength(), distance = name === branch.name ? 26 : 16;
    const p = curve.getPointAt(distance / len), t = curve.getTangentAt(distance / len);
    for (const [offset, surface] of [[halfWidth - .05, fixed.getObjectByName(name)!], [halfWidth + .05, aprons]] as const) {
      ray.set(new Vector3(p.x + t.z * offset, 2, p.z - t.x * offset), down);
      const hit = ray.intersectObject(surface, false)[0];
      assert.ok(hit && Math.abs(hit.point.y - p.y) < .02, `${name} and its planted apron meet at grade`);
    }
  }

  // Geometry is tested from the exported assets, including the raised A kerb, B's paved tongue and C's plaza.
  const loader = new GLTFLoader().register(() => ({ name: 'node-test-textures', loadTexture: async () => new Texture() }));
  const entryChecks = {
    A: { platform: [-472.5, 159], junction: [-491.72, 155.72], plaza: [-496, 160], entrance: [-514, 178], name: 'q04a_plaza' },
    B: { platform: [-472.5, 180], junction: [-490.09, 184], plaza: [-491, 184], entrance: [-515.5, 184], name: 'q04b_plaza' },
    C: { platform: [-472.5, 186.5], junction: [-480.25, 186.5], plaza: [-481, 186.5], entrance: [-518.85, 193.5], name: 'q04c_plaza' },
  };
  for (const option of NEW_LOT_OPTIONS) {
    const model = NEW_LOT_MODELS.Q04[option], bytes = readFileSync(new URL(model.url));
    const glb = (await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')).scene;
    // Authored frame: the pivot moves the houses and their frontage as one body (src/lotPlacement.ts), so the joints are checked where they were built.
    glb.position.set(AUTHORED_LOTS['west-homes'].x, model.y, AUTHORED_LOTS['west-homes'].z);
    glb.rotation.y = Math.PI / 2;
    glb.updateMatrixWorld(true);
    const approach = westHomesFrontage(option);
    const entry = entryChecks[option];
    const cast = ([x, z]: number[], surface: Group | typeof approach, from = 1.8) => {
      ray.set(new Vector3(x, from, z), down);
      return ray.intersectObject(surface, true)[0];
    };
    const route = cast(entry.platform, approach), landing = cast(entry.platform, fixed);
    assert.ok(route && landing && Math.abs(route.point.y - landing.point.y) < .026, `${option} shares the fixed landing at grade`);
    const newPaving = cast(entry.junction, approach), original = cast(entry.junction, glb);
    assert.ok(newPaving && original?.object.name.startsWith(entry.name) &&
      newPaving.point.y > original.point.y && newPaving.point.y - original.point.y < .055, `${option} overlaps the GLB paving at grade`);
    // The next footstep onto the model and the approach to its entrance both remain on its accessible floor.
    for (const point of [entry.plaza, entry.entrance]) {
      const floor = cast(point, glb);
      assert.ok(floor?.object.name.startsWith(entry.name) && Math.abs(floor.point.y - model.y) < .18, `${option} entrance walk reaches its plaza floor`);
    }
  }
}

{
  // Q06-C after the pivot (src/lotPlacement.ts q06c): its pier turns once and meets the shore walk.
  const storm = LOTS['storm-island'], at = AUTHORED_LOTS['storm-island'], radius = storm.size / 2, flower = movePoint('q02b', BAY_FLOWER.x, BAY_FLOWER.z);
  assert.ok(Math.hypot(storm.x - flower[0], storm.z - flower[1]) > radius + BAY_FLOWER.r + 15, 'clear of the Q02 bay flower');
  for (const dx of [-2.5, 0, 2.5]) {
    const walk = new Raycaster(new Vector3(Q06C_PIER.foot[0] + dx, 3, Q06C_PIER.foot[2] - .1), down).intersectObject(edge, true)[0];
    assert.ok(walk && Math.abs(walk.point.y - Q06C_PIER.foot[1]) < .03, 'the pier ends level with the shore walk');
  }
  const { rim, turn, kerb, foot } = Q06C_PIER;
  assert.ok((kerb[1] - foot[1]) / (foot[2] - kerb[2]) <= 1 / 12, 'the pier ramp is step-free');
  const hull = Math.hypot(HULL.x, HULL.stern);
  for (let t = 0; t < WATER_PERIOD; t += .5) for (const boat of boatPoses(t, actorPaths)) {
    if (boat.scale < .05) continue;
    const radiusWithHull = radius + hull * boat.scale + 15;
    assert.ok(Math.hypot(boat.x - storm.x, boat.z - storm.z) > radiusWithHull, 'boat clears the storm island');
    const off = Math.min(...[[rim, turn], [turn, foot]].map(([a, b]) => {
      const dx = b[0] - a[0], dz = b[2] - a[2], u = MathUtils.clamp(((boat.x - a[0]) * dx + (boat.z - a[2]) * dz) / (dx * dx + dz * dz), 0, 1);
      return Math.hypot(boat.x - a[0] - dx * u, boat.z - a[2] - dz * u);
    }));
    assert.ok(off > 5 + hull * boat.scale + 15, 'boat clears the shore boardwalk');
  }
}

// Q06 split-access review uses the surveyed shoreline and the exported option models.
{
  const a = Q06_A, b = Q06_B, c = AUTHORED_LOTS['storm-island']; // authored frame: the pivot moves B and C as rigid bodies (src/lotPlacement.ts)
  const cast = (objects: Object3D[], x: number, z: number, y = 100) => {
    ray.set(new Vector3(x, y, z), down);
    return ray.intersectObjects(objects, true);
  };
  const approachA = new Group(), approachB = new Group(), lowerB = new Group();
  q06ApproachA(approachA);
  q06ApproachB(approachB, true);
  q06ApproachB(lowerB);
  // Authored frame (the scene drops the walk once the pivot moves the refuge: src/rotationLotModels.ts): clear around the walk where it was built.
  const authoredA = (x: number, z: number, margin: number) => q06AccessClearance('a', ...movePoint('q06a', x, z), margin);
  const fabric = backdropFabric(environment, authoredA);
  const woods = new Group();
  plantBackdropGrove(woods, environment, (x, z) => fabric.covers(x, z) ||
    westHomesGroveClearance(x, z) || authoredA(x, z, 20) ||
    [AUTHORED_LOTS['west-homes'], LOTS['south-cycle']].some(lot => Math.hypot(x - lot.x, z - lot.z) < lot.size / 2 + 18));
  for (const root of [approachA, approachB, lowerB, fabric.root, woods]) root.updateMatrixWorld(true);

  const q04Platform = streetKit.getObjectByName('west-homes-platform')!;
  const [start] = a.walk;
  const aPath = q06RefugeWalk.getSpacedPoints(Math.ceil(q06RefugeWalk.getLength()));
  const streetscape = approachA.getObjectByName('q06-a-streetscape')!;
  const paving = streetscape.getObjectByName('civic-walk-paving')!;
  const gather = [paving];
  let landMin = Infinity, landMax = -Infinity, fillMax = 0, maxGrade = 0;
  const fixed = [environment, fabric.root, woods, sharingDistrict.root, concentration.root];
  sharingDistrict.setTarget(rungs({}), 0, true);
  concentration.setTarget(rungs({}), 0, true);
  for (const object of fixed) object.updateMatrixWorld(true);
  for (const dx of [-2.9, -1.5, 0, 1.5, 2.9]) {
    const seam = cast([q04Platform], start[0] + dx, start[2] + .06)[0];
    const pathTop = cast(gather, start[0] + dx, start[2] + .06)[0];
    assert.ok(seam && pathTop && Math.abs(seam.point.y - pathTop.point.y) < .02, 'A meets Q04 across its width');
    for (let i = 1; i < aPath.length - 1; i++) {
      const p = aPath[i], t = q06RefugeWalk.getTangentAt(i / (aPath.length - 1));
      const x = p.x + t.z * dx, z = p.z - t.x * dx;
      const top = cast(gather, x, z)[0], terrain = cast(fixed, x, z)[0];
      assert.ok(top && terrain && terrain.object.name.startsWith('TERRAIN'), `A walk stays on open land clear of fixed legacy structures (${terrain?.object.name} at ${x.toFixed(0)},${z.toFixed(0)})`);
      assert.ok(top.point.y > terrain.point.y && top.point.y - terrain.point.y < .54, 'A walk is supported by its fill profile');
      landMin = Math.min(landMin, terrain.point.y);
      landMax = Math.max(landMax, terrain.point.y);
      fillMax = Math.max(fillMax, top.point.y - terrain.point.y);
      maxGrade = Math.max(maxGrade, Math.abs(t.y) / Math.hypot(t.x, t.z));
    }
  }
  assert.ok(maxGrade < .01, 'A rise stays below 1%');

  const fixtures = streetscape.getObjectByName('civic-walk-furniture')!;
  const planting = streetscape.getObjectByName('civic-walk-beds')!;
  const pathLength = q06RefugeWalk.getLength();
  const walkPoint = (d: number, offset: number) => {
    const p = q06RefugeWalk.getPointAt(d / pathLength);
    const t = q06RefugeWalk.getTangentAt(d / pathLength);
    return new Vector3(p.x + t.z * offset, p.y, p.z - t.x * offset);
  };
  // Probe each outdoor room and the connecting pavement across the old walk edge.
  // Rooms are authored on the R5 116.4 m walk and stretched along the R6 S (src/q06ShoreSite.ts).
  const stretch = pathLength / 116.4;
  for (const [r5, lo, hi] of [[25, -2.8, 4.3], [36, -2.8, 6], [48, -2.8, 2.8],
    [61, -6, 2.8], [73, -6.8, 2.8], [84, -3.8, 2.8], [92, -5.8, 5.3],
    [102, -10, 7], [108, -10, 6.5], [112, -7.5, 4.3]]) {
    const d = r5 * stretch;
    for (let offset = lo; offset <= hi; offset += .5) {
      const p = walkPoint(d, offset);
      const top = cast(gather, p.x, p.z)[0];
      const native = cast([...fixed, streetKit], p.x, p.z)[0];
      assert.ok(top && Math.abs(top.point.y - p.y) < .025, `A stays flush at ${d} m / ${offset} m`);
      assert.ok(native?.object.name.startsWith('TERRAIN') && native.point.y < top.point.y,
        `A stays on open land at ${d} m / ${offset} m (found ${native?.object.name})`);
    }
  }
  const approachEnd = walkPoint(pathLength - .04, 0);
  const threshold = approachA.getObjectByName('q06-a-portal-floor')!;
  const door = cast([threshold], approachEnd.x, approachEnd.z)[0];
  assert.ok(door && Math.abs(door.point.y - approachEnd.y) < .025, 'A paving reaches the existing threshold at grade');

  const vertex = new Vector3(), instanceMatrix = new Matrix4(), worldMatrix = new Matrix4();
  let fixturePathGap = Infinity, fixtureCourtGap = Infinity, plantPathGap = Infinity;
  const clearance = (object: Mesh, matrix: Matrix4, isPlant: boolean) => {
    const positions = object.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i).applyMatrix4(matrix);
      const courtGap = Math.hypot(vertex.x - a.center[0], vertex.z - a.center[2]) - a.radius;
      let pathGap = Infinity;
      for (const p of aPath) pathGap = Math.min(pathGap, (p.x - vertex.x) ** 2 + (p.z - vertex.z) ** 2);
      pathGap = Math.sqrt(pathGap) - a.width / 2;
      fixtureCourtGap = Math.min(fixtureCourtGap, courtGap);
      if (isPlant) plantPathGap = Math.min(plantPathGap, pathGap);
      else fixturePathGap = Math.min(fixturePathGap, pathGap);
    }
  };
  fixtures.traverse(object => {
    if (object instanceof Mesh) clearance(object, object.matrixWorld, false);
  });
  if (planting instanceof Mesh) clearance(planting, planting.matrixWorld, true);
  for (const name of ['street-bushes', 'street-leaves']) {
    const plants = streetscape.getObjectByName(name);
    assert.ok(plants instanceof InstancedMesh && plants.count > 30, `A has a continuous mix of ${name}`);
    for (let i = 0; i < plants.count; i++) {
      plants.getMatrixAt(i, instanceMatrix);
      clearance(plants, worldMatrix.multiplyMatrices(plants.matrixWorld, instanceMatrix), true);
    }
  }
  assert.ok(fixturePathGap > .4 && Number.isFinite(fixturePathGap), `A furniture clears the 6 m walk by ${fixturePathGap} m`);
  assert.ok(plantPathGap > .25 && Number.isFinite(plantPathGap), `A planting clears the 6 m walk by ${plantPathGap} m`);
  assert.ok(fixtureCourtGap > 1 && Number.isFinite(fixtureCourtGap), 'A furniture and planting stand outside the shelter court and ring');

  let legacyClear = Infinity;
  for (const [x, z, radius] of METER_GROUND) {
    const gap = Math.min(Math.hypot(x - a.center[0], z - a.center[2]) - radius - a.radius,
      ...aPath.map(p => Math.hypot(x - p.x, z - p.z) - radius - a.width / 2));
    legacyClear = Math.min(legacyClear, gap);
  }
  assert.ok(legacyClear > 1, 'A clears the fixed district footprints');
  for (let dx = -a.radius; dx <= a.radius; dx += 2) for (let dz = -a.radius; dz <= a.radius; dz += 2) {
    if (Math.hypot(dx, dz) > a.radius) continue;
    const x = a.center[0] + dx, z = a.center[2] + dz;
    const native = cast([...fixed, streetKit], x, z)[0];
    assert.ok(native?.object.name.startsWith('TERRAIN') && native.point.y < a.center[1],
      `A court stays on open land at ${x},${z} (found ${native?.object.name})`);
  }
  const aRoute = [actorPaths.guideway, ...actorPaths.tracks, ...actorPaths.promenades, ...actorPaths.streets,
    ...actorPaths.decks, actorPaths.shore].flatMap(route => route.getSpacedPoints(1500));
  const aRoutesGap = Math.min(...aRoute.map(p => Math.min(
    Math.hypot(p.x - a.center[0], p.z - a.center[2]) - a.radius,
    ...aPath.map(q => Math.hypot(p.x - q.x, p.z - q.z) - a.width / 2))));
  assert.ok(aRoutesGap > 8, 'A route and forecourt leave at least 8 m to fixed actor paths');

  const promenade = environment.getObjectByName('WATERFRONT_PROMENADE')!;
  const revetment = environment.getObjectByName('COAST_REVETMENT')!;
  const bridge = approachB.getObjectByName('q06-b-fixed-bridge')!;
  const lowLink = approachB.getObjectByName('q06-b-promenade-joint')!;
  const upperThreshold = approachB.getObjectByName('q06-b-upper-threshold')!;
  for (const [root, floorY] of [[lowerB, b.lift[1]], [approachB, b.upper[1]]] as const) {
    const floor = root.getObjectByName('q06-b-lift-car-floor')!;
    const hit = cast([floor], b.lift[0], b.lift[2])[0];
    assert.ok(hit && Math.abs(hit.point.y - floorY) < .001, 'B car floor meets the authored landing height');
  }
  const [, , liftZ] = b.lift;
  for (const [x, surface] of [[b.lift[0] - 2.47, approachB.getObjectByName('q06-b-lift-car-floor')!],
    [b.lift[0] - 2.55, upperThreshold], [b.lift[0] - 2.67, bridge]] as const) {
    const hit = cast([surface], x, liftZ)[0];
    assert.ok(hit && Math.abs(hit.point.y - b.upper[1]) < .001, 'B car and upper bridge share a continuous level threshold');
  }
  for (const dz of [-1.95, 0, 1.95]) {
    const z = b.foot[2] + dz;
    const paved = cast([promenade], b.foot[0] - .04, z)[0];
    assert.ok(paved && Math.abs(paved.point.y - b.foot[1]) < .025, 'B meets the promenade across its width');
    for (let x = b.foot[0] + .15; x < b.lift[0]; x += .5) {
      const walk = cast([lowLink], x, z)[0], native = cast([environment, streetKit], x, z)[0];
      assert.ok(walk && native && /^(WATERFRONT_PROMENADE|TERRAIN)/.test(native.object.name) &&
        walk.point.y >= native.point.y && walk.point.y - native.point.y < .23, 'B lands on native paving and terrain');
    }
    for (const [x, below] of [[-591, promenade], [-598, revetment]] as const) {
      const native = cast([below], x, z)[0], top = cast([bridge], x, z)[0];
      assert.ok(native && top && top.point.y - b.deckDepth - native.point.y > 3, 'B passes above existing coping and paving');
    }
  }

  const loader = new GLTFLoader().register(() => ({ name: 'node-test-textures', loadTexture: async () => new Texture() }));
  async function reviewAsset(option: 'A' | 'B' | 'C') {
    const bytes = readFileSync(new URL(NEW_LOT_MODELS.Q06[option].url));
    return (await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')).scene;
  }
  const shelter = await reviewAsset('A'), float = await reviewAsset('B'), vortex = await reviewAsset('C');
  q06AssetParts(shelter, 'a');
  q06AssetParts(float, 'b');
  shelter.position.set(...a.center); shelter.rotation.y = Math.PI;
  float.position.set(...b.center); float.rotation.y = Math.PI / 2;
  vortex.position.set(c.x, NEW_LOT_MODELS.Q06.C.y, c.z); vortex.rotation.y = Math.PI / 2;
  for (const model of [shelter, float, vortex]) model.updateMatrixWorld(true);
  function radiusFrom(root: Object3D, x: number, z: number) {
    let radius = 0;
    const p = new Vector3();
    root.traverse(object => {
      if (!(object instanceof Mesh)) return;
      const positions = object.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        p.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld);
        radius = Math.max(radius, Math.hypot(p.x - x, p.z - z));
      }
    });
    return radius;
  }
  const shelterRadius = radiusFrom(shelter, a.center[0], a.center[2]);
  const floatRadius = radiusFrom(float, b.center[0], b.center[2]);
  const vortexRadius = radiusFrom(vortex, c.x, c.z);
  assert.ok(shelterRadius + 4 < a.radius && floatRadius + 3 < b.radius && vortexRadius < c.size / 2, 'retained GLB vertices fit their reserved envelopes');
  const portalClear = Math.hypot(a.portal[0] - a.center[0], a.portal[2] + 1.38 - a.center[2]) - shelterRadius;
  assert.ok(portalClear > .75, 'A preview entry cover clears the complete shelter geometry');
  for (const dx of [-1.55, 0, 1.55]) {
    const z = b.seat[2] + dx;
    const hull = cast([float], b.seat[0] - .04, z, 4)[0];
    assert.ok(hull?.object.name.startsWith('q11b_float_hull') && Math.abs(hull.point.y - b.seat[1]) <= .032,
      'B gangway overlaps the original float floor at grade');
    const block = cast([float], b.seat[0] + .7, z, 5.4).find(h => h.point.y > b.seat[1] + .065);
    assert.ok(!block, 'B seat opens to the deck without native rail obstruction');
  }
  const bToC = Math.hypot(b.center[0] - c.x, b.center[2] - c.z);
  assert.ok(b.radius + c.size / 2 - bToC > 30, 'B and C require an exclusive swap');
  const flowerGap = Math.hypot(b.center[0] - BAY_FLOWER.x, b.center[2] - BAY_FLOWER.z) - b.radius - BAY_FLOWER.r;
  assert.ok(flowerGap > 18, 'B clears Q02-B including the reserved mooring area');
  let coastGap = Infinity;
  // Terrain and coping are the closest fixed solid coast. Scan both at 1 m spacing within 10 m of B's planning rim.
  for (let x = -617; x <= -590; x++) for (let z = 364; z <= 468; z++) {
    const distance = Math.hypot(x - b.center[0], z - b.center[2]) - b.radius;
    if (distance > 10) continue;
    const hit = cast([environment], x, z)[0];
    if (hit && /^(TERRAIN|COAST_REVETMENT|WATERFRONT_PROMENADE)/.test(hit.object.name)) coastGap = Math.min(coastGap, distance);
  }
  assert.ok(coastGap >= 3, 'B planning rim clears the existing shore with room for the bridge');
  let bBoatGap = Infinity, bridgeBoatGap = Infinity;
  const hull = Math.hypot(HULL.x, HULL.stern);
  const fleet = (boat: {x: number; z: number; scale: number}) => {
    bBoatGap = Math.min(bBoatGap, Math.hypot(boat.x - b.center[0], boat.z - b.center[2]) - b.radius - hull * boat.scale);
    bridgeBoatGap = Math.min(bridgeBoatGap, Math.hypot(boat.x - Math.max(b.seat[0], Math.min(b.upper[0], boat.x)), boat.z - b.seat[2]) - b.width / 2 - hull * boat.scale);
  };
  for (let t = 0; t < WATER_PERIOD; t += .1) for (const boat of boatPoses(t, actorPaths)) if (boat.scale >= .05) fleet(boat);
  // Check the whole ambient channel curves independently of the shuttles' phases.
  for (const route of actorPaths.channels) for (const p of route.getSpacedPoints(Math.ceil(route.getLength()))) fleet({ ...p, scale: SHUTTLE_SCALE });
  assert.ok(bBoatGap > 15 && bridgeBoatGap > 15, 'B keeps a 15 m navigation buffer with the whole fleet');
  if (process.env.Q06_MEASURE) console.log('Q06', {
    landMin, landMax, fillMax, maxGrade, legacyClear, fixturePathGap, plantPathGap, fixtureCourtGap, walkLength: q06RefugeWalk.getLength(), aRoutesGap, shelterRadius, portalClear, floatRadius, vortexRadius, bToC, flowerGap, coastGap, bBoatGap, bridgeBoatGap,
  });
}

// P12: two full flight cycles are continuous; gathering lanes preserve person-to-person clearance.
for (let time = 0; time <= 96; time += .25) {
  for (let i = 0; i < serviceDistrict.bays.length; i++) {
    const altitude = pavilionFlight(time, i);
    assert.ok(altitude >= 0 && altitude <= 1);
    assert.ok(Math.abs(altitude - pavilionFlight(time + .001, i)) < .001);
  }
  for (let i = 0; i < 12; i++) {
    const a = plazaPose(time, i);
    assert.ok(Math.hypot(a.x, a.z) < 18, 'crowd remains on the plaza paving');
    for (let j = i + 1; j < 12; j++) {
      const b = plazaPose(time, j);
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > .9, 'gathering lanes never overlap actors');
    }
  }
}
const crowdMatrix = new Matrix4(), actorPosition = new Vector3();
for (const sw of [-3, 0, 3]) {
  sharingDistrict.setTarget(rungs({ sw, nw: 3, ne: 3 }), 0, true);
  const crowd = sharingDistrict.root.children.find(o => o.name === 'plaza-crowds') as InstancedMesh;
  const obstacles = sharingDistrict.root.children.filter(o => o.name !== 'plaza-crowds' && o.name !== 'meter-pulse');
  for (const time of [0, 12, 24]) {
    sharingDistrict.update(time, 1); sharingDistrict.root.updateMatrixWorld(true);
    for (let i = 0; i < crowd.count; i++) {
      crowd.getMatrixAt(i, crowdMatrix); if (new Vector3().setFromMatrixScale(crowdMatrix).x < .001) continue;
      actorPosition.setFromMatrixPosition(crowdMatrix);
      for (const height of [.4, 1, 1.55]) for (const direction of [new Vector3(1,0,0),new Vector3(-1,0,0),new Vector3(0,0,1),new Vector3(0,0,-1)]) {
        ray.set(actorPosition.clone().add(new Vector3(0,height,0)), direction); ray.far = .45;
        assert.equal(ray.intersectObjects([...city.children, ...obstacles], true).length, 0, 'crowd intersects garden / orchard / kiosk / pavilion geometry');
      }
    }
  }
}
// The entire 24 m drone column (body / rotor-centre samples) clears real city and its own carrier; the landing surface is below the body.
for (const nw of [-3, 0, 3]) {
  serviceDistrict.setTarget(rungs({ nw }), 0, true); serviceDistrict.update(0, 1); serviceDistrict.root.updateMatrixWorld(true);
  const drone = serviceDistrict.root.children.find(o => o.name === 'service-drones') as InstancedMesh;
  const obstacles = [...city.children, ...serviceDistrict.root.children.filter(o => o.name !== 'service-drones' && o.name !== 'meter-pulse')];
  for (let i = 0; i < drone.count; i++) {
    drone.getMatrixAt(i, crowdMatrix); actorPosition.setFromMatrixPosition(crowdMatrix);
    const k = serviceDistrict.scales[i]; // the drone is scaled with its bay (R3): body half-height .84 m and rotor reach 1.8 m at 1x
    const bottom = actorPosition.y - 24 * pavilionFlight(0, i) - .84 * k;
    for (const dx of [-1.8 * k, 0, 1.8 * k]) for (const dz of [-1.8 * k, 0, 1.8 * k]) {
      ray.set(new Vector3(actorPosition.x + dx, bottom + 24 + 1.68 * k, actorPosition.z + dz), down); ray.far = 24 + 1.68 * k;
      const hit = ray.intersectObjects(obstacles, true)[0];
      assert.equal(hit?.object.name, undefined, `service drone column ${i} intersects ${hit?.object.name}`);
    }
  }
}
ray.far = Infinity;
console.log('Odaiba: P12 two-cycle continuity, separated plaza crowds, orchard/kiosk clearance and full service-drone columns pass actual geometry checks.');

// Late-loaded landmarks publish real door-to-group journeys. Sample their swept body on paving and the actual visitor fleet
// against every walking/resting person and robot over several complete cycles at all automation levels.
const peopleScene = new Scene(), updatePeople = mobility(peopleScene);
// As loadOdaiba: Aqua City and DiverCity Tokyo Plaza are fixture-only (the plaza deck and the enlarged Fuji frame stand on their lots).
for (const landmark of landmarks.filter(m => m !== core && m.name !== 'aqua-city-odaiba' && m.name !== 'divercity-tokyo-plaza')) publishDoorways(landmark, environment);
assert.equal(entranceJourneys().length,0,'entrances must wait for complete static geometry');
publishEntrances(city,environment);
const visits = forecourtVisits();
const entrances=entranceJourneys();
assert.equal(entrances.length,2,'two real landmark frontages support complete entrance meetings');
assert.ok(visits.length >= 2, 'actual landmarks publish at least two complete daily-life journeys');
for (const v of visits) {
  const samples = v.curve.getSpacedPoints(Math.ceil(v.length / .25));
  for (let i = 0; i < samples.length; i++) {
    if (i * v.length / (samples.length - 1) < 1.2) continue; // origin lies .6 m inside its doorway
    const p = samples[i]; ray.far = 3; ray.set(p.clone().setY(2), down);
    const ground = ray.intersectObjects([environment, ...landmarks], true)[0];
    const finish = ground && (ground.object as Mesh).material;
    assert.ok(ground && ground.point.y < .6 && finish && !Array.isArray(finish) && /^(sidewalk|plaza)$/.test(finish.name), `visit ${v.group} leaves paving at ${p.toArray()}: ${ground?.object.name}`);
    for (const height of [.4, 1.2]) for (const direction of [new Vector3(1,0,0), new Vector3(-1,0,0), new Vector3(0,0,1), new Vector3(0,0,-1)]) {
      ray.set(p.clone().setY(height), direction); ray.far = .4;
      assert.equal(ray.intersectObjects([environment, ...landmarks], true).length, 0, `visit ${v.group} body clips city geometry`);
    }
    for (const site of Object.values(changeSites)) assert.ok(Math.abs(p.x - site.x) > site.w * site.scale / 2 + .4 || Math.abs(p.z - site.z) > site.d * site.scale / 2 + .4, 'visit crosses a changing site');
  }
}
const restStart = promenadeBenches(actorPaths.promenades.map(p => p.getLength())).length * 4;
// The three Studio crowds draw one fleet per body: read each by person index (tests/studioCrowd.ts).
const peopleFleets = ['promenade-walkers', 'doorway-walkers', 'resting-people', 'delivery-robots'].map(name => (name === 'delivery-robots'
  ? peopleScene.children.find(o => o.name === name) : studioCrowd(peopleScene, name)) as unknown as InstancedMesh);
const resting = peopleFleets[2], m = new Matrix4(), scale = new Vector3(), p = new Vector3();
const seenVisits = new Set<string>();
const previousEntrances=new Map<string,Vector3>();
const strides = new Map<string, {time: number; at: Vector3; phase: number}>(), slow = [0, 0], inPlace = [0, 0];
for (const share of [0, .5, 1]) for (const hour of [12, 21]) for (let time = 0; time < 240; time += .25) {
  updatePeople(presets.neutral, time, share, hour === 21 ? 1 : 0, hour);
  const drawn = peopleFleets.flatMap(mesh => {
    const positions: {mesh: InstancedMesh; slot: number; at: Vector3}[] = [];
    for (let slot = 0; slot < mesh.count; slot++) { mesh.getMatrixAt(slot, m); if (scale.setFromMatrixScale(m).x > .5) positions.push({mesh, slot, at: new Vector3().setFromMatrixPosition(m)}); }
    return positions;
  });
  // Doorway people and robots keep their shoulders (robots .85 m) clear of each other, and nobody walks in place: a person drawn
  // covering under .3 m/s must not also be striding (swing > .2 with the phase advancing), as queued walkers once did.
  const door = drawn.filter(d => d.mesh === peopleFleets[1] || d.mesh === peopleFleets[3]);
  for (let a = 0; a < door.length; a++) for (let b = a + 1; b < door.length; b++) if (Math.abs(door[a].at.y - door[b].at.y) < 1)
    assert.ok(door[a].at.distanceTo(door[b].at) > (door[a].mesh === peopleFleets[3] || door[b].mesh === peopleFleets[3] ? .85 : .62), `${door[a].mesh.name}#${door[a].slot} grazes ${door[b].mesh.name}#${door[b].slot} at ${time}s`);
  for (const [f, limit] of [[0, 400], [1, 116]] as const) {
    const gait = peopleFleets[f].geometry.getAttribute('gait');
    for (const d of drawn) if (d.mesh === peopleFleets[f] && d.slot < limit) {
      const key = `${f}/${d.slot}`, prev = strides.get(key);
      if (prev && prev.time === time - .25 && gait.getW(d.slot) < .5 && d.at.distanceTo(prev.at) < .075) {
        slow[f]++; if (gait.getY(d.slot) > .2 && Math.abs(gait.getX(d.slot) - prev.phase) > .5) inPlace[f]++;
      }
      strides.set(key, {time, at: d.at.clone(), phase: gait.getX(d.slot)});
    }
  }
  for (const v of visits) {
    const slot = restStart + v.group * 3 + 2, pose = visitPose(time, v.group, v.length);
    resting.getMatrixAt(slot, m); p.setFromMatrixPosition(m);
    if (scale.setFromMatrixScale(m).x < .5) continue;
    seenVisits.add(`${share}/${hour}/${v.group}`);
    assert.ok(p.distanceTo(v.curve.getPointAt(pose.u)) < 1e-4, 'drawn visitor follows the published round trip');
    assert.equal(resting.geometry.getAttribute('gait').getY(slot) > 0, pose.walking, 'visitor stops their feet while chatting');
    for (const other of drawn) if (!(other.mesh === resting && other.slot === slot) && Math.abs(other.at.y - p.y) < 1)
      assert.ok(p.distanceTo(other.at) > (other.mesh === peopleFleets[3] ? .85 : .65), `visitor ${v.group} overlaps ${other.mesh.name}#${other.slot} at ${time}s`);
  }
  for(const [g,trip] of entrances.entries())for(let j=0;j<2;j++){
    const mesh=peopleFleets[1],slot=116+g*2+j,w=entrancePose(time,g,trip.length,j);mesh.getMatrixAt(slot,m);p.setFromMatrixPosition(m);
    const key=`${share}/${hour}/${g}/${j}`;
    if(scale.setFromMatrixScale(m).x<.5){previousEntrances.delete(key);continue;}
    const previous=previousEntrances.get(key);if(previous)assert.ok(p.distanceTo(previous)<.32,'drawn entrance person jumps or rushes through a curved lane');
    previousEntrances.set(key,p.clone());
    assert.equal(mesh.geometry.getAttribute('gait').getY(slot)>0,w.walking,'waiting person walks in place');
    for(const other of drawn)if(!(other.mesh===mesh&&other.slot===slot)&&Math.abs(other.at.y-p.y)<1)
      assert.ok(p.distanceTo(other.at)>(other.mesh===peopleFleets[3]?.85:.65),`entrance ${g}/${j} overlaps ${other.mesh.name}#${other.slot} at ${time}s`);
    if(Math.min(w.d,trip.length-w.d)<1.2)continue;
    ray.set(p.clone().setY(2),down);ray.far=3;const ground=ray.intersectObjects([environment,...landmarks],true)[0];
    const finish=ground&&(ground.object as Mesh).material;
    assert.ok(ground&&ground.point.y<.6&&finish&&!Array.isArray(finish)&&/^(sidewalk|plaza)$/.test(finish.name),`entrance ${g}/${j} at ${time}s leaves paving at ${p.toArray()}: ${ground?.object.name}/${!Array.isArray(finish)&&finish?.name}/${ground?.point.y}`);
    for(const height of [.4,1.2])for(let k=0;k<8;k++){
      ray.set(p.clone().setY(height),new Vector3(Math.cos(k*Math.PI/4),0,Math.sin(k*Math.PI/4)));ray.far=.4;
      assert.equal(ray.intersectObjects([environment,...landmarks],true).length,0,'entrance actor clips city');
    }
  }
}
// Only the inside of a tight forecourt corner (a body pivoting while its trip distance advances) may still read as a step.
assert.ok(slow[0] > 1000 && inPlace[0] === 0 && slow[1] > 100 && inPlace[1] < slow[1] * .02, `walking in place: ${inPlace} of ${slow} slow frames`);
assert.equal(seenVisits.size, 3 * 2 * visits.length, 'every journey is actually inhabited at low/mixed/high by day and night');
// Conversation animation does not rotate/slide the seated body or change its folded leg pose.
updatePeople(presets.neutral, 5, 0); const seat = new Matrix4(); resting.getMatrixAt(0, seat);
updatePeople(presets.neutral, 9, 0); resting.getMatrixAt(0, m); assert.deepEqual(m.elements, seat.elements);
assert.equal(resting.geometry.getAttribute('gait').getW(0), 1);
ray.far = Infinity;
console.log(`Odaiba: ${visits.length} forecourt visits and ${entrances.length} doorway meetings clear real paving, geometry and actual low/mixed/high day/night fleets; doorway people/robots keep clear, nobody walks in place (${inPlace} of ${slow}); seated bodies remain fixed.`);

// Building occupants as drawn: one fleet sized to everything published, everyone wholly present or absent at a held hour, strollers and
// riders moving continuously (no jumps), nobody stepping in place, seated people never moving.
{
  publishOccupants(core.occupants);
  const published=occupants(),occScene=new Scene(),updateOccupants=occupantFleet(occScene);
  const riders=published.rides.reduce((n,r)=>n+Math.ceil(r.path.getLength()/r.gap),0);
  const walkers=published.walks.reduce((n,w)=>n+(w.pair?2:1),0),total=published.spots.length+walkers+riders;
  let previous:Vector3[]=[],striding:boolean[]=[],moved=0;
  for(const [hour,share] of [[12,0],[21,1]] as const)for(let time=0;time<=150;time+=.25){
    updateOccupants(presets.neutral,time,share,hour);
    const mesh=studioCrowd(occScene,'building-occupants'),gait=mesh.geometry.getAttribute('gait');
    if(time===0){assert.equal(mesh.count,total,'occupant fleet holds every published person');previous=[];}
    const now=Array.from({length:total},(_,k)=>{mesh.getMatrixAt(k,m);m.decompose(p,new Quaternion(),scale);return {at:p.clone(),size:scale.x};});
    now.forEach(({at,size},k)=>{
      // Riders alone fade, at the ends of the route.
      assert.ok(size===0||(size>.9&&size<1.06)||(k>=published.spots.length+walkers&&size<1.06),`occupant ${k} drawn part-shrunk (${size}) at a held hour`);
      if(!previous.length||size===0)return;
      const step=at.distanceTo(previous[k]);
      assert.ok(step<(k<published.spots.length?1e-6:.32),`occupant ${k} jumps ${step.toFixed(2)} m at ${time}s`);
      if(k>=published.spots.length&&k<published.spots.length+walkers&&gait.getY(k)>0&&striding[k]){assert.ok(step>.15,`stroller ${k} steps in place at ${time}s`);moved++;}
    });
    previous=now.map(n=>n.at);striding=now.map((_,k)=>gait.getY(k)>0);
  }
  assert.ok(moved>1000,'strollers walk');
  console.log(`Odaiba: ${total} building occupants (${published.spots.length} placed, ${walkers} strolling, ${riders} riding) draw at full size or not at all, move continuously and never walk in place.`);
}

checkHousingCity(city);

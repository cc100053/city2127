// Exercise the actual exhibition graph, independently of the fallback cars in movers2027.test.
import assert from './assert.ts';
import {fitBoardwalk} from '../src/boardwalk27.ts';
import incidents from './walkIncidents27.json' with {type:'json'};
import baked from '../asset/models/odaiba2027/city2027-map.json' with { type: 'json' };
import streets from '../src/transit27/streets.json' with { type: 'json' };
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { accelerate } from '../src/fastRaycast.ts';
import { cityAsset, mapSources27 } from '../scripts/mapSources27.mjs';
import { groundAt, Ground, onMedian, surfaceHeightAt } from '../src/city2027Map.ts';
import { edge, hotelStrip, hotelWalk, hotelPaint } from '../src/roadEdges27.ts';
import { approachHeight } from '../src/trench27.ts';
import { exhibitionTraffic, trafficNetwork } from '../src/traffic27.ts';
import { hash } from '../src/mobility.ts';
import { personPoses2027, railRoute2027, walks2027 } from '../src/movers2027.ts';

assert.deepEqual(baked.sources, mapSources27(), '2027 sources changed. Run node scripts/bake2027Map.mjs');
assert.equal(surfaceHeightAt('trench', 219, -89), -6.6);
assert.equal(surfaceHeightAt('trench', 251, -111), -4.2);
assert.equal(surfaceHeightAt('road', 251, -111), -.3);
assert.equal(surfaceHeightAt('walk', 239, -103), -.3);
assert.equal(surfaceHeightAt('road', -3000, 0), undefined);
for (let i = 1; i < 100; i++) {
  const { x, y, z } = edge(i / 100, 0);
  assert.equal(groundAt(x, z), Ground.Road);
  assert.ok(Math.abs(surfaceHeightAt('road', x, z) - y) < .1);
}

// Input points are in Blender axes. Check each metre of every lane against either road level.
let samples = 0;
for (const [lane, [, points]] of streets.routes.entries()) {
  for (let i = 1; i < points.length; i++) {
    const [ax, ay, az] = points[i - 1], [bx, by, bz] = points[i];
    const count = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
    for (let k = 0; k < count; k++) {
      const t = k / count, x = ax + (bx - ax) * t, z = -ay - (by - ay) * t, y = az + (bz - az) * t;
      // Where a deck covers the cut, the plan shows the deck; the lane runs on the trench layer below it.
      const covered = Math.abs(surfaceHeightAt('trench', x, z) - y) <= 1.2 && surfaceHeightAt('walk', x, z) - y > 3;
      assert.ok(groundAt(x, z) === Ground.Road || covered, `lane ${lane} at ${x}, ${z}`);
      assert.ok(['road', 'trench'].some(layer => Math.abs(surfaceHeightAt(layer, x, z) - y) <= 1.2), `lane ${lane} height at ${x}, ${z}`);
      samples++;
    }
  }
}
const network = trafficNetwork();
assert.equal(streets.routes.length, 57);
// Services name lanes by their row in streets.json. A renumbered or moved lane
// can still close some circuit, so pin the file and require every service.
const STREETS_SHA256 = '5e7dda4c4c8d9ce66db5138d0648e41bdf1b823ba9b0adc87ba49f4b0ebe17cb';
assert.equal(createHash('sha256').update(readFileSync(new URL('../src/transit27/streets.json', import.meta.url))).digest('hex'), STREETS_SHA256,
  'src/transit27/streets.json changed: check the lane IDs in the traffic27.ts services, rerun the traffic measures '
  + '(eval.mjs and drive.mjs in ~/city2127-evidence/city-model-repair/r3/analysis/), then update STREETS_SHA256');
assert.deepEqual(network.skipped, [], 'every traffic27 service must close its circuit');
assert.equal(network.circuits.length, network.services);
assert.ok(network.circuits.length >= 10 && network.unused.length <= 10, 'exhibition lane coverage regressed');
assert.ok(network.threePointTurns <= 1, 'only the blind end of the eastern spur needs to reverse');
assert.ok(network.circuits.some(ids=>ids.includes(34) && ids.includes(51) && ids.includes(45)),
  'the surface crossing above the trench must have a return');
assert.ok(network.vehicles.reduce((a,b)=>a+b,0) >= 190);
assert.ok(network.buses.reduce((a,b)=>a+b,0) >= 8);
assert.ok(onMedian(459,-230) && onMedian(-421,496), 'grass over the asphalt at both motorway ends');
assert.ok(network.circuits.some(ids=>ids.includes(7) && ids.includes(8)), 'eastbound trench connection');
assert.ok(network.circuits.some(ids=>ids.includes(26) && ids.includes(50)), 'southern port circuit');
console.log('2027 road samples', samples, 'circuits', network.circuits.length, 'unused lanes', network.unused.length);

// The tapered hotel approaches meet existing pavement before the crossing.
// Check all 101 cross sections, including the footpath's inner kerb.
const deck = hotelStrip().attributes.position, path = hotelWalk().attributes.position;
const width = (p,i) => Math.hypot(p.getX(i+1)-p.getX(i), p.getZ(i+1)-p.getZ(i));
for (let i = 0; i < deck.count; i += 2) {
  const w = width(deck,i);
  assert.ok(Math.abs(width(path,i)-2.6)<.001);
  assert.equal(deck.getX(i+1), path.getX(i));
  assert.equal(deck.getZ(i+1), path.getZ(i));
  assert.ok(Math.abs(path.getY(i)-deck.getY(i+1)-.13)<.001);
  if (i === 0 || i === 200) assert.ok(Math.abs(w-4.4)<.001);
  if (i>=24 && i<=176) assert.ok(Math.abs(w-7.4)<.001);
  if (i) assert.ok(Math.abs(deck.getY(i)-deck.getY(i-2))<.06);
}
assert.equal(hotelPaint(0).attributes.position.count,154);
assert.ok(edge(1,0).x < -270, 'keep east zebra crossing clear');

// Check the route after the movers resample it. Smoothing a grid trace here
// previously sent the inside stream of walkers over the kerb.
const centre = Array.from({length: path.count / 2}, (_,i) =>
  [0,2,1].map(axis => (path.getComponent(2*i,axis) + path.getComponent(2*i+1,axis)) / 2));
const walk = walks2027().find(l => Math.hypot(l.p[0][0]-centre[0][0],l.p[0][1]-centre[0][1]) < .02);
assert.ok(walk && walk.length > 160);
for (const [x,z,y] of walk.p) {
  assert.ok(centre.slice(1).some(([bx,bz,by],i) => {
    const [ax,az,ay] = centre[i], dx = bx-ax, dz = bz-az;
    const u = Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    return Math.hypot(x-ax-u*dx,z-az-u*dz,y-ay-u*(by-ay)) < .05;
  }), 'hotel walkers must follow the raised path through each bend');
}

// Each end of the trench should be level with the street. Deeper sections
// and unrelated surfaces above the cut retain their original elevation.
for (const [s,end] of [[349.101,-.397944],[-290.886,-.527716]]) {
  for (const d of [0,8,16,24,32]) {
    const along = (s-Math.sign(s)*d)/(.8084**2+.5886**2);
    const x = 43.5+.8084*along, z = 88.3-.5886*along;
    const y = end-.06*d;
    const actual = approachHeight(x,y,z);
    assert.ok(Math.abs(actual - (y+(-.28-end)*Math.max(0,1-d/24))) < .001);
    assert.equal(approachHeight(x,10,z),10);
  }
}

// Replay the exhibition (including the bridge) rather than the fallback lane
// generator. Test the four separating axes of the two oriented footprints.
function overlap(a,b) {
  const x=a.x-b.x, z=a.z-b.z;
  if (Math.abs(x)>12 || Math.abs(z)>12 || Math.abs(a.y-b.y)>2) return false;
  const c=Math.abs(a.fx*b.fx+a.fz*b.fz), s=Math.abs(a.fx*b.fz-a.fz*b.fx);
  return Math.abs(x*a.fx+z*a.fz)<a.length+c*b.length+s*b.width &&
    Math.abs(x*a.fz-z*a.fx)<a.width+c*b.width+s*b.length &&
    Math.abs(x*b.fx+z*b.fz)<b.length+c*a.length+s*a.width &&
    Math.abs(x*b.fz-z*b.fx)<b.width+c*a.width+s*a.length;
}
// The grid can bridge holes in boards and overstate the width of a deck.
// Check the actual feet (including lateral offsets) on first appearance.
const paths=walks2027();
const surfaces = [];
const loader = new GLTFLoader().register(parser => ({
  name: 'surfaceNames',
  loadMaterial: i => Promise.resolve(new T.MeshBasicMaterial({
    name: parser.json.materials[i].name, side: T.DoubleSide,
  })),
}));
for (const zone of ['core','mid','detail','fuji']) {
  const data = readFileSync(cityAsset(zone));
  const { scene } = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
  fitBoardwalk(scene);
  scene.updateMatrixWorld(true);
  accelerate(scene);
  scene.traverse(o => {
    if (o.isMesh && !o.isInstancedMesh && !/TREE|LAMP|tree|lamp|furniture/.test(o.name)) surfaces.push(o);
  });
}
surfaces.push(new T.Mesh(hotelWalk(), new T.MeshBasicMaterial({side:T.DoubleSide})),
  new T.Mesh(hotelStrip(), new T.MeshBasicMaterial({name:'z27_road', side:T.DoubleSide})));
const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0,-1,0), 0, 2.4);
function underfoot(x,y,z) {
  ray.ray.origin.set(x,y+1.2,z);
  return ray.intersectObjects(surfaces,false)[0]?.object.material.name;
}
// At the island stations a vertical ray through the centre hits the roof
// and platform. Both running lines must follow the actual stone girders.
const girders = surfaces.filter(o => /_viaduct|_daiba_stone/.test(o.name) && o.material.name === 'z27_stone');
const route = railRoute2027();
assert.equal(baked.rails.length,2);
for (const { p } of [...baked.rails,route,route.reverse]) {
  assert.ok(p.length > 3000);
  for (const [i,[x,z,y]] of p.entries()) {
    if (i) assert.ok(Math.abs(y-p[i-1][2]) < .1,'guideway discontinuity at '+i);
    ray.ray.origin.set(x,y+1.2,z);
    const hit = ray.intersectObjects(girders,false)[0];
    assert.ok(hit && Math.abs(hit.point.y-y)<.03,'missing rail support at '+x+', '+z);
  }
}

// Check visible people at the former hedge, wall, bench and deck pinches.
// The family pose is between two people. Test both rendered contact points.
const contacts = [
  [10,275,'tp27_paving'], [54,275,'tp27_paving'], [20,296,'tp27_paving'],
  [18,447,'tp27_paving'], [7,314,'z27_slabs'], [38,169,'z27_deck'], [180,73,'z27_deck'],
  [102,835,'z27_deck'], [46,839,'z27_deck'],
];
for (const [time,slot,material] of contacts) {
  const p = personPoses2027(time,paths)[slot];
  assert.ok(p.scale>.5);
  for (const side of p.style===4 ? [-.321,.435] : [0]) {
    const offset = side*p.scale*(.93+.12*hash(slot,12));
    const x=p.x+offset*Math.cos(p.yaw), z=p.z-offset*Math.sin(p.yaw);
    ray.ray.origin.set(x,p.y+1.2,z);
    const hit = ray.intersectObjects(surfaces,false)[0];
    assert.equal(hit?.object.material.name,material,'footing for '+slot+' at '+time);
    assert.ok(Math.abs(hit.point.y-p.y)<.1);
  }
}
// A down ray alone can see the apron inside the station or miss a
// vertical shelter post. Sweep the actual body positions across the wall.
const station = surfaces.filter(o => /_teleport_(stone|paint|hedge)/.test(o.name));
const sweep = new T.Raycaster();
for (const [slot,time] of [[297,4.25],[444,1],[273,3]]) {
  const a = personPoses2027(time-.25,paths)[slot], b = personPoses2027(time,paths)[slot];
  const direction = new T.Vector3(b.x-a.x,b.y-a.y,b.z-a.z);
  sweep.far = direction.length();
  sweep.set(new T.Vector3(a.x,a.y+.45,a.z),direction.normalize());
  assert.equal(sweep.intersectObjects(station,false).length,0,'station wall or post at '+time);
}
// Revisit each repaired corridor on its own visible intervals. The ordinary
// map probes below intentionally keep their original material exclusions.
const surveyCount = line => line.ring ? 12 : line.people ?? Math.max(1,Math.round(line.length/(line.w>=4 ? 9 : 36)));
const slots = paths.flatMap((l,i) => Array(surveyCount(l)).fill(i));
const initial = personPoses2027(0,paths);
slots.push(...slots.filter((_,j) => initial[j].activity==='friends'));
assert.equal(initial.length,1088);
assert.equal(initial.filter(p=>p.activity==='friends').length,30);
for (const l of paths) {
  if (!l.sections) continue;
  assert.equal(l.sections.reduce((n,s)=>n+s.count,0),surveyCount(l));
  for (const s of l.sections) assert.ok(s.start>=0 && s.span>6 && s.start+s.span<=s.line.length+.001);
}
const boxes = surfaces.map(o=>[o,new T.Box3().setFromObject(o).expandByScalar(.8)]);
const physical = new T.Raycaster();
const byTime = new Map();
function posesAt(time) {
  if (!byTime.has(time)) byTime.set(time,personPoses2027(time,paths));
  return byTime.get(time);
}
function foot(p,j,side) {
  const scale=p.scale*(p.stop===undefined?.93+.12*hash(j,12):1);
  return new T.Vector3(p.x+side*scale*Math.cos(p.yaw),p.y,p.z-side*scale*Math.sin(p.yaw));
}
// Probe both shoes on the actual raised landings and all six dropped
// kerbs. The R4.2 centre ray missed the lip during a stride.
for (const [j,time] of [[409,259.375],[402,254],[407,506.75],[403,345.125],[403,135],
  [505,584.6875],[502,391.125],[428,568.125]]) {
  for (let tick=-20;tick<=20;tick++) {
    const p=personPoses2027(time+tick/20,paths)[j];
    if (p.scale<=.5) continue;
    const a=foot(p,j,0);
    const nearby=boxes.filter(([,box])=>box.distanceToPoint(a)<1).map(([o])=>o);
    for (const s of [-.11,.11]) {
      ray.ray.origin.copy(foot(p,j,s)).y+=.4;
      const h=ray.intersectObjects(nearby,false)[0];
      assert.ok(h && Math.abs(h.point.y-a.y)<.10,'forecourt landing '+j+' at '+tick);
    }
  }
}
const crossingSurfaces=surfaces.filter(o=>o.name.startsWith('Z27_A_teleport_'));
for (let tick=240;tick<=800;tick++) {
  for (const p of personPoses2027(tick/40,paths)) {
    if (p.district!=='crossing' || p.scale<=.5) continue;
    ray.ray.origin.set(p.x,p.y+.3,p.z);
    const h=ray.intersectObjects(crossingSurfaces,false)[0];
    assert.ok(h && Math.abs(h.point.y-p.y)<.025,'dropped kerb '+tick);
  }
}
// R4.2 grass above paving. Keep checking the original XZ even if a
// pedestrian is later rephased or moves to another part of the plaza.
for (const [route,x,z,y] of [
  [64,26.725,310.475,1.1],
  [14,-1.24437,-75.00757,0.20000],
  [14,5.01278,-79.16428,0.20000],
  [65,69.05351,381.20547,1.09209],
  [14,-4.23997,-72.93911,0.20000],
  [64,28.53487,311.63537,1.20131],
  [73,191.09149,539.72276,0.69818],
  [67,54.73738,417.48197,1.05450],
  [69,79.13043,343.56407,1.19539],
  [67,83.11098,401.20286,1.06169],
  [58,42.99024,320.84244,1.23503],
  [73,130.66183,574.12159,0.72639],
  [72,95.90749,431.00197,0.98241],
  [67,39.13481,319.79592,1.27373],
  [67,85.16747,400.03535,1.08744],
]) {
  ray.ray.origin.set(x,y+1.2,z);
  const hit=ray.intersectObjects(surfaces,false)[0];
  assert.ok(hit && /pave|deck/.test(hit.object.material.name) && Math.abs(hit.point.y-y)<.20,
    'paving exposed on walk '+route+' at '+x+', '+z);
}
// Test the extended outer ends against the original plaza meshes.
for (const [i,minLength] of [[84,93],[90,60],[93,78],[94,54]]) {
  const l=paths[i];
  assert.ok(l.travel>=minLength);
  for (const k of [0,l.p.length-1]) {
    const [x,z,y]=l.p[k], [dx,dz]=l.t[k];
    for (const side of [-1.3,0,1.3]) {
      ray.ray.origin.set(x+side*dz,y+.4,z-side*dx);
      const hit=ray.intersectObjects(surfaces,false)[0];
      assert.ok(hit && /pav|granite/.test(hit.object.material.name) && Math.abs(hit.point.y-y)<.1,
        'plaza approach '+i+' at '+x+', '+z);
    }
  }
}
// The higher lane at the southern deck bend used to swallow the ankle.
for (let tick=-20;tick<=20;tick++) {
  const p=personPoses2027(48+tick/20,paths)[759];
  for (const side of [-.11,.11]) {
    ray.ray.origin.copy(foot(p,759,side)).y+=.4;
    const h=ray.intersectObjects(surfaces,false)[0];
    assert.ok(h && h.object.material.name==='z27_deck' && Math.abs(h.point.y-p.y)<.05,
      'southern deck crossfall at '+tick);
  }
}
// R4.4: walk 34 climbs the 24 cm kerb of the DiverCity return head on. The
// leading or trailing shoe of a walker and of both family members used to
// sink up to 11 cm into the upper paving (Z27_A_ground_1 / plaza7_1).
for (const [j,time] of [[426,84.125],[432,426.625],[424,277.625]]) {
  for (let tick=-20;tick<=20;tick++) {
    const p=personPoses2027(time+tick/20,paths)[j];
    if (p.scale<=.5) continue;
    const hx=Math.sin(p.yaw), hz=Math.cos(p.yaw);
    for (const side of p.style===4 ? [-.321,.435] : [0]) {
      for (const reach of [-.3,0,.3]) {
        ray.ray.origin.copy(foot(p,j,side)).add(new T.Vector3(hx*reach,.4,hz*reach));
        const h=ray.intersectObjects(surfaces,false)[0];
        assert.ok(h && h.point.y-p.y<=.02,'DiverCity kerb under '+j+' at '+tick+' '+side+' '+reach);
      }
    }
  }
}
// R4.4: the one-way path by the north facade (walk 2) sat 0.4 m left of its
// deck, so the outer shoe of its lane stepped onto the lawn edge. The lane
// is at most 0.55 m off the centre; keep 0.8 m of deck on both sides.
{
  const l=paths[2];
  const near=l.p.map((q,i)=>[q,l.t[i]]).filter(([[x,z]])=>Math.hypot(x-383.06,z+463.54)<4);
  assert.ok(near.length>=6);
  for (const [[x,z,y],[dx,dz]] of near) for (const side of [-.8,.8]) {
    ray.ray.origin.set(x+dz*side,y+.4,z-dx*side);
    const h=ray.intersectObjects(surfaces,false)[0];
    assert.ok(h && h.object.material.name==='z27_deck' && Math.abs(h.point.y-y)<.05,
      'north facade path deck at '+x.toFixed(1)+', '+z.toFixed(1)+' '+side);
  }
}
// One or more R4.1 incidents per location, including both members of a pair.
// A changed length can put the slot in its fade. Follow that same walker to
// the next visible step instead of silently dropping that regression.
for (const [route,cases] of Object.entries(incidents)) {
  for (const [time,j] of cases) {
    let t=time;
    while (t<time+8 && (posesAt(t)[j].scale<.85 || posesAt(t+.25)[j].scale<.85)) t+=.25;
    const p=posesAt(t)[j], q=posesAt(t+.25)[j];
    assert.equal(String(slots[j]??p.district??p.activity),route);
    assert.ok(p.scale>=.85 && q.scale>=.85);
    const nearby=boxes.filter(([,b])=>b.distanceToPoint(new T.Vector3(p.x,p.y+1,p.z))<2).map(([o])=>o);
    for (const s of p.style===4?[-.321,.435]:[0]) {
      const a=foot(p,j,s), b=foot(q,j,s);
      ray.ray.origin.copy(a).y+=1.2;
      const hit=ray.intersectObjects(nearby,false)[0];
      assert.ok(hit && Math.abs(a.y-hit.point.y)<=.20 && !/hedge|bench|asphalt|_road$/.test(hit.object.material.name),
        'foot support '+route+' slot '+j+' at '+t);
      const dir=b.clone().sub(a);
      physical.far=dir.length();
      if (physical.far<1e-6) continue;
      dir.normalize();
      for (const h of s>0?[.3,.64,.92]:[.45,1,1.45]) {
        physical.set(a.clone().add(new T.Vector3(0,h,0)),dir);
        assert.equal(physical.intersectObjects(nearby,false).length,0,'obstacle '+route+' slot '+j+' at '+t);
      }
    }
    byTime.clear();
  }
}
// Check each slot at the two single-file gaps on the actual deck mesh.
for (const [j,time] of [
  [26,81.5],[27,53.875],[28,33.125],
  [675,78.875],[676,63.875],[677,39.25],[678,17.875],[679,2.5],[680,105.5],
]) {
  const p = posesAt(time)[j];
  assert.ok(p.scale > .5);
  ray.ray.origin.set(p.x,p.y+1.2,p.z);
  const hit = ray.intersectObjects(surfaces,false)[0];
  assert.equal(hit?.object.material.name,'z27_deck','narrow path at '+j);
  assert.ok(Math.abs(hit.point.y-p.y)<.1);
}
for (const [x,z,y,mat] of [
  [-251.1,-159.2,-.19,'z27_deck'],[-399,-22.7,-.19,'z27_deck'],
  [-442.3,2.8,-.19,'z27_deck'],[-301.3,-96.1,-.19,'z27_deck'],[-361.4,-55.8,-.19,'z27_deck'],
  [42,348.5,1.27,'z27_pave'],[42,381.5,1.21,'z27_pave'],
  ...[-30,30,150,210].map(deg=>[42+16.5*Math.cos(deg*Math.PI/180),365+16.5*Math.sin(deg*Math.PI/180),1.24,'z27_pave'])
]) {
  ray.ray.origin.set(x,y+1.2,z);
  const hit=ray.intersectObjects(surfaces,false)[0];
  assert.equal(hit?.object.material.name,mat,'joint at '+x+', '+z);
  assert.ok(Math.abs(y-hit.point.y)<.06);
}
for (const x of [-386,-210]) {
  const z=800+(x+396.25)*6.974/198.534;
  physical.set(new T.Vector3(x,-.08,z-.4),new T.Vector3(0,0,1));
  physical.far=.8;
  const quay=surfaces.filter(o=>o.name==='Z27_B_ground_1');
  assert.equal(physical.intersectObjects(quay,false).length,0);
  physical.ray.origin.y=-.3;
  assert.ok(physical.intersectObjects(quay,false).length>0);
}

const plazas = baked.walks.filter(w => w.surveyed && w.w === 4);
assert.ok(plazas.length >= 19 && paths.length >= 103, 'open plazas lost their walking routes');
for (const {p} of plazas) {
  const [x,z,y] = p[0], [u,v,h] = p.at(-1), length = Math.hypot(u-x,v-z);
  for (let d=0; d<=length; d+=.5) for (const side of [-1,0,1]) {
    const a=x+((u-x)*d+(v-z)*side)/length, b=z+((v-z)*d-(u-x)*side)/length;
    assert.ok([Ground.Footway,Ground.Plaza].includes(groundAt(a,b)) &&
      ['z27_pave','z27_granite','tp27_paving'].includes(underfoot(a,y+(h-y)*d/length,b)),
      'uncovered plaza lane at '+a+', '+b);
  }
}
let lastPeople;

const nearby=(grid,p,check)=>{
  const x=Math.floor(p.x/14), z=Math.floor(p.z/14);
  for(let i=x-1;i<=x+1;i++) for(let j=z-1;j<=z+1;j++) {
    const cell=grid.get(i*1000+j);
    if(cell) for(const other of cell) check(other);
  }
  return x*1000+z;
};
let previous;
for(let tick=0;tick<2400;tick++){
  const time=tick/4, grid=new Map(), cars=exhibitionTraffic(time);
  for(const [id,p] of cars.entries()){
    assert.equal(p.scale,1);
    if(previous) assert.ok(Math.hypot(p.x-previous[id].x,p.z-previous[id].z)<4,'discontinuous traffic');
    if(p.street<network.circuits.length){
      assert.ok(['road','trench'].some(k=>Math.abs(surfaceHeightAt(k,p.x,p.z)-p.y)<.4),
        'vehicle centre left its road layer');
    }
    // Approximate envelopes in metres, with half-length and half-width.
    const car={...p,fx:Math.sin(p.yaw),fz:Math.cos(p.yaw),length:p.bus?5.5:2.45,width:p.bus?1.28:1};
    if(p.street<network.circuits.length){
      const axle=p.bus?3.2:1.45;
      for(const along of [-axle,axle])for(const side of [-.86,.86]){
        const x=p.x+car.fx*along+car.fz*side,z=p.z+car.fz*along-car.fx*side;
        if(!['road','trench'].some(k=>Math.abs(surfaceHeightAt(k,x,z)-p.y)<=1.2))
          assert.fail(`wheel off road at ${time}s on circuit ${p.street} (${x}, ${z})`);
      }
    }
    const key=nearby(grid,car,q=>{
      if(overlap(car,q))assert.fail(`traffic overlap at ${time}s, circuits ${p.street} and ${q.street}`);
    });
    if(!grid.has(key))grid.set(key,[]);
    grid.get(key).push(car);
  }
  const people=personPoses2027(time,paths);
  for(const [i,p] of people.entries()){
    if(lastPeople && lastPeople[i].scale<.05 && p.scale>=.05){
      const surface=underfoot(p.x,p.y,p.z);
      assert.ok(surface !== undefined && !['z27_road','z27_asphalt'].includes(surface),
        'invalid appearance on '+surface+' at '+p.x+', '+p.z);
      assert.ok(Math.hypot(p.x-426,p.z+19)>2, 'Teleport appearance too close to the apron');
    }
    if(p.scale<=.5)continue;
    nearby(grid,p,c=>{
      const x=p.x-c.x,z=p.z-c.z;
      if(Math.abs(p.y-c.y)<=1.5 && Math.abs(x*c.fx+z*c.fz)<(c.bus?5.6:2.5) &&
        Math.abs(x*c.fz-z*c.fx)<(c.bus?1.55:1.2))assert.fail(`pedestrian overlap at ${time}s on circuit ${c.street}`);
    });
  }
  lastPeople=people;
  previous=cars;
}
console.log('2027 exhibition traffic: 600 s of road heights, continuous motion and vehicle/pedestrian separation');

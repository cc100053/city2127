import { clearHotelJunction } from '../roadEdges27.ts';
import { fitTrench } from '../trench27.ts';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Train } from './train.js';
import { Ground } from './city.js';
import { restoreStations, platformGates, trimWalkway } from './station.js';
import { guideShift, collectShift } from './follow.js';
import { populate } from './library.js';
import { buildPaths,setHeights,stateAt,trainPose,doorInterlock,platformSide } from './track.js';
import { makeShuttle } from './shuttle.js';
import report from './rail.json' with { type:'json' };

const assets = import.meta.glob(['./*.glb','../../asset/models/odaiba2027/*.glb'],{query:'?url',import:'default',eager:true});
const loader = new GLTFLoader();
const get = key => loader.loadAsync(assets[Object.keys(assets).find(k=>k.endsWith('/odaiba2027_'+key+'.glb'))]);

export async function prepare(roots) {
  const [detail,trees,props,back,rail,...autos]=await Promise.all(
    ['detail','trees','props','backdrop','yurikamome_7500_r2','raize','jpntaxi','corolla','bus_km01'].map(get));
  const extra=new THREE.Group(), city=detail.scene, groundMeshes=[], lod1=[], empties=[];
  fitTrench(city);
  clearHotelJunction(city);
  extra.name='z27-exhibition'; extra.add(city,back.scene);
  for(const root of [...roots,city]){
    root.updateMatrixWorld(true);
    root.traverse(o=>{
      if(o.userData.proxy) empties.push(o);
      if(!o.isMesh || o.isInstancedMesh)return;
      for(let p=o;p;p=p.parent)if(/^Z27_[AB]_viaduct/.test(p.name)){lod1.push(o);return;}
      groundMeshes.push(o);
    });
  }
  populate(extra,trees,props,empties.filter(o=>o.name.startsWith('PROP27_')));
  const C={city,lod1,groundMeshes}, paths=buildPaths(report);
  // Trains also stand on the track past both end stations, so its surface is measured there too.
  for(const p of Object.values(paths))p.range=[Math.max(0,p.stops[0].s-100),Math.min(p.length,p.stops[2].s+105)];
  restoreStations(C,report,paths);
  const range=Object.values(paths).flatMap(p=>Array.from(p.x,(x,i)=>({x,y:p.y[i],s:i*p.ds})).filter(o=>o.s>p.range[0]-10&&o.s<p.range[1]+10));
  const ground=new Ground(groundMeshes,range,2.5);
  for(const p of Object.values(paths))setHeights(p,(x,y,z)=>ground.heightAt(x,y,z,.12)?.z??null);
  // Two trains follow each other on each track; the second track runs a quarter period apart.
  const runs=['S','N'].flatMap((line,i)=>makeShuttle(paths[line]).map(service=>(
    {service,train:new Train(rail),shift:service.offset+service.start-7+i*service.period*.25})));
  const trains=runs.map(r=>r.train);
  // The trains share the loaded materials. Each needs its own destination sign, because they run both ways.
  for(const train of trains){
    const shared=train.mats.y75_led,sign=shared.clone();
    sign.map=shared.map.clone();sign.map.needsUpdate=true;
    for(const {im} of train.batches)if(im.material===shared)im.material=sign;
    train.mats.y75_led=sign;train.led=sign.map;
  }
  const gates=platformGates(C);
  trimWalkway(C,paths.S);
  let night=false;
  function update(time){
    const gate={S:0,N:0};
    for(const {service,train,shift} of runs){
      const o=stateAt(service,time+shift),e=service.ev[o.i],p=paths[o.line],side=platformSide(o.line);
      // Daiba has platform doors and their interlock. At the other stations the train only has to stand still.
      const open=!!e.doors&&(o.st===1?doorInterlock(paths,o).ok:o.v<.001);
      const dir=e.kind==='run'?e.run.dir:o.left<e.T/2?e.leave:e.arrive;
      train.pose(trainPose(p,o.s),{side,door:open?o.door:0,guide:guideShift(p),collect:collectShift(p)});
      train.lights({lead:dir>0?1:6,dest:dir>0?0:1,night,doorSide:open&&o.door>0?side:null});
      if(open&&o.st===1)gate[o.line]=Math.max(gate[o.line],o.gate);
    }
    for(const line of ['S','N'])gates.set(line,gate[line]);
  }
  const root=new THREE.Group();root.name='z27-movers-trains';root.add(...trains.map(t=>t.root));
  // The wave measures each root only once. Cover the entire service, not just its starting pose.
  const bounds=new THREE.Box3();
  for(const p of Object.values(paths))for(let i=0;i<p.n;i++)bounds.expandByPoint(new THREE.Vector3(p.x[i],p.z[i],-p.y[i]));
  bounds.expandByScalar(15);
  for(const train of trains)for(const {im} of train.batches)im.boundingBox=bounds;
  update(0);
  for(const m of lod1)m.visible=false;
  roots.push(extra);
  const asphalt=groundMeshes.find(m=>m.name.startsWith('Z27_A_roads')&&m.material.name==='z27_road')?.material;
  return {autos,asphalt,trains:{root,update,night(dark){night=dark>.45;}}};
}

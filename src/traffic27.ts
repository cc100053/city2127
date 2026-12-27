import {approachHeight} from './trench27.ts';
import * as T from 'three';
type RoadPose={pitch?:number;x:number;y:number;z:number;yaw:number;scale:number;bus:boolean};
type Source={scene:T.Group};
export type Transit={autos:Source[];asphalt?:T.Material;trains:{root:T.Group;update(t:number):void;night(d:number):void}};

// Reuse the existing street animation. Only the nearest visible vehicles need moving parts.
function model(source:Source,kind:number){
  const root=new T.Group(), g=source.scene.clone(true);
  root.add(g); g.rotation.y=-Math.PI/2;
  const wheels:T.Object3D[]=[],steer:T.Object3D[]=[], lamps:T.MeshStandardMaterial[]=[];
  const paints:T.MeshStandardMaterial[]=[];
  let radius=.478;
  g.traverse(o=>{
    if(o.userData.car_meta)radius=JSON.parse(o.userData.car_meta).tyre_radius;
    if(/_wheel_[FR][LR]$/.test(o.name))wheels.push(o);
    if(/_steer_F[LR]$/.test(o.name))steer.push(o);
    if(/sign_hired$/.test(o.name))o.visible=false;
    const m=o as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
    if(!m.isMesh)return;
    if((kind===0||kind===2)&&/_paint$/.test(m.material.name)){
      m.material=m.material.clone();paints.push(m.material);
    }
    if(/_lamp_|cabin_light/.test(m.material.name)){
      m.material=m.material.clone();lamps.push(m.material);
    }
  });
  g.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(g);
  g.position.z=-(box.max.z+box.min.z)/2;
  g.position.y=-box.min.y;
  root.name=['Raize','JPN-Taxi','Corolla','KM01'][kind];
  let last=-1, prev=0, yaw=0, speed=0, spin=0,turn=0;
  function move(p:RoadPose,id:number,t:number,dark:number){
    const dt=t-prev, same=id===last&&dt>0&&dt<.5;
    const v=same?Math.hypot(p.x-root.position.x,p.z-root.position.z)/dt:0;
    const delta=p.yaw-yaw;
    turn=same?T.MathUtils.damp(turn,Math.atan2(Math.sin(delta),Math.cos(delta))/dt,7,dt):0;
    const brake=same&&v<speed-.04;
    if(same&&v<30)spin+=v*dt/radius;
    for(const w of wheels)w.rotation.z=-spin;
    for(const s of steer)s.rotation.y=T.MathUtils.clamp(turn*.35,-.52,.52);
    for(const m of lamps){
      const n=m.name;
      if(/turn_[LR]$/.test(n)){
        m.emissive.setHex(0xff7400);m.emissiveIntensity=Math.abs(turn)>.08&&n.endsWith(turn>0?'L':'R')&&t% .8<.4?2:0;
      }else if(n.endsWith('brake')){m.emissive.setHex(0xff1000);m.emissiveIntensity=brake?2:0;}
      else if(/_(head|tail|marker|drl|cabin_light|andon)$/.test(n)){
        m.emissive.setHex(n.endsWith('tail')?0xff1408:0xfff4dd);m.emissiveIntensity=dark*(n.endsWith('head')?2:.7);
      }
    }
    root.position.set(p.x,p.y,p.z);root.rotation.set(-(p.pitch??0),p.yaw,0,'YXZ');
    if(id!==last)for(const mat of paints)mat.color.set(bodyColor(id));
    root.scale.setScalar(p.scale);
    last=id;prev=t;yaw=p.yaw;speed=v;
  }
  return {root,move};
}
export function traffic(parent:T.Group,sources:Source[]){
  const pools=sources.map((s,k)=>Array.from({length:k===3?2:3},()=>model(s,k)));
  for(const m of pools.flat())parent.add(m.root);
  const view=new T.Frustum(),clip=new T.Matrix4(),ball=new T.Sphere(new T.Vector3(),7);
  return (poses:RoadPose[],t:number,dark:number,camera?:T.Camera)=>{
    const replaced=new Set<number>();
    if(camera){camera.updateMatrixWorld();view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));}
    const near=pools.map(()=>[] as {id:number;dist:number}[]);
    poses.forEach((p,id)=>{
      if(!camera||p.scale<.01)return;
      ball.center.set(p.x,p.y+1,p.z);
      const dist=ball.center.distanceTo(camera.position);
      if(dist<(p.bus?500:300)&&view.intersectsSphere(ball))near[p.bus?3:id%3].push({id,dist});
    });
    pools.forEach((pool,k)=>{
      near[k].sort((a,b)=>a.dist-b.dist);
      pool.forEach((m,j)=>{
        const entry=near[k][j];m.root.visible=!!entry;
        if(entry){m.move(poses[entry.id],entry.id,t,dark);replaced.add(entry.id);}
      });
    });
    return replaced;
  };
}

import streets from './transit27/streets.json' with {type:'json'};
import {fleet,material} from './mobility.ts';
const palette=[0xf8f6ef,0x25669e,0xcacfd1,0xb62a35,0x30363e,0x648f87,0xe5d7bb,0x1c355b,0xd77936,0x8d98a5,0x41614e,0x853249,0xffffff,0x252631,0x93bcd3,0xd3ad58];
export function bodyColor(id:number){
  return id%3===1?0x202532:palette[(id*7+Math.floor(id/17))%palette.length];
}

// Sampled from the 2027 lane graph, with the wheel tracks checked against the exported pavement.
// Both kerbs and wheel paths follow the same waterfront bend around the hotel.
import {BRIDGE_LOOP,DECK_TOP,edge,hotelStrip,hotelKerbs,hotelWalk,hotelPaint,landingCurve,landingTop} from './roadEdges27.ts';
import {createTrafficLoops,type LoopPose} from './trafficLoops27.ts';
export function hotelRoad(parent:T.Group,asphalt?:T.Material){
  const white=material('#f1f0e8'),stone=material('#adab9e');
  const add=(g:T.BufferGeometry,m:T.Material,name:string)=>{
    if(m!==asphalt)m.side=T.DoubleSide;
    const mesh=new T.Mesh(g,m);
    mesh.name='z27-hotel-'+name;mesh.receiveShadow=true;parent.add(mesh);
  };
  const strip=hotelStrip();
  if(asphalt){
    // Continue the GLB's 8 m texture repeat from the east seam, with the
    // neighbouring road's linear vertex tint. Each section is a pair of edges.
    const p=strip.getAttribute('position'),uv=[],color=[];
    let u=25.41;
    for(let i=p.count-2;i>=0;i-=2){
      const halfWidth=Math.hypot(p.getX(i+1)-p.getX(i),p.getZ(i+1)-p.getZ(i))/2;
      if(i<p.count-2)u+=Math.hypot(p.getX(i+2)-p.getX(i),p.getZ(i+2)-p.getZ(i))/8;
      for(const j of [i,i+1]){
        uv[2*j]=u;
        uv[2*j+1]=24.53+(j===i?-halfWidth:halfWidth)/8;
        color.push(.209,.225,.241);
      }
    }
    strip.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    strip.setAttribute('color',new T.Float32BufferAttribute(color,3));
  }
  add(strip,asphalt??material('#494b52'),'road');
  add(hotelPaint(0),material('#e9e1bf'),'centre');
  for(const side of [-1,1])add(hotelPaint(side),white,'edge');
  add(hotelWalk(),material('#cbc5b3'),'walk');
  for(const g of hotelKerbs())add(g,stone,'kerb');
}
// Follow the hotel frontage east, then use the two side streets to come
// back around the block. The narrow approaches are single file.
function hotelCircuit(){
  const points=Array.from({length:101},(_,i)=>{
    const t=i/100,p=edge(t,1.76*T.MathUtils.smoothstep(Math.min(t,1-t),0,.13));
    return [p.x,p.y,p.z];
  });
  return [...points,[-268,.06,-45.6],[-265,.09,-46.4],[-262,.12,-45],[-259,.14,-41],
    [-232,.15,0],[-205,.15,40],[-200,.16,48],[-200,.17,58],[-205,.18,65],
    [-265,.2,113],[-322,.2,151],[-341,.2,163],[-354,.2,171],[-364,.2,173],
    [-373,.2,168],[-384,.17,160],[-398,.14,149],[-411,.1,134],[-426,.08,112],
    [-433,.05,98],[-435,.01,86],[-434,-.02,72],[-430,-.04,63],[-425,-.04,57],points[0]];
}
const world=(row:unknown)=>(row as number[][]).map(([x,y,z])=>[x,Math.max(approachHeight(x,z,-y),landingTop(x,-y)),-y]);
/** Forward successors along streets missing from the survey, in world (x,y,z). */
const continuations=[
  // Cross above the trench and take the parallel street back to the waterfront.
  {from:51,to:45,via:[[178,-.28,-39],[207,-.28,5],[221,-.25,25]]},
  {from:45,to:34,via:[[286,.33,137],[284,.35,141],[274,.33,148],[269,.3,149],[265,.28,145],[247,.05,117],[202,-.17,50],[180,-.28,17],[159,-.28,-18]]},
  {from:49,to:22,via:[[-171,.15,35],[-158,.15,33],[-150,.15,34.5],[-141,.15,29],[-139.5,.15,24],[-143.5,.15,15],[-138,.15,9],[-129,.15,4],[-91,.15,-21]]},
  {from:27,to:29,via:[[-132,.15,21],[-187,.17,58],[-285,.25,122]]},
  // Seaside boulevard: turn around the end of the median and head back towards Fuji.
  {from:23,to:28,via:[[323,.15,-296.5],[328,.15,-297.4],[332,.15,-295.5],[334,.15,-291.5],
    [333,.15,-287.5],[330,.15,-284],[243,.15,-226],[111,.15,-138],[62,.15,-105]]},
  // The southern carriageways between the end of the port loop and the west avenue.
  {from:52,to:50,via:[[269,.8,1133],[256,.75,1128],[234,.75,1116],[216,.76,1097],[196,.74,1068],[94,.68,912]]},
  {from:50,to:26,via:[[-88,.25,631],[-89,.25,627],[-87,.25,623],[-83,.25,621],[-79,.25,622],
    [-76,.25,628],[-38,.43,684],[-21,.68,713],[33,.65,797],[160,.7,986]]},
];
// Each row lists successive lane IDs, including the last link back to the first.
// Neighbouring circuits share a headway. Count sets the lap time in headways,
// and phase offsets the crossings for the longest body on either circuit.
// Keep speeds explicit so changing one service cannot retime all the others.
// Offset entries are [world x, world z, falloff radius, signed metres to the left].
// These local kerb clearances are measured on the built roads, including their grass islands.
const services=[
  {lanes:[streets.routes.length],         cruise:9,   headway:10,count: 8,phase:7.6,  // hotel
   offsets:[[-384,160,24,1],[-433,95,32,.5],[-205,65,16,2],[-316,147,16,-.15]]},
  {lanes:[0,53,3,14,43,44],               cruise:9.8, headway: 9,count:32,phase:1.5,carsOnly:true,  // use the east junction beyond the striped island
   offsets:[[531,-262,13,.4]]},
  {lanes:[2,7,8,6,42,5],                  cruise:10.6,headway: 9,count:27,phase:4.1,
   offsets:[[-343,391,24,-2.4]]},
  {lanes:[34,51,45],                      cruise:9,   headway:10,count: 7,phase:0,carsOnly:true,  // over the trench
   offsets:[[96,-129,14,1],[106,-137,15,1.4],[172,-48,16,.8],[271,148,18,1.15],[154,-28,18,-1]]},
  {lanes:[10,12,13,54,11],                cruise:9,   headway: 9,count:35,phase:0,
   offsets:[[364,-160,24,-2.75],[384,-180,16,1],[450,-173,27,-4.25]]},
  {lanes:[15,16,17,30,31,18],             cruise:9.8, headway:10,count:20,phase:4.3,
   offsets:[[558,293,16,-.5],[-43,671,16,-.25]]},
  {lanes:[19,20,21,56,35,32,24,25,33],    cruise:10.6,headway:10,count:20,phase:8.4,
   offsets:[[601,935,24,2],[291,210,17,-.55],[283,185,12,.5]]},
  {lanes:[22,23,28,27,29,55,49],          cruise:11.4,headway:10,count:18,phase:4.1,  // seafront
   offsets:[[101,-132,24,1.1],[-178,40,16,.75]]},
  {lanes:[26,52,50],                      cruise:9,   headway:10,count:20,phase:5.6,  // port
   offsets:[[-44,675,20,.6],[373,1085,15,.75]]},
  {lanes:[46,47],                         cruise:9.8, headway:12,count: 5,phase:0,paired:true,  // east spur
   offsets:[[511,-294,12,.75]]},
];
// These successors use the cross streets to pass the end of a divider.
const avenueEnds=[
  [14,43],[43,44],[2,7],[53,3],[3,14],[34,51],[10,12],[54,11],
  [17,30],[18,15],[21,56],[25,33],[22,23],[29,55],[26,52],[47,46],
];
let network:ReturnType<typeof createTrafficLoops>|undefined;
/** The closed circuits the cars drive, built on first use. */
export const trafficNetwork=()=>{
  if(network)return network;
  network=createTrafficLoops(streets.routes.map(row=>({bus:!!row[0],points:world(row[1])})),hotelCircuit(),services,avenueEnds,continuations);
  for(const {lanes,reason} of network.skipped)console.warn(`2027 traffic: circuit ${lanes.join(',')} left out: ${reason}`);
  return network;
};
const BRIDGE_VEHICLES=44,BRIDGE_BUSES=4,BRIDGE_SPEED=6;
/** The Rainbow Bridge landing's own circuit: out and back on the left of the median, joined by a tangent half circle at each end. */
function bridgeCircuit(){
  const {from,to,radius}=BRIDGE_LOOP,length=landingCurve.getLength(),pts:{x:number;y:number;z:number;yaw:number}[]=[];
  // A point `side` metres left of the outbound centre line and `ahead` metres past `s`; `turn` is the heading off outbound.
  const add=(s:number,side:number,ahead:number,turn:number)=>{
    const c=landingCurve.getPointAt(s/length),d=landingCurve.getTangentAt(s/length).setY(0).normalize();
    pts.push({x:c.x+d.z*side+d.x*ahead,z:c.z-d.x*side+d.z*ahead,
      y:landingCurve.getPointAt((s+ahead)/length).y+DECK_TOP,yaw:Math.atan2(d.x,d.z)-turn});
  };
  const steps=Math.ceil((to-from)/2),arc=48;
  for(let i=0;i<steps;i++)add(from+(to-from)*i/steps,radius,0,0);
  for(let i=0;i<arc;i++){const a=Math.PI*i/arc;add(to,radius*Math.cos(a),radius*Math.sin(a),a);}
  for(let i=0;i<steps;i++)add(to-(to-from)*i/steps,-radius,0,Math.PI);
  for(let i=0;i<arc;i++){const a=Math.PI*i/arc;add(from,-radius*Math.cos(a),-radius*Math.sin(a),Math.PI+a);}
  const n=pts.length,run=[0];
  pts.forEach((p,i)=>{const q=pts[(i+1)%n];run.push(run[i]+Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z));});
  const pitch=pts.map((_,i)=>{
    const a=pts[(i+n-1)%n],b=pts[(i+1)%n];
    return Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z));
  });
  return {pts,run,pitch};
}
let bridgeLoop:ReturnType<typeof bridgeCircuit>|undefined;
/** Evenly spaced at one constant speed, every eleventh vehicle a bus. */
function bridgePoses(t:number,street:number):LoopPose[]{
  const {pts,run,pitch}=bridgeLoop??=bridgeCircuit(),n=pts.length,total=run[n];
  return Array.from({length:BRIDGE_VEHICLES},(_,id)=>{
    const s=((t*BRIDGE_SPEED+id*total/BRIDGE_VEHICLES)%total+total)%total;
    let lo=0,hi=n;
    while(hi-lo>1){const m=(lo+hi)>>1;if(run[m]<=s)lo=m;else hi=m;}
    const next=(lo+1)%n,a=pts[lo],b=pts[next],f=(s-run[lo])/(run[lo+1]-run[lo]),turn=b.yaw-a.yaw;
    return {street,x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f,
      yaw:a.yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*f,pitch:pitch[lo]+(pitch[next]-pitch[lo])*f,
      bus:id%(BRIDGE_VEHICLES/BRIDGE_BUSES)===0,scale:1};
  });
}
/** Every car at `t`, always at full size: each one drives its circuit without end. The bridge's come last, so the street cars keep their ids. */
export function exhibitionTraffic(t:number){
  const network=trafficNetwork(),out=[...network.poses(t),...bridgePoses(t,network.circuits.length)];
  for(const p of out)p.y+=.025;
  return out;
}

export function parkCars(parent:T.Group){
  const paint=material('#ffffff'),glass=material('#263441'),rubber=material('#1d2024');
  const box=(w:number,h:number,d:number,y:number,z:number,m:T.Material)=>({
    geometry:new T.BoxGeometry(w,h,d).translate(0,y,z),material:m});
  const parked=fleet(parent,[box(1.76,.74,4.32,.64,0,paint),box(1.55,.5,2.56,1.22,-.21,glass),
    box(1.49,.09,2.48,1.5,-.21,paint),box(1.8,.52,.57,.27,1.35,rubber),box(1.8,.52,.57,.27,-1.35,rubber)],
    streets.park.length,'z27-parked');
  const pose=new T.Object3D();
  streets.park.forEach(([x,y,z,yaw],i)=>{
    pose.position.set(x,y,z);pose.rotation.y=yaw;pose.scale.set(1,i%3===0?1.11:.96,i%4===0?.91:1);
    parked.tint(i,paint,palette[(i*11+Math.floor(i/5))%palette.length]);parked.set(i,pose);
  });
  parked.flush();
}

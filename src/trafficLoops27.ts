// Exhibition traffic runs on timed circuits. Only the blind end of the eastern spur
// reverses, with a complete stop at each change of gear.
import {Ground, onMedian, city2027Map, groundAt, surfaceHeightAt} from './city2027Map.ts';

type Lane = {id:number; bus:boolean; n:number; x:number[]; y:number[]; z:number[]; fx:number[]; fz:number[]};
type Point = {x:number; y:number; z:number; yaw:number; gear:number};
type Link = {from:number; to:number; pts:Point[]; tight:boolean; radius:number};
type Loop = {lanes:number[]; pts:Point[]; ds:number[]; v:number[]; at:number[]; pitch:number[]; run:number; period:number; count:number; phase:number; headway:number; buses:number; radius:number};
export type LoopPose = {street:number; x:number; y:number; z:number; yaw:number; pitch:number; bus:boolean; scale:number};

const REACH = 175, TUNNEL = -1.5, TURN = 4;
/** Tightest bend of a bus's centre, and the radius the street search turns on (m). */
const BUS_RADIUS = 7.5, STREET_RADIUS = 8;
const mod = (a:number,b:number) => (a%b+b)%b;
const wrap = (a:number) => Math.atan2(Math.sin(a),Math.cos(a));

/** A lane as points about 1 m apart; the blur takes out the sideways steps of the lane graph. */
function makeLane(id:number,bus:boolean,points:number[][]):Lane {
  const run=[0];
  for(let i=1;i<points.length;i++)run.push(run[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][2]-points[i-1][2]));
  const total=run[run.length-1],last=Math.max(2,Math.round(total));
  let p:number[][]=[];
  for(let i=0,j=0;i<=last;i++){
    const d=total*i/last;
    while(j<points.length-2&&run[j+1]<d)j++;
    const u=Math.min(1,(d-run[j])/(run[j+1]-run[j]||1));
    p.push(points[j].map((c,k)=>c+(points[j+1][k]-c)*u));
  }
  // Extra smoothing for the two lateral steps in the trench and the kink at the port exit.
  const passes=id===6?145:id===13?75:id===52?40:18;
  for(let k=0;k<passes;k++)p=p.map((q,i)=>i&&i<last?q.map((c,m)=>(p[i-1][m]+2*c+p[i+1][m])/4):q);
  const fx:number[]=[],fz:number[]=[];
  for(let i=0;i<=last;i++){
    const a=p[Math.max(0,i-1)],b=p[Math.min(last,i+1)],d=Math.hypot(b[0]-a[0],b[2]-a[2])||1;
    fx.push((b[0]-a[0])/d);fz.push((b[2]-a[2])/d);
  }
  return {id,bus,n:last+1,x:p.map(q=>q[0]),y:p.map(q=>q[1]),z:p.map(q=>q[2]),fx,fz};
}
const reversed = (l:Lane):Lane => ({...l,x:[...l.x].reverse(),y:[...l.y].reverse(),z:[...l.z].reverse(),
  fx:l.fx.map(v=>-v).reverse(),fz:l.fz.map(v=>-v).reverse()});

function asphalt(x:number,y:number,z:number) {
  const road=surfaceHeightAt('road',x,z);
  if(road!==undefined && Math.abs(road-y)<=1.2)return true;
  const trench=surfaceHeightAt('trench',x,z);
  return trench!==undefined && Math.abs(trench-y)<=1.2;
}
/** Extra cost of driving here: 0 on road, more on other paving, Infinity on grass or water (1 m of slack for the 2 m grid). */
function paving(x:number,y:number,z:number) {
  if(asphalt(x,y,z))return 0;
  if(asphalt(x+1,y,z)||asphalt(x-1,y,z)||asphalt(x,y,z+1)||asphalt(x,y,z-1))return .3;
  const g=groundAt(x,z),h=surfaceHeightAt('walk',x,z);
  if(h===undefined||Math.abs(h-y)>1.2)return Infinity;
  return g===Ground.Footway?1.5:g===Ground.Plaza?2.5:Infinity;
}
/** Lane heights on a 4 m grid: a surface turn may not pass over an open underpass or its walls. */
function heightCheck(lanes:Lane[]) {
  const cells=new Map<number,[number,number]>(),key=(x:number,z:number)=>Math.round(x/4)*100003+Math.round(z/4);
  for(const l of lanes)for(let i=0;i<l.n;i++){
    const k=key(l.x[i],l.z[i]),c=cells.get(k);
    if(c){c[0]=Math.min(c[0],l.y[i]);c[1]=Math.max(c[1],l.y[i]);}else cells.set(k,[l.y[i],l.y[i]]);
  }
  return (x:number,y:number,z:number)=>{
    for(const a of [-4,0,4])for(const b of [-4,0,4]){
      const c=cells.get(key(x+a,z+b));
      if(c&&(c[0]<y-1.2||c[1]>y+1.2))return false;
    }
    return true;
  };
}
type Level = ReturnType<typeof heightCheck>;
/** Cost of a path on the surface, checked under both sides of the car, or Infinity. */
function surface(pts:Point[],level:Level) {
  let cost=0;
  for(let i=0;i<pts.length;i+=2){
    const p=pts[i],rx=-Math.cos(p.yaw),rz=Math.sin(p.yaw);
    for(const side of [0,-1,1]){
      cost+=paving(p.x+rx*side,p.y,p.z+rz*side);
      if(cost===Infinity)return cost;
    }
    if(!level(p.x,p.y,p.z))return Infinity;
  }
  return cost;
}

/** Cost of the asphalt under a bus's four wheels, or Infinity if one leaves it. */
function wheels(x:number,y:number,z:number,yaw:number) {
  const fx=Math.sin(yaw),fz=Math.cos(yaw);
  let cost=0;
  for(const along of [-3.2,3.2])for(const side of [-1,1]){
    const c=paving(x+fx*along-fz*side,y,z+fz*along+fx*side);
    if(c>.3)return Infinity;
    cost+=c;
  }
  return cost;
}
/** A smooth bend from `p` to `q` with handles of `h` metres. A height step is taken as a ramp at its lower end, where the road has it. */
function curve(p:Point,q:Point,h:number,n:number) {
  const dx=q.x-p.x,dz=q.z-p.z,fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),gx=Math.sin(q.yaw),gz=Math.cos(q.yaw);
  const pts:Point[]=[],run=[0];
  let radius=Infinity;
  for(let m=0;m<=n;m++){
    const t=m/n,s=1-t;
    const x=p.x+3*s*t*t*dx+t*t*t*dx+3*s*s*t*h*fx-3*s*t*t*h*gx;
    const z=p.z+3*s*t*t*dz+t*t*t*dz+3*s*s*t*h*fz-3*s*t*t*h*gz;
    const vx=3*s*s*h*fx+6*s*t*(dx-h*gx-h*fx)+3*t*t*h*gx,vz=3*s*s*h*fz+6*s*t*(dz-h*gz-h*fz)+3*t*t*h*gz;
    const yaw=Math.atan2(vx,vz);
    if(m){
      const last=pts[m-1],step=Math.hypot(x-last.x,z-last.z);
      run.push(run[m-1]+step);radius=Math.min(radius,step/(Math.abs(wrap(yaw-last.yaw))||1e-9));
    }
    pts.push({x,y:p.y,z,yaw,gear:1});
  }
  const length=run[n],dy=q.y-p.y,slope=Math.abs(dy)>.3?Math.max(.06,Math.abs(dy)/length):Math.abs(dy)/length;
  pts.forEach((o,m)=>{o.y=dy>0?Math.min(q.y,p.y+slope*run[m]):Math.min(p.y,q.y+slope*(length-run[m]));});
  return {pts,radius,length};
}
const lanePoint = (l:Lane,i:number):Point => ({x:l.x[i],y:l.y[i],z:l.z[i],yaw:Math.atan2(l.fx[i],l.fz[i]),gear:1});

/** The best smooth join from the second half of `a` into the first half of `b`. */
function join(a:Lane,b:Lane,level:Level):Link|undefined {
  let best:(Link & {weight:number})|undefined;
  for(let i=a.n-1;i>a.n/2;i-=12)for(let j=0;j<b.n/2;j+=12){
    if(a.n-1-i>70&&j>70)continue;
    const dx=b.x[j]-a.x[i],dz=b.z[j]-a.z[i],D=Math.hypot(dx,dz);
    if(D<6||D>REACH||Math.abs(b.y[j]-a.y[i])>.07*D)continue;
    const base=i-a.n/2+b.n/2-j-10-D*.2;
    if(base<=(best?.weight??0))continue;
    const fx=a.fx[i],fz=a.fz[i],gx=b.fx[j],gz=b.fz[j],dot=fx*gx+fz*gz,side=dz*fx-dx*fz,ahead=dx*fx+dz*fz;
    // Down in the underpass only a plain lane change is certain to miss the walls.
    const deep=Math.min(a.y[i],b.y[j])<TUNNEL;
    if(deep&&(dot<.97||Math.abs(side)>3.9||ahead<12||D>60))continue;
    if(dot>.9&&ahead<2.2*Math.abs(side))continue;
    for(const k of dot>.5?[.35]:[.4,.6,.8,1]){
      const {pts,radius,length}=curve(lanePoint(a,i),lanePoint(b,j),k*D,Math.ceil(D*(dot<0?1.8:1.1)));
      if(radius<BUS_RADIUS||(dot<.9&&pts.some(p=>wheels(p.x,p.y,p.z,p.yaw)===Infinity)))continue;
      const weight=i-a.n/2+b.n/2-j-10-length*.2-(deep?0:surface(pts,level)*.4);
      if(weight>(best?.weight??0))best={from:i,to:j,weight,pts,tight:false,radius};
    }
  }
  return best;
}

/** Height of the streets round (x, z), blended from the baked centre lines. */
function streetHeight(x:number,z:number) {
  let sum=0,total=0;
  for(const {p} of city2027Map().streets??[])for(const [px,pz,y] of p){
    const d=(px-x)**2+(pz-z)**2;
    if(d<1600){const w=1/(d+25)**2;sum+=w*y;total+=w;}
  }
  return total?sum/total:0;
}
/** Ways round from the end of `a` into the start of each lane of `targets`, along the streets and always forwards: a search over
 *  position and heading in 3 m arcs. Its cost is the lane left unused at both ends plus half the way driven. */
function streetTurns(a:Lane,targets:Lane[],level:Level) {
  type Node={x:number;z:number;yaw:number;cost:number;bend:number;start:number;prev?:Node};
  type Found={cost:number;node:Node;j:number;end:ReturnType<typeof curve>};
  const STEP=3,LIMIT=415,y=a.y[a.n-1],best=new Map<Lane,Found>(),buckets:Node[][]=[],closed=new Set<number>(),levels=new Map<number,boolean>();
  const clear=(x:number,z:number,y:number)=>asphalt(x,y,z)&&!onMedian(x,z);
  // The continuous divider beside lane 54 only opens well beyond the first junction.
  const goals=targets.flatMap(b=>Array.from({length:Math.ceil(Math.min(a.id===54?240:132,b.n/2)/4)},(_,k)=>({b,j:k*4}))).filter(g=>g.b.y[g.j]>TUNNEL);
  const push=(n:Node)=>{(buckets[Math.round(n.cost)]??=[]).push(n);};
  const key=(n:Node)=>((Math.floor(n.x/2)+1000)*2000+Math.floor(n.z/2)+1000)*36+mod(Math.round(n.yaw*18/Math.PI),36);
  const flat=(x:number,z:number)=>{
    const k=(Math.round(x/4)+500)*1000+Math.round(z/4)+500;
    let ok=levels.get(k);
    if(ok===undefined)levels.set(k,ok=level(x,y,z));
    return ok;
  };
  // The west median runs to the map boundary. Leave 14 at the last
  // junction before it, rather than crossing a narrow gap in the grass mask.
  const reach=a.id===14?190:132;
  for(let i=a.n-1;i>a.n/2&&i>a.n-reach;i-=4)if(a.y[i]>TUNNEL&&(a.id!==14||a.x[i]>-315))
    push({x:a.x[i],z:a.z[i],yaw:Math.atan2(a.fx[i],a.fz[i]),cost:a.n-1-i,bend:0,start:i});
  for(let c=0;c<buckets.length&&c<LIMIT&&closed.size<150000;c++){
    if(targets.every(b=>(best.get(b)?.cost??Infinity)<=c))break;
    const list=buckets[c]??[];
    for(let m=0;m<list.length;m++){
      const n=list[m],k=key(n);
      if(closed.has(k))continue;
      closed.add(k);
      const fx=Math.sin(n.yaw),fz=Math.cos(n.yaw);
      for(const {b,j} of goals){
        const dx=b.x[j]-n.x,dz=b.z[j]-n.z,D=Math.hypot(dx,dz);
        if(D<8||D>30||dx*fx+dz*fz<.5*D||fx*b.fx[j]+fz*b.fz[j]<.3||n.cost+j+D/2>=(best.get(b)?.cost??Infinity))continue;
        const end=curve({x:n.x,y,z:n.z,yaw:n.yaw,gear:1},lanePoint(b,j),.38*D,Math.ceil(D*1.2)),cost=n.cost+j+end.length/2;
        if(end.radius<BUS_RADIUS||cost>=(best.get(b)?.cost??Infinity))continue;
        if(end.pts.every(p=>flat(p.x,p.z)&&clear(p.x,p.z,p.y)&&wheels(p.x,p.y,p.z,p.yaw)<Infinity))best.set(b,{cost,node:n,j,end});
      }
      for(const bend of [0,-.5,.5,-1,1]){
        const turn=bend*STEP/STREET_RADIUS,mid=n.yaw+turn/2,chord=turn?STEP*Math.sin(turn/2)/(turn/2):STEP;
        const next:Node={x:n.x+chord*Math.sin(mid),z:n.z+chord*Math.cos(mid),yaw:n.yaw+turn,cost:0,bend,start:n.start,prev:n};
        if(closed.has(key(next))||!flat(next.x,next.z))continue;
        // Sample the actual arc between nodes. Testing the chord can miss the tip of a median.
        let open=true;
        for(let s=.5;s<=STEP;s+=.5){
          const q=bend*s/STREET_RADIUS,mid=n.yaw+q/2,d=q?s*Math.sin(q/2)/(q/2):s;
          if(!clear(n.x+d*Math.sin(mid),n.z+d*Math.cos(mid),y)){open=false;break;}
        }
        if(!open)continue;
        next.cost=n.cost+STEP/2+.3*Math.abs(bend)+.5*Math.abs(bend-n.bend)+wheels(next.x,y,next.z,next.yaw);
        for(const sign of [-1,1]){
          if(onMedian(next.x+sign*1.5*Math.cos(next.yaw),next.z-sign*1.5*Math.sin(next.yaw)))next.cost+=3;
        }
        if(next.cost<LIMIT)push(next);
      }
    }
  }
  return [...best].map(([to,{node,j,end}])=>{
    const chain:Node[]=[],pts:Point[]=[],i=node.start;
    for(let n:Node|undefined=node;n;n=n.prev)chain.unshift(n);
    for(let m=1;m<chain.length;m++)for(let s=0;s<STEP;s++){
      const from=chain[m-1],turn=chain[m].bend*s/STREET_RADIUS,mid=from.yaw+turn/2,chord=turn?s*Math.sin(turn/2)/(turn/2):s;
      pts.push({x:from.x+chord*Math.sin(mid),y,z:from.z+chord*Math.cos(mid),yaw:from.yaw+turn,gear:1});
    }
    pts.push(...end.pts);
    // Between the two lanes' own heights, follow the rise and fall of the streets.
    const first=streetHeight(a.x[i],a.z[i]),last=streetHeight(to.x[j],to.z[j]);
    pts.forEach((p,m)=>{
      const t=m/(pts.length-1);
      p.y=a.y[i]+(to.y[j]-a.y[i])*t+streetHeight(p.x,p.z)-first-(last-first)*t;
    });
    const length=(chain.length-1)*STEP+end.length;
    const link:Link={from:i,to:j,pts,tight:false,radius:Math.min(STREET_RADIUS,end.radius)};
    return {to,link,length};
  });
}

/** Turn back from `a` into the oncoming lane `b` on its right. Lanes closer than a turning circle get a three-point turn,
 *  which keeps a car inside those two lanes (4 m radius). */
function turnBack(a:Lane,b:Lane,level:Level,widest=16):Link|undefined {
  if(a.fx[a.n-1]*b.fx[0]+a.fz[a.n-1]*b.fz[0]>-.5)return;
  for(let i=a.n-8;i>a.n/2;i-=3){
    let j=0,near=Infinity;
    const look=(from:number,to:number,step:number)=>{
      for(let k=Math.max(0,from);k<Math.min(b.n/2,to);k+=step){
        const d=Math.hypot(b.x[k]-a.x[i],b.z[k]-a.z[i]);
        if(d<near){near=d;j=k;}
      }
    };
    look(0,b.n,8);
    if(near>widest+6)continue;
    look(j-8,j+9,1);
    const fx=a.fx[i],fz=a.fz[i],rx=-fz,rz=fx,dx=b.x[j]-a.x[i],dz=b.z[j]-a.z[i];
    const W=dx*rx+dz*rz,ahead=dx*fx+dz*fz;
    if(fx*b.fx[j]+fz*b.fz[j]>-.97||Math.abs(ahead)>1||W<2.6||W>widest||Math.abs(b.y[j]-a.y[i])>.5)continue;
    const inLane=W<=4.8;
    if(!inLane&&a.y[i]<TUNNEL)continue;
    const R=Math.max(TURN,W/2),first=Math.acos(.5-W/(4*R)),three=first<Math.PI/2-.02;
    const arcs=three?[[0,first,1],[first,Math.PI-first,-1],[Math.PI-first,Math.PI,1]]:[[0,Math.PI,1]];
    const pts:Point[]=[],yaw=Math.atan2(fx,fz);
    let u=0,w=0;
    for(const [from,to,gear] of arcs){
      const n=Math.max(3,Math.ceil((to-from)*R/.35));
      for(let m=0;m<n;m++){
        const q=from+(to-from)*m/n,e=from+(to-from)*(m+1)/n;
        pts.push({x:u,y:a.y[i],z:w,yaw:yaw-q,gear});
        u+=gear*R*(Math.sin(e)-Math.sin(q));w+=gear*R*(Math.cos(q)-Math.cos(e));
      }
    }
    pts.push({x:u,y:b.y[j],z:w,yaw:yaw-Math.PI,gear:1});
    // Take up the last centimetres and degrees, so the turn ends exactly on the other lane.
    const bend=wrap(Math.atan2(b.fx[j],b.fz[j])-yaw+Math.PI);
    pts.forEach((p,m)=>{
      const t=m/(pts.length-1),along=p.x+(ahead-u)*t,across=p.z+(W-w)*t;
      p.x=a.x[i]+fx*along+rx*across;p.z=a.z[i]+fz*along+rz*across;p.y=a.y[i]+(b.y[j]-a.y[i])*t;p.yaw+=bend*t;
    });
    const cost=inLane?0:surface(pts,level)*.4;
    if(cost===Infinity)continue;
    return {from:i,to:j,pts,tight:three,radius:R};
  }
}

/** Ease the centre line away from kerbs before computing speed, pitch or lap time.
 * Recompute the heading on the moved section so that the wheels follow the bend. */
function adjustClearance(pts:Point[],offsets:number[][]) {
  const moved=pts.map(p=>{
    const shift=offsets.reduce((sum,[x,z,radius,amount])=>{
      const t=Math.max(0,1-Math.hypot(p.x-x,p.z-z)/radius);
      return sum+amount*t*t*(3-2*t);
    },0);
    p.x+=shift*Math.cos(p.yaw);
    p.z-=shift*Math.sin(p.yaw);
    return shift!==0;
  });
  for(let i=0;i<pts.length;i++)if(moved[i]){
    const a=pts[mod(i-1,pts.length)],b=pts[(i+1)%pts.length];
    pts[i].yaw=Math.atan2(b.x-a.x,b.z-a.z);
  }
}

/** Joins lanes and links into one circuit and times it: slower in bends, a full stop at each change of gear. */
function circuit(lanes:Lane[],links:Link[],{cruise,headway,count,phase,offsets}:Service):Loop {
  const raw:Point[]=[];
  lanes.forEach((l,k)=>{
    const start=links[(k+links.length-1)%links.length].to;
    for(let i=start;i<links[k].from;i++)raw.push({x:l.x[i],y:l.y[i],z:l.z[i],yaw:Math.atan2(l.fx[i],l.fz[i]),gear:1});
    raw.push(...links[k].pts.slice(0,-1));
  });
  const pts=raw.filter((p,i)=>{const q=raw[(i+1)%raw.length];return Math.hypot(q.x-p.x,q.z-p.z)>.02;});
  adjustClearance(pts,offsets);
  const n=pts.length,at=(i:number)=>pts[mod(i,n)];
  const ds=pts.map((p,i)=>Math.hypot(at(i+1).x-p.x,at(i+1).y-p.y,at(i+1).z-p.z));
  const v=pts.map((p,i)=>{
    if(p.gear!==at(i-1).gear)return 0;
    let turn=0,run=0;
    for(let k=-3;k<3;k++){turn+=wrap(at(i+k+1).yaw-at(i+k).yaw);run+=ds[mod(i+k,n)];}
    return Math.min(cruise,Math.max(1.6,Math.sqrt(1.6*run/(Math.abs(turn)||1e-6))));
  });
  for(let i=1;i<2*n;i++)v[i%n]=Math.min(v[i%n],Math.sqrt(v[(i-1)%n]**2+2.8*ds[(i-1)%n]));
  for(let i=2*n-1;i>=0;i--)v[i%n]=Math.min(v[i%n],Math.sqrt(v[(i+1)%n]**2+3.4*ds[i%n]));
  const time=[0];
  for(let i=0;i<n;i++)time.push(time[i]+2*ds[i]/(v[i]+v[(i+1)%n]));
  const pitch=pts.map((p,i)=>Math.atan2(at(i+2).y-at(i-2).y,ds[mod(i-2,n)]+ds[mod(i-1,n)]+ds[i]+ds[(i+1)%n])*p.gear);
  return {lanes:lanes.map(l=>l.id),pts,ds,v,at:time,pitch,run:time[n],period:count*headway,count,phase,headway,
    buses:0,radius:Math.min(...links.map(l=>l.radius))};
}
function poseAt(l:Loop,time:number) {
  const t=mod(time,l.period)*l.run/l.period,n=l.pts.length;
  let lo=0,hi=n;
  while(hi-lo>1){const m=(lo+hi)>>1;if(l.at[m]<=t)lo=m;else hi=m;}
  const next=(lo+1)%n,a=l.pts[lo],b=l.pts[next],u=t-l.at[lo],v0=l.v[lo],d=l.ds[lo];
  const f=Math.max(0,Math.min(1,(v0*u+(l.v[next]**2-v0*v0)/(4*d)*u*u)/d));
  return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f,yaw:a.yaw+wrap(b.yaw-a.yaw)*f,pitch:l.pitch[lo]+(l.pitch[next]-l.pitch[lo])*f};
}

type Service={lanes:number[];offsets:number[][];cruise:number;headway:number;count:number;phase:number;paired?:boolean;carsOnly?:boolean};
type Continuation={from:number;to:number;via:number[][]};

/** Stitch only surveyed successors. A missing return leaves the entire circuit
 * empty instead of inventing a turn through a parallel carriageway. */
export function createTrafficLoops(routes:{bus:boolean;points:number[][]}[],hotel:number[][],services:Service[],
  avenueEnds:number[][],continuations:Continuation[]) {
  const lanes=routes.map((r,i)=>makeLane(i,r.bus,r.points)),level=heightCheck(lanes);
  const frontage=makeLane(lanes.length,false,hotel);
  const loops:Loop[]=[],used=new Set<number>(),found:{from:number;to:number;length:number}[]=[];
  const skipped:{lanes:number[];reason:string}[]=[];
  const connect=(a:Lane,b:Lane,paired:boolean):Link|undefined=>{
    if(a===frontage)return {from:a.n-1,to:0,pts:[],tight:false,radius:TURN};
    if(paired&&a.id===46)return turnBack(a,b,level,4.8);
    const extra=continuations.find(c=>c.from===a.id&&c.to===b.id);
    if(extra){
      const path=makeLane(-1,false,[[a.x.at(-1)!,a.y.at(-1)!,a.z.at(-1)!],...extra.via,[b.x[0],b.y[0],b.z[0]]]);
      return {from:a.n-1,to:0,pts:path.x.map((_,i)=>lanePoint(path,i)),tight:false,radius:TURN};
    }
    // The covered eastbound merge begins 45 m before lane 7 runs out.
    // The west ramp from 12 to 13 is longer than the local junction search.
    // Merge from 42 before the narrow divider begins alongside 5.
    if((a.id===7&&b.id===8)||(a.id===12&&b.id===13)||(a.id===42&&b.id===5)){
      const i=a.n-1-(a.id===7?45:a.id===42?30:0),j=a.id===42?12:0;
      const p=lanePoint(a,i),q=lanePoint(b,j),d=Math.hypot(p.x-q.x,p.z-q.z);
      const {pts,radius}=curve(p,q,.36*d,Math.ceil(d*1.4));
      return {from:i,to:j,pts,tight:false,radius};
    }
    if(avenueEnds.some(([from,to])=>from===a.id&&to===b.id)){
      const turn=streetTurns(a,[b],level)[0];
      if(turn)found.push({from:a.id,to:b.id,length:Math.round(turn.length)});
      return turn?.link;
    }
    return join(a,b,level);
  };
  // A service that cannot close is left out, so the exhibition keeps running; `skipped` says which and why.
  for(const service of services){
    const missing=service.lanes.filter(id=>id!==frontage.id&&!lanes[id]);
    if(missing.length){skipped.push({lanes:service.lanes,reason:`no lane ${missing.join(', ')} in streets.json`});continue;}
    const list=service.lanes.map(id=>id===frontage.id?frontage:lanes[id]);
    // Keep the existing two-way treatment of the isolated eastern pair.
    if(service.paired)list[1]=reversed(list[1]);
    const joins=list.map((l,i)=>connect(l,list[(i+1)%list.length],!!service.paired)),gap=joins.findIndex(l=>!l);
    if(gap>=0){skipped.push({lanes:service.lanes,reason:`no join from lane ${service.lanes[gap]} to ${service.lanes[(gap+1)%list.length]}`});continue;}
    const links=joins as Link[],loop=circuit(list,links,service);
    const off=loop.pts.find(p=>!asphalt(p.x,p.y,p.z));
    if(off){skipped.push({lanes:service.lanes,reason:`leaves the asphalt at (${off.x.toFixed(1)}, ${off.z.toFixed(1)})`});continue;}
    if(!service.carsOnly&&!links.some(l=>l.tight)&&loop.radius>=BUS_RADIUS)
      loop.buses=Math.min(loop.count,Math.max(list.filter(l=>l.bus).length,Math.floor(loop.count/10)));
    loops.push(loop);
    for(const l of list)used.add(l.id);
  }
  return {
    /** For checks: the services asked for and those left out, the lanes, vehicles and buses of each circuit,
     *  the ways round found at the avenues' ends, and the lanes left empty. */
    services:services.length,skipped,
    circuits:loops.map(l=>l.lanes),
    threePointTurns:loops.reduce((total,l)=>total+l.pts.filter((p,i)=>p.gear<0&&l.pts[mod(i-1,l.pts.length)].gear>0).length,0),
    vehicles:loops.map(l=>l.count),buses:loops.map(l=>l.buses),turns:found,unused:lanes.filter(l=>!used.has(l.id)).map(l=>l.id),
    poses(time:number) {
      const out:LoopPose[]=[];
      loops.forEach((l,street)=>{
        const every=l.buses?Math.floor(l.count/l.buses):0;
        for(let i=0;i<l.count;i++)out.push({...poseAt(l,time+l.phase+i*l.headway),street,
          bus:every>0&&i%every===0&&i/every<l.buses,scale:1});
      });
      return out;
    },
  };
}

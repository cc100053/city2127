import { fitLandings, trimLawns } from './paving27.ts';
import * as T from 'three';

// The outside of a bend has two radial ends with a shared inside corner.
// Join only the open edges of these five fans. The deck's own vertices
// supply the elevation, colour, normal and UVs on both sides of the joint.
const joints = [
  [[-442.738,2.154],[-442.508,2.533],[-442.409,2.457]],
  [[-250.711,-160.988],[-251.693,-157.628],[-251.023,-157.502]],
  [[-302.303,-97.005],[-299.907,-94.454],[-299.694,-94.672]],
  [[-360.930,-54.716],[-362.690,-56.944],[-362.101,-57.320],[-360.819,-54.787]],
  [[-399.098,-22.598],[-399.346,-23.373],[-399.296,-23.384],[-398.909,-22.894],[-397.217,-20.752],[-398.442,-20.554]],
  [[-442.508,2.533],[-440.919,5.145],[-440.164,4.526],[-442.409,2.457]],
];

function closeJoints(g: T.BufferGeometry) {
  const p = g.getAttribute('position'), index = g.getIndex();
  if (!index) return;
  const faces = Array.from(index.array);
  for (const joint of joints) {
    const corners = joint.map(([x,z]) => {
      for (let i=0;i<p.count;i++) {
        if (Math.abs(p.getX(i)-x)<.002 && Math.abs(p.getZ(i)-z)<.002 &&
          Math.abs(p.getY(i)+.19)<.002 && g.getAttribute('normal').getY(i)>.9) return i;
      }
      return -1;
    });
    if (corners.includes(-1)) continue;
    const a = corners[0];
    for (let j=2;j<corners.length;j++) {
      const b = corners[j-1], c = corners[j];
      const up = (p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a)) - (p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a));
      faces.push(a,up>0?b:c,up>0?c:b);
    }
  }
  g.setIndex(faces);
}

// The vertical quay face crosses the southern boards twice. Split its top
// edge at the measured deck boundaries and keep the wall below the planks.
function fitQuay(g: T.BufferGeometry) {
  const p = g.getAttribute('position'), index = g.getIndex();
  if (!index) return;
  const ends = new Map<number,number>(), keep: number[] = [];
  for (let i=0;i<index.count;i+=3) {
    const tri = [index.getX(i),index.getX(i+1),index.getX(i+2)];
    const keys = tri.map(j => {
      const x=p.getX(j), z=p.getZ(j), y=p.getY(j);
      const side = Math.hypot(x+396.25,z-800)<.01 ? 0 : Math.hypot(x+197.716,z-806.974)<.01 ? 2 : -1;
      return side<0 || Math.min(Math.abs(y),Math.abs(y+1.5))>.01 ? -1 : side+Number(y<-.5);
    });
    if (keys.includes(-1)) keep.push(...tri);
    else keys.forEach((k,j) => ends.set(k,tri[j]));
  }
  if (ends.size!==4 || keep.length!==index.count-6) return;
  const stations = [[-396.25,0],[-391.19,0],[-391.19,-.21],[-382.37,-.21],[-382.37,0],
    [-213.71,0],[-213.71,-.21],[-202.01,-.21],[-202.01,0],[-197.716,0]];
  const first = p.count;
  const additions: EdgePoint[] = [];
  for (const [x,top] of stations) {
    const t = (x-p.getX(ends.get(0)!))/(p.getX(ends.get(2)!)-p.getX(ends.get(0)!));
    additions.push([ends.get(0)!,ends.get(2)!,t,top],[ends.get(1)!,ends.get(3)!,t]);
  }
  extendEdges(g,additions);
  for (let j=1;j<stations.length;j++) {
    if (stations[j][0]===stations[j-1][0]) continue;
    const a = first+2*j;
    keep.push(a,a-2,a-1,a,a-1,a+1);
  }
  g.setIndex(keep);
}

type EdgePoint = [number,number,number,number?];
function extendEdges(g: T.BufferGeometry, additions: EdgePoint[]) {
  const first = g.getAttribute('position').count;
  for (const [name,attr] of Object.entries(g.attributes)) {
    const n = attr.itemSize;
    const next = new T.BufferAttribute(new (attr.array.constructor as typeof Float32Array)((first+additions.length)*n),n,attr.normalized);
    for (let j=0;j<first;j++) for (let c=0;c<n;c++) next.setComponent(j,c,attr.getComponent(j,c));
    additions.forEach(([a,b,t,y],j) => {
      for (let c=0;c<n;c++) next.setComponent(first+j,c,T.MathUtils.lerp(attr.getComponent(a,c),attr.getComponent(b,c),t));
      if (name==='position' && y!==undefined) next.setY(first+j,y);
    });
    g.setAttribute(name,next);
  }
}

// The six 3 m spokes stop at radius 17 m. Intersect each side of the
// paving with the actual polygon at radius 16 m, keeping the lawn between.
function joinPlaza(g:T.BufferGeometry) {
  const p=g.getAttribute('position'), index=g.getIndex();
  if (!index) return;
  const additions:EdgePoint[]=[], faces=Array.from(index.array);
  for (const angle of [-90,-30,30,90,150,210]) {
    const a=T.MathUtils.degToRad(angle), dx=Math.cos(a), dz=Math.sin(a);
    const tangent=(i:number) => (p.getZ(i)-365)*dx-(p.getX(i)-42)*dz;
    const radial=(i:number) => (p.getX(i)-42)*dx+(p.getZ(i)-365)*dz;
    const rim:number[]=[], ends:number[]=[];
    for (let i=0;i<p.count;i++) {
      if (Math.abs(p.getY(i)-1.23)>.1 || radial(i)<15.3) continue;
      if (Math.abs(Math.hypot(radial(i),tangent(i))-16)<.01 && Math.abs(tangent(i))<4.9) rim.push(i);
      if (Math.abs(radial(i)-17)<.01 && Math.abs(Math.abs(tangent(i))-1.5)<.01) ends.push(i);
    }
    rim.sort((i,j)=>tangent(i)-tangent(j));
    ends.sort((i,j)=>tangent(i)-tangent(j));
    if (ends.length!==2 || !rim.length || tangent(rim[0])>=-1.5 || tangent(rim[rim.length-1])<=1.5) continue;
    const project=(end:number) => {
      const k=rim.findIndex(i=>tangent(i)>tangent(end)), u=rim[k-1], v=rim[k];
      const t=(tangent(end)-tangent(u))/(tangent(v)-tangent(u));
      return p.count+additions.push([u,v,t])-1;
    };
    const inner=[project(ends[0]), ...rim.filter(i=>Math.abs(tangent(i))<1.5), project(ends[1])];
    for (let j=1;j<inner.length;j++) faces.push(ends[0],inner[j-1],inner[j]);
    faces.push(ends[0],inner[inner.length-1],ends[1]);
  }
  if (additions.length) {
    extendEdges(g,additions);
    g.setIndex(faces);
  }
}

export function fitBoardwalk(root:T.Object3D) {
  root.traverse(o => {
    if (!(o instanceof T.Mesh)) return;
    fitLandings(o);
    if (o.name==='Z27_A_roads_3' && o.material.name==='z27_pave') joinPlaza(o.geometry);
    if (o.name==='Z27_A_ground_6' && o.material.name==='z27_deck') closeJoints(o.geometry);
    if (o.name==='Z27_B_ground_1' && o.material.name==='z27_granite') fitQuay(o.geometry);
  });
  trimLawns(root);
}

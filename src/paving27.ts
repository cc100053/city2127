import * as T from 'three';

// Signed distances in the horizontal plane. A positive value is inside.
type Plane = (x:number, z:number) => number;
type Vertex = { x:number; y:number; z:number; weights:number[] };
type Polygon = Vertex[];

function clip(face:Polygon, distance:Plane) {
  const inside:Polygon=[], outside:Polygon=[];
  let a=face[face.length-1], da=distance(a.x,a.z);
  for (const b of face) {
    const db=distance(b.x,b.z);
    if (da*db<0) {
      const t=da/(da-db), blend=(u:number,v:number)=>u+t*(v-u);
      const cut={x:blend(a.x,b.x),y:blend(a.y,b.y),z:blend(a.z,b.z),
        weights:a.weights.map((w,i)=>blend(w,b.weights[i]))};
      inside.push(cut);
      outside.push(cut);
    }
    if (db>=0) inside.push(b);
    if (db<=0) outside.push(b);
    a=b; da=db;
  }
  return [inside,outside];
}

// Split only the triangles touched by a repair. Interpolate every GLB
// attribute from the original face, including the baked vertex colours.
function reshape(g:T.BufferGeometry, edit:(tri:Polygon)=>Polygon[]|undefined) {
  const index=g.getIndex(), p=g.getAttribute('position');
  if (!index) return;
  const faces:number[]=[], extra:{v:Vertex; ids:number[]}[]=[];
  for (let i=0;i<index.count;i+=3) {
    const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    const tri=ids.map(j=>({x:p.getX(j),y:p.getY(j),z:p.getZ(j),weights:ids.map(k=>Number(j===k))}));
    const parts=edit(tri);
    if (!parts) { faces.push(...ids); continue; }
    for (const part of parts) {
      if (part.length<3) continue;
      const first=p.count+extra.length;
      for (const v of part) extra.push({v,ids});
      for (let k=2;k<part.length;k++) faces.push(first,first+k-1,first+k);
    }
  }
  if (faces.length===index.count && !extra.length) return;
  for (const [name,attr] of Object.entries(g.attributes)) {
    const n=attr.itemSize, array=new (attr.array.constructor as typeof Float32Array)((p.count+extra.length)*n);
    array.set(attr.array);
    const next=new T.BufferAttribute(array,n,attr.normalized);
    extra.forEach(({v,ids},j)=>{
      if (name==='position') next.setXYZ(p.count+j,v.x,v.y,v.z);
      else for (let k=0;k<n;k++) next.setComponent(p.count+j,k,
        ids.reduce((sum,id,i)=>sum+v.weights[i]*attr.getComponent(id,k),0));
    });
    g.setAttribute(name,next);
  }
  g.setIndex(faces);
}

// Each plane rises from zero at the outside of the approach to one
// at the landing. Split on the break lines so the kerb stays continuous.
function grade(g:T.BufferGeometry, planes:Plane[], low:number, high:number, target:number) {
  reshape(g,tri=>{
    if (tri.some(v=>v.y<low || v.y>high) || planes.some(f=>tri.every(v=>f(v.x,v.z)<=0))) return;
    let inner=tri;
    const parts:Polygon[]=[];
    for (const f of planes) {
      const [inside,outside]=clip(inner,f);
      if (inside.length<3) return;
      if (outside.length>=3) parts.push(outside);
      inner=inside;
    }
    const limits=[...planes,()=>1];
    for (const f of limits) {
      let patch=inner;
      for (const h of limits) {
        if (h===f) continue;
        patch=clip(patch,(x,z)=>h(x,z)-f(x,z))[0];
        if (patch.length<3) break;
      }
      if (patch.length>=3) parts.push(patch.map(v=>({...v,y:T.MathUtils.lerp(v.y,target,f(v.x,v.z))})));
    }
    return parts;
  });
}

export const stripes = [-35.5,-48,-60.1];
const nearLip = [3,3.29,3.76];
export function crossingHeight(i:number,v:number) {
  return .25-.146*T.MathUtils.clamp(Math.min((v-2.14)/(nearLip[i]-2.14),(18.7-v)/1.12),0,1);
}

// Two raised forecourt strips and the diagonal edge of the south landing.
// Keep the lower slab a few millimetres below the original upper paving.
const east:Plane[][]=[
  [(x,z)=>(z+.668*(x-140.85)-10.25)/3.3,(x,z)=>(23.2-z-.668*(x-140.85))/3.3],
  [(x,z)=>(z+.668*(x-140.85)-45.5)/3.1,(_,z)=>(53-z)/3.2],
];
const south:Plane[]=[(x,z)=>(x+.458*(z-149.5)-38.3)/3.5,(x)=> (47-x)/3];
export function landingHeight(x:number,z:number,y:number) {
  // The return beside DiverCity climbs diagonally across both lanes.
  if (x>150 && x<158 && z>175 && z<182) {
    const rise=T.MathUtils.clamp((153.58-x+.69*(z-179))/1.35+.5,0,1);
    const weight=1-T.MathUtils.smoothstep(Math.abs(x-154),1.25,3.5);
    return T.MathUtils.lerp(y,.119+.244*rise,weight);
  }
  if (x>141 && x<148.35 && z>6 && z<53.5) {
    const t=Math.max(...east.map(ps=>Math.min(1,...ps.map(f=>f(x,z)))));
    return T.MathUtils.lerp(-.368+.224*Math.max(0,t),y,T.MathUtils.smoothstep(z,51.5,53.5));
  }
  if (x>34 && x<47 && z>149.5 && z<156.4) {
    const a=x+.458*(z-149.5);
    return T.MathUtils.lerp(-.263,.015+.0034*(z-149.5),T.MathUtils.clamp((a-38.3)/3.5,0,1));
  }
  return y;
}

export function fitLandings(o:T.Mesh) {
  if (o.name==='Z27_A_plaza7_2' || o.name==='Z27_A_plaza7_3') {
    for (const strip of east) grade(o.geometry,[...strip,x=>(x-139.5)/1.6,x=>(148.35-x)/.9],-.37,-.3,-.144);
    grade(o.geometry,[...south,(_,z)=>(z-149.5)/1.1,(_,z)=>(156.4-z)/1.1],-.31,-.07,.012);
  }
  if (o.name==='Z27_A_teleport_stone' || o.name==='Z27_A_teleport_paving') {
    const a=33.5*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    const u:Plane=(x,z)=>c*(x-472.3)-s*(z+54.9);
    const v:Plane=(x,z)=>-s*(x-472.3)-c*(z+54.9);
    stripes.forEach((centre,i)=>{
      grade(o.geometry,[(x,z)=>u(x,z)-centre+2.35,(x,z)=>centre+2.35-u(x,z),
        (x,z)=>(v(x,z)-2.14)/(nearLip[i]-2.14),(x,z)=>(18.7-v(x,z))/1.12],.099,.251,.104);
    });
  }
}

import * as T from 'three';
const frontage=new T.CatmullRomCurve3([[-418,-52],[-400,-41],[-388,-24],[-370,-5],
  [-348,9],[-330,15],[-312,17],[-299,24],[-262,49]].map(([x,y])=>new T.Vector3(x,.36,-y)));
export function edge(t:number,k:number){
  const d=frontage.getTangentAt(t);
  return frontage.getPointAt(t).addScaledVector(new T.Vector3(d.z,0,-d.x),k);
}

// The renderer and the offline map use the same strip, including its end caps.
export const HOTEL_WIDTH=7.4;
export function hotelStrip(offset=0,width=HOTEL_WIDTH,height=0){
  const verts:number[]=[],indices:number[]=[];
  for(let i=0;i<=100;i++){
    for(const sign of [-1,1]){
      const p=edge(i/100,offset+sign*width/2);
      verts.push(p.x,p.y+height,p.z);
    }
    const j=i*2;
    if(i)indices.push(j-2,j,j-1,j,j+1,j-1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals();
  return g;
}

// The last points turn on a 45 m radius and run along the two-lane street's own centre line, so the ramp joins it
// lengthways. The asphalt stands DECK_TOP over this line and dips under the street at the very end.
export const landing=[[-720,56,-760],[-610,49,-678],[-400,39,-645],[-85,29,-603],
  [240,21,-545],[460,12,-496],[564,6,-462],[621.7,2.9,-446.6],[644.1,1.7,-435.9],[654.4,.75,-419.4],
  [656.8,.05,-394],[644.7,-.23,-375.5],[631.3,-.28,-361.2],[614.8,-.25,-350.2],[598.3,-.34,-339.2]].map(([x,y,z])=>new T.Vector3(x,y,z));
export const DECK_TOP=.14;
/** Deck width `left` metres before the end: four lanes narrow to the street's two. */
export const landingWidth=(left:number)=>T.MathUtils.lerp(6.6,20,T.MathUtils.smoothstep(left,45,150));
const approach=new T.CatmullRomCurve3(landing);
approach.arcLengthDivisions=1600;
const approachLength=approach.getLength();
export {approach as landingCurve};
/** The bridge traffic's circuit, in metres along the landing: both U-turns lie on the full 20 m deck, clear of either taper.
 *  6.4 m is the widest turn that keeps a 10.5 m bus's outer corners inside the parapets. */
export const BRIDGE_LOOP={from:180,to:approachLength-260,radius:6.4};
/** Openings in the median where the U-turns cross it. */
export const medianGaps=[[BRIDGE_LOOP.from-14,BRIDGE_LOOP.from+1],[BRIDGE_LOOP.to-1,BRIDGE_LOOP.to+14]];
const samples=approach.getSpacedPoints(800).map((p,i)=>({p,left:approachLength*(1-i/800)}));
const bridge=samples.filter(s=>s.p.y<17).map(s=>s.p), ramp=samples.filter(s=>s.left<90);
/** Height of the ramp's asphalt over (x, z), or -Infinity away from it: street cars crossing the merge ride on it. */
export function landingTop(x:number,z:number){
  let best=Infinity,top=-Infinity;
  for(const {p,left} of ramp){
    const d=Math.hypot(p.x-x,p.z-z);
    if(d<best){best=d;top=d<=landingWidth(left)/2?p.y+DECK_TOP:-Infinity;}
  }
  return top;
}
const bend=frontage.getSpacedPoints(100);
export function onRoad(p:T.Vector3){
  const pts=p.x<0?bend:bridge,r=p.x<0?6.3:13;
  return pts.some(v=>Math.abs(p.x-v.x)<r&&(p.x-v.x)**2+(p.z-v.z)**2<r*r);
}


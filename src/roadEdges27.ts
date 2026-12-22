import * as T from 'three';
// End on the existing asphalt before the east zebra crossing. The hotel road and
// its wheel paths share this profile, including the drop to the street at either end.
const frontage=new T.CatmullRomCurve3([[-417.68,52.52],[-400,41],[-388,24],[-370,5],
  [-348,-9],[-330,-15],[-312,-17],[-299,-24],[-274,-41.6]].map(([x,z])=>new T.Vector3(x,0,z)));
const flare=(t:number)=>T.MathUtils.smoothstep(Math.min(t,1-t),0,.115);
export const HOTEL_WIDTH=7.4;
const half=(t:number)=>T.MathUtils.lerp(2.2,HOTEL_WIDTH/2,flare(t));
export function edge(t:number,k:number){
  const d=frontage.getTangentAt(t),p=frontage.getPointAt(t);
  p.y=T.MathUtils.lerp(t<.5?-.035:.04,.36,flare(t));
  return p.addScaledVector(new T.Vector3(d.z,0,-d.x),k);
}

function ribbon(section:(t:number)=>[number,number,number,number],first=0,last=100){
  const verts:number[]=[],indices:number[]=[];
  for(let i=first;i<=last;i++){
    const t=i/100,[left,right,lo,hi]=section(t);
    const a=edge(t,left),b=edge(t,right);
    verts.push(a.x,a.y+lo,a.z,b.x,b.y+hi,b.z);
    const j=(i-first)*2;
    if(j)indices.push(j-2,j,j-1,j,j+1,j-1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals();
  return g;
}
export function hotelStrip(){
  return ribbon(t=>[-half(t),half(t),0,0]);
}
export function hotelPaint(side:number){
  // The adjoining 4.4 m streets have edge lines only.
  return ribbon(t=>{
    const offset=side*(half(t)-.2);
    return [offset-.065,offset+.065,.016,.016];
  },side?1:12,side?99:88);
}
// A continuous raised walk on the lawn side. Return the outer edge down to
// the existing grass and carry the opposite shoulder into the hotel forecourt.
export const hotelWalk=()=>ribbon(t=>[half(t),half(t)+2.6,.13,.13]);
export function hotelKerbs(){
  return [ribbon(t=>[half(t),half(t),0,.13]),
    ribbon(t=>[half(t)+2.6,half(t)+2.6,.13,-.75]),
    ribbon(t=>[-half(t),-half(t),0,-.75])];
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
  const pts=p.x<0?bend:bridge,r=p.x<0?6.8:13;
  return pts.some(v=>Math.abs(p.x-v.x)<r&&(p.x-v.x)**2+(p.z-v.z)**2<r*r);
}


// The side street's verge in core and its three kerbs in detail extend into
// the east T junction. Pull them back to the edges of the existing road.
// Work in the street frame, s along the hotel road and k towards the lawn.
export function clearHotelJunction(root:T.Object3D){
  root.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    const lawn=o.name.startsWith('Z27_A_roads') && o.material.name==='z27_lawn';
    const kerb=/^D27_(granite|concrete)/.test(o.name);
    if(!lawn&&!kerb)return;
    const g=o.geometry,p=g.getAttribute('position');
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)+262,z=p.getZ(i)+49;
      if(Math.abs(x)>10||Math.abs(z)>10)continue;
      const s=.83*x-.56*z,k=-.56*x-.83*z;
      if(lawn && Math.abs(s+2.77)<.04 && Math.abs(k-.53)<.04){
        p.setXYZ(i,x-262-.56*2.46,p.getY(i)-.017,z-49-.83*2.46);
      }
      if(!kerb||k<.45||k>3.1)continue;
      if((Math.abs(s+5.2)<.24||Math.abs(s+.4)<.3)&&k<.6){
        p.setXYZ(i,x-262+.56*2.55,p.getY(i)+.022,z-49+.83*2.55);
      }
    }
    // Remove the short cross-kerb and drain across the through lane.
    if(kerb){
      const index=g.getIndex(), keep:number[]=[];
      for(let i=0;i<index.count;i+=3){
        const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
        if([a,b,c].every(j=>{
          const x=p.getX(j)+262,z=p.getZ(j)+49,k=-.56*x-.83*z;
          return Math.abs(.83*x-.56*z+2.85)<.26 && k>.45 && k<3.1;
        }))continue;
        keep.push(a,b,c);
      }
      if(keep.length<index.count)g.setIndex(keep);
    }
  });
}

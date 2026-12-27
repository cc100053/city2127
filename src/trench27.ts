// 2027 motorway, in the same station / lateral frame as the sea cut in bayWater.
// The delivered road is sampled every 8 m. The two 6% grades meet flat asphalt at -0.28 m.
import * as T from 'three';

const east = 349.101, west = -290.886, flat = -.28;
const station = (x:number,z:number) => (x-43.5)*.8084 + (88.3-z)*.5886;
const lateral = (x:number,z:number) => (43.5-x)*.5886 + (88.3-z)*.8084;
const height = (d:number, end:number) => end - .06*d + (flat-end)*Math.max(0,1-d/24);

/** Keep wheels on the corrected grade. The upper roads continue over the trench. */
export function approachHeight(x:number,y:number,z:number){
  const s=station(x,z),d=s>0?east-s:s-west,end=s>0?-.397944:-.527716;
  if(d<-.002 || d>24 || Math.abs(lateral(x,z))>59 || Math.abs(y-(end-.06*d))>.28)return y;
  return height(d,end);
}

/** Match the last three sections of each ramp to the road, bringing the wall foot and stripes with it.
 * The detail GLB continues past the join. Keep its buried markings below the street. */
export function fitTrench(root:T.Object3D) {
  root.traverse(o=>{
    if (!(o instanceof T.Mesh)) return;
    const material=o.material.name;
    if(o.name.startsWith('Z27_A_roads') && material==='z27_paint'){
      // The first east hatch extends through the second median into the grass.
      // Shorten its two free corners along the stripe to end under the nose.
      const p=o.geometry.getAttribute('position'), k=.8084**2+.5886**2;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i);
        if(Math.abs(station(x,z)-(east-2.4))<.3 && Math.abs(lateral(x,z)+25.77)<.05){
          p.setXYZ(i,x+(.8084*2.8+.5886*3.35)/k,p.getY(i),z+(.8084*3.35-.5886*2.8)/k);
        }
      }
      return;
    }
    if (!/^(Z27_A_underpass|D27_underpass)/.test(o.name)) return;
    const road=material==='z27_road', paint=material==='z27_mark_white';
    if(!road && !paint && material!=='z27_stone' && material!=='z27_granite')return;
    const g=o.geometry, p=g.getAttribute('position'), color=g.getAttribute('color');
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i),s=station(x,z);
      const d=s>0?east-s:s-west, end=s>0?-.397944:-.527716;
      if(d>32 || d<-.002 || Math.abs(lateral(x,z))>59)continue;
      const deck=height(d,end);
      if(road){
        p.setY(i,deck);
        // Match the adjacent z27_road vertex tint under the shared texture.
        const blend=1-T.MathUtils.smoothstep(d,0,32);
        color.setXYZ(i,T.MathUtils.lerp(color.getX(i),7349/65535,blend),
          T.MathUtils.lerp(color.getY(i),8064/65535,blend),T.MathUtils.lerp(color.getZ(i),8818/65535,blend));
      }else if(paint){
        if(Math.abs(y-(end-.06*d))<.22)p.setY(i,deck+.025);
      }else if(Math.abs(y-(end-.06*d))<.005){
        p.setY(i,deck);
      }else if(y>0){
        // Bring the concrete coping down to kerb height at the hatch instead of a square wall end.
        p.setY(i,T.MathUtils.lerp(-.1,y,T.MathUtils.smoothstep(d,0,16)));
      }
    }
    if(road)g.computeVertexNormals();
    g.computeBoundingSphere();
  });
}

/** Painted merge noses carry the four western street dividers onto the descending carriageway. */
export function westHatching(){
  const pos:number[]=[], idx:number[]=[];
  const vertex=(d:number,t:number)=>{
    const s=west+d, k=.8084**2+.5886**2;
    pos.push(43.5+(.8084*s-.5886*t)/k,height(d,-.527716)+.032,88.3-(.5886*s+.8084*t)/k);
  };
  // Join each chevron to the inner edges of both stripes. Shared vertices
  // avoid coplanar paint overlaps. Close the taper with a single triangle.
  for(const [centre,width,drift] of [[-47.85,3.2,1.2],[3.9,2.7,1.2],[12.85,2.3,1.3],[23.5,2.2,1.5]]){
    const mid=(d:number)=>centre+drift*d/24;
    const row=(d:number)=>{
      const j=pos.length/3, r=width/2*(1-d/24);
      for(const offset of [-r,.15-r,r-.15,r])vertex(d,mid(d)+offset);
      return j;
    };
    let prev=row(0);
    const extend=(d:number)=>{
      const j=row(d);
      for(const i of [0,2])idx.push(prev+i,j+i,j+i+1,prev+i,j+i+1,prev+i+1);
      prev=j;
      return j;
    };
    for(let d=1;d<=16;d+=3){
      const a=extend(d),b=extend(d+.2),c=pos.length/3;
      vertex(d+1,mid(d+1));vertex(d+1.2,mid(d+1.2));
      idx.push(a+1,b+1,c+1,a+1,c+1,c,c,c+1,b+2,c,b+2,a+2);
    }
    const last=extend(20),tip=pos.length/3;
    vertex(24,mid(24));
    for(let i=0;i<3;i++)idx.push(last+i,tip,last+i+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const paint=new T.Mesh(g,new T.MeshStandardMaterial({color:0xe7e4d8,roughness:.9,side:T.DoubleSide}));
  paint.name='z27-west-hatching';paint.receiveShadow=true;
  return paint;
}

// Return the open pairs of wall tops around each grass median. The rounded noses
// finish in the striped exclusion zones, clear of the through lanes.
export function medianReturns(){
  const positions:number[]=[],indices:number[]=[];
  for(const [s,left,right] of [
    [west,-33.26,-26.06],[west,-12.88,-8.35],
    [east,-46.45,-40.11],[east,-31.73,-24.33],[east,-11.37,-5.55],
    [east,8.74,15.07],[east,22.66,28.8],
  ]){
    const mid=(left+right)/2,r=(right-left)/2;
    const vertex=(station:number,t:number,y:number)=>{
      const k=.8084**2+.5886**2;
      positions.push(43.5+(.8084*station-.5886*t)/k,y,88.3-(.5886*station+.8084*t)/k);
    };
    const centre=positions.length/3;
    vertex(s,mid,-.1);
    for(let i=0;i<=16;i++){
      const a=i*Math.PI/16, j=positions.length/3;
      for(const [radius,y] of [[r,-.42],[r,-.1],[r-.4,-.1]]){
        vertex(s+Math.sign(s)*Math.sin(a)*radius*.65,mid-Math.cos(a)*radius,y);
      }
      if(i){
        for(let k=j;k<j+2;k++)indices.push(k-3,k,k+1,k-3,k+1,k-2);
        indices.push(j-1,j+2,centre);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
  const wall=new T.Mesh(g,new T.MeshStandardMaterial({color:0xb8b2a3,roughness:.9,side:T.DoubleSide}));
  wall.name='z27-median-returns';wall.receiveShadow=true;
  return wall;
}

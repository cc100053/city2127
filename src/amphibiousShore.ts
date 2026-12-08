import * as T from 'three';
import { arc, bake, box, leaf, stone, trail, trim } from './cityRig.ts';
import { extrudeShore } from './shoreBank.ts';
import { shoreRoomBays } from './waterRooms.ts';
import { eastShore, inFusionYard, inQ01Quay, northShore } from './layout.ts';

// Warm-lit waterfront rooms: occupied glass that reads at 16:00 as well as at night.
const lantern=new T.MeshStandardMaterial({color:'#e8d2ac',emissive:'#ffc684',emissiveIntensity:.45,roughness:.2,metalness:.1});
/** The stepped section [m seaward of the shore line, y], swept along the whole shore in one piece (rex 2026-12-08: straight boxes per segment
 * left wedge gaps and crossing spikes at every bend). r8: below the two stone terraces a marsh shelf, a white weir, then a lower reed shelf
 * just above the tide, framed by a second weir; the lit blue rim joins the 2127 light-trail network. */
const SECTION:[T.Material,[number,number][]][]=[
  [stone,[[.4,-1.2],[.4,-.05],[5,-.05],[5,-.45],[9,-.45],[9,-1.3]]],
  [trail,[[4.85,-.1],[4.85,.11],[5.25,.11],[5.25,-.46]]],
  [leaf,[[9,-.6],[12.2,-.6]]],[trim,[[12.175,-.8],[12.175,-.5],[12.525,-.5],[12.525,-.9]]],
  [leaf,[[12.5,-.74],[16.15,-.74]]],[trim,[[16.15,-.9],[16.15,-.65],[16.45,-.65],[16.45,-1.5]]],
];
/** Continuous stepped edge seaward of the shore line: descending terraces into a tidal marsh, a lit rim, pavilions and planted islets. */
export function tidalEdge() {
  const root=new T.Group();root.name='tidal-edge';
  const sourceGeometry=new Set<T.BufferGeometry>(),landings=shoreRoomBays();
  for(const [material,profile] of SECTION)root.add(new T.Mesh(extrudeShore(profile),material));
  // Pavilions and islets keep their places: a 12 m rhythm counted from northShore[0] (src/waterRooms.ts and the tests share it). The east
  // shore has its own count and is furnished only beside the Q08 circle, where cameras see it.
  for(const line of [northShore,eastShore.filter(([x,z])=>z<-60&&x>640)]){
  let chunk=0;
  for(let i=0;i<line.length-1;i++){
    const [ax,az]=line[i],[bx,bz]=line[i+1],length=Math.hypot(bx-ax,bz-az),n=Math.ceil(length/12);
    for(let k=0;k<n;k++,chunk++){
      const t=(k+.5)/n,x=ax+(bx-ax)*t,z=az+(bz-az)*t;
      // Local +Z runs along the shore, local -X faces the sea.
      const g=new T.Group();g.position.set(x,0,z);g.rotation.y=Math.atan2(bx-ax,bz-az);root.add(g);
      // No pavilion or islet stands up through the Q01 quay (surroundings-27), the Q02-C yard or a water room's landing.
      const yaw=g.rotation.y,onQuay=(out:number)=>inQ01Quay(x-out*Math.cos(yaw),z+out*Math.sin(yaw),5);
      if(chunk%4===1&&!onQuay(5)&&!inFusionYard(x-5*Math.cos(yaw),z+5*Math.sin(yaw),7)&&landings.every(b=>Math.hypot(b.sx-x,b.sz-z)>7)){
        // Pavilion straddling both terraces: warm room, planted roof slab.
        box(g,[6,3.2,8.4],[-5,1.3,0],lantern,.1);
        box(g,[7.6,.35,10.4],[-5,3.08,0],trim,.1);
        box(g,[6.4,.3,9.2],[-5,3.4,0],leaf,.1);
      }
      if(chunk%7===3&&!onQuay(24)){
        // Planted islet riding off the marsh edge.
        box(g,[9,1.2,16],[-24,-.6,0],stone,.2);
        box(g,[7.6,.5,14.6],[-24,.2,0],leaf,.2);
        for(let j=0;j<4;j++)sourceGeometry.add(arc(g,0,1.4+(j%2)*.5,2+(j%3)*.9,[-24+(j%2?1.6:-1.6),.45,-5+j*3.3],leaf).geometry);
      }
    }
  }
  }
  const merged=bake(root);sourceGeometry.forEach(geometry=>geometry.dispose());root.clear();
  for(const mesh of merged){mesh.name='tidal-edge';if(mesh.material===trail)mesh.castShadow=false;}
  root.add(...merged);return root;
}

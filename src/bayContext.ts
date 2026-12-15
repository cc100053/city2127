import {DECK_TOP,landing,landingWidth,medianGaps} from './roadEdges27.ts';
import * as T from 'three';
import { bake, paint } from './cityRig.ts';
import { ariakeLink, bayShores, DISTRICT, gateBridge, rainbowBridge } from './layout.ts';

const ground = paint('#737f78', 1), bridgeWhite = paint('#cfd3d2', .55, .15), gateSteel = paint('#aab5b9', .45, .35);
const asphalt=paint('#404957',.92), edging=paint('#80919d',.68), stripe=paint('#dedcd0',.8);
for(const m of [asphalt,edging,stripe]){recedeBeyondDistrict(m,.32);curveBeyondPlate(m);}
const skyline = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .9 });
// Far shores recede harder than the Odaiba backdrop: silhouettes in the bay haze, never competing with the district.
for (const material of [ground, bridgeWhite, gateSteel, skyline]) { recedeBeyondDistrict(material, .82); curveBeyondPlate(material); }
// WP4 (rex 2026-12-12): the far shores' blocks light up at night, a third of their ~4 × 3.5 m bays lit warm or cool (bridgeLights).
{
  const compile = skyline.onBeforeCompile.bind(skyline), key = skyline.customProgramCacheKey.bind(skyline);
  skyline.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    shader.uniforms.bridgeNight = bridgeLights;
    const decl = 'varying vec3 vShoreP;uniform float bridgeNight;\n';
    shader.vertexShader = decl + shader.vertexShader.replace(/void\s+main\s*\(\s*\)\s*\{/, m => `${m}\n{vec4 w=vec4(position,1.);
      #ifdef USE_INSTANCING
      w=instanceMatrix*w;
      #endif
      vShoreP=(modelMatrix*w).xyz;}`);
    shader.fragmentShader = decl + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {vec2 cell=floor(vec2((vShoreP.x+vShoreP.z)/4.,vShoreP.y/3.5));float a=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
      vec2 f=fract(vec2((vShoreP.x+vShoreP.z)/4.,vShoreP.y/3.5));float pane=step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.8)*step(2.,vShoreP.y);
      totalEmissiveRadiance+=bridgeNight*pane*step(.66,a)*mix(vec3(1.,.78,.5),vec3(.75,.85,1.),step(.9,a))*.9;}`);
  };
  skyline.customProgramCacheKey = () => key() + '|shore-windows';
}
// Ariake in 2127: a wooded park archipelago rather than a grey plain; bay lagoons cut through it so the shore beside the district reads as open water
// with planted islands (target), grove mottling and pale walks from world-space noise (reuses recede's varying). Lagoons [x, z, radius] in metres.
const lagoons: readonly (readonly [number, number, number])[] = [
  [870, -260, 230], [1190, -60, 200], [880, 540, 170], [1320, 430, 190], [1660, 140, 220], [1930, -260, 250], [1520, -520, 210], [2120, 560, 220],
];
// The slab's own straight sides and square corners never show (rex 2026-12-08: no land cut off at the sea): its coast winds 25–115 m inside
// them, round corners of 260 m. Metres inland, the same sum in the shader below and here for the blocks.
const ariake = bayShores.find(s => s.name === 'Ariake')!, ROUND = 260;
const ariakeMid = [(ariake.x[0] + ariake.x[1]) / 2, (ariake.z[0] + ariake.z[1]) / 2], ariakeHalf = [(ariake.x[1] - ariake.x[0]) / 2 - ROUND, (ariake.z[1] - ariake.z[0]) / 2 - ROUND];
export function ariakeCoast(x: number, z: number) {
  const qx = Math.abs(x - ariakeMid[0]) - ariakeHalf[0], qz = Math.abs(z - ariakeMid[1]) - ariakeHalf[1];
  return ROUND - Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - Math.min(Math.max(qx, qz), 0) - 70 - 30 * Math.sin((x + z) * .011) - 15 * Math.sin((x + z) * .027 + 1);
}
/** Plan distance (m) from (x, z) to the Ariake viaduct: no block stands against its deck. */
const toLink = (x: number, z: number) => Math.min(...ariakeLink.slice(1).map(([bx, , bz], i) => { const [ax, , az] = ariakeLink[i], dx = bx - ax, dz = bz - az, u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * u, z - az - dz * u); }));
const inLagoon = (x: number, z: number, margin: number) => toLink(x, z) < margin || ariakeCoast(x, z) < margin || lagoons.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + margin);
const parkland = paint('#5f7d4c', 1);
recedeBeyondDistrict(parkland, .4);
{
  const compile = parkland.onBeforeCompile.bind(parkland);
  parkland.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      float groveHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float groveNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(groveHash(i),groveHash(i+vec2(1,0)),f.x),mix(groveHash(i+vec2(0,1)),groveHash(i+1.),f.x),f.y);}
      float lagoonDist(vec2 p){float d=1e5;${lagoons.map(([x, z, r]) => `d=min(d,length(p-vec2(${x.toFixed(1)},${z.toFixed(1)}))-${r.toFixed(1)});`).join('')}
        vec2 q=abs(p-vec2(${ariakeMid.map(n => n.toFixed(1))}))-vec2(${ariakeHalf.map(n => n.toFixed(1))});
        d=min(d,${ROUND.toFixed(1)}-length(max(q,0.))-min(max(q.x,q.y),0.)-70.-30.*sin((p.x+p.y)*.011)-15.*sin((p.x+p.y)*.027+1.));
        return d+(groveNoise(p/60.)-.5)*40.;}`)
      // Lagoons open onto the sea plane below; a pale promenade rims each island.
      .replace('#include <clipping_planes_fragment>', 'float lagoon=lagoonDist(districtXz);\nif(lagoon<0.) discard;\n#include <clipping_planes_fragment>')
      .replace('#include <color_fragment>', `#include <color_fragment>
      float grove=groveNoise(districtXz/70.)*.6+groveNoise(districtXz/17.)*.4;
      diffuseColor.rgb*=mix(vec3(.5,.66,.48),vec3(1.05,1.02,.9),smoothstep(.38,.62,grove));
      float walk=1.-smoothstep(.03,.07,abs(sin(districtXz.x*.011+sin(districtXz.y*.009)*2.)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.82,.74),max(walk*.8,1.-smoothstep(4.,10.,lagoon)));`);
  };
  const key = parkland.customProgramCacheKey.bind(parkland);
  parkland.customProgramCacheKey = () => key() + '|ariake-park-coast';
  curveBeyondPlate(parkland);
}
const unitBox = new T.BoxGeometry(1, 1, 1), slabBox = new T.BoxGeometry(1, 1, 1, 24, 1, 24);

/** WP4 (rex 2026-12-12): the Rainbow Bridge's night lights, 0 by day and 1 at night (main.ts sets it from the clock). */
export const bridgeLights = { value: 0 };
/** An additive light drawn only at night: `map` repeats `repeat` times along u (a lamp string) or once (a tower's uplight). */
function nightLight(map: T.Texture, color: T.ColorRepresentation, repeat = 1) {
  const texture = map.clone(); texture.repeat.set(repeat, 1); texture.wrapS = T.RepeatWrapping; texture.needsUpdate = true;
  const material = new T.MeshBasicMaterial({ color, map: texture, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false });
  material.onBeforeCompile = shader => {
    shader.uniforms.bridgeNight = bridgeLights;
    shader.fragmentShader = 'uniform float bridgeNight;\n' + shader.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor.rgb*=bridgeNight;\n#include <dithering_fragment>');
  };
  material.customProgramCacheKey = () => 'bridge-night';
  curveBeyondPlate(material);
  return material;
}
/** Canvas textures: a soft lamp in the middle of a cell (u), and an uplight bright at the foot (v 0) fading up with a crown band. */
function lampTextures() {
  const canvas = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
    const texture = new T.CanvasTexture(c); texture.colorSpace = T.SRGBColorSpace; return texture;
  };
  const dot = canvas(64, 4, c => { const g = c.createLinearGradient(0, 0, 64, 0); g.addColorStop(.2, '#000'); g.addColorStop(.5, '#fff'); g.addColorStop(.8, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 4); });
  const up = canvas(4, 128, c => { const g = c.createLinearGradient(0, 128, 0, 0); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#555'); g.addColorStop(.86, '#222'); g.addColorStop(.92, '#ddd'); g.addColorStop(1, '#333'); c.fillStyle = g; c.fillRect(0, 0, 4, 128); });
  return { dot, up };
}

/** A box spanning a to b (centre line), `width` across and `depth` tall. */
function beam(parent: T.Object3D, a: T.Vector3, b: T.Vector3, width: number, depth: number, material: T.Material) {
  const mesh = new T.Mesh(unitBox, material);
  mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.lookAt(b); mesh.scale.set(width, depth, a.distanceTo(b));
  parent.add(mesh); return mesh;
}

// Continuous approach centreline, with matching edges on both sides of each curve.
// Every strip is one swept mesh: neighbouring sections share their corners, so a bend has neither wedge gaps nor overlaps.
// `start` is the width of the deck it continues; a `grounded` deck narrows into the street (roadEdges27 landingWidth).
function approachDeck(parent:T.Group,points:T.Vector3[],width:number,depth:number,piers:boolean,start=width,grounded=false){
  const curve=new T.CatmullRomCurve3(points);
  curve.arcLengthDivisions=1600;
  const length=curve.getLength(), cells=Math.ceil(length/9), n=cells*4;
  const rings=Array.from({length:n+1},(_,i)=>{
    const t=i/n,d=curve.getTangentAt(t),left=grounded?length*(1-t):Infinity;
    return {p:curve.getPointAt(t),side:new T.Vector3(-d.z,0,d.x).normalize(),left,
      w:(grounded?landingWidth(left):width)+(start-width)*(1-T.MathUtils.smoothstep(t*length,0,60)),
      // Parapets and median sink away before the ramp reaches the street.
      rise:T.MathUtils.smoothstep(left,72,110)};
  });
  type Ring=typeof rings[number];
  const point=(r:Ring,k:number,y:number)=>r.p.clone().addScaledVector(r.side,k).add(new T.Vector3(0,y,0));
  /** A box section swept from ring `from` to ring `to`: centre k, width w, bottom y0, top y1. */
  const sweep=(from:number,to:number,m:T.Material,section:(r:Ring)=>[k:number,w:number,y0:number,y1:number])=>{
    if(to<=from)return;
    const verts:number[]=[];
    const corners=rings.slice(from,to+1).map(r=>{
      const [k,w,y0,y1]=section(r);
      return [point(r,k-w/2,y1),point(r,k+w/2,y1),point(r,k+w/2,y0),point(r,k-w/2,y0)];
    });
    const tri=(...v:T.Vector3[])=>{for(const p of v)verts.push(p.x,p.y,p.z);};
    for(let i=1;i<corners.length;i++){
      const a=corners[i-1],b=corners[i];
      for(let j=0;j<4;j++){const q=(j+1)%4;tri(a[j],a[q],b[j]);tri(a[q],b[q],b[j]);}
    }
    const a=corners[0],b=corners[corners.length-1];
    tri(a[0],a[2],a[1]);tri(a[0],a[3],a[2]);tri(b[0],b[1],b[2]);tri(b[0],b[2],b[3]);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();
    parent.add(new T.Mesh(g,m));
  };
  // Last ring that still carries parapets.
  let railed=n;
  while(railed>0&&rings[railed].left<72)railed--;
  if(piers){
    sweep(0,n,edging,r=>[0,r.w,-depth,0]);
    for(let i=12;i<n;i+=24){
      const r=rings[i];
      if(r.p.y<=depth+1)continue;
      const top=point(r,0,-depth);
      beam(parent,top.clone().setY(-2),top,4.6,4.6,bridgeWhite);
      beam(parent,point(r,-r.w*.38,-depth-.65),point(r,r.w*.38,-depth-.65),3,1.55,bridgeWhite);
    }
  }
  sweep(0,n,asphalt,r=>[0,r.w-.6,0,DECK_TOP]);
  // The median opens where the 2027 bridge traffic turns back (only on the landing).
  let median=0;
  for(const [from,to] of [...(grounded?medianGaps:[]),[length,length]]){
    sweep(median,Math.min(railed,Math.floor(from/length*n)),edging,r=>[0,.55,.055,T.MathUtils.lerp(.16,.905,r.rise)]);
    median=Math.ceil(to/length*n);
  }
  for(const sign of [-1,1]){
    sweep(0,railed,bridgeWhite,r=>[sign*(r.w/2-.35),.58,-.02,T.MathUtils.lerp(.16,1.38,r.rise)]);
    sweep(0,n,stripe,r=>[sign*(r.w/2-Math.min(1.1,r.w*.08)),.18,.16,.2]);
  }
  // Dashes, 4.5 m in every 9: one line each way while there are four lanes, the street's single line once there are two.
  for(let i=0;i<n;i+=4){
    if(rings[i].left>95)for(const sign of [-1,1])sweep(i,i+2,stripe,r=>[sign*r.w*.25,.19,.16,.2]);
    else if(i>railed)sweep(i,i+2,stripe,()=>[0,.19,.16,.2]);
  }
}
/** Elevated deck along `points` with a pier to the ground every ~60 m. */
function viaduct(parent: T.Object3D, points: readonly (readonly [number, number, number])[], width: number, material: T.Material) {
  const v = points.map(p => new T.Vector3(...p));
  for (let i = 0; i < v.length - 1; i++) {
    beam(parent, v[i], v[i + 1], width, 3, material);
    const n = Math.ceil(v[i].distanceTo(v[i + 1]) / 60);
    for (let j = 1; j <= n; j++) { const p = v[i].clone().lerp(v[i + 1], j / n); beam(parent, new T.Vector3(p.x, 0, p.z), p, 5, 5, material); }
  }
}

// Beyond the district the surveyed ground, roads, guideway and context massing stay as Odaiba's connected backdrop, but lose
// saturation and contrast into the bay haze over DISTRICT.recede metres so detail and attention stay on the hero district.
export function recedeBeyondDistrict(material: T.Material, strength = .35) {
  const compile = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 districtXz;').replace('#include <project_vertex>', '#include <project_vertex>\ndistrictXz=(modelMatrix*vec4(transformed,1.)).xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 districtXz;').replace('#include <fog_fragment>', `#include <fog_fragment>
      vec2 beyond=max(vec2(${DISTRICT.minX.toFixed(1)},${DISTRICT.minZ.toFixed(1)})-districtXz,districtXz-vec2(${DISTRICT.maxX.toFixed(1)},${DISTRICT.maxZ.toFixed(1)}));
      float recede=smoothstep(0.,${DISTRICT.recede.toFixed(1)},length(max(beyond,0.)));
      vec3 muted=mix(mix(vec3(dot(gl_FragColor.rgb,vec3(.299,.587,.114))),gl_FragColor.rgb,.35),fogColor,.45);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,muted,recede*${strength.toFixed(2)});`);
  };
  material.customProgramCacheKey = () => key() + '|district-recede' + strength;
}

// Beyond the surveyed plate (every vertex lies within 1.55 km of the origin) the bay and its far shores fall away on a small
// planet, so the sea ends at a crisp horizon about 4.7° below level from the hero pose, sky shows above it and far skylines sink behind it.
export const EARTH = { plate: 1600, radius: 30000 } as const;
/** Drop world y by the curvature beyond `EARTH.plate`; wrap after any other vertex edit (recede appends after project_vertex). */
export function curveBeyondPlate(material: T.Material) {
  const compile = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
      mvPosition = instanceMatrix * mvPosition;
      #endif
      vec4 curved = modelMatrix * mvPosition;
      float fall = max(length(curved.xz) - ${EARTH.plate.toFixed(1)}, 0.);
      curved.y -= fall * fall / ${(2 * EARTH.radius).toFixed(1)};
      mvPosition = viewMatrix * curved;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  material.customProgramCacheKey = () => key() + '|earth-curve';
}

/** Tokyo Bay beyond the plate: neighbouring shores with block skylines and the bridges that tie Odaiba to them. Silhouettes, no shadows. */
export function bayContext() {
  const root = new T.Group(); root.name = 'bay-context';
  const parts = new T.Group();
  let seed = 2127;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  // Shore slabs plus one instanced batch of blocks on the bay's shared street grid; mostly mid-rise with few towers.
  const blocks = new T.InstancedMesh(unitBox, skyline, bayShores.reduce((n, s) => n + s.count, 0));
  const dummy = new T.Object3D(), color = new T.Color();
  let i = 0;
  for (const shore of bayShores) {
    const [x0, x1] = shore.x, [z0, z1] = shore.z;
    const slab = new T.Mesh(slabBox, shore === ariake ? parkland : ground); slab.position.set((x0 + x1) / 2, -.7, (z0 + z1) / 2); slab.scale.set(x1 - x0, 3, z1 - z0); parts.add(slab);
    for (let k = 0; k < shore.count; k++, i++) {
      const w = 25 + random() * 55, d = 25 + random() * 55, h = shore.h[0] + (shore.h[1] - shore.h[0]) * random() ** 2.4;
      dummy.position.set(x0 + w + random() * (x1 - x0 - 2 * w), h / 2 + .8, z0 + d + random() * (z1 - z0 - 2 * d));
      // Ariake blocks stand on the islands (own retry sequence, so the other shores keep their seeded layout) as darker blue glass.
      const onAriake = shore === ariake;
      for (let t = 1; onAriake && t < 40 && inLagoon(dummy.position.x, dummy.position.z, 70); t++) dummy.position.set(x0 + w + (Math.sin(k * 91.7 + t * 12.9) * .5 + .5) * (x1 - x0 - 2 * w), dummy.position.y, z0 + d + (Math.sin(k * 37.3 + t * 78.2) * .5 + .5) * (z1 - z0 - 2 * d));
      dummy.rotation.set(0, .58, 0); dummy.scale.set(w, h, d); dummy.updateMatrix(); blocks.setMatrixAt(i, dummy.matrix);
      const tone = random();
      blocks.setColorAt(i, onAriake ? color.setHSL(.57, .22, .3 + tone * .12) : color.setHSL(.58, .1, .46 + tone * .12));
    }
  }
  blocks.name = 'bay-skyline';
  // Rainbow Bridge: portal towers, two main cables, deck and the approach viaducts.
  const s = new T.Vector3(rainbowBridge.shibaura[0], rainbowBridge.deck, rainbowBridge.shibaura[1]);
  const d = new T.Vector3(rainbowBridge.daiba[0], rainbowBridge.deck, rainbowBridge.daiba[1]);
  const along = d.clone().sub(s).normalize(), across = new T.Vector3(-along.z, 0, along.x), side = (s.distanceTo(d) - rainbowBridge.mainSpan) / 2;
  const towers = [s.clone().addScaledVector(along, side), d.clone().addScaledVector(along, -side)];
  beam(parts, s, d, 30, 8, bridgeWhite);
  for (const tower of towers) {
    for (const k of [-17, 17]) { const foot = tower.clone().addScaledVector(across, k).setY(0); beam(parts, foot, foot.clone().setY(rainbowBridge.tower), 7, 7, bridgeWhite); }
    for (const y of [rainbowBridge.deck - 6, 95, rainbowBridge.tower - 4]) beam(parts, tower.clone().addScaledVector(across, -17).setY(y), tower.clone().addScaledVector(across, 17).setY(y), 5, 5, bridgeWhite);
  }
  for (const k of [-15, 15]) {
    const [t0, t1] = towers.map(t => t.clone().addScaledVector(across, k).setY(rainbowBridge.tower - 2));
    const mid = t0.clone().lerp(t1, .5).setY(rainbowBridge.deck + 8);
    const cable = new T.CatmullRomCurve3([s.clone().addScaledVector(across, k).setY(rainbowBridge.deck + 4), t0, t0.clone().lerp(mid, .5).setY(rainbowBridge.deck + 30), mid, t1.clone().lerp(mid, .5).setY(rainbowBridge.deck + 30), t1, d.clone().addScaledVector(across, k).setY(rainbowBridge.deck + 4)]);
    parts.add(new T.Mesh(new T.TubeGeometry(cable, 80, 1.3, 5), bridgeWhite));
  }
  // Night (WP4): a lamp string along each main cable and both deck edges, the four tower legs washed from their feet.
  const nightParts: T.Mesh[] = [];
  if (typeof document !== 'undefined') {
    const { dot, up } = lampTextures(), warm = new T.Color(1.6, 1.5, 1.3);
    const string = (curve: T.Curve<T.Vector3>, radius: number) => nightParts.push(new T.Mesh(new T.TubeGeometry(curve, 160, radius, 5), nightLight(dot, warm, Math.round(curve.getLength() / 11))));
    for (const k of [-15, 15]) {
      const [t0, t1] = towers.map(t => t.clone().addScaledVector(across, k).setY(rainbowBridge.tower - 2));
      const mid = t0.clone().lerp(t1, .5).setY(rainbowBridge.deck + 8);
      string(new T.CatmullRomCurve3([s.clone().addScaledVector(across, k).setY(rainbowBridge.deck + 4), t0, t0.clone().lerp(mid, .5).setY(rainbowBridge.deck + 30), mid, t1.clone().lerp(mid, .5).setY(rainbowBridge.deck + 30), t1, d.clone().addScaledVector(across, k).setY(rainbowBridge.deck + 4)]), 1.7);
      string(new T.LineCurve3(s.clone().addScaledVector(across, k - Math.sign(k)).setY(rainbowBridge.deck + 4.6), d.clone().addScaledVector(across, k - Math.sign(k)).setY(rainbowBridge.deck + 4.6)), .9);
    }
    const wash = nightLight(up, new T.Color(1.25, 1.25, 1.3));
    for (const tower of towers) for (const k of [-17, 17]) {
      const leg = new T.Mesh(new T.BoxGeometry(7.8, rainbowBridge.tower, 7.8).translate(0, rainbowBridge.tower / 2, 0), wash);
      leg.position.copy(tower).addScaledVector(across, k).setY(0); leg.rotation.y = Math.atan2(along.x, along.z); nightParts.push(leg);
    }
    for (const mesh of nightParts) { mesh.name = 'bay-bridge-night'; mesh.castShadow = mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.renderOrder = 2; }
  }
  for (const anchorage of [s, d]) { const a = new T.Mesh(unitBox, bridgeWhite); a.position.set(anchorage.x, rainbowBridge.deck / 2, anchorage.z); a.scale.set(45, rainbowBridge.deck + 6, 45); a.lookAt(anchorage.clone().add(along).setY(rainbowBridge.deck / 2)); parts.add(a); }
  approachDeck(parts,[s.clone().setY(56),d.clone().setY(56)],30,8,false);
  for(const approach of rainbowBridge.approaches){
    const v=approach.map(([x,y,z])=>new T.Vector3(x,y+4,z));
    const toDaiba=v[0].x===d.x;
    if(toDaiba)v.splice(0,v.length,...landing);
    approachDeck(parts,v,20,3.5,true,30,toDaiba);
  }
  viaduct(parts, ariakeLink, 12, bridgeWhite);
  const gateStrings: T.Curve<T.Vector3>[] = [];
  // Tokyo Gate Bridge: ramps to a 55 m deck, two facing truss humps crowning over their piers.
  const a = new T.Vector3(gateBridge.from[0], 0, gateBridge.from[1]), b = new T.Vector3(gateBridge.to[0], 0, gateBridge.to[1]);
  const gAlong = b.clone().sub(a).normalize(), gAcross = new T.Vector3(-gAlong.z, 0, gAlong.x), mid = a.clone().lerp(b, .5), half = a.distanceTo(b) / 2;
  const at = (u: number, y: number, k = 0) => mid.clone().addScaledVector(gAlong, u).addScaledVector(gAcross, k).setY(y);
  const deckY = (u: number) => 10 + (gateBridge.deck - 10) * T.MathUtils.smoothstep(half - Math.abs(u), 0, half * .45);
  viaduct(parts, Array.from({ length: 13 }, (_, j) => { const u = -half + j * half / 6; return at(u, deckY(u)).toArray() as [number, number, number]; }), 24, gateSteel);
  const crown = (u: number) => gateBridge.deck + 4 + (gateBridge.crown - gateBridge.deck - 4) * Math.max(0, 1 - Math.abs(Math.abs(u) - 220) / 200) - (Math.abs(u) < 220 ? 12 * (1 - Math.abs(u) / 220) : 0);
  for (const k of [-11, 11]) {
    const chord = new T.CatmullRomCurve3(Array.from({ length: 21 }, (_, j) => at(-400 + j * 40, crown(-400 + j * 40), k)));
    parts.add(new T.Mesh(new T.TubeGeometry(chord, 60, 1.6, 4), gateSteel));
    gateStrings.push(chord);
    for (let u = -380; u <= 380; u += 40) beam(parts, at(u, gateBridge.deck, k), at(u, crown(u), k), 1.6, 1.6, gateSteel);
  }
  // Night (WP4): the Gate Bridge, the one the 2027 and 2127 hero frames show on the horizon, strung along both truss chords and its deck.
  if (typeof document !== 'undefined') {
    const { dot } = lampTextures(), cool = new T.Color(1.3, 1.4, 1.6);
    for (const k of [-12, 12]) gateStrings.push(new T.CatmullRomCurve3(Array.from({ length: 13 }, (_, j) => { const u = -half + j * half / 6; return at(u, deckY(u) + 2.2, k); })));
    for (const curve of gateStrings) {
      const mesh = new T.Mesh(new T.TubeGeometry(curve, 200, 2, 5), nightLight(dot, cool, Math.round(curve.getLength() / 16)));
      mesh.name = 'bay-bridge-night'; mesh.frustumCulled = false; mesh.renderOrder = 2; nightParts.push(mesh);
    }
  }
  const merged = bake(parts);
  merged.forEach(mesh => { mesh.name = 'bay-context-static'; mesh.castShadow = false; });
  root.add(...merged, blocks, ...nightParts);
  return root;
}

// 2027→2127 time jump (pivot P1 sample, rex 2026-12-05): one wave from Fuji rewrites the city. Inside `radius` (metres from
// WAVE_ORIGIN) the city is 2127; outside it is 2027. With the team's full 2027 city in (`fullCity`, rex 2026-12-09) the whole 2127 base
// belongs to the 2127 side and only the sea, sky and far bay are shared (`isSharedRoot`). Until it is in, or if it fails to load,
// 2027 is the stand-in: today's city without the 2127 objects (`is2127Root`) and with a grey block on each rotation lot.
import * as T from 'three';
import { LOTS } from './layout.ts';
import { createLotClearing, type LotCircle } from './lotClearing.ts';
import { cutParts, cutUniforms, drawCut, type CutPart, type CutSide } from './timeJumpCut.ts';

/** Where the wave starts, inside the Fuji building: 33 m from the 2027 plan centre (35, 73) and 25 m from the 2127 one (35, 65). Kept there
 *  as the show was accepted (R7a: 26–35 px off centre on hero). */
export const WAVE_ORIGIN = { x: 35, z: 40 } as const;
/** Beyond this the whole city is 2127. */
export const WAVE_REACH = 2600;
const HIDDEN = 3;

/** Pillar height (m) on hero and on the ride (P1, WP3: 320 m read as a wall of light; the label card sits on its top). */
export const PILLAR_HEIGHT = 200;
/** The two ground rings round a lit lot: inner and outer radius (m), and their height over the ground (m). */
export const GROUND_RINGS = [40, 64] as const;
const GROUND_Y = 1.2;
/** Roots that exist only in 2127: the rotation models and their surroundings, and the 2127 signatures (sky ring, elevator, air traffic). */
export function is2127Root(name: string) {
  return /^q\d\d[abc]-/.test(name) || /^q\d\d-.*2127$/.test(name) || /^sky-ring-/.test(name) || /^guideway-pods/.test(name) ||
    /^regional-air/.test(name) || /^masterplan-2127-overlap/.test(name) || ['drawer-housing-2127', 'pod-frame-tower-2127', 'skyways', 'megastructures', 'hero-holograms',
      'space-elevator', 'space-elevator-near', 'floaters', 'air-taxis', 'air-pods', 'air-corridor-guides', 'concept-hologram', 'meter-pulse',
      'hover-beds', 'delivery-robots'].includes(name);
}

/** Scene roots both eras share once the full 2027 city stands: sea, sky and lights (unnamed), the far bay, and the show's own effects
 *  (wave, ride traffic, guest, venue window, flight lights); `z27-` roots are the 2027 side's own. Everything else in the scene is the
 *  2127 city, its boats included (rex 2026-12-09: their routes followed the 2127 shore and piers; 2027 has its own, src/movers2027.ts). */
export const isSharedRoot = (name: string) =>
  !name || /^(timejump-|z27-|bay-context$|guest-character$|screen-flight-|holo-opening-|road-audit-pins$)/.test(name);

/** The nine questions' lots as the stand-in 2027 shows them: a grey block on land, open water at sea. */
const LAND_LOT_IDS = (['q02-west-sea', 'q02-bay-flower', 'q02-fusion-south', 'drawer-housing', 'pod-tower', 'ne-park', 'west-homes', 'q06-land-refuge',
  'q06-floating-civic', 'storm-island', 'south-cycle', 'east-bay-station', 'q09-event'] as const).filter(id => !LOTS[id].sea);

/** Whether a point is still 2027 for a wave of `radius`. */
export const is2027At = (x: number, z: number, radius: number) => Math.hypot(x - WAVE_ORIGIN.x, z - WAVE_ORIGIN.z) >= radius;
/** Where a root of plan centre (x, z) and plan radius `r` stands for a wave of `radius`, from its `side` (+1 2127, −1 2027): all
 *  shown, all hidden, or cut by the front (rex 2026-12-06: the cut follows the ring per pixel, src/timeJumpCut.ts). */
export function cutState(x: number, z: number, r: number, radius: number, side: CutSide): 'show' | 'hide' | 'cut' {
  if (radius <= 0) return side > 0 ? 'hide' : 'show';
  if (radius >= WAVE_REACH) return side > 0 ? 'show' : 'hide';
  const d = Math.hypot(x - WAVE_ORIGIN.x, z - WAVE_ORIGIN.z);
  if (radius > d + r) return side > 0 ? 'show' : 'hide';
  if (radius < d - r) return side > 0 ? 'hide' : 'show';
  return 'cut';
}
type Swap = { object: T.Object3D; x: number; z: number; hidden: boolean | null };
type Cut = { root: T.Object3D; x: number; z: number; r: number; side: CutSide; state: string | null; parts: CutPart[]; loose: Swap[]; size: number };
const sizeOf = (root: T.Object3D) => { let n = 0; root.traverse(() => { n++; }); return n; };

export function createTimeJump(scene: T.Scene) {
  const tracked = new Map<T.Object3D, Cut>();
  const box = new T.Box3(), centre = new T.Vector3();
  let scannedAt = -Infinity, radius = WAVE_REACH;
  cutUniforms.tjOrigin.value.set(WAVE_ORIGIN.x, WAVE_ORIGIN.z);
  /** Roots the front runs through right now (main.ts keeps them out of the glass depth re-write, whose override material has no cut). */
  const partial: T.Object3D[] = [];
  let full = false, warming = false;
  const clearing = createLotClearing();
  /** Measures `root`, the meshes the cut reaches and those it cannot (swapped whole at their own centre). */
  function track(root: T.Object3D, side: CutSide): Cut {
    const { parts, loose } = cutParts(root);
    box.setFromObject(root);
    // Nothing to measure yet (instances still at count 0): cut wherever the front is.
    const empty = box.isEmpty();
    box.getCenter(centre);
    // Instanced traffic and people move about after they are measured.
    const pad = (root as T.InstancedMesh).isInstancedMesh ? 60 : 0;
    const cut: Cut = { root, x: centre.x, z: centre.z, r: empty ? Infinity : Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2 + pad, side, state: null, parts, loose: [], size: sizeOf(root) };
    cut.loose = loose.map(object => {
      box.setFromObject(object); box.getCenter(centre);
      return { object, x: centre.x, z: centre.z, hidden: null };
    });
    return cut;
  }
  /** Lights stay on their layers: hiding one changes the light count, and every lit material would compile again. */
  const layer = (root: T.Object3D, hidden: boolean) => root.traverse(object => { if (!(object as T.Light).isLight) object.layers.set(hidden ? HIDDEN : 0); });
  /** Shows, hides or cuts one tracked root for the current radius; `show` sets a 2027 root's visibility, a 2127 one's layer. */
  function place(cut: Cut) {
    // A stand-in block under an answer's hologram goes whole, as the full city's lots do (src/lotClearing.ts).
    const at = cut.root.parent === blocks && clearing.covers(cut.x, cut.z) ? 'hide' : cutState(cut.x, cut.z, cut.r, radius, cut.side);
    const state = at === 'show' && warming ? 'cut' : at;
    if (state === 'cut') partial.push(cut.root);
    if (state !== cut.state) {
      cut.state = state;
      if (cut.side < 0) cut.root.visible = state !== 'hide';
      else layer(cut.root, state === 'hide');
      for (const item of cut.loose) item.hidden = null;
      if (state !== 'cut') for (const part of cut.parts) drawCut(part, 0);
    }
    if (state === 'cut') for (const part of cut.parts) drawCut(part, cut.side);
    if (state === 'hide') return;
    for (const item of cut.loose) {
      const hidden = cut.side > 0 ? is2027At(item.x, item.z, radius) : !is2027At(item.x, item.z, radius);
      if (hidden === item.hidden) continue;
      item.hidden = hidden;
      item.object.layers.set(hidden ? HIDDEN : 0);
    }
  }

  const blocks = new T.Group();
  blocks.name = 'timejump-2027-blocks';
  const stone = new T.MeshStandardMaterial({ color: '#c9c7c1', roughness: .9 });
  for (const [i, id] of LAND_LOT_IDS.entries()) {
    const lot = LOTS[id], height = 14 + (i * 7) % 22, side = lot.size * .55;
    const block = new T.Mesh(new T.BoxGeometry(side, height, side * .8), stone);
    block.geometry.translate(0, height / 2, 0);
    block.position.set(lot.x, -1, lot.z);
    block.castShadow = block.receiveShadow = true;
    block.userData.lot = id;
    blocks.add(block);
  }
  scene.add(blocks);
  blocks.updateMatrixWorld(true);
  const blockCuts = new Map(blocks.children.map(block => [block, track(block, -1)]));

  // The wave: a bright ring on the ground with a soft wall of light rising from it.
  const wave = new T.Group();
  wave.name = 'timejump-wave';
  // `rim` keeps a wall bright only where it is seen edge-on: the ride flies inside the wave, and seen face-on across the plaza its
  // additive light washed the frame out to white (coordinator review 2026-12-05). Every glow also fades within ~250 m of the camera.
  const glow = (strength: number, rim = false) => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    uniforms: { fade: { value: 0 }, color: { value: new T.Color('#9fdcff') } },
    vertexShader: 'varying vec2 vUv;varying vec3 vWorld,vNormal;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;vNormal=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform float fade;uniform vec3 color;varying vec2 vUv;varying vec3 vWorld,vNormal;void main(){
      float a=${strength.toFixed(2)}*fade*pow(clamp(1.-vUv.y,0.,1.),2.2)*smoothstep(0.,.08,vUv.y+.02)*smoothstep(40.,260.,distance(vWorld,cameraPosition));
      ${rim ? 'float facing=abs(dot(normalize(vNormal),normalize(cameraPosition-vWorld)));a*=.4+.6*pow(max(0.,1.-facing),2.);' : ''}
      gl_FragColor=vec4(color*a,a);}`,
  });
  const wall = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 160, 1, true), glow(1.4, true));
  wall.geometry.translate(0, .5, 0);
  const band = new T.Mesh(new T.RingGeometry(.97, 1.01, 160, 1), new T.MeshBasicMaterial({ color: '#e6f6ff', transparent: true, opacity: 0,
    blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  band.rotation.x = -Math.PI / 2;
  band.position.y = 2;
  wave.add(wall, band);
  wave.position.set(WAVE_ORIGIN.x, 0, WAVE_ORIGIN.z);
  wall.renderOrder = band.renderOrder = 5;
  wave.visible = false;
  scene.add(wave);

  // Part (b): a pillar of light on each of the guest's four lots (P1, rex 2026-12-12 WP3): a thin beam, white at its core with a halo
  // in its vote light's colour, drawn as a quad turned to the camera round its upright (a few px wide from hero, never a thick tube),
  // and two rings of light on the ground round the lot. Both are depth-tested: a building in front hides them (rex: a real look).
  const beamMaterial = () => new T.ShaderMaterial({
    // Normal blending, not additive: added light vanished against the bright noon sky; the halo's colour reads over it this way.
    transparent: true, depthWrite: false, depthTest: true, side: T.DoubleSide, blending: T.NormalBlending,
    uniforms: { fade: { value: 0 }, color: { value: new T.Color('#9fdcff') } },
    vertexShader: `varying vec2 vUv;varying float vNear;void main(){vUv=uv;
      vec3 base=modelMatrix[3].xyz;float h=length(modelMatrix[1].xyz);vec3 p=base+vec3(0.,position.y*h,0.);
      vec3 toCam=cameraPosition-p;toCam.y=0.;vec3 side=normalize(cross(vec3(0.,1.,0.),toCam+vec3(1e-4,0.,0.)));
      float d=distance(cameraPosition,p);p+=side*position.x*2.*max(2.6,d*.0062);vNear=smoothstep(40.,260.,d);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float fade;uniform vec3 color;varying vec2 vUv;varying float vNear;void main(){
      float x=(vUv.x-.5)*2.,v=vUv.y;float core=exp(-x*x/.012),halo=exp(-x*x/.16);
      float along=pow(clamp(1.-v,0.,1.),.9)*smoothstep(0.,.015,v)*(.8+.2*exp(-v*9.))*smoothstep(1.,.92,v);
      float a=clamp(fade,0.,1.6)*along*vNear;vec3 c=mix(color*1.15,vec3(1.),clamp(core*1.3,0.,1.))*(1.+.35*max(fade-1.,0.));
      gl_FragColor=vec4(c,clamp(a*(1.2*core+.9*halo),0.,1.));}`,
  });
  const groundMaterial = () => new T.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, side: T.DoubleSide, blending: T.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { fade: { value: 0 }, color: { value: new T.Color('#9fdcff') } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float fade;uniform vec3 color;varying vec2 vUv;void main(){
      float r=length(vUv*2.-1.);if(r>1.)discard;
      float inner=exp(-pow((r-${(GROUND_RINGS[0] / GROUND_RINGS[1]).toFixed(3)})/.022,2.))+.35*exp(-pow((r-${(GROUND_RINGS[0] / GROUND_RINGS[1]).toFixed(3)})/.08,2.));
      float outer=.5*exp(-pow((r-.965)/.012,2.));float fill=.07*(1.-smoothstep(0.,${(GROUND_RINGS[0] / GROUND_RINGS[1]).toFixed(3)},r));
      vec3 c=color*(inner+outer+fill)+vec3(1.)*.45*exp(-pow((r-${(GROUND_RINGS[0] / GROUND_RINGS[1]).toFixed(3)})/.01,2.));
      float a=fade*min(1.,inner+outer+fill);gl_FragColor=vec4(c*fade,a);}`,
  });
  const pillars = Array.from({ length: 4 }, () => {
    const pillar = new T.Mesh(new T.PlaneGeometry(1, 1), beamMaterial());
    pillar.geometry.translate(0, .5, 0);
    pillar.name = 'timejump-pillar';
    pillar.scale.y = PILLAR_HEIGHT;
    pillar.visible = false;
    pillar.renderOrder = 5;
    pillar.frustumCulled = false; // the quad turns in the vertex shader; its own bounds are a sliver
    scene.add(pillar);
    return pillar;
  });
  const grounds = Array.from({ length: 4 }, () => {
    const ground = new T.Mesh(new T.PlaneGeometry(2, 2), groundMaterial());
    ground.rotation.x = -Math.PI / 2;
    ground.scale.setScalar(GROUND_RINGS[1]);
    ground.name = 'timejump-pillar-ground';
    ground.visible = false;
    ground.renderOrder = 5;
    scene.add(ground);
    return ground;
  });
  // A ring of light that runs out over the ground round a lot: as the wave front crosses it, and as its vote light lands
  // (opening/landingMarks.js, rex 2026-12-11).
  const rings = Array.from({ length: 4 }, () => {
    const ring = new T.Mesh(new T.RingGeometry(.9, 1, 96, 1), new T.MeshBasicMaterial({ color: '#e6f6ff', transparent: true, opacity: 0,
      blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.name = 'timejump-landing-ring';
    ring.visible = false;
    ring.renderOrder = 5;
    scene.add(ring);
    return ring;
  });

  // P3: real 2027 sites (src/odaiba2027.ts) stand ahead of the wave and go with it, cut as the blocks are.
  const sites: Cut[] = [];

  /** 2127 roots in the full city: all but the shared ones. The look inside 'housing-background' has no shared children. */
  const later = (root: T.Object3D) => full ? root.parent !== scene || !isSharedRoot(root.name) && !(root as T.Light).isLight : is2127Root(root.name) || root.name === 'fixed-kit';

  // While loading (or if the full 2027 city fails), shared streets still
  // contain 2127 crowds. Cut those independently until their parent takes over.
  const fallbackCrowds = new Map<T.Object3D, Cut>();
  function scan() {
    // Several lots' models (Q03's housing, the pod tower) load into the 'housing-background' root, not the scene: look one level into it.
    const roots = scene.children.flatMap(child => child.name === 'housing-background' ? child.children : [child]);
    for (const child of roots) {
      const known = tracked.get(child);
      if (known) {
        // A root whose models stream in after it was measured is measured again.
        if (known.size === sizeOf(child)) continue;
        for (const part of known.parts) drawCut(part, 0);
      } else {
        if (!later(child)) {
          if (!full) child.traverse(o => {
            if (o.userData.resident2127 && !fallbackCrowds.has(o)) fallbackCrowds.set(o, track(o, 1));
          });
          continue;
        }
        if (!full) {
          box.setFromObject(child);
          // Street furniture shares its merged 'fixed-kit' meshes with the sky ring's deck kit (≈ 250 m up); only the ring's go.
          if (box.isEmpty() || child.name === 'fixed-kit' && box.min.y < 100) continue;
        }
      }
      // Roots built at the world origin (instanced traffic, the sky ring) are wide: the front cuts across them for most of its run.
      tracked.set(child, track(child, 1));
    }
  }

  return {
    /** `radius` metres of 2127 around Fuji (0 = all 2027, WAVE_REACH or more = all 2127); `now` in seconds. */
    set(next: number, now: number) {
      radius = next;
      // Models stream in for a while after load: look for new 2127 roots each second while any of the city is 2027.
      if (radius < WAVE_REACH && now - scannedAt > 1) { scannedAt = now; scan(); }
      // Per pixel: 2127 inside the radius, 2027 outside, a bright edge on the cut (src/timeJumpCut.ts).
      cutUniforms.tjRadius.value = radius;
      partial.length = 0;
      for (const cut of tracked.values()) place(cut);
      for (const cut of fallbackCrowds.values()) place(cut);
      for (const cut of blockCuts.values()) place(cut);
      for (const cut of sites) place(cut);
      const live = radius > 0 && radius < WAVE_REACH;
      wave.visible = live;
      const fade = live ? Math.min(1, radius / 60) * (1 - T.MathUtils.smoothstep(radius, WAVE_REACH * .6, WAVE_REACH)) : 0;
      cutUniforms.tjEdgeAmount.value = fade;
      if (live) {
        wall.scale.set(radius, 90 + radius * .04, radius);
        band.scale.set(radius, radius, 1);
        (wall.material as T.ShaderMaterial).uniforms.fade.value = fade;
        (band.material as T.MeshBasicMaterial).opacity = fade;
      }
    },
    /** While on, every root in sight draws its cut clones, not only those under the front: the host's warm-up meets each program that way,
     *  or a small root the front crosses between two warm-up frames compiles on the first guest. */
    warm(on: boolean) { warming = on; },
    /** The lots 2027 leaves clear while an answer's hologram is built there (src/answerHolo.ts, src/lotClearing.ts). */
    holes(list: readonly LotCircle[]) { clearing.set(list); },
    /** The team's whole 2027 city (world-positioned roots) takes over from the stand-in: no blocks, and the 2127 base goes with the wave. */
    fullCity(roots: readonly T.Object3D[]) {
      full = true;
      for (const cut of fallbackCrowds.values()) {
        layer(cut.root, false);
        for (const part of cut.parts) drawCut(part, 0);
      }
      fallbackCrowds.clear();
      scene.remove(blocks);
      blockCuts.clear();
      for (const root of roots) {
        if (!root.parent) scene.add(root);
        root.updateMatrixWorld(true);
        sites.push(track(root, -1));
        clearing.add(root);
      }
      scan();
      this.set(radius, scannedAt);
    },
    /** A 2027 site (world-positioned, root at the origin), cut by the wave as the blocks are; `lot` (a rotation lot id)
     *  it stands on loses its grey block. */
    add2027(root: T.Object3D, lot?: string) {
      box.setFromObject(root);
      if (box.isEmpty()) return;
      if (!root.parent) scene.add(root);
      root.updateMatrixWorld(true);
      sites.push(track(root, -1));
      clearing.add(root);
      const block = blocks.children.find(child => child.userData.lot === lot);
      if (block) { blocks.remove(block); blockCuts.delete(block); }
      this.set(radius, scannedAt);
    },
    /** Pillars at `points` ([x, z], world metres), each at its own `levels` brightness (0 hides it), colour (its vote light's) and
     *  height in metres (default PILLAR_HEIGHT; the ending 時の光、還る shrinks each to a low light on its lot as the wave passes). */
    pillars(points: readonly (readonly [number, number])[], levels: readonly number[], colors?: readonly string[], heights?: readonly number[]) {
      pillars.forEach((pillar, i) => {
        const level = points[i] ? levels[i] ?? 0 : 0;
        pillar.visible = level > 0;
        if (!pillar.visible) return;
        pillar.position.set(points[i][0], 0, points[i][1]);
        pillar.scale.y = heights?.[i] ?? PILLAR_HEIGHT;
        const uniforms = (pillar.material as T.ShaderMaterial).uniforms;
        uniforms.fade.value = level;
        uniforms.color.value.set(colors?.[i] ?? '#9fdcff');
      });
      // The ground rings stay at full size as the ending lowers the beam to its seed light; capped so a flaring beam's rings stay rings.
      grounds.forEach((ground, i) => {
        const level = points[i] ? levels[i] ?? 0 : 0;
        ground.visible = level > 0;
        if (!ground.visible) return;
        ground.position.set(points[i][0], GROUND_Y, points[i][1]);
        const uniforms = (ground.material as T.ShaderMaterial).uniforms;
        uniforms.fade.value = Math.min(1.3, level);
        uniforms.color.value.set(colors?.[i] ?? '#9fdcff');
      });
    },
    /** Rings round the lots at `points` ([x, z]): each null (hidden) or its radius (m), opacity and colour, 2 m over the ground. */
    rings(points: readonly (readonly [number, number])[], list: readonly ({ radius: number; opacity: number; color: string } | null)[]) {
      rings.forEach((ring, i) => {
        const r = points[i] ? list[i] : null;
        ring.visible = !!r && r.opacity > 0;
        if (!r || !ring.visible) return;
        ring.position.set(points[i][0], 2, points[i][1]);
        ring.scale.setScalar(r.radius);
        const material = ring.material as T.MeshBasicMaterial;
        material.opacity = r.opacity;
        material.color.set(r.color);
      });
    },
    /** The wave, pillar and ring meshes: light, not surfaces (depthWrite off, so the scene depth that AO and the wave grade read shows the city behind them). */
    fx: [wave, ...pillars, ...grounds, ...rings] as T.Object3D[],
    get radius() { return radius; },
    /** Roots cut by the front this frame. */
    partial,
    get tracked() { return tracked.size; },
  };
}

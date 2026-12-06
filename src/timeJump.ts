// 2027→2127 time jump (pivot P1 sample, rex 2026-12-05): one wave from Fuji rewrites the city. Inside `radius` (metres from
// WAVE_ORIGIN) the city is 2127; outside it is the stand-in 2027, which is today's city without the 2127 objects and with a grey
// block on each rotation lot. P3 swaps rex's team's 2027 GLB in behind the same call.
// ponytail: the stand-in 2027 hides whole roots by name (every 2127-only root swaps at its own centre as the wave passes);
// the district background (frozen Meter sites, megastructure hulls) stays as it is.
import * as T from 'three';
import { LOTS } from './layout.ts';

/** Plan centre of the Fuji civic building, where the wave starts. */
export const WAVE_ORIGIN = { x: 35, z: 40 } as const;
/** Beyond this the whole city is 2127. */
export const WAVE_REACH = 2600;
const HIDDEN = 3;

/** Roots that exist only in 2127: the rotation models and their surroundings, and the 2127 signatures (sky ring, elevator, air traffic). */
export function is2127Root(name: string) {
  return /^q\d\d[abc]-/.test(name) || /^q\d\d-.*2127$/.test(name) || /^sky-ring-/.test(name) || /^guideway-pods/.test(name) ||
    /^regional-air/.test(name) || /^masterplan-2127-overlap/.test(name) || ['drawer-housing-2127', 'pod-frame-tower-2127', 'skyways', 'megastructures', 'hero-holograms',
      'space-elevator', 'space-elevator-near', 'floaters', 'air-taxis', 'air-pods', 'air-corridor-guides', 'concept-hologram', 'meter-pulse',
      'hover-beds', 'delivery-robots'].includes(name);
}

/** The nine questions' lots as the stand-in 2027 shows them: a grey block on land, open water at sea. */
const LAND_LOT_IDS = (['q02-west-sea', 'q02-bay-flower', 'q02-fusion-south', 'drawer-housing', 'pod-tower', 'ne-park', 'west-homes', 'q06-land-refuge',
  'q06-floating-civic', 'storm-island', 'south-cycle', 'east-bay-station', 'q09-event'] as const).filter(id => !LOTS[id].sea);

/** Whether a point is still 2027 for a wave of `radius`. */
export const is2027At = (x: number, z: number, radius: number) => Math.hypot(x - WAVE_ORIGIN.x, z - WAVE_ORIGIN.z) >= radius;
/** Metres behind the front over which a 2127 root rises out of the ground (P4). */
export const REVEAL_SPAN = 70;
/** How far the 2127 at (x, z) has risen for a wave of `radius`: 0 until the front reaches it, 1 once the front is `span` m past.
 *  P3: rex's team's 2027 zones sink by the same measure, `1 - revealAt` of their centre a little ahead of the front. */
export const revealAt = (x: number, z: number, radius: number, span = REVEAL_SPAN) =>
  T.MathUtils.smoothstep(radius - Math.hypot(x - WAVE_ORIGIN.x, z - WAVE_ORIGIN.z), 0, span);
/** Whether a root of this plan size and height rises with the wave: wide roots (instanced traffic, the skyways) and ones in the
 *  air (the sky ring) would squash or drop, so they appear whole as the front passes their centre. */
export const risesWithWave = (span: number, bottom: number) => span < 400 && bottom < 40;

export function createTimeJump(scene: T.Scene) {
  const tracked = new Map<T.Object3D, { x: number; z: number; hidden: boolean | null; rises: boolean; scaleY: number }>();
  const box = new T.Box3(), centre = new T.Vector3();
  let scannedAt = -Infinity, radius = WAVE_REACH;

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
      ${rim ? 'float facing=abs(dot(normalize(vNormal),normalize(cameraPosition-vWorld)));a*=.4+.6*pow(1.-facing,2.);' : ''}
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

  // Part (b): a numbered pillar of light on each of the guest's four lots, lit one by one on 2127 hero.
  const pillars = Array.from({ length: 4 }, () => {
    const pillar = new T.Mesh(new T.CylinderGeometry(5, 5, 1, 24, 1, true), glow(1.2));
    pillar.geometry.translate(0, .5, 0);
    pillar.name = 'timejump-pillar';
    pillar.scale.y = 320;
    pillar.visible = false;
    pillar.renderOrder = 5;
    scene.add(pillar);
    return pillar;
  });

  // P3: real 2027 sites (src/odaiba2027.ts) stand ahead of the wave and sink just before it, as the blocks do.
  const sites: { root: T.Object3D; x: number; z: number }[] = [];
  const sink = (x: number, z: number) => Math.max(.02, 1 - revealAt(x, z, radius + 40, 40));

  function scan() {
    // Several lots' models (Q03's housing, the pod tower) load into the 'housing-background' root, not the scene: look one level into it.
    const roots = scene.children.flatMap(child => child.name === 'housing-background' ? child.children : [child]);
    for (const child of roots) {
      if (tracked.has(child) || !(is2127Root(child.name) || child.name === 'fixed-kit')) continue;
      box.setFromObject(child);
      // Street furniture shares its merged 'fixed-kit' meshes with the sky ring's deck kit (≈ 250 m up); only the ring's go.
      if (box.isEmpty() || child.name === 'fixed-kit' && box.min.y < 100) continue;
      box.getCenter(centre);
      // Roots built at the world origin (instanced traffic, the sky ring) swap with the wave's start.
      tracked.set(child, { x: centre.x, z: centre.z, hidden: null, rises: risesWithWave(Math.max(box.max.x - box.min.x, box.max.z - box.min.z), box.min.y),
        scaleY: child.scale.y });
    }
  }

  return {
    /** `radius` metres of 2127 around Fuji (0 = all 2027, WAVE_REACH or more = all 2127); `now` in seconds. */
    set(next: number, now: number) {
      radius = next;
      // Models stream in for a while after load: look for new 2127 roots each second while any of the city is 2027.
      if (radius < WAVE_REACH && now - scannedAt > 1) { scannedAt = now; scan(); }
      for (const [root, state] of tracked) {
        const hidden = is2027At(state.x, state.z, radius);
        // P4: behind the front the 2127 rises out of the ground over REVEAL_SPAN m.
        if (state.rises) root.scale.y = state.scaleY * Math.max(.02, revealAt(state.x, state.z, radius));
        if (hidden === state.hidden) continue;
        state.hidden = hidden;
        root.traverse(object => object.layers.set(hidden ? HIDDEN : 0));
      }
      // The 2027 blocks sink in the last 40 m before the front, so the old goes down as the new comes up.
      for (const block of blocks.children) {
        block.visible = is2027At(block.position.x, block.position.z, radius);
        block.scale.y = sink(block.position.x, block.position.z);
      }
      for (const site of sites) {
        site.root.visible = is2027At(site.x, site.z, radius);
        site.root.scale.y = sink(site.x, site.z);
      }
      const live = radius > 0 && radius < WAVE_REACH;
      wave.visible = live;
      if (live) {
        const fade = Math.min(1, radius / 60) * (1 - T.MathUtils.smoothstep(radius, WAVE_REACH * .6, WAVE_REACH));
        wall.scale.set(radius, 90 + radius * .04, radius);
        band.scale.set(radius, radius, 1);
        (wall.material as T.ShaderMaterial).uniforms.fade.value = fade;
        (band.material as T.MeshBasicMaterial).opacity = fade;
      }
    },
    /** A 2027 site (world-positioned, root at the origin) shown until the wave reaches its plan centre; `lot` (a rotation lot id)
     *  it stands on loses its grey block. */
    add2027(root: T.Object3D, lot?: string) {
      box.setFromObject(root);
      if (box.isEmpty()) return;
      box.getCenter(centre);
      sites.push({ root, x: centre.x, z: centre.z });
      if (!root.parent) scene.add(root);
      const block = blocks.children.find(child => child.userData.lot === lot);
      if (block) blocks.remove(block);
      this.set(radius, scannedAt);
    },
    /** Pillars at `points` ([x, z], world metres), each at its own `levels` brightness (0 hides it), colour (its vote light's) and
     *  height in metres (default 320; the ending 時の波、還る shrinks each to a low light on its lot as the wave passes). */
    pillars(points: readonly (readonly [number, number])[], levels: readonly number[], colors?: readonly string[], heights?: readonly number[]) {
      pillars.forEach((pillar, i) => {
        const level = points[i] ? levels[i] ?? 0 : 0;
        pillar.visible = level > 0;
        if (!pillar.visible) return;
        pillar.position.set(points[i][0], 0, points[i][1]);
        pillar.scale.y = heights?.[i] ?? 320;
        // The ending's lowered beams (heights given) mark the guest's lots from hero, also where a 2027 block stands in front.
        pillar.material.depthTest = !heights;
        const uniforms = (pillar.material as T.ShaderMaterial).uniforms;
        uniforms.fade.value = level;
        uniforms.color.value.set(colors?.[i] ?? '#9fdcff');
      });
    },
    /** The wave and pillar meshes: light, not surfaces (main.ts keeps them out of the AO/depth prepass). */
    fx: [wave, ...pillars] as T.Object3D[],
    get radius() { return radius; },
    get tracked() { return tracked.size; },
  };
}

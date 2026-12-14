// 2027→2127 sample, part (c) ending 水面倒影 (pivot P1, rex 2026-12-05): the camera rests on the bay, the water still mirrors 2127 while
// the city above it is 2027 again; a drop falls, its ripples wipe the reflection, four lights stay on the water off the guest's lots.
// The reflection is one capture (plan: "切換前把 2127 畫面擷取成一張倒影貼圖"): a camera mirrored under the water renders the city with
// the 2127 layer on, and the bay water (bayWater.ts) samples it through that camera's projection, so it holds while the real camera
// only turns. The capture repeats only when the pose changes, so a frame-by-frame seek gets the same texture.
import * as T from 'three';
import { glowTexture } from './glowTexture.ts';

/** Bay water's mirror inputs (bayWater.ts): the capture, its world→uv matrix, the blend and the drop (x, z, ripple front m, strength). */
export const waterMirror = {
  map: { value: null as T.Texture | null },
  matrix: { value: new T.Matrix4() },
  amount: { value: 0 },
  drop: { value: new T.Vector4(0, 0, -1, 0) },
};

/** Fragment code for the bay water, after its lighting (`ripple` is the water's own wobble, `bayWorld` its world position). Guarded so a
 *  point behind the capture camera never divides by w ≤ 0 (a NaN there turns into black blocks under bloom). */
export const MIRROR_GLSL = `
if (mirrorAmount > 0.) {
  vec4 mp = mirrorMatrix * vec4(bayWorld, 1.);
  float dist = distance(bayWorld.xz, mirrorDrop.xy), front = mirrorDrop.z, x = dist - front;
  float ring = front > 0. ? mirrorDrop.w * (exp(-x * x / 18.) - .6 * exp(-(x + 14.) * (x + 14.) / 30.) + .35 * exp(-(x + 30.) * (x + 30.) / 50.)) : 0.;
  vec2 uv = mp.w > .001 ? mp.xy / mp.w + ripple * .006 + ring * .02 : vec2(-1.);
  float edge = smoothstep(0., .03, uv.x) * smoothstep(1., .97, uv.x) * smoothstep(0., .03, uv.y) * smoothstep(1., .97, uv.y);
  float keep = front > 0. ? smoothstep(front - 45., front - 5., dist) : 1.;
  float fres = .55 + .45 * pow(1. - clamp(normalize(cameraPosition - bayWorld).y, 0., 1.), 4.);
  vec3 seen = texture2D(mirrorMap, clamp(uv, 0., 1.)).rgb;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, seen * .92, mirrorAmount * edge * keep * fres);
  gl_FragColor.rgb += abs(ring) * vec3(.55, .7, .85) * .35;
}`;

const WATER_Y = -1.2;
/** The capture looks this far above the horizon, wide enough for every ray the resting camera sends to the water while it tilts. */
const CAPTURE_PITCH = T.MathUtils.degToRad(24), CAPTURE_FOV = 66, CAPTURE_ASPECT = 1.8;
const DROP_HEIGHT = 30;

export type MirrorState = {
  /** The resting camera's position (the capture is taken from its mirror image) and its horizontal heading [x, z]. */
  at: readonly [number, number, number]; heading: readonly [number, number];
  /** 0–1 blend of the reflection. */
  amount: number;
  /** Drop at [x, z] and its age in s (negative while it falls, `fall` s long), or null. */
  drop: readonly [number, number, number] | null; fall: number;
  /** The guest's lots [x, z]; a light sits on the water in front of each, toward `at`. */
  lots: readonly (readonly [number, number])[]; lights: number;
  /** A new value takes a new capture from the same pose: the live screen passes each guest's proposal id (pivot P2). */
  capture?: string;
};

export function createWaterMirror(renderer: T.WebGLRenderer, scene: T.Scene, water: T.Material, base: T.Camera) {
  const target = new T.WebGLRenderTarget(2048, Math.round(2048 / CAPTURE_ASPECT), { type: T.HalfFloatType });
  const eye = new T.PerspectiveCamera(CAPTURE_FOV, CAPTURE_ASPECT, 2, 20000);
  const bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  let captured = '', placed = '';

  const drop = new T.Mesh(new T.SphereGeometry(.45, 16, 12), new T.MeshBasicMaterial({ color: '#f2fbff' }));
  drop.name = 'timejump-drop';
  drop.scale.set(1, 2, 1);
  drop.visible = false;
  scene.add(drop);
  const lightGroup = new T.Group();
  lightGroup.name = 'timejump-lights';
  const glow = glowTexture();
  const lights = Array.from({ length: 4 }, () => {
    const light = new T.Group();
    const halo = new T.Sprite(new T.SpriteMaterial({ map: glow, color: '#ffe7b0', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    halo.scale.setScalar(44); halo.position.y = 4;
    const core = new T.Sprite(halo.material.clone());
    core.material.color.set('#fff6e0'); core.scale.setScalar(11); core.position.y = 4;
    // A soft column above each light, so four points 300–500 m away still read as the guest's.
    const column = new T.Sprite(halo.material.clone());
    column.scale.set(5, 60, 1); column.position.y = 30;
    const ring = new T.Mesh(new T.RingGeometry(10, 12.5, 64), new T.MeshBasicMaterial({ color: '#ffe7b0', transparent: true, depthWrite: false,
      blending: T.AdditiveBlending, side: T.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = WATER_Y + .3;
    light.add(halo, core, column, ring);
    light.visible = false;
    lightGroup.add(light);
    return light;
  });
  scene.add(lightGroup);

  /** Renders the city as the water mirrors it for a camera at `at`: 2127 layer on, the 2027 blocks, wave, pillars and the water off. */
  function capture(at: MirrorState['at'], heading: MirrorState['heading'], id = '') {
    const key = [...at, ...heading, id].join();
    if (key === captured && waterMirror.map.value) return;
    captured = key;
    const h = new T.Vector2(heading[0], heading[1]).normalize();
    eye.position.set(at[0], 2 * WATER_Y - at[1], at[2]);
    eye.lookAt(eye.position.x + h.x * 100, eye.position.y + 100 * Math.tan(CAPTURE_PITCH), eye.position.z + h.y * 100);
    eye.updateMatrixWorld();
    eye.layers.mask = base.layers.mask | 1 << 3;
    const off: T.Object3D[] = [];
    scene.traverse(object => {
      if (!object.visible) return;
      if ((object as T.Mesh).material === water || object === drop || object === lightGroup || /^(timejump-(2027-blocks|wave|pillar)|z27-)/.test(object.name)) off.push(object);
    });
    for (const object of off) object.visible = false;
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, eye);
    renderer.setRenderTarget(previous);
    for (const object of off) object.visible = true;
    waterMirror.matrix.value.copy(bias).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    waterMirror.map.value = target.texture;
  }

  /** Each light: the water just off the shore on the line from the lot to the camera (or the lot itself when it stands in the water). */
  const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), from = new T.Vector3();
  ray.camera = base; // sprites need one to raycast
  const wet = (x: number, z: number) => {
    ray.set(from.set(x, 60, z), down); // under the Sky Ring deck
    const hit = ray.intersectObjects(scene.children, true).find(item => (item.object as T.Mesh).isMesh && item.object.visible &&
      !((item.object as T.Mesh).material as T.Material).transparent);
    return !hit || (hit.object as T.Mesh).material === water || hit.point.y < WATER_Y + .5;
  };
  function place(lots: MirrorState['lots'], at: MirrorState['at']) {
    const key = lots.flat().join() + at.join();
    if (key === placed) return;
    placed = key;
    lots.forEach(([x, z], i) => {
      const length = Math.hypot(at[0] - x, at[2] - z), ux = (at[0] - x) / length, uz = (at[2] - z) / length;
      let s = 0;
      while (s < length - 40 && !wet(x + ux * s, z + uz * s)) s += 10;
      if (s > 0) s += 22;
      lights[i].position.set(x + ux * s, 0, z + uz * s);
    });
  }

  return {
    set(state: MirrorState) {
      const age = state.drop?.[2] ?? -Infinity;
      waterMirror.amount.value = state.amount;
      if (state.amount > 0) capture(state.at, state.heading, state.capture);
      drop.visible = !!state.drop && age < 0 && age > -state.fall;
      if (state.drop) {
        const k = (age + state.fall) / state.fall;
        drop.position.set(state.drop[0], WATER_Y + DROP_HEIGHT * (1 - k * k), state.drop[1]);
        waterMirror.drop.value.set(state.drop[0], state.drop[1], age > 0 ? 3 + 60 * age ** .8 : -1, age > 0 ? Math.exp(-age / 4) : 0);
      } else waterMirror.drop.value.set(0, 0, -1, 0);
      if (state.lights > 0) place(state.lots, state.at);
      lights.forEach((light, i) => {
        light.visible = state.lights > 0 && i < state.lots.length;
        if (!light.visible) return;
        const [halo, core, column, ring] = light.children as [T.Sprite, T.Sprite, T.Sprite, T.Mesh];
        halo.material.opacity = .55 * state.lights; core.material.opacity = state.lights; column.material.opacity = .35 * state.lights;
        (ring.material as T.MeshBasicMaterial).opacity = .35 * state.lights;
      });
    },
  };
}

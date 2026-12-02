import * as THREE from 'three';
import { quadFleet } from '../src/automationKit.ts';
import { glowTexture } from '../src/glowTexture.ts';
import { wingedAirTaxiParts } from '../src/mobility.ts';

// Big screen fly-out, past the glass (rex 2026-12-02): the guest's four vote lights fly on out of the window, the result light to
// its lot with a trail and the camera chasing it, the others peeling away; and (effects 1–3) an air taxi crosses just ahead
// of the camera, a drone swarm beside the arc parts round it, and speed lines stream past while the camera is fast. Built in the city
// iframe's realm (main.ts `cityOpeningFlightFx`); the host page plans everything (holoCamera.js `resultFlightFx`) and passes
// one frame of world-space state, so these meshes hold no timeline of their own.

type V3 = [number, number, number];
export type FlightFxFrame = {
  /** Seconds on the host's fly-out timeline (opening time). */
  t: number;
  camera: V3;
  /** Unit direction of travel and speed (m/s). */
  forward: V3;
  speed: number;
  /** Flight progress past the glass, 0..1. */
  x: number;
  /** The air taxi is at `at` at time `time` and flies along `dir` at `speed` m/s. */
  craft: { at: V3; dir: V3; time: number; speed: number };
  /** The swarm hovers round `center`, across the camera's path along `axis`. */
  swarm: { center: V3; axis: V3 };
  /** The vote lights (holoCamera.js resultFlightLights), the first the result light in `color`. */
  lights: { pos: THREE.Vector3; level: number; size: number; trail: { pos: THREE.Vector3; level: number }[] }[];
  color: string;
};

const CRAFT_SCALE = 4, CRAFT_SHOWN = 1.6;          // seconds either side of its mark
const DRONES = 48, DRONE_SCALE = .55;               // quadFleet is 5.6 m across at scale 1: ≈ 3 m drones
const LINES = 140, LINE_REACH = 90;                 // speed lines in a tube round the camera, respawned ahead
const LIGHT_SPRITES = 32, LIGHT_ANGLE = .03, NEUTRAL = '#fff1d6';   // points for 4 lights and the result trail; min size in radians
const LIGHT_MAX_ANGLE = .12;   // max size in radians: near the camera (the hand-over at the glass) a light stays a light, not a glare
const hash = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const v = (a: V3) => new THREE.Vector3(...a);

export function buildFlightFx(scene: THREE.Scene) {
  const root = new THREE.Group();
  root.name = 'screen-flight-fx';
  root.visible = false;

  // 1. The air taxi: the city's own winged craft, with a light trail and wing-tip lights.
  const craft = new THREE.Group();
  craft.name = 'screen-flight-taxi';
  craft.scale.setScalar(CRAFT_SCALE);
  const shell = new THREE.MeshStandardMaterial({ color: '#e7eff2', roughness: .4, metalness: .2 });
  for (const { geometry, material } of wingedAirTaxiParts(shell)) craft.add(new THREE.Mesh(geometry, material));
  const glow = (color: string) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(3), transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  for (const [x, color] of [[-1.5, '#ff5a6e'], [1.5, '#5affb4']] as const) {
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), glow(color));
    tip.position.set(x, .12, .1);
    craft.add(tip);
  }
  // Trail: a tapered ribbon behind the craft (craft-local +z is its nose, as holoExterior.ts flies it), bright at the craft, gone at the end.
  const trailGeometry = new THREE.BufferGeometry();
  const trailLength = 9, trailWidth = .5;
  trailGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -trailWidth, .1, -.9, trailWidth, .1, -.9, 0, .1, -.9 - trailLength,
  ], 3));
  trailGeometry.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0, 0, 0], 3));
  const trail = new THREE.Mesh(trailGeometry, new THREE.MeshBasicMaterial({ color: new THREE.Color('#88e6ff').multiplyScalar(2.2),
    vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  craft.add(trail);
  root.add(craft);

  // 2. The swarm: the hub's quad drones, each with its own place in the loose cloud and its own bob.
  const fleet = quadFleet(root, DRONES, 'screen-flight-drones');
  const drones = Array.from({ length: DRONES }, (_, i) => ({
    across: (hash(i) - .5) * 30, up: (hash(i + 50) - .5) * 14, along: (hash(i + 100) - .5) * 26,
    phase: hash(i + 150) * Math.PI * 2, push: 13 + 9 * hash(i + 200),
  }));

  // 3. Speed lines: short streaks, head bright and tail dark, recycled ahead of the camera.
  const linePositions = new Float32Array(LINES * 6), lineColors = new Float32Array(LINES * 6);
  const lineGeometry = new THREE.BufferGeometry();
  lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3).setUsage(THREE.DynamicDrawUsage));
  lineGeometry.setAttribute('color', new THREE.BufferAttribute(lineColors, 3).setUsage(THREE.DynamicDrawUsage));
  const lines = new THREE.LineSegments(lineGeometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  lines.frustumCulled = false;
  root.add(lines);
  const heads: THREE.Vector3[] = [];

  // The vote lights: additive glow points, never smaller than LIGHT_ANGLE across, so the result light still reads far ahead.
  // Points, not Sprites (rex 2026-12-02: the trail sometimes went black): the city's GTAO pass hides Points and Lines while it
  // draws depth and normals, but draws a Sprite there as an opaque quad, so its occlusion darkened the glow (voteJourney.ts
  // draws its orbs as Points for the same reason). `size` is the glow's width in metres.
  const lightPositions = new Float32Array(LIGHT_SPRITES * 3), lightColors = new Float32Array(LIGHT_SPRITES * 3);
  const lightSizes = new Float32Array(LIGHT_SPRITES);
  const lightGeometry = new THREE.BufferGeometry();
  lightGeometry.setAttribute('position', new THREE.BufferAttribute(lightPositions, 3).setUsage(THREE.DynamicDrawUsage));
  lightGeometry.setAttribute('color', new THREE.BufferAttribute(lightColors, 3).setUsage(THREE.DynamicDrawUsage));
  lightGeometry.setAttribute('size', new THREE.BufferAttribute(lightSizes, 1).setUsage(THREE.DynamicDrawUsage));
  const viewport = new THREE.Vector2();
  const lightMaterial = new THREE.ShaderMaterial({
    uniforms: { map: { value: glowTexture() }, halfHeight: { value: 500 } },
    vertexShader: `attribute float size; attribute vec3 color; uniform float halfHeight; varying vec3 vColor;
      void main() { vColor = color; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = size * projectionMatrix[1][1] * halfHeight / max(.05, -mv.z); }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vColor;
      void main() { gl_FragColor = vec4(vColor, 1.) * texture2D(map, gl_PointCoord); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const lightPoints = new THREE.Points(lightGeometry, lightMaterial);
  lightPoints.frustumCulled = false;
  lightPoints.onBeforeRender = renderer => { lightMaterial.uniforms.halfHeight.value = renderer.getDrawingBufferSize(viewport).y / 2; };
  root.add(lightPoints);
  let seed = 0;
  scene.add(root);

  const pose = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), lift = new THREE.Vector3();
  const cam = new THREE.Vector3(), fwd = new THREE.Vector3(), p = new THREE.Vector3();
  /** A streak somewhere in the tube round the path, `ahead` metres in front of the camera. */
  const spawn = (head: THREE.Vector3, ahead: number) => {
    const angle = hash(seed++) * Math.PI * 2, radius = 5 + 16 * hash(seed++);
    side.crossVectors(fwd, up).normalize();
    lift.crossVectors(side, fwd).normalize();
    return head.copy(cam).addScaledVector(fwd, ahead).addScaledVector(side, radius * Math.cos(angle)).addScaledVector(lift, radius * Math.sin(angle));
  };

  return {
    hide() { root.visible = false; heads.length = 0; },
    update(frame: FlightFxFrame) {
      root.visible = true;
      cam.set(...frame.camera); fwd.set(...frame.forward);
      const { t, x } = frame;

      let used = 0;
      const tint = new THREE.Color();
      const place = (pos: THREE.Vector3, size: number, level: number, color: string) => {
        // Only a light right in the lens fades (the hand-over from the room keeps them in view from the glass on).
        level *= THREE.MathUtils.smoothstep(cam.distanceTo(pos), .4, 1.2);
        if (used >= LIGHT_SPRITES || level < .003) return;
        pos.toArray(lightPositions, used * 3);
        tint.set(color).multiplyScalar(2.4 * level).toArray(lightColors, used * 3);
        const distance = cam.distanceTo(pos);
        lightSizes[used++] = Math.min(Math.max(size, distance * LIGHT_ANGLE * size / 2.5), distance * LIGHT_MAX_ANGLE);
      };
      frame.lights.forEach((light, i) => {
        const color = i ? NEUTRAL : frame.color;
        place(light.pos, light.size * (i ? 1 : 1.15 + .15 * Math.sin(t * 4)), light.level, color);
        for (const ghost of light.trail) place(ghost.pos, light.size * .7, ghost.level, color);
      });
      lightGeometry.setDrawRange(0, used);
      for (const name of ['position', 'color', 'size']) lightGeometry.attributes[name].needsUpdate = true;

      // 1. The taxi on its straight line through its mark, banked into its pass.
      const dt = t - frame.craft.time;
      craft.visible = Math.abs(dt) < CRAFT_SHOWN;
      if (craft.visible) {
        const dir = v(frame.craft.dir);
        craft.position.copy(v(frame.craft.at)).addScaledVector(dir, frame.craft.speed * dt);
        // Nose (+z) along `dir`, wings rolled a little toward the camera's side.
        craft.lookAt(p.copy(craft.position).add(dir));
        craft.rotateZ(-.3);
      }

      // 2. Drones part as the camera nears: each slides out from the path axis, tilting away, then settles.
      const swarmShown = x > .08 && x < .9;
      fleet.show(swarmShown);
      if (swarmShown) {
        const center = v(frame.swarm.center), axis = v(frame.swarm.axis);
        side.crossVectors(axis, up).normalize();
        lift.crossVectors(side, axis).normalize();
        drones.forEach((d, i) => {
          p.copy(center).addScaledVector(side, d.across).addScaledVector(lift, d.up).addScaledVector(axis, d.along);
          const ahead = p.clone().sub(cam).dot(axis);
          const part = 1 - THREE.MathUtils.smoothstep(ahead, 12, 75);
          const out = new THREE.Vector2(d.across, d.up);
          if (out.lengthSq() < 1) out.set(Math.cos(d.phase), Math.sin(d.phase));
          out.normalize();
          p.addScaledVector(side, out.x * d.push * part).addScaledVector(lift, out.y * d.push * part + 2.5 * part)
            .addScaledVector(up, .4 * Math.sin(t * 2.1 + d.phase));
          pose.position.copy(p);
          pose.rotation.set(.35 * part * out.y, Math.atan2(axis.x, axis.z) + d.phase * .2, -.45 * part * out.x);
          pose.scale.setScalar(DRONE_SCALE);
          fleet.set(i, pose);
        });
        fleet.flush();
      }

      // 3. Streaks only while fast: their length follows the speed, the whole set fades in and out with it.
      const level = THREE.MathUtils.smoothstep(frame.speed, 25, 90) * (1 - THREE.MathUtils.smoothstep(x, .7, .9));
      lines.visible = level > .01;
      if (!lines.visible) { heads.length = 0; return; }
      if (!heads.length) for (let i = 0; i < LINES; i++) heads.push(spawn(new THREE.Vector3(), (i / LINES) * LINE_REACH));
      const length = Math.min(14, frame.speed * .09);
      heads.forEach((head, i) => {
        if (head.clone().sub(cam).dot(fwd) < -4) spawn(head, LINE_REACH * (.8 + .2 * hash(seed++)));
        const k = i * 6, shade = level * (.35 + .65 * hash(i + 300));
        linePositions.set([head.x, head.y, head.z, head.x - fwd.x * length, head.y - fwd.y * length, head.z - fwd.z * length], k);
        lineColors.set([.75 * shade, .9 * shade, shade, 0, 0, 0], k);
      });
      lineGeometry.attributes.position.needsUpdate = lineGeometry.attributes.color.needsUpdate = true;
    },
  };
}

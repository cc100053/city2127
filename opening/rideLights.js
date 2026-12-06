import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CROSS_WINDOW } from './holoCamera.js';
import { glowMap, PHASE, voteLightState } from './voteLights.js';
import { glowTexture, TRAIL, TRAIL_CLOUDS, trailPoints, trailSeeds } from './venueRoom.js';
import { FAN, join, MIN_ANGLE, orbState } from '../src/timeJumpOrbs.ts';
import { rideCourse } from '../src/timeJumpRide.ts';

// The time jump's vote lights through the 4D ride (rex 2026-12-06: they must look the same either side of the glass). The room
// canvas keeps drawing them after the crossing, with the room's own sprites, trail particles (the same seeds, venueRoom.js) and
// bloom, over the city iframe; the city only says where they are (src/timeJumpOrbs.ts orbState). Everything is in the window's
// local metres, like the room: a trail particle that left the pad is the same particle out over the city.
//
// A trail follows its light's recent path as the room's do. Out in the city that path is carried along with the camera (so a light
// that keeps pace with the camera still trails behind it) and stretched back along the travel by STREAK light sizes, both growing in
// over the first CARRY seconds so the trails leave the glass exactly as the room drew them.
const STREAK = 16, CARRY = 1.2;
/** Opening time of the demo send (venueRoom.js demoEvents: station A sends at .55 s); the trails' age counts from it. */
const SENT = .55;
const ROOM_LIGHT = .26;

const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);

export function createRideLights(renderer) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .05, 20000);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  // The room's bloom (opening.js prepareVenueRoom), adding to colour only so the frame stays clear over the city.
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .3, .3, 1.6);
  Object.assign(bloom.blendMaterial, {
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  addEventListener('resize', () => composer.setSize(innerWidth, innerHeight));

  const map = glowMap(), sprites = PHASE.map(() => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false }));
    scene.add(sprite);
    return sprite;
  });
  const glow = glowTexture();
  const clouds = TRAIL_CLOUDS.map(([perLight, size, bright]) => {
    const seeds = trailSeeds(perLight), points = trailPoints(seeds.length, size, glow);
    scene.add(points);
    return { seeds, size, bright, points };
  });

  const toWindow = new THREE.Matrix4(), rotation = new THREE.Matrix3(), p = new THREE.Vector3(), tint = new THREE.Color();
  const blue = new THREE.Color('#4f8dff'), lightColor = new THREE.Color();
  return {
    /** Ride time `e` (0 at the glass) with the city's ride pose; `setup` the city's orb setup (opening.js orbSetup); `cityToWindow`
     *  the window's inverse placement; `lights` voteLightState's options (the four colours). Renders into the room canvas. */
    draw(e, pose, setup, cityToWindow, lights) {
      toWindow.copy(cityToWindow);
      const scale = 1 / toWindow.getMaxScaleOnAxis();   // city metres per window metre
      rotation.setFromMatrix4(toWindow);
      const roomT = CROSS_WINDOW + e, sent = roomT - SENT;
      const here = rideCourse(e), carry = smooth(0, CARRY, e) * (1 - smooth(FAN[0], FAN[0] + 1, e));
      const ahead = here.ahead.clone().applyMatrix3(rotation).normalize();
      const cameraWin = here.position.clone().applyMatrix4(toWindow);
      // The lights at opening time tt, window-local: the room's own before the glass, the city's after it.
      const memo = new Map();
      const lightsAt = tt => {
        const key = Math.round(tt * 240);
        if (!memo.has(key)) {
          memo.set(key, tt < CROSS_WINDOW ? voteLightState(Math.max(0, tt), null, lights).map(light => ({ ...light, grow: 1 }))
            : orbState(tt - CROSS_WINDOW, setup).map((orb, i) => ({
              pos: orb.pos.applyMatrix4(toWindow), level: orb.level * (.75 + .25 * Math.sin(tt * 5 + PHASE[i])),
              color: orb.color, grow: orb.size / scale / ROOM_LIGHT,
            })));
        }
        return memo.get(key);
      };
      const eye = new THREE.Vector3(...pose.position).applyMatrix4(toWindow), now = lightsAt(roomT);
      now.forEach((light, i) => {
        const sprite = sprites[i];
        sprite.position.copy(light.pos);
        const far = sprite.position.distanceTo(eye) * MIN_ANGLE * join(e);
        sprite.scale.setScalar(Math.max(ROOM_LIGHT * light.grow, far) * (1.15 + .15 * Math.sin(roomT * 4 + i)));
        sprite.material.color.set(light.color).multiplyScalar(1.6 * light.level);
        sprite.visible = light.level > .002;
      });
      for (const { seeds, size, bright, points } of clouds) {
        const position = points.geometry.attributes.position.array, colour = points.geometry.attributes.color.array;
        const grow = now[0].grow;
        points.material.size = size * grow;
        seeds.forEach((seed, k) => {
          const tt = roomT - seed.lag, light = lightsAt(tt)[seed.light];
          p.copy(light.pos);
          // Carried with the camera and streaked back along the travel (window-local), as the trail leaves the glass.
          const since = Math.max(0, tt - CROSS_WINDOW);
          p.addScaledVector(cameraWin.clone().sub(rideCourse(since).position.applyMatrix4(toWindow)), carry);
          p.addScaledVector(ahead, -carry * STREAK * ROOM_LIGHT * grow * seed.lag / TRAIL);
          // The room's swirl round the path (venueRoom.js hal223Tablets), grown with the light.
          const radius = (seed.radius * (1 - .7 * smooth(.7, 2.4, sent)) + .012) * light.grow, a = seed.angle + seed.spin * tt;
          p.x += radius * Math.cos(a); p.z += radius * Math.sin(a); p.y += .35 * radius * Math.sin(a * 1.7);
          p.toArray(position, k * 3);
          let level = bright * Math.pow(1 - seed.lag / TRAIL, 1.3) * (.65 + .35 * Math.sin(seed.twinkle * roomT + seed.angle));
          level *= Math.min(1, light.level * 1.4);
          tint.copy(blue).lerp(lightColor.set(light.color), smooth(1, 2.4, sent));
          colour[k * 3] = tint.r * level; colour[k * 3 + 1] = tint.g * level; colour[k * 3 + 2] = tint.b * level;
        });
        points.geometry.attributes.position.needsUpdate = points.geometry.attributes.color.needsUpdate = true;
      }
      camera.fov = pose.fov;
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      camera.position.copy(eye);
      camera.up.set(...pose.up).applyMatrix3(rotation).normalize();
      camera.lookAt(new THREE.Vector3(...pose.target).applyMatrix4(toWindow));
      composer.render();
    },
  };
}

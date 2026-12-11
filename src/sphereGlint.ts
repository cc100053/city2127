import * as T from 'three';

// Sun glint on the 2027 Fuji TV sphere for the big screen's idle sweep (rex 2026-12-11, idle polish D): a small star sits where the
// sun's mirror image falls on the ball (the half-way direction between sun and camera) and catches as the sweep nears its far end,
// where the whole ball stands clear (opening/idleOrbit.js glintOf); the city dims it with the daylight.

/** The 2027 sphere (FUJI27_sphere_* in odaiba2027_fuji.glb): centre and radius, metres. */
export const SPHERE = { centre: new T.Vector3(14, 135, 43.5), radius: 22 };

/** The point on the sphere where the sun mirrors toward the camera. */
export function glintPoint(camera: T.Vector3, sunDir: T.Vector3, out = new T.Vector3()) {
  const view = out.copy(camera).sub(SPHERE.centre).normalize();
  return view.add(sunDir).normalize().multiplyScalar(SPHERE.radius).add(SPHERE.centre);
}
/** The sprite stands this far toward the camera from the glint point, so the ball does not clip its lower half. */
const PROUD = 12;
const _toward = new T.Vector3();

function starTexture() {
  const size = 128, canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!, c = size / 2;
  const core = g.createRadialGradient(c, c, 0, c, c, c);
  core.addColorStop(0, 'rgba(255,255,255,1)'); core.addColorStop(.1, 'rgba(255,255,250,1)'); core.addColorStop(.22, 'rgba(255,240,215,.55)'); core.addColorStop(.5, 'rgba(255,214,160,.1)'); core.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = core; g.fillRect(0, 0, size, size);
  // Two thin rays, like a lens catching the highlight.
  for (const [w, h] of [[size, 4], [4, size * .7]]) {
    const ray = g.createLinearGradient(c - w / 2, c - h / 2, c + w / 2, c + h / 2);
    ray.addColorStop(0, 'rgba(255,240,210,0)'); ray.addColorStop(.5, 'rgba(255,246,228,1)'); ray.addColorStop(1, 'rgba(255,240,210,0)');
    g.fillStyle = ray; g.fillRect(c - w / 2, c - h / 2, w, h);
  }
  const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

/** The glint sprite; `update` places it each frame, hidden at amount 0. */
export function buildSphereGlint(scene: T.Scene) {
  const material = new T.SpriteMaterial({ map: starTexture(), blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 });
  const sprite = new T.Sprite(material); sprite.name = 'z27-fuji-glint'; sprite.visible = false; sprite.renderOrder = 5;
  scene.add(sprite);
  return {
    update(camera: T.Vector3, sunDir: T.Vector3, amount: number) {
      sprite.visible = amount > .003;
      if (!sprite.visible) return;
      glintPoint(camera, sunDir, sprite.position);
      sprite.position.add(_toward.copy(camera).sub(sprite.position).setLength(PROUD));
      // A little shimmer so it reads as light, not a sticker; size in metres, seen from ≈ 900 m (the ball is 44 m across).
      const shimmer = .9 + .1 * Math.sin(performance.now() / 260);
      material.opacity = amount * shimmer;
      sprite.scale.setScalar(26 + 16 * amount);
    },
  };
}

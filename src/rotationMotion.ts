// Function motion for the rotation models whose GLBs ship named moving parts (nine-question siting, phase 2, 2026-12-03): each
// mechanism shows what the building does, slowly enough to read from the big screen. Driven from the city clock `now` (seconds),
// so review captures at a held `reviewTime` stay repeatable; reduced motion holds every part at its authored pose.
//   Q02-A hydro terrace   the four water wheels turn in the falls.
//   Q06-A shelter         the shell, roof and bogies sweep along the ring track, turning the closed side to the weather.
//   Q06-B floating civic  the hull rides a slow swell; the shore lift runs between promenade and bridge (q06LiftMotion).
//   Q06-C vortex station  the 34 shore turbines spin, the white vortex winds up and its cloud drifts round.
//   Q07-A tensegrity      the glass lift car climbs the outer strut and comes back down.
//   Q08-A solar furnace   sparks swirl and pulse brightly in the furnace; ripples turn on its pool.
//   Q08-C spiral hill     the mist turns over the composting channel.
import { AdditiveBlending, Mesh, MeshBasicMaterial, SphereGeometry, type Object3D } from 'three';

type Motion = (now: number) => void;
type Mover = { names: readonly string[]; prepare: (model: Object3D) => Motion | undefined };

const parts = (model: Object3D, names: readonly string[]) => names.map(name => model.getObjectByName(name));
const spinY = (parts: (Object3D | undefined)[], rate: number) => {
  const base = parts.map(part => part?.rotation.y ?? 0);
  return (now: number) => parts.forEach((part, i) => { if (part) part.rotation.y = base[i] + now * rate; });
};

export const ROTATION_MOVERS: Readonly<Record<string, Mover>> = {
  'q02a-hydro-terrace': {
    names: ['q02a_wheel0', 'q02a_wheel1', 'q02a_wheel2', 'q02a_wheel3'],
    // Each wheel mesh is thin along its own y: it turns about that axis inside its tilted pivot.
    prepare: model => spinY(parts(model, ['q02a_wheel0', 'q02a_wheel1', 'q02a_wheel2', 'q02a_wheel3']), -.7),
  },
  'q11a-rotating-shell-shelter': {
    names: ['MOVING'],
    // The shell turns its closed side to the weather: a slow ±15° sweep round the authored pose, so the open terraces still face
    // the headline camera whenever a result lands (a full turn would show only the closed shell for half of every 4 minutes).
    prepare: model => {
      const [moving] = parts(model, ['MOVING']);
      if (!moving) return undefined;
      const yaw = moving.rotation.y;
      return now => { moving.rotation.y = yaw + .26 * Math.sin(now * Math.PI * 2 / 90); };
    },
  },
  'q11b-floating-civic': {
    names: ['FLOAT'],
    prepare: model => {
      const float = model.getObjectByName('FLOAT');
      if (!float) return undefined;
      const { y } = float.position, roll = float.rotation.z;
      return now => {
        float.position.y = y + .12 * Math.sin(now * Math.PI * 2 / 11);
        float.rotation.z = roll + .006 * Math.sin(now * Math.PI * 2 / 17);
      };
    },
  },
  'q11c-vortex-power-station': {
    names: ['ROTORS', 'VORTEX', 'CLOUD'],
    prepare: model => {
      const rotors = model.getObjectByName('ROTORS')?.children ?? [];
      // Horizontal-axis rotors: the blades lie in each rotor's local y–z plane, so they turn about local x.
      const spinRotors = (now: number) => rotors.forEach((rotor, i) => { rotor.rotation.x = now * 1.6 + i * .7; });
      const vortex = spinY(parts(model, ['VORTEX_CORE', 'VORTEX_BANDS', 'VORTEX_ROPES', 'VORTEX_SKIRT', 'VORTEX_MIST']), .35);
      const counter = spinY(parts(model, ['VORTEX_BANDS']), .25);
      const cloud = spinY(parts(model, ['CLOUD_DISC', 'CLOUD_WISP']), -.05);
      return now => { spinRotors(now); vortex(now); counter(now); cloud(now); };
    },
  },
  'q10a-solar-furnace-nocrown': {
    names: ['FURNACE_SPARKS', 'POOL_RIPPLES', 'POOL_MIST'],
    prepare: model => {
      const [spark] = parts(model, ['FURNACE_SPARKS']);
      const sparks = spinY([spark], .6), pool = spinY(parts(model, ['POOL_RIPPLES']), .08);
      const mist = spinY(parts(model, ['POOL_MIST']), -.05);
      // Read from the wide shot (phase 2 review): a warm glow breathes in the glass sphere every 4 s and the sparks brighten with it.
      // The lot fade takes over the spark finish, so the brightness is applied per draw. The sparks' origin is on the ground, 42 m
      // under the cloud, so they are never scaled.
      let pulse = 0;
      // An additive core of light inside the glass sphere (a sprite drew as a dark square through the post passes). The lot fade
      // takes over its finish like the sparks', so its opacity is set per draw.
      const halo = new Mesh(new SphereGeometry(9, 24, 16), new MeshBasicMaterial({
        color: '#ffc879', blending: AdditiveBlending, transparent: true, depthWrite: false,
      }));
      halo.position.set(0, 54, 0);
      halo.renderOrder = 3;
      halo.name = 'q10a-furnace-glow';
      model.add(halo);
      halo.onBeforeRender = (_r, _s, _c, _g, material) => { material.opacity = .25 + .5 * pulse; };
      if (spark instanceof Mesh) spark.onBeforeRender = (_r, _s, _c, _g, material) => {
        if ('emissiveIntensity' in material) (material as { emissiveIntensity: number }).emissiveIntensity = 2 + 4 * pulse;
      };
      return now => {
        sparks(now); pool(now); mist(now);
        pulse = .5 + .5 * Math.sin(now * Math.PI / 2);
        halo.scale.setScalar(.85 + .3 * pulse);
      };
    },
  },
  'q10c-spiral-soil-hill': {
    names: ['CHANNEL_MIST'],
    prepare: model => spinY(parts(model, ['CHANNEL_MIST']), .07),
  },
  'q06a-tensegrity-floors-2127': {
    names: ['q06a_lift_car'],
    prepare: model => {
      const car = model.getObjectByName('q06a_lift_car');
      if (!car) return undefined;
      // 28 s round trip: 4 s waiting at street level, 10 s up to the top floor, 4 s there, 10 s down.
      const { y } = car.position, low = .3 - y, high = 33 - y;
      return now => {
        const t = now % 28, ease = (u: number) => u * u * (3 - 2 * u);
        const k = t < 4 ? 0 : t < 14 ? ease((t - 4) / 10) : t < 18 ? 1 : 1 - ease((t - 18) / 10);
        car.position.y = y + low + (high - low) * k;
      };
    },
  },
};

const running: { root: Object3D; motion: Motion }[] = [];

/** Names under which `bake` must keep a model's meshes separate: they belong to a moving part. */
export function movingMeshes(id: string, model: Object3D) {
  const mover = ROTATION_MOVERS[id], keep = new Set<Mesh>();
  for (const name of mover?.names ?? []) model.getObjectByName(name)?.traverse(object => { if (object instanceof Mesh) keep.add(object); });
  return keep;
}

/** Registers `model`'s motion (before it is baked); `root` is what the lot shows or hides. Returns whether it has one. */
export function startRotationMotion(id: string, model: Object3D, root: Object3D = model) {
  const motion = ROTATION_MOVERS[id]?.prepare(model);
  if (motion) running.push({ root, motion });
  return Boolean(motion);
}

/** Registers a motion built outside the GLB table (the Q06-B lift car), run while `root` is shown. */
export function addRotationMotion(root: Object3D, motion: Motion) {
  running.push({ root, motion });
}

/** Runs every registered motion whose model is shown; nothing under reduced motion. */
export function updateRotationMotion(now: number, reducedMotion: boolean) {
  if (reducedMotion) return;
  for (const { root, motion } of running) if (root.visible) motion(now);
}

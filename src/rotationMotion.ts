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
// Moving parts split in Blender (2026-12-03, branch claude/project-thread-c5z02e):
//   Q03-A drawer housing  each car drawer rides its masts down to the street, the car rolls out and back, the drawer lifts it home.
//   Q04-A pod tower       the fourteen single-rider capsules run up and down their glass tubes round the core.
//   Q04-B sky village     the three cabins in the glass trunk each serve their own band of the tree.
//   Q04-C shared floors   no outside mechanism: residents walk the open floors (q04cResidents in siteSurrounds.ts).
//   Q07-C strata tower    crane drones bring the next slab in over the roof, set it on the joint posts and take it back out.
//   Q08-B material bank   a forming arm swings slats from the stock to the bench; the cart takes the finished bench over the
//                         bridge to the street lift and comes back empty.
import { AdditiveBlending, Mesh, MeshBasicMaterial, SphereGeometry, type Object3D } from 'three';

type Motion = (now: number) => void;
type Mover = { names: readonly string[]; prepare: (model: Object3D) => Motion | undefined };

const parts = (model: Object3D, names: readonly string[]) => names.map(name => model.getObjectByName(name));
const spinY = (parts: (Object3D | undefined)[], rate: number) => {
  const base = parts.map(part => part?.rotation.y ?? 0);
  return (now: number) => parts.forEach((part, i) => { if (part) part.rotation.y = base[i] + now * rate; });
};

/** Eased piecewise path through `[time, value]` keys (times ascending from 0, last time = the loop length): holds between equal
 *  values, smoothsteps between different ones. */
export const keyed = (keys: readonly (readonly [number, number])[]) => (now: number) => {
  const length = keys[keys.length - 1][0], t = ((now % length) + length) % length;
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < t) i++;
  const [t0, v0] = keys[i - 1], [t1, v1] = keys[i], u = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 1;
  return v0 + (v1 - v0) * u * u * (3 - 2 * u);
};

export const ROTATION_MOVERS: Readonly<Record<string, Mover>> = {
  'drawer-housing-2127': {
    names: ['q03a_drawer_0', 'q03a_drawer_1'],
    // Q03-A: each projecting drawer carries its car down the facade masts to the street; the car rolls out onto the forecourt,
    // waits, rolls back in and the drawer lifts it home. 48 s loop, the two drawers half a loop apart (split_drawers.py).
    prepare: model => {
      const lift = keyed([[0, 0], [6, 0], [14, 1], [34, 1], [42, 0], [48, 0]]);
      const roll = keyed([[0, 0], [17, 0], [22, 1], [27, 1], [32, 0], [48, 0]]);
      const moves = [0, 1].map(k => {
        const drawer = model.getObjectByName(`q03a_drawer_${k}`), car = model.getObjectByName(`q03a_car_${k}`);
        if (!drawer || !car) return undefined;
        const home = drawer.position.y, { y, z } = car.position, phase = k * 24;
        // Out 6 m through the drawer's open end (+z); the deck sits `y` above the drawer floor, so the car drives down a 2.4 m ramp.
        return (now: number) => {
          drawer.position.y = home * (1 - lift(now + phase));
          const out = 6 * roll(now + phase);
          car.position.z = z + out;
          car.position.y = y * (1 - Math.min(1, Math.max(0, (out - 1.2) / 2.4)));
        };
      });
      if (moves.some(move => !move)) return undefined;
      return now => moves.forEach(move => move!(now));
    },
  },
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
  'q10b-material-bank': {
    names: ['FORMING_ARM_0', 'FORMING_ARM_1', 'BRIDGE_CART'],
    // Q08-B: in the forming room one arm swings between the slat stock and the jig, setting each new seat slat on the bench,
    // while the other steadies the frame; the cart takes the finished bench out along the glass bridge, the bench slides into
    // the lift tower and goes down to the street, and the cart comes back empty for the next one (build_material_bank.py).
    prepare: model => {
      const arm0 = model.getObjectByName('FORMING_ARM_0'), arm1 = model.getObjectByName('FORMING_ARM_1');
      const cart = model.getObjectByName('BRIDGE_CART'), bench = model.getObjectByName('FINISHED_BENCH_ON_CART');
      const stops = model.getObjectByName('BRIDGE_TRACK')?.children ?? [];
      if (!arm0 || !arm1 || !cart || !bench || stops.length < 2) return undefined;
      const swing = keyed([[0, 0], [7, 0], [11, -1.7], [14, -1.7], [18, 0], [20, 0]]);
      const steady = keyed([[0, 0], [5, .22], [9, .22], [14, -.1], [18, 0], [24, 0]]);
      const a0 = arm0.rotation.y, a1 = arm1.rotation.y;
      // Track by arc length along the exported stops (x–z; the deck is level).
      const points = stops.map(stop => stop.position), lengths = [0];
      for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
      const total = lengths[lengths.length - 1], deck = cart.position.y, seat = bench.position.clone();
      const along = (s: number) => {
        let i = 1;
        while (i < points.length - 1 && lengths[i] < s) i++;
        const p = points[i - 1], q = points[i], u = (s - lengths[i - 1]) / Math.max(1e-6, lengths[i] - lengths[i - 1]);
        cart.position.set(p.x + (q.x - p.x) * u, deck, p.z + (q.z - p.z) * u);
        cart.rotation.y = Math.atan2(-(q.z - p.z), q.x - p.x);
      };
      // 60 s: 0–3 s the handover lift lowers the bench onto the cart, 3–20 s out to the lift, 20–24 s the bench slides into the
      // tower, 24–34 s down to the street, 35–52 s the cart runs back, 56 s the next bench waits on the handover table.
      const run = keyed([[0, 0], [3, 0], [20, 1], [35, 1], [52, 0], [60, 0]]);
      const slide = keyed([[0, 0], [20, 0], [24, 3.9], [34, 3.9], [35, 0], [60, 0]]);
      const drop = keyed([[0, .4], [3, 0], [24, 0], [34, -30], [35, -30], [36, 0], [56, 0], [56.01, .4], [60, .4]]);
      return now => {
        arm0.rotation.y = a0 + swing(now);
        arm1.rotation.y = a1 + steady(now);
        along(total * run(now));
        const t = ((now % 60) + 60) % 60;
        bench.visible = t < 34.5 || t > 56;
        bench.position.set(seat.x + slide(now), seat.y + drop(now), seat.z);
      };
    },
  },
  'q04a-suspended-pod-tower': {
    names: ['LIFT_CAPSULES'],
    // Q04-A: each of the fourteen glass tubes round the core runs its single-rider capsule between the plaza hall and the crown,
    // where the bridges to the hanging rooms leave; pauses at both ends, the tubes out of step (build_suspended_pod_tower.py).
    prepare: model => {
      const capsules = model.getObjectByName('LIFT_CAPSULES')?.children ?? [];
      if (!capsules.length) return undefined;
      const ride = keyed([[0, 0], [5, 0], [16, 1], [21, 1], [32, 0]]);
      return now => capsules.forEach((capsule, i) => { capsule.position.y = 5.6 + 40.8 * ride(now * (.85 + i % 4 * .06) + i * 7.3); });
    },
  },
  'q04b-sky-village': {
    names: ['LIFT_CABIN_1', 'LIFT_CABIN_2', 'LIFT_CABIN_3'],
    // Q04-B: the three cabins in the glass trunk each serve their own band of the tree (low, middle, crown), so they never
    // meet: each rides between its band's lowest and highest platforms on its own period, pausing at both ends.
    prepare: model => {
      const bands = [[-2.6, 5.5, 26], [-1.9, 10.1, 34], [-2.4, 12.4, 40]] as const;
      const cabins = bands.map(([low, high, period], i) => {
        const cabin = model.getObjectByName(`LIFT_CABIN_${i + 1}`);
        if (!cabin) return undefined;
        const ride = keyed([[0, 0], [period * .2, 0], [period * .5, 1], [period * .7, 1], [period, 0]]), { y } = cabin.position;
        return (now: number) => { cabin.position.y = y + low + (high - low) * ride(now + i * 7); };
      });
      if (cabins.some(cabin => !cabin)) return undefined;
      return now => cabins.forEach(cabin => cabin!(now));
    },
  },
  'q06c-strata-tower-2127': {
    names: ['q06c_lift'],
    // Q07-C: four crane drones bring the next era's slab in from behind the tower (60 m back, 80 m up), cross over the roof,
    // lower it onto the joint posts (the corner locators flash on landing), hold, then lift it back out (build_strata_tower.py
    // gives the path). Rotors spin all the time; the navigation lights blink slowly in flight and fast just before landing.
    prepare: model => {
      const lift = model.getObjectByName('q06c_lift');
      if (!lift) return undefined;
      const rotors = lift.children.filter(part => /^q06c_rotor_\d+$/.test(part.name));
      const nav = model.getObjectByName('q06c_navlight'), glow = model.getObjectByName('q06c_slab_glow');
      // 70 s loop: 0–18 s glide in, 18–26 s down, 26–40 s landed, 40–48 s up, 48–66 s glide out, 66–70 s out of view.
      const back = keyed([[0, 1], [18, 0], [48, 0], [66, 1], [70, 1]]);
      const height = keyed([[0, 80], [18, 74], [26, 66], [40, 66], [48, 74], [66, 80], [70, 80]]);
      return now => {
        lift.position.set(0, height(now), -60 * back(now));
        rotors.forEach((rotor, i) => { rotor.rotation.y = now * 9 + i; });
        const t = ((now % 70) + 70) % 70, landing = t > 22 && t < 26;
        if (nav) nav.visible = landing ? now * 4 % 1 < .5 : now % 1.6 < .4;
        if (glow) glow.visible = t > 26 && t < 30 && now * 2 % 1 < .6;
      };
    },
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

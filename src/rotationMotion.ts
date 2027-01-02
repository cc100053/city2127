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
//   Q04-A pod tower       lit capsules dock at a dwelling's bridge; a light crosses the bridge and the hanging room glows.
//   Q04-B sky village     the three cabins in the glass trunk each serve their own band of the tree.
//   Q04-C shared floors   no outside mechanism: residents walk the open floors (q04cResidents in siteSurrounds.ts).
//   Q07-C strata tower    crane drones set two new slabs on the roof, one floor above the other; the built floors hold, then fade.
//   Q08-B material bank   lit chair pods ride the intake tubes, sorted material pulses along the library glass to the forming
//                         room, the jig glows as an arm sets each slat; the cart takes the finished bench over the bridge to the
//                         street lift and comes back empty.
//   Q01-A sky-port tower  two pods (berths F2 L06 and L12, half a loop apart) fly in, turn at the berth mouth, back in, dock,
//                         slide out and fly off; the two waiting pods hover off F1. Each flying pod double-flashes a guide strobe
//                         and its berth mouth's guide ring blinks while it comes in, then holds steady while it is docked (R3).
//   Q01-B water station   the foil boat runs in from the bay, sets down and sidesteps into berth B2, backs out, turns at the
//                         mouth and runs back out on its foils.
//   Q01-C sea-ramp        the city's train-2127 climbs out of the sea up the ramp, stops at the platform, the platform doors
//                         open and close, and it runs back down into the sea; the gate lights while the cars pass, foam swells
//                         and churns at the waterline, and water streams off the cars between the sea and the gate (R3; q01Train
//                         in q01Station.ts loads the train and its path, q01StationParts keeps the drip template).
import { q03Surface } from './q03Ground.ts';
import { AdditiveBlending, Box3, type BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, type Material, Matrix4, Mesh, MeshBasicMaterial, Quaternion, RingGeometry, SphereGeometry, TorusGeometry, Vector3, type Object3D } from 'three';
import { clearOfCamera } from './nearCamera.ts';
import { beatClock, touring } from './tourBeat.ts';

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

/** Path stops in name order (zero-padded indices). */
const byName = (stops: Object3D[] = []) => [...stops].sort((a, b) => a.name < b.name ? -1 : 1);

/** Point at arc fraction `f` (0..1) along `points` (straight segments, measured in 3D). */
const polyline = (points: readonly Vector3[]) => {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  const total = lengths[lengths.length - 1];
  return (f: number, out: Vector3) => {
    const s = total * Math.min(1, Math.max(0, f));
    let i = 1;
    while (i < points.length - 1 && lengths[i] < s) i++;
    return out.lerpVectors(points[i - 1], points[i], (s - lengths[i - 1]) / Math.max(1e-6, lengths[i] - lengths[i - 1]));
  };
};

/** A lit marker (a pod of chairs, a pulse of sorted material, the jig's glow) that reads from the wide shot against the pale
 *  facade. The lot fade takes over a mesh's finish, so colour and opacity are set per draw from `look`. */
const beacon = (parent: Object3D, name: string, radius: number, look: { color: string; opacity: number },
  geometry: BufferGeometry = new SphereGeometry(radius, 16, 10)) => {
  const color = new Color(look.color);
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false }));
  mesh.name = name;
  mesh.renderOrder = 3;
  mesh.onBeforeRender = (_r, _s, _c, _g, material) => {
    if (material instanceof MeshBasicMaterial) material.color.copy(color);
    material.opacity = look.opacity;
  };
  parent.add(mesh);
  return mesh;
};

/** Applies `motion` once at `held` so the first frame and reduced motion show a composed pose rather than the review pose. */
const heldAt = (motion: Motion, held: number) => { motion(held); return motion; };
const smooth = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

/** Path stop in a q12c_train_path.json (every 0.5 m of s, GLB three.js metres). */
export type TrainPath = { s_portal: number; points: { s: number; three: [number, number, number] }[] };

export const ROTATION_MOVERS: Readonly<Record<string, Mover>> = {
  'q12a-sky-port-tower-2127': {
    names: ['q12a_pod_arrive', 'q12a_pod_depart', 'q12a_pod_wait_1', 'q12a_pod_wait_2'],
    // Berth geometry from build_q12a_citypod.py: the arrive pod is 70 % slid into F2 L06, nose out along the face normal. The
    // turn point H is 6.615 m further out, the docked pose 2.835 m further in and 0.3 m lower; L12 is 28.8 m above L06.
    // 30 s loop: hover-turn far out (0–2 s), fly in nose first (2–9 s), turn at H (9–11 s), back in and dock (11–13.5 s),
    // docked (to 17 s), slide out (17–19.5 s), fly off nose first and climbing (20–27 s). The L12 pod runs half a loop later.
    prepare: model => {
      const [arrive, depart, ...waiting] = parts(model, ['q12a_pod_arrive', 'q12a_pod_depart', 'q12a_pod_wait_1', 'q12a_pod_wait_2']);
      if (!arrive || !depart) return undefined;
      const yaw = arrive.rotation.y, out = new Vector3(0, 0, -1).applyQuaternion(arrive.quaternion), up = new Vector3(0, 1, 0);
      const berth = (lift: number) => {
        const h = arrive.position.clone().addScaledVector(out, 6.615).addScaledVector(up, lift);
        return { far: h.clone().addScaledVector(out, 60).addScaledVector(up, 20), h, dock: h.clone().addScaledVector(out, -9.45).addScaledVector(up, -.3) };
      };
      const fly = keyed([[0, 0], [2, 0], [9, 1], [20, 1], [27, 0], [30, 0]]);
      const slide = keyed([[0, 0], [11, 0], [13.5, 1], [17, 1], [19.5, 0], [30, 0]]);
      // On the tour (rex 2026-12-11: the second shot must show what the tower is for) the docked pod waits 1 s instead of 3.5, so
      // the pod that backed in during the first shot slides out (14.5–16.5 s) and flies off over the bay (16.5–23.5 s) in the second.
      const tourFly = keyed([[0, 0], [2, 0], [9, 1], [16.5, 1], [23.5, 0], [30, 0]]);
      const tourSlide = keyed([[0, 0], [11, 0], [13.5, 1], [14.5, 1], [16.5, 0], [30, 0]]);
      const turn = keyed([[0, 0], [2, Math.PI], [9, Math.PI], [11, Math.PI * 2], [30, Math.PI * 2]]);
      const pods = [{ pod: arrive, at: berth(0), phase: 0 }, { pod: depart, at: berth(28.8), phase: 15 }];
      const bob = waiting.map(pod => pod && { pod, y: pod.position.y });
      // Guide lights (R3): the 5.3 m pods are specks in the q01:pods close-up (about 150 m off), so each pod double-flashes a
      // cyan strobe on its roof and its berth mouth carries a guide ring that blinks while the pod comes in and holds while docked.
      model.updateMatrixWorld(true);
      const lights = pods.map(({ pod, at: { h } }) => {
        const top = new Box3().setFromObject(pod), roof = pod.worldToLocal(new Vector3((top.min.x + top.max.x) / 2, top.max.y + .45, (top.min.z + top.max.z) / 2));
        const strobe = { color: '#9ff6ff', opacity: 0 }, halo = { color: '#9ff6ff', opacity: 0 }, guide = { color: '#7fe8ff', opacity: 0 };
        beacon(pod, 'q12a_pod_strobe', .7, strobe).position.copy(roof);
        const glow = beacon(pod, 'q12a_pod_halo', 3.2, halo);
        glow.position.copy(roof); (glow.material as MeshBasicMaterial).blending = AdditiveBlending;
        const ring = beacon(model, 'q12a_berth_guide', 1, guide, new TorusGeometry(4.2, .22, 8, 40));
        ring.position.copy(h).addScaledVector(out, -4.2).addScaledVector(up, 1.2); ring.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), out);
        return { strobe, halo, guide };
      });
      const flash = (t: number) => { const u = ((t % 1.3) + 1.3) % 1.3; return u < .1 || u > .26 && u < .36 ? 1 : 0; };
      // They fly where the tour's legs do: each pod dissolves by the lens (nearCamera.ts).
      for (const { pod } of pods) pod.traverse(object => {
        if (object instanceof Mesh && !Array.isArray(object.material)) object.material = clearOfCamera(object.material.clone(), 'single');
      });
      return heldAt(now => {
        const tour = touring('Q01A');
        pods.forEach(({ pod, at: { far, h, dock }, phase }, i) => {
          const t = now + phase, loop = ((t % 30) + 30) % 30, docked = loop > 13.5 && loop < (tour ? 14.5 : 17), inbound = loop > 2 && loop <= 13.5;
          pod.position.copy(far).lerp(h, (tour ? tourFly : fly)(t)).addScaledVector(dock.clone().sub(h), (tour ? tourSlide : slide)(t));
          pod.rotation.set(0, yaw + turn(t), 0);
          const light = lights[i], on = docked ? 0 : flash(t + i * .4);
          light.strobe.opacity = on; light.halo.opacity = on * .55;
          light.guide.opacity = docked ? .85 : inbound ? .25 + .75 * (Math.sin(t * Math.PI * 2 / .8) > 0 ? 1 : 0) : .2;
        });
        bob.forEach((hover, i) => { if (hover) hover.pod.position.y = hover.y + .15 * Math.sin(now * 1.3 + i * 2); });
      }, 15);
    },
  },
  'q12b-water-station-2127': {
    names: ['q12b_boat_arrive', 'q12b_wake'],
    // build_q12b_boat.py, in GLB three.js metres (bow +z, sea −z): foilborne at y −1.2, hull-borne at −2.45; the run in comes up
    // the x 2 lane, sets down past the mouth and steers bow first along an S-curve into B2 (6.75, 8), its bow following the curve
    // (rex 2026-12-11: it used to sidestep sideways onto the quay, which no boat does). 40 s loop: turn far out on the bay (0–3 s),
    // run in (3–17 s), at B2 (to 22 s), back out stern first along the same curve to the mouth (22–28 s), turn (28–31 s), lift onto
    // the foils and run out (31–40 s).
    prepare: model => {
      const [boat, wake] = parts(model, ['q12b_boat_arrive', 'q12b_wake']);
      if (!boat || !wake) return undefined;
      const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
      const far = at(2, -1.2, -100), b2 = at(6.75, -2.45, 8), mouth = at(2, -2.45, -14), down = at(2, -2.45, -6);
      // The berth S-curve: a cubic Bézier whose ends both run along +z, sampled finely enough to read as a curve.
      const swing = Array.from({ length: 17 }, (_, k) => {
        const u = k / 16, v = 1 - u, b = (a: number, c: number, d: number, e: number) => v ** 3 * a + 3 * v * v * u * c + 3 * v * u * u * d + u ** 3 * e;
        return at(b(2, 2, 6.75, 6.75), -2.45, b(-6, 1.5, .5, 8));
      });
      const inPath = [far, at(2, -1.2, -16), ...swing], outPath = [...swing].reverse().concat([mouth]);
      const runIn = polyline(inPath), backOut = polyline(outPath);
      // The bow's turn off +z along a path at f (forward along it, or backing: the bow points against the travel).
      const scratch = [new Vector3(), new Vector3()], steer = (path: typeof runIn, f: number, backing = false) => {
        const d = path(Math.min(1, f + .004), scratch[0]).sub(path(Math.max(0, f - .004), scratch[1]));
        if (backing) d.negate();
        return d.lengthSq() < 1e-8 ? 0 : Math.atan2(d.x, d.z);
      };
      const runOut = polyline([mouth, at(2, -1.2, -24), far]);
      const arrive = keyed([[0, 0], [3, 0], [17, 1], [40, 1]]), reverse = keyed([[0, 0], [22, 0], [28, 1], [40, 1]]);
      const leave = keyed([[0, 0], [31, 0], [40, 1]]);
      const heading = keyed([[0, Math.PI], [3, Math.PI * 2], [28, Math.PI * 2], [31, Math.PI * 3], [40, Math.PI * 3]]);
      const yaw = boat.rotation.y, wakeDrop = wake.position.y - boat.position.y;
      return heldAt(now => {
        const t = ((now % 40) + 40) % 40;
        let bow = 0;
        if (t < 17) { runIn(arrive(now), boat.position); bow = steer(runIn, arrive(now)); }
        else if (t < 22) boat.position.copy(b2);
        else if (t < 28) { backOut(reverse(now), boat.position); bow = steer(backOut, reverse(now), true); }
        else if (t < 31) boat.position.copy(mouth);
        else runOut(leave(now), boat.position);
        boat.rotation.y = wake.rotation.y = yaw + heading(now) + bow;
        wake.position.set(boat.position.x, boat.position.y + wakeDrop, boat.position.z);
        wake.visible = t > 4 && t < 15 || t > 33 && t < 39.5;
      }, 19);
    },
  },
  'q12c-sea-ramp-station-2127': {
    names: ['train_lead', 'train_mid', 'train_tail', 'q12c_psd_leaves_a', 'q12c_psd_leaves_b', 'q12c_gate_light'],
    // review_q12c.py timing at the design speed (10 m/s, braking 2 m/s²) from inside the tunnel (s 120): 36 s loop, arrive
    // (0–14.5 s), stand (to 21.5 s; doors open 15.5–16.5 s, close 19.5–20.5 s), run back down the same way (21.5–36 s). Car k's
    // centre is at s + 10k, nose towards falling s; cars past the portal are hidden.
    prepare: model => {
      const path = model.userData.q12cTrainPath as TrainPath | undefined;
      const cars = parts(model, ['train_lead', 'train_mid', 'train_tail']);
      const [leafA, leafB, gate] = parts(model, ['q12c_psd_leaves_a', 'q12c_psd_leaves_b', 'q12c_gate_light']);
      const foam = model.getObjectByName('q12c_foam'), drip = model.userData.q12cDrip as { geometry: BufferGeometry; material: Material } | undefined;
      if (!path || cars.some(car => !car)) return undefined;
      const { points, s_portal: portal } = path, s0 = points[0].s, last = points.length - 1;
      const ahead = new Vector3(), back = new Vector3(), nose = new Vector3(), forward = new Vector3(0, 0, 1);
      const point = (s: number, out: Vector3) => {
        const f = Math.min(last, Math.max(0, (s - s0) / .5)), i = Math.min(last - 1, Math.floor(f)), u = f - i;
        return out.fromArray(points[i].three).lerp(ahead.fromArray(points[i + 1].three), u);
      };
      const run = (t: number) => t < 9.5 ? 120 - 10 * t : 25 - 10 * (t - 9.5) + (t - 9.5) ** 2;
      const lead = (t: number) => t < 14.5 ? run(t) : t < 21.5 ? 0 : run(36 - t);
      const doors = keyed([[0, 0], [15.5, 0], [16.5, 1], [19.5, 1], [20.5, 0], [36, 0]]);
      const leaves = [leafA, leafB].map((leaf, i) => leaf && { leaf, z: leaf.position.z, side: i ? -.8 : .8 });
      let lit = false;
      if (gate instanceof Mesh && 'emissiveIntensity' in gate.material) {
        const glow = (gate.material as { emissiveIntensity: number }).emissiveIntensity;
        gate.onBeforeRender = (_r, _s, _c, _g, material) => { (material as unknown as { emissiveIntensity: number }).emissiveIntensity = lit ? glow : 0; };
      }
      // Drips (review_q12c.py `drips`, R3): the hidden template as 8 streams a side under each car while its centre is between the
      // gate (GLB z 0) and 2 m past the sea opening (z −33.7), from 1.02 m up the flank down to the channel water (−2.6 m) beyond the
      // channel start (z −18) or to the track before it, shorter towards the gate as the cars drain.
      const streams = drip && new InstancedMesh(drip.geometry, drip.material, 48);
      if (streams) {
        Object.assign(drip!.material, { depthWrite: false, side: DoubleSide });
        streams.name = 'q12c_drips'; streams.frustumCulled = false; streams.renderOrder = 2;
        cars[0]!.parent!.add(streams);
      }
      const top = new Vector3(), m = new Matrix4(), turnY = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2), size = new Vector3();
      const hidden = new Matrix4().makeScale(0, 0, 0), track = new Vector3();
      // Foam (R3): swells in as a car breaks the surface (s 50–74) and churns while it does, its own scale rather than its opacity,
      // which the lot fade owns.
      const swell = (sk: number) => smooth(50, 56, sk) * (1 - smooth(68, 74, sk));
      const foamScale = foam?.scale.clone();
      // The authored white sheet read as plaster at full strength: thinner, with three wash rings spreading off the breach.
      if (foam instanceof Mesh && !Array.isArray(foam.material)) foam.material.opacity = .5;
      const washes = foam ? [0, 1, 2].map(k => {
        const look = { color: '#eef7fa', opacity: 0 }, ring = beacon(foam.parent!, `q12c_wash_${k}`, 1, look, new RingGeometry(.94, 1, 64).rotateX(-Math.PI / 2));
        ring.position.copy(foam.position).setY(foam.position.y + .02 * (k + 1));
        return { ring, look, k };
      }) : [];
      return heldAt(now => {
        const s = lead(((now % 36) + 36) % 36);
        let n = 0;
        cars.forEach((car, k) => {
          const sk = s + 10 * k;
          car!.visible = sk < portal;
          point(sk, car!.position);
          point(sk - .5, nose).sub(point(sk + .5, back)).normalize();
          car!.quaternion.setFromUnitVectors(forward, nose);
          if (!streams) return;
          car!.updateMatrix();
          const cz = -car!.position.z;
          if (!car!.visible || cz <= 0 || cz >= 33.7) return;
          const fade = Math.min(1, cz / 6);
          for (const side of [-1, 1]) for (let j = 0; j < 8; j++) {
            const u = -3.6 + j * 7.2 / 7;
            top.set(side * 1.2, 1.02, u).applyMatrix4(car!.matrix);
            if (top.y < -2.3) continue;
            const bottom = -top.z > 18 ? -2.6 : point(sk - u, track).y + .02, length = (top.y - bottom) * (.55 + .45 * fade);
            if (length < .3) continue;
            streams.setMatrixAt(n++, m.compose(top, turnY, size.set(1, length, 1)));
          }
        });
        if (streams) { for (let i = n; i < 48; i++) streams.setMatrixAt(i, hidden); streams.instanceMatrix.needsUpdate = true; }
        leaves.forEach(door => { if (door) door.leaf.position.z = door.z + door.side * doors(now); });
        lit = [0, 1, 2].some(k => Math.abs(s + 10 * k - 27) < 6);
        if (foam && foamScale) {
          const level = Math.max(...[0, 1, 2].map(k => swell(s + 10 * k)));
          foam.visible = level > .01;
          foam.scale.set(foamScale.x * (.35 + .65 * level) * (1 + .12 * Math.sin(now * 2.3)), foamScale.y, foamScale.z * (.35 + .65 * level) * (1 + .08 * Math.cos(now * 1.9)));
          foam.rotation.y = .08 * Math.sin(now * .9);
          for (const { ring, look, k } of washes) {
            const u = ((now * .45 + k / 3) % 1 + 1) % 1, r = 3 + u * 9;
            ring.scale.set(r, 1, r * 1.6); look.opacity = level * .4 * (1 - u) ** 1.5; ring.visible = level > .01;
          }
        }
      }, 18);
    },
  },
  'drawer-housing-2127': {
    names: ['q03a_drawer_0', 'q03a_drawer_1'],
    // Q03-A: each projecting drawer carries its car down the facade masts to the street; the car rolls out over the lane to
    // its lit stop on the forecourt (src/q03Courts.ts), waits, rolls back in and the drawer lifts it home. 48 s loop, the two drawers half a loop apart (split_drawers.py).
    prepare: model => {
      const lift = keyed([[0, 0], [6, 0], [14, 1], [34, 1], [42, 0], [48, 0]]);
      const roll = keyed([[0, 0], [17, 0], [22, 1], [27, 1], [32, 0], [48, 0]]);
      const moves = [0, 1].map(k => {
        const drawer = model.getObjectByName(`q03a_drawer_${k}`), car = model.getObjectByName(`q03a_car_${k}`);
        if (!drawer || !car) return undefined;
        const home = drawer.position.y, { y, z } = car.position, phase = k * 24;
        // Out 10.36 m through the drawer's open end (+z) to the stop at plan y -22.3; the deck sits `y` above the drawer floor, so the car
        // drives down a 2.4 m ramp and then follows the lane and the paving.
        return (now: number) => {
          drawer.position.y = home * (1 - lift(now + phase));
          const out = 10.36 * roll(now + phase), down = Math.min(1, Math.max(0, (out - 1.2) / 2.4));
          car.position.z = z + out;
          car.position.y = y * (1 - down) + down * (q03Surface(drawer.position.x, -(drawer.position.z + z + out), []) + .035);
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
    // On the tour (rex 2026-12-10: the turn must read) the same sweep runs in 4 s, eased, while the stop is on screen: across the
    // function hero, then held, and back late in a long stay (30 s loop on the tour beat, src/tourBeat.ts).
    prepare: model => {
      const [moving] = parts(model, ['MOVING']);
      if (!moving) return undefined;
      const yaw = moving.rotation.y, turn = keyed([[0, -.3], [4, .3], [15, .3], [19, -.3], [30, -.3]]);
      return now => { moving.rotation.y = yaw + (touring('Q06A') ? turn(now) : .26 * Math.sin(now * Math.PI * 2 / 90)); };
    },
  },
  'q11b-floating-civic': {
    names: ['FLOAT'],
    // The GLB is the high-tide state (build_floating_civic.py: the float and the water 3 m over normal, the bridge tilted up about its
    // shore hinge). On the tour (rex 2026-12-10: the rise must read) the tide comes in while the stop is on screen: the water and the
    // float rise 2.4 m together up the guide pillars and their scale, and the bridge tilts up with the float end (24 s loop on the tour
    // beat: low, rising 1–7 s, high, ebbing 13–19 s). Elsewhere the float only rocks on the high water.
    prepare: model => {
      const float = model.getObjectByName('FLOAT'), water = model.getObjectByName('WATER');
      if (!float) return undefined;
      const { y } = float.position, roll = float.rotation.z, sea = water?.position.y ?? 0, DROP = 2.4;
      const segments = (model.getObjectByName('BRIDGE')?.children ?? []).map(part => ({ part, pos: part.position.clone(), rot: part.quaternion.clone() }));
      const hinge = segments.find(({ part }) => part.name === 'BRIDGE_SEG_1')?.pos.clone(), axis = new Vector3(1, 0, 0), tilt = new Quaternion(), arm = new Vector3();
      // The float end sits about 42 m out from the hinge: lowering it DROP m turns the bridge down by this angle.
      const span = 42, tide = keyed([[0, 0], [1, 0], [7, 1], [13, 1], [19, 0], [24, 0]]);
      return now => {
        const low = touring('Q06B') ? DROP * (1 - tide(now)) : 0;
        float.position.y = y - low + .12 * Math.sin(now * Math.PI * 2 / 11);
        float.rotation.z = roll + .006 * Math.sin(now * Math.PI * 2 / 17);
        if (water) water.position.y = sea - low;
        if (!hinge) return;
        // The bridge runs from the hinge towards -z (the float): a positive turn about +x lifts its far end, so lowering turns it the other way.
        tilt.setFromAxisAngle(axis, -Math.atan2(low, span));
        for (const { part, pos, rot } of segments) {
          part.position.copy(hinge).add(arm.copy(pos).sub(hinge).applyQuaternion(tilt));
          part.quaternion.copy(tilt).multiply(rot);
        }
      };
    },
  },
  'q11c-vortex-power-station': {
    names: ['ROTORS', 'VORTEX', 'CLOUD'],
    prepare: model => {
      // Horizontal-axis rotors: the blades lie in each rotor's local y–z plane, so they turn about local x (the duct axis). Each rotor
      // is yawed to face its bay (Y turn of up to ±180°), so setting rotation.x would turn it about the ROTORS group's x after the yaw:
      // only the rotors facing ±x (seen in the first tour shot) spin true, the rest tumble end over end (rex 2026-12-16, second shot).
      // The spin is composed after each rotor's own pose instead.
      const axis = new Vector3(1, 0, 0), spin = new Quaternion();
      const rotors = (model.getObjectByName('ROTORS')?.children ?? []).map(rotor => ({ rotor, pose: rotor.quaternion.clone() }));
      const spinRotors = (now: number) => rotors.forEach(({ rotor, pose }, i) => {
        rotor.quaternion.copy(pose).multiply(spin.setFromAxisAngle(axis, now * 1.6 + i * .7));
      });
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
      // R2 (the bridge and lift sit behind the result card in the standard shot): the function told on the visible facade.
      // Lit chair pods ride up the three intake tubes and drop to the dismantling platform; sorted material runs as cyan
      // pulses along the front glass from the dismantling room past the library to the jig; the jig glows each time arm 0
      // sets a slat. Paths are the GLB's INTAKE_TRACK_k_nn / FLOW_TRACK_nn empties, so they stay with the model.
      const tube = (k: number) => byName(model.getObjectByName('INTAKE_TRACK')?.children.filter(stop => stop.name.startsWith(`INTAKE_TRACK_${k}_`)));
      const flowStops = byName(model.getObjectByName('FLOW_TRACK')?.children), jigGlow = model.getObjectByName('FORMING_GLOW');
      const lit = { color: '#ffad33', opacity: .95 }, flowLook = { color: '#16d9ff', opacity: .92 }, glowLook = { color: '#ffb84a', opacity: 0 };
      const pods = [0, 1, 2].flatMap(k => {
        const stops = tube(k);
        if (stops.length < 2) return [];
        const path = polyline(stops.map(stop => stop.position));
        return [0, 1].map(j => ({ mesh: beacon(stops[0].parent!, `q10b_pod_${k}_${j}`, 1.0, lit), path, phase: k * 4.1 + j * 7 }));
      });
      const flowPath = flowStops.length > 1 ? polyline(flowStops.map(stop => stop.position)) : undefined;
      const pulses = flowPath ? Array.from({ length: 7 }, (_, j) => {
        const mesh = beacon(flowStops[0].parent!, `q10b_flow_${j}`, .75, flowLook);
        mesh.scale.set(3.2, 1, 1);
        return { mesh, phase: j * 2 };
      }) : [];
      const glow = jigGlow ? beacon(jigGlow.parent!, 'q10b_jig_glow', 3.2, glowLook) : undefined;
      glow?.position.copy(jigGlow!.position);
      const flash = keyed([[0, 0], [10.5, 0], [11.5, 1], [13.5, 1], [15, 0], [20, 0]]);
      const ahead = new Vector3();
      return now => {
        arm0.rotation.y = a0 + swing(now);
        arm1.rotation.y = a1 + steady(now);
        along(total * run(now));
        const t = ((now % 60) + 60) % 60;
        bench.visible = t < 34.5 || t > 56;
        bench.position.set(seat.x + slide(now), seat.y + drop(now), seat.z);
        // A pod takes 9 s from the plaza station to the platform, then waits out its 14 s turn hidden in the hood.
        pods.forEach(({ mesh, path, phase }) => {
          const u = (((now + phase) % 14) + 14) % 14 / 9;
          mesh.visible = u <= 1;
          path(u * u * (3 - 2 * u), mesh.position);
        });
        // 14 s along the 60 m line, one pulse every 2 s; each points along its way.
        pulses.forEach(({ mesh, phase }) => {
          const u = (((now + phase) % 14) + 14) % 14 / 14;
          flowPath!(u, mesh.position);
          flowPath!(Math.min(1, u + .02), ahead);
          if (ahead.distanceToSquared(mesh.position) > 1e-6) mesh.rotation.y = Math.atan2(-(ahead.z - mesh.position.z), ahead.x - mesh.position.x);
        });
        if (glow) {
          const k = flash(now);
          glowLook.opacity = .15 + .6 * k;
          glow.scale.setScalar(.7 + .5 * k);
        }
      };
    },
  },
  'q04a-suspended-pod-tower': {
    names: ['LIFT_CAPSULES'],
    // Q04-A (R2): each of the fourteen glass tubes round the core runs its lit single-rider capsule up from the plaza hall to
    // the deck of one dwelling's bridge and docks there; a warm light then crosses the bridge out to the hanging room and the
    // room glows, the resident home, while the capsule goes back down. The pods hide most of the core from the headline shot,
    // so the bridge light and the room glow carry the story outside. Dock paths: the GLB's DOCK_tt_nn empties (each tube's
    // longest bridge, build_suspended_pod_tower.py); the tubes run out of step.
    prepare: model => {
      const capsules = byName(model.getObjectByName('LIFT_CAPSULES')?.children);
      const docks = byName(model.getObjectByName('DOCK_PATHS')?.children);
      if (!capsules.length) return undefined;
      model.updateMatrixWorld(true);
      const lamp = { color: '#7ff3ff', opacity: .95 }, walk = { color: '#ffb23d', opacity: .95 }, homes = capsules.map(() => ({ color: '#ffc45c', opacity: 0 }));
      const ride = keyed([[0, 0], [4, 0], [14, 1], [22, 1], [32, 0]]);
      const out = keyed([[0, 0], [15, 0], [19, 1], [32, 1]]);
      const home = keyed([[0, 0], [18, 0], [19.5, 1], [27, 1], [30, 0], [32, 0]]);
      const runs = capsules.map((capsule, i) => {
        const tube = String(i).padStart(2, '0'), stops = docks.filter(stop => stop.name.startsWith(`DOCK_${tube}_`));
        beacon(capsule, `q04a_capsule_lamp_${tube}`, .42, lamp).position.y = 1.1;
        if (stops.length < 2 || !capsule.parent) return { capsule, deck: 46.4 };
        const path = polyline(stops.map(stop => stop.position));
        const light = beacon(capsule.parent, `q04a_dock_light_${tube}`, .7, walk);
        // The served dwelling: the pod nearest the bridge's far end; its glow is a lit band round the outside of the shell.
        const end = stops[stops.length - 1].position, pods = model.getObjectByName('PODS')?.children ?? [];
        const pod = pods.reduce<Object3D | undefined>((best, next) => !best || next.position.distanceTo(end) < best.position.distanceTo(end) ? next : best, undefined);
        const room = beacon(capsule.parent, `q04a_room_glow_${tube}`, 1, homes[i], new TorusGeometry(1, .16, 8, 40).rotateX(Math.PI / 2));
        if (pod) {
          // The shell's own box (pod frame) sizes the band just outside its corners at mid height; the pod hangs unrotated
          // in x–z apart from its yaw, so its centre maps straight into the capsule frame.
          const box = new Box3(), part = new Box3();
          pod.updateMatrixWorld(true);
          const inverse = pod.matrixWorld.clone().invert();
          pod.traverse(mesh => {
            if (!(mesh instanceof Mesh)) return;
            mesh.geometry.computeBoundingBox();
            box.union(part.copy(mesh.geometry.boundingBox!).applyMatrix4(inverse.clone().multiply(mesh.matrixWorld)));
          });
          const size = box.getSize(new Vector3()), centre = box.getCenter(new Vector3()).applyMatrix4(pod.matrixWorld);
          room.position.copy(capsule.parent.worldToLocal(centre));
          room.scale.setScalar(Math.hypot(size.x, size.z) / 2 * .8);
        } else room.position.copy(end).setY(end.y + 1.6);
        return { capsule, deck: stops[0].position.y, path, light, room, look: homes[i] };
      });
      return now => runs.forEach(({ capsule, deck, path, light, room, look }, i) => {
        const t = now + i * 7.3;
        capsule.position.y = 5.6 + (deck - 5.6) * ride(t);
        if (!path || !light || !room || !look) return;
        const local = ((t % 32) + 32) % 32, f = out(t);
        light.visible = local > 15 && local < 19.6;
        path(f, light.position);
        light.position.y += .9;
        look.opacity = .85 * home(t);
        room.visible = look.opacity > .01;
      });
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
    // Q07-C (R2): the tower grows. Four crane drones bring a slab in over the roof and set it on the joint posts; it stays,
    // the drones lift off empty and climb out of the frame, and come back in carrying the second slab, which lands one floor
    // higher on posts that rise out of the first. The built floors hold, then fade, and the cycle starts again. The drones
    // leave and re-enter the standard q07:strata frame over its top edge, so a slab is never seen appearing. Rotors always
    // spin; navigation lights blink slowly in flight and fast just before landing; the corner locators flash on each landing.
    prepare: model => {
      const lift = model.getObjectByName('q06c_lift');
      if (!lift?.parent) return undefined;
      const rotors = lift.children.filter(part => /^q06c_rotor_\d+$/.test(part.name));
      const nav = model.getObjectByName('q06c_navlight'), glow = model.getObjectByName('q06c_slab_glow');
      const carried = lift.children.filter(part => /^q06c_lift_(pearl|slab_under)$/.test(part.name));
      const pearl = carried.find(part => part.name === 'q06c_lift_pearl');
      if (!carried.length || !(pearl instanceof Mesh)) return undefined;
      const fade = { opacity: 1 };
      const faded = (mesh: Mesh) => {
        mesh.material = (mesh.material as MeshBasicMaterial).clone();
        (mesh.material as MeshBasicMaterial).transparent = true;
        mesh.onBeforeRender = (_r, _s, _c, _g, material) => { material.opacity = fade.opacity; };
        return mesh;
      };
      // The two floors left behind: copies of the carried slab, and six posts from the first slab up to the second.
      const OUT = 34, LEVELS = [66, 69.6], floors = LEVELS.map(level => {
        const floor = new Group();
        floor.position.set(0, level, 0);
        carried.forEach(part => { const copy = faded((part as Mesh).clone()); floor.add(copy); });
        lift.parent!.add(floor);
        return floor;
      });
      const posts = new Group(), height = LEVELS[1] - LEVELS[0] - .3;
      for (const x of [-20, 0, 20]) for (const z of [-14, 14]) {
        const post = faded(new Mesh(new CylinderGeometry(.22, .22, height, 10).translate(0, height / 2, 0), pearl.material));
        post.position.set(x, LEVELS[0] + .3, z);
        posts.add(post);
      }
      lift.parent.add(posts);
      // 100 s: slab one (0–40 s), slab two (40–80 s), hold the built floors (80–94 s), fade (94–98 s), empty (98–100 s).
      // Within each delivery (local d): glide in at level + 4 (0–14 s), lower (14–20 s), hand over (20 s), lift off (21–25 s),
      // climb back out of frame (25–37 s), the fresh slab is hooked on out of view (37–40 s). The drones come in from above
      // the frame top (OUT m over the landing, 72 m behind) already carrying it.
      const back = keyed([[0, 1.2], [14, 0], [25, 0], [37, 1.2], [40, 1.2]]);
      const rise = keyed([[0, OUT], [14, 4], [20, 0], [21, 0], [25, 5], [37, OUT], [40, OUT]]);
      const reset = keyed([[0, 1], [94, 1], [98, 0], [99.9, 0], [100, 1]]);
      return now => {
        const t = ((now % 100) + 100) % 100, k = t < 40 ? 0 : t < 80 ? 1 : 2, d = t - 40 * Math.min(k, 1);
        const level = LEVELS[Math.min(k, 1)], dd = k === 2 ? 40 : d;
        lift.position.set(0, level + rise(dd), -60 * back(dd));
        // The fresh slab is hooked on while the drones are out of frame (above and behind the tower), so they always come
        // back into view carrying it: before slab two (k 0, d 37–40) and before the next cycle (k 2).
        const loaded = k < 2 ? d < 20 || k === 0 && d >= 37 : true;
        carried.forEach(part => { part.visible = loaded; });
        floors[0].visible = k > 0 || d >= 20;
        floors[1].visible = k === 2 || k === 1 && d >= 20;
        // Slab two's posts rise out of slab one while it comes in (k = 1, d 6–14 s).
        posts.visible = k > 0;
        posts.scale.y = k === 1 ? Math.min(1, Math.max(.01, (d - 6) / 8)) : 1;
        fade.opacity = reset(t);
        if (t > 98) floors.forEach(floor => { floor.visible = false; }), posts.visible = false;
        rotors.forEach((rotor, i) => { rotor.rotation.y = now * 9 + i; });
        const landing = k < 2 && d > 16 && d < 20;
        if (nav) nav.visible = landing ? now * 4 % 1 < .5 : now % 1.6 < .4;
        if (glow) glow.visible = k < 2 && d > 17.5 && d < 21 && now * 2 % 1 < .6;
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

/** The tour stop each GLB's motion belongs to: on a tour its loop runs on that stop's beat (src/tourBeat.ts). */
const TOUR_KEY: Readonly<Record<string, string>> = {
  'q12a-sky-port-tower-2127': 'Q01A', 'q12b-water-station-2127': 'Q01B', 'q12c-sea-ramp-station-2127': 'Q01C', 'drawer-housing-2127': 'Q03A',
  'q02a-hydro-terrace': 'Q02A', 'q11a-rotating-shell-shelter': 'Q06A', 'q11b-floating-civic': 'Q06B', 'q11c-vortex-power-station': 'Q06C',
  'q10a-solar-furnace-nocrown': 'Q08A', 'q10b-material-bank': 'Q08B', 'q10c-spiral-soil-hill': 'Q08C', 'q04a-suspended-pod-tower': 'Q04A',
  'q04b-sky-village': 'Q04B', 'q06a-tensegrity-floors-2127': 'Q07A', 'q06c-strata-tower-2127': 'Q07C',
};

/** Names under which `bake` must keep a model's meshes separate: they belong to a moving part. */
export function movingMeshes(id: string, model: Object3D) {
  const mover = ROTATION_MOVERS[id], keep = new Set<Mesh>();
  for (const name of mover?.names ?? []) model.getObjectByName(name)?.traverse(object => { if (object instanceof Mesh) keep.add(object); });
  return keep;
}

/** Registers `model`'s motion (before it is baked); `root` is what the lot shows or hides. Returns whether it has one. */
export function startRotationMotion(id: string, model: Object3D, root: Object3D = model) {
  const prepared = ROTATION_MOVERS[id]?.prepare(model), key = TOUR_KEY[id];
  const motion = prepared && key ? (now: number) => prepared(beatClock(key, now)) : prepared;
  if (motion) running.push({ root, motion });
  return Boolean(motion);
}

/** Registers a motion built outside the GLB table (the Q06-B lift car), run while `root` is shown. */
export function addRotationMotion(root: Object3D, motion: Motion) {
  running.push({ root, motion });
}

/** Drops every motion registered for `root` (detail iPad step 1: a page that loads and frees lots would otherwise keep each one's
 *  motion, and the model tree it closes over, for the life of the page). The city never unloads a lot, so nothing there calls it. */
export function stopRotationMotion(root: Object3D) {
  const under = (object: Object3D | null): boolean => Boolean(object) && (object === root || under(object!.parent));
  for (let i = running.length - 1; i >= 0; i--) if (under(running[i].root)) running.splice(i, 1);
}

/** A model's surroundings register their own root, so the model above it counts too. */
const shown = (object: Object3D | null): boolean => !object || object.visible && shown(object.parent);
/** Runs every registered motion whose model is shown; nothing under reduced motion. */
export function updateRotationMotion(now: number, reducedMotion: boolean) {
  if (reducedMotion) return;
  for (const { root, motion } of running) if (shown(root)) motion(now);
}

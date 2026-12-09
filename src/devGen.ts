// DEV-only 源 (Gen), the Q05-A reverse-AC tower's resident (docs/handoffs/archive/resident-gen.md): gen.glb and gen-set.glb staged at the
// tower's NE louvres (survey stage s045), posed by genTimeline.ts. Shown only while the tower stands. Three entry points:
//   `?rotation&genTime=3.2`   the set held at that action second (stage and light reviews; `cityPose` frames it)
//   `?rotation&genBeat`       the camera beat on its own clock from the q05:tower headline pose (reels: `__residentSeek`)
//   `?…&residentDemo`         the live hook: after a Q05-A headline's building change (src/main.ts), the beat plays once.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SHOTS } from './headlineCamera.ts';
import { GEN_ACTION, GEN_BEAT, GEN_SHOTS, genBeat, genCamera, genPose, kidPose, type GenPose } from './genTimeline.ts';
import { loadSkinnedResident, polyforkJoints, type SkinnedResident } from './skinResident.ts';
import { quadFleet, white } from './automationKit.ts';

export const GEN_LINE = '芝生は涼しい。熱は、空へ引っ越しただけ。';
const GEN_URL = new URL('../asset/models/resident-gen/gen.glb', import.meta.url).href;
const SET_URL = new URL('../asset/models/resident-gen-set/gen-set.glb', import.meta.url).href;
const SKIN_URL = new URL('../asset/models/resident-polyfork-cast/resident-gen-polyfork.glb', import.meta.url).href;
const KID_URL = new URL('../asset/models/resident-polyfork-cast/kid-gen-polyfork.glb', import.meta.url).href;
const TOWER = 'q05a-reverse-ac-2127';
/** Tower axis (world x, z) and the paved ring's top (y): build_reverse_ac.py ground() at the NE PARK lot (−210, 0, −135). */
const AXIS = [-210, -135] as const, PAVING = .55, PATH = .53; // the white path in from the rim sits 2 cm lower
const deg = T.MathUtils.degToRad;
const polar = (bearing: number, r: number) => [AXIS[0] + r * Math.cos(deg(bearing)), AXIS[1] + r * Math.sin(deg(bearing))] as const;
/** Staging (bearings are atan2(z − axis z, x − axis x) in degrees). Gen kneels in front of the louvre bay centred on 48.75° (fins every
 *  7.5°), his right side to the louvres so the wiping arm reaches sideways and his face stays three-quarters to the s045 camera. */
export const STAGE = {
  gen: polar(48.75, 9.3), heading: 95,
  /** He walks in along the paving from this bearing (degrees, world) off the kneel spot, facing his way, and turns to `heading`. */
  walkFrom: 140,
  /** The child stands on the white path, between Gen and the camera, so Gen's glance turns his face toward the lens. */
  kid: [-202.70, -127.73], kidHeading: 130,
  /** Flask (where the toolbox stood) in Gen space (x his left, z his front), set down at his right hand. */
  toolbox: [-.5, .2], toolboxYaw: 35,
  /** Dust film on the bay's ice-blue bell just above the plinth ring: radius, height and backward tilt following the bell's slope there. */
  dust: { bearing: 48.75, r: 8.29, y: 1.15, tilt: 63, width: .9 },
} as const;
const FILL = 22; // one fill for day and night (the skill's face-luminance rule): a soft spot from the camera side onto his face
/** Night only, beat-local: exposure scaled down while the camera is on Gen, so the headlamp reads against the tower's ice-blue glow. */
export const NIGHT_DIM = .28;

/** Gen and his props in the world; `pose(t, night)` sets every node for action second t. */
export function createGenScene(scene: T.Scene) {
  const root = new T.Group();
  root.name = 'resident-gen';
  root.visible = false;
  scene.add(root);
  if (import.meta.env.DEV) Object.assign(window, { __genRoot: root });
  const gen = new T.Group(), kid = new T.Group();
  root.add(gen, kid);
  gen.position.set(STAGE.gen[0], PAVING, STAGE.gen[1]);
  const yaw = (heading: number) => Math.PI / 2 - deg(heading); // heading: the world bearing the figure faces
  gen.rotation.y = yaw(STAGE.heading);
  kid.position.set(STAGE.kid[0], PATH, STAGE.kid[1]);
  kid.rotation.y = yaw(STAGE.kidHeading);
  const fill = new T.SpotLight('#fff3e6', FILL, 9, .32, .7, 1.4);
  fill.castShadow = false;
  const head = new T.Vector3();
  root.add(fill, fill.target);
  const lamp = new T.SpotLight('#ffd89a', 0, 7, .26, .55, 1.2);
  root.add(lamp, lamp.target);
  // the headlamp's warm pool on the louvre: an additive soft disc where the beam axis meets the bay (the bell's own glow drowns the spot light)
  const poolTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,226,170,1)'); r.addColorStop(.55, 'rgba(255,200,130,.45)'); r.addColorStop(1, 'rgba(255,190,120,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const pool = new T.Mesh(new T.CircleGeometry(.55, 24), new T.MeshBasicMaterial({ map: poolTex, color: '#ffffff', transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false }));
  pool.renderOrder = 5; pool.visible = false;
  root.add(pool);
  const dustPlane = new T.Plane(), ray = new T.Ray(), hit = new T.Vector3(), m4 = new T.Matrix4(), q = new T.Quaternion(), qa = new T.Quaternion(), va = new T.Vector3(), vb = new T.Vector3(), one = new T.Vector3(1, 1, 1);
  const n: Record<string, T.Object3D> = {};
  /** Where props and lights read the hands and head: the rigid joints, or their skinned anchors. */
  const at: Record<string, T.Object3D> = {};
  let skin: SkinnedResident | null = null, kidSkin: SkinnedResident | null = null;
  const toolboxHome = new T.Matrix4(), toolboxGround = new T.Matrix4(), clothHome = new T.Matrix4();
  // His flask (he is a retired fitter come to sit on the cool lawn, not on duty): a steel bottle with a dark cap, base at its origin
  // so it stands where the toolbox stood and hangs from the hand the same way.
  // ponytail: the flask and the headlamp below are built here, not library props, until a second resident needs them.
  const flask = new T.Group();
  flask.name = 'gen-flask';
  const steel = new T.MeshStandardMaterial({ color: '#b9c3c9', roughness: .3, metalness: .7 }), cap = new T.MeshStandardMaterial({ color: '#27313a', roughness: .5 });
  flask.add(new T.Mesh(new T.CylinderGeometry(.042, .045, .22, 16).translate(0, .11, 0), steel), new T.Mesh(new T.CylinderGeometry(.03, .036, .05, 16).translate(0, .245, 0), cap));
  root.add(flask);
  // The tower's maintenance drone (the automation kit's quad, 0.7 m across) that drops in and blows the dust off the bay.
  const DRONE_SCALE = .15, drone = quadFleet(root, 1, 'gen-drone'), droneAt = new T.Object3D(), droneFrom = new T.Vector3(), droneTo = new T.Vector3();
  droneAt.scale.setScalar(DRONE_SCALE);
  // dark body, as the tower's own docked drones (build_reverse_ac.py 'drone'), so the frame reads against the white bell
  const droneBody = new T.MeshStandardMaterial({ color: '#28313a', roughness: .4, metalness: .3 });
  root.traverse(c => { if (c.name === 'gen-drone' && c instanceof T.Mesh && c.material === white) c.material = droneBody; });
  drone.show(false);
  const bayEdge = new T.Vector3(), bayAlong = new T.Vector3(), bayNormal = new T.Vector3();
  // Its downwash: a faint open cone from the rotors onto the film's clearing edge, streaked and scrolling (unlit; normal blending,
  // since additive white vanishes on the white bell).
  const airTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d')!;
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, 64, 32);
    for (let i = 0; i < 14; i++) { const x = (i * 4.6 + (i % 3) * 2) % 64, w = 2 + (i % 2) * 2; const l = g.createLinearGradient(0, 0, 0, 32);
      l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(.5, 'rgba(255,255,255,1)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(x, (i * 11) % 16, w, 20); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(2, 1.5); return t; })();
  const airMat = new T.MeshBasicMaterial({ map: airTex, color: '#f4fbff', transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide });
  const air = new T.Mesh(new T.CylinderGeometry(.07, .32, 1, 20, 1, true), airMat);
  air.name = 'gen-downwash'; air.renderOrder = 6; air.visible = false;
  root.add(air);
  const airTo = new T.Vector3(), airDir = new T.Vector3(), yUp = new T.Vector3(0, 1, 0);
  // and the dust it lifts: specks streaming off the clearing edge, away along the bay and up (they read where the white cone does not)
  const PUFFS = 28, puffPos = new Float32Array(PUFFS * 3), puffGeo = new T.BufferGeometry();
  puffGeo.setAttribute('position', new T.BufferAttribute(puffPos, 3));
  const puffMat = new T.PointsMaterial({ color: '#8d7b66', size: .05, transparent: true, opacity: 0, depthWrite: false });
  const puffs = new T.Points(puffGeo, puffMat);
  puffs.name = 'gen-dust-puffs'; puffs.frustumCulled = false; puffs.visible = false;
  root.add(puffs);
  // Headlamp worn at night: a strap round the Polyfork head and a lamp at the forehead (head-anchor space: face front z ≈ 0.08,
  // back of the hair z ≈ -0.17, hair sides x ≈ ±0.14, forehead y ≈ 0.15).
  const headlamp = new T.Group();
  headlamp.name = 'gen-headlamp';
  {
    const strap = new T.MeshStandardMaterial({ color: '#2a3138', roughness: .7 }), housing = new T.MeshStandardMaterial({ color: '#dfe5ea', roughness: .35, metalness: .3 });
    const lens = new T.MeshBasicMaterial({ color: '#fff1cf' });
    const y = .15, h = .028, t = .012, front = .088, back = -.18, side = .146;
    headlamp.add(new T.Mesh(new T.BoxGeometry(2 * side + t, h, t).translate(0, y, front), strap), new T.Mesh(new T.BoxGeometry(2 * side + t, h, t).translate(0, y, back), strap),
      new T.Mesh(new T.BoxGeometry(t, h, front - back).translate(side, y, (front + back) / 2), strap), new T.Mesh(new T.BoxGeometry(t, h, front - back).translate(-side, y, (front + back) / 2), strap),
      new T.Mesh(new T.BoxGeometry(.07, .05, .035).translate(0, y, front + .02), housing), new T.Mesh(new T.CylinderGeometry(.02, .02, .006, 16).rotateX(Math.PI / 2).translate(0, y, front + .04), lens));
  }
  let ready = false, dustMat: T.MeshStandardMaterial | null = null, beamMat: T.MeshBasicMaterial | null = null;
  const loader = new GLTFLoader();
  Promise.all([loader.loadAsync(GEN_URL), loader.loadAsync(SET_URL)]).then(async ([g, s]) => {
    gen.add(g.scene);
    kid.add(s.scene.getObjectByName('kid')!);
    for (const o of [g.scene, kid]) o.traverse(c => { n[c.name] = c; if (c instanceof T.Mesh) { c.castShadow = true; c.receiveShadow = true; c.frustumCulled = false; } });
    toolboxHome.compose(n.toolbox.position, n.toolbox.quaternion, n.toolbox.scale);
    clothHome.compose(n.cloth.position, n.cloth.quaternion, n.cloth.scale);
    toolboxGround.compose(new T.Vector3(STAGE.toolbox[0], 0, STAGE.toolbox[1]), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), deg(STAGE.toolboxYaw)), one);
    gen.add(n.toolbox); root.add(n.cloth); // both props are placed every frame (in hand, travelling, set down)
    // the towel he holds up is the white of the one round his neck (the rigid set's cloth is a small blue rag)
    n.cloth.traverse(c => { if (c instanceof T.Mesh) c.material = new T.MeshStandardMaterial({ color: '#f3f1ea', roughness: .85, side: T.DoubleSide }); });
    n.toolbox.visible = false; // the flask takes the toolbox's place (he is not the fixer); the rigid toolbox keeps its rig only
    // Gen and the child on found Polyfork models (asset/models/resident-polyfork-cast); `genRigid` keeps the rigid figures. The rigid
    // rigs still run hidden and drive the skeletons; hands and head become the skinned anchors, so the props follow the new figure.
    if (!new URLSearchParams(location.search).has('genRigid')) {
      const look = (name: string) => n[name];
      skin = await loadSkinnedResident({ url: SKIN_URL, space: gen, rigid: g.scene, hips: n.hips,
        joints: polyforkJoints(look, ['hips', 'torso', 'head', 'upperArmL', 'lowerArmL', 'handL', 'upperArmR', 'lowerArmR', 'handR', 'upperLegL', 'lowerLegL', 'upperLegR', 'lowerLegR']) });
      if (skin) for (const name of ['handR', 'handL', 'head']) at[name] = skin.anchor(n[name]);
      kidSkin = await loadSkinnedResident({ url: KID_URL, space: kid, rigid: n.kid, props: [n.pinwheel],
        joints: polyforkJoints(look, ['kid_torso', 'kid_head', 'kid_armL', 'kid_armR'], name => name.slice(4)) });
    }
    const dust = s.scene.getObjectByName('dust')!, beam = s.scene.getObjectByName('beam')!;
    n.dust = dust; n.beam = beam;
    // the dust film lies on the bay: x along the circle, y up the louvre slope, z out of it
    const { bearing, r, y, tilt, width } = STAGE.dust, out = new T.Vector3(Math.cos(deg(bearing)), 0, Math.sin(deg(bearing)));
    const along = new T.Vector3(out.z, 0, -out.x), up = new T.Vector3(0, 1, 0);
    const normal = out.clone().multiplyScalar(Math.cos(deg(tilt))).addScaledVector(up, Math.sin(deg(tilt)));
    const slope = up.clone().multiplyScalar(Math.cos(deg(tilt))).addScaledVector(out, -Math.sin(deg(tilt)));
    dust.matrix.makeBasis(along, slope, normal).setPosition(AXIS[0] + r * out.x - along.x * width / 2, y, AXIS[1] + r * out.z - along.z * width / 2);
    dust.matrix.decompose(dust.position, dust.quaternion, dust.scale);
    dust.scale.set(width, 1, 1);
    dustPlane.setFromNormalAndCoplanarPoint(normal, dust.position);
    bayEdge.copy(dust.position); bayAlong.copy(along); bayNormal.copy(normal);
    pool.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal);
    root.add(dust);
    dust.traverse(c => { if (c instanceof T.Mesh) { dustMat = c.material as T.MeshStandardMaterial; dustMat.transparent = true; dustMat.depthWrite = false; c.renderOrder = 3; } });
    (at.head ?? n.head).add(beam);
    // The rigid headlamp band does not fit the broader Polyfork head (it floated as a ring above the hair): the skinned Gen wears
    // his own strap and lamp (above), and the beam leaves its lens.
    if (skin) { (at.head as T.Object3D).add(headlamp); beam.position.set(0, .15, .135); }
    else beam.position.set(0, .285, .19);
    beam.rotation.x = deg(22); // tipped down onto the louvre in front of him
    beam.traverse(c => { if (c instanceof T.Mesh) { beamMat = new T.MeshBasicMaterial({ color: '#ffe2a8', transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }); c.material = beamMat; c.castShadow = false; c.renderOrder = 4; } });
    ready = true;
  }).catch(error => console.warn('gen.glb / gen-set.glb did not load', error));

  const set = (name: string, [x, y, z]: readonly number[]) => n[name]?.rotation.set(deg(x), deg(y), deg(z));
  const shown = (name: string, on: boolean) => n[name]?.scale.setScalar(on ? 1 : 1e-4);
  /** obj's world matrix as a blend of two world matrices (position lerp, rotation slerp). */
  const blendWorld = (obj: T.Object3D, a: T.Matrix4, b: T.Matrix4, w: number) => {
    a.decompose(va, qa, hit); b.decompose(vb, q, hit);
    obj.position.copy(va.lerp(vb, w)); obj.quaternion.copy(qa.slerp(q, w)); obj.scale.set(1, 1, 1);
    obj.updateMatrix();
    if (obj.parent) { m4.copy(obj.parent.matrixWorld).invert().multiply(obj.matrix); m4.decompose(obj.position, obj.quaternion, obj.scale); }
  };
  const reachTo = new T.Vector3(), elbowHint = new T.Vector3();
  const inHand = (hand: string, local: T.Matrix4) => new T.Matrix4().multiplyMatrices((at[hand] ?? n[hand]).matrixWorld, local);
  function pose(p: GenPose, night: boolean) {
    if (!ready) return;
    const from = deg(STAGE.walkFrom);
    gen.position.set(STAGE.gen[0] - Math.cos(from) * p.walk, PAVING, STAGE.gen[1] - Math.sin(from) * p.walk);
    gen.rotation.y = yaw(STAGE.heading + p.turn);
    n.hips.position.y = p.hips;
    set('upperLegL', [p.upperLegL, 0, 0]); set('lowerLegL', [p.lowerLegL, 0, 0]); set('upperLegR', [p.upperLegR, 0, 0]); set('lowerLegR', [p.lowerLegR, 0, 0]);
    set('torso', p.torso); set('head', p.head);
    set('upperArmR', p.upperArmR); set('lowerArmR', p.lowerArmR); set('upperArmL', p.upperArmL); set('lowerArmL', p.lowerArmL);
    shown('mouth_neutral', p.mouth === 'neutral'); shown('mouth_smile', p.mouth === 'smile'); shown('mouth_wistful', p.mouth === 'wistful');
    skin?.pose(p.t);
    // Skinned: the towel hand goes onto the louvre face (palm 6 cm off the film's plane), so the towel the intake draws lies on it.
    const offer = Math.min(1, p.pull / .35);
    if (skin && offer > 0 && n.dust) {
      root.updateMatrixWorld(true);
      // straight in toward the tower at the palm's height (the bell leans back, so its nearest point is low and far)
      skin.palm('Right', reachTo);
      ray.set(reachTo, vb.set(-bayNormal.x, 0, -bayNormal.z).normalize());
      if (ray.intersectPlane(dustPlane, hit)) reachTo.copy(hit).addScaledVector(ray.direction, -.06);
      elbowHint.set(-1, -1, -.3).applyQuaternion(gen.quaternion);
      skin.reach('Right', reachTo, offer, elbowHint);
    }
    root.updateMatrixWorld(true);
    // props travel between hands and ground: the flask from the right hand to its spot at his right, the towel from the left hand to the right
    blendWorld(flask, inHand('handR', toolboxHome), new T.Matrix4().multiplyMatrices(gen.matrixWorld, toolboxGround), p.flask);
    blendWorld(n.cloth, inHand('handL', clothHome), inHand('handR', clothHome), p.cloth);
    if (skin) n.cloth.scale.setScalar(1.5); // towel-sized beside the Polyfork hands
    // The intake draws the held towel toward the bay (a little while dusty, flat on it once clean): its centre slides toward the
    // louvre face and it flutters; he keeps hold of it, so it never leaves the hand by more than DRAW metres.
    if (p.pull > 0 && n.dust) {
      n.cloth.getWorldPosition(va);
      // the bell leans back, so the draw is horizontal (into the louvres), not along the film's mostly-upward normal
      vb.set(-bayNormal.x, 0, -bayNormal.z).normalize();
      const gap = dustPlane.distanceToPoint(va) - .02, DRAW = .4;
      if (gap > 0) va.addScaledVector(vb, Math.min(gap / Math.max(.2, -vb.dot(dustPlane.normal)), DRAW) * p.pull);
      n.cloth.parent!.worldToLocal(va); n.cloth.position.copy(va);
      n.cloth.rotateY(.25 * p.pull * Math.sin(p.t * 23)); n.cloth.rotateX(.15 * p.pull * Math.sin(p.t * 31 + 1));
    }
    // Drone: down from above the bay to hover at the dust's clearing edge, then up and away round the tower.
    drone.show(p.drone.shown && !!n.dust);
    if (p.drone.shown && n.dust) {
      const edge = STAGE.dust.width * Math.max(0, p.dust);
      // hovering 0.6 m out from the bell (horizontally), 1 m over the film, nose down onto it
      va.set(bayNormal.x, 0, bayNormal.z).normalize();
      droneTo.copy(bayEdge).addScaledVector(bayAlong, edge).addScaledVector(va, .6).add(new T.Vector3(0, 1.0, 0)); // above his head line in s045
      droneFrom.copy(droneTo).addScaledVector(va, 2.5).add(new T.Vector3(0, 6, 0));
      droneAt.position.lerpVectors(droneFrom, droneTo, p.drone.come);
      droneAt.position.addScaledVector(bayAlong, -3 * p.drone.go).add(new T.Vector3(0, 7 * p.drone.go * p.drone.go, 0));
      droneAt.position.y += .03 * Math.sin(p.t * 9);
      droneAt.rotation.set(.45 + .25 * (1 - p.drone.come) - .2 * p.drone.go, Math.atan2(va.x, va.z), 0);
      drone.set(0, droneAt); drone.flush();
    }
    // downwash while it hovers over the film, fading as the last dust goes
    const flow = p.drone.shown && n.dust ? p.drone.come * (1 - p.drone.go) * Math.min(1, p.dust * 6) : 0;
    air.visible = flow > .01;
    if (air.visible) {
      airTo.copy(bayEdge).addScaledVector(bayAlong, STAGE.dust.width * Math.max(0, p.dust)).add(new T.Vector3(0, .15, 0));
      airDir.subVectors(droneAt.position, airTo);
      const len = airDir.length();
      air.position.copy(airTo).addScaledVector(airDir, .5);
      air.quaternion.setFromUnitVectors(yUp, airDir.normalize());
      air.scale.set(1, len - .08, 1);
      airTex.offset.y = (p.t * 2.2) % 1;
      airMat.opacity = .55 * flow;
    }
    puffs.visible = air.visible;
    if (puffs.visible) {
      for (let i = 0; i < PUFFS; i++) {
        const u = (p.t * .9 + i / PUFFS) % 1, side = ((i * 7) % 5 - 2) * .05, lift = ((i * 3) % 4) * .04;
        va.copy(airTo).addScaledVector(bayAlong, -.05 - .7 * u).addScaledVector(bayNormal, .04 + .25 * u + side).add(vb.set(0, lift + .35 * u * u, 0));
        puffPos.set([va.x, va.y, va.z], i * 3);
      }
      puffGeo.attributes.position.needsUpdate = true;
      puffMat.opacity = .85 * flow;
    }
    if (n.dust) { n.dust.scale.x = STAGE.dust.width * Math.max(1e-3, p.dust); n.dust.visible = p.dust > .002; }
    if (dustMat) dustMat.opacity = .92 * Math.min(1, p.dust * 1.6);
    // headlamp: night only (he works alone after dark)
    shown('headlamp', night);
    headlamp.visible = night;
    if (n.beam) n.beam.visible = night;
    lamp.intensity = night ? 40 : 0;
    root.updateMatrixWorld(true);
    (at.head ?? n.head).getWorldPosition(head);
    head.y += .2;
    fill.position.set(GEN_SHOTS.s045.position[0] + .6, GEN_SHOTS.s045.position[1] + 1.4, GEN_SHOTS.s045.position[2] - .4);
    fill.target.position.copy(head);
    pool.visible = false;
    if (night && n.beam) {
      // the lamp follows the head: the spot and the pool sit where the beam's axis meets the bay
      n.beam.getWorldPosition(lamp.position);
      ray.set(lamp.position, new T.Vector3(0, 0, 1).applyQuaternion(n.beam.getWorldQuaternion(q)));
      if (ray.intersectPlane(dustPlane, hit) && hit.distanceTo(lamp.position) < 3.5) { lamp.target.position.copy(hit); pool.position.copy(hit).addScaledVector(dustPlane.normal, .03); pool.visible = true; }
      else lamp.target.position.copy(ray.at(2, hit));
    }
    const k = kidPose(p.t);
    kid.position.y = PATH + k.bounce;
    set('kid_armR', [k.armR, 0, 0]); set('kid_armL', [k.armL, 0, -10]); set('kid_head', k.head);
    set('pinwheel', [-k.armR, 50, 0]); // the stick stays upright in the raised fist, the blades turned toward the camera
    kid.visible = !night; // after dark he works alone (owner-accepted night target)
    n.pinwheel_blades?.rotation.set(0, 0, k.spin);
    kidSkin?.pose(p.t);
  }
  const towerUp = () => !!scene.getObjectByName(TOWER)?.visible;
  return {
    root, get ready() { return ready; }, towerUp,
    pose(t: number, night: boolean) { root.visible = towerUp(); pose(genPose(t, night), night); },
    /** Head position on screen (0..1) for face-luminance probes. */
    probe(camera: T.Camera) {
      const v = head.clone().project(camera);
      // the held towel's centre to the louvre face (metres; the dust film's plane), and its pull
      const towel = n.cloth && n.dust ? +dustPlane.distanceToPoint(n.cloth.getWorldPosition(new T.Vector3())).toFixed(3) : null;
      return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, head: head.toArray(), towel };
    },
  };
}
export type GenScene = ReturnType<typeof createGenScene>;
// three.js strips the dots from node names: hand.R -> handR, upperArm.L -> upperArmL, kid_arm.R -> kid_armR

/** Held set for stage and light reviews: `?rotation&genTime=t` (seconds of action). */
export function startGenReview(scene: T.Scene, params: URLSearchParams, camera: T.Camera, renderer: T.WebGLRenderer) {
  const gen = createGenScene(scene), held = Number(params.get('genTime'));
  Object.assign(window, { cityGen: () => ({ ready: gen.ready, tower: gen.towerUp(), ...gen.probe(camera) }) });
  return (now: number, dark: number) => {
    gen.pose(Number.isFinite(held) ? held : now % GEN_ACTION, dark > .5);
    if (dark > .5) renderer.toneMappingExposure *= 1 - NIGHT_DIM; // the held review frames the camera on Gen, as the beat does
  };
}

type Controls = { target: T.Vector3 };
/** The camera beat: `start(changeEnd)` after a live Q05-A headline; `frame` blends the headline camera with the resident path. */
export function startGenDemo(scene: T.Scene, camera: T.PerspectiveCamera, controls: Controls, renderer: T.WebGLRenderer) {
  const gen = createGenScene(scene), fov = camera.fov, position = new T.Vector3(), target = new T.Vector3(), base = new T.Vector3(), baseTarget = new T.Vector3();
  const box = document.createElement('div');
  box.lang = 'ja';
  box.style.cssText = 'position:fixed;left:44px;bottom:44px;z-index:4;max-width:600px;padding:14px 20px;border-radius:10px;background:#f9f8f0e6;color:#2f3d36;font:600 22px/1.5 system-ui,"Noto Sans JP",sans-serif;pointer-events:none;box-shadow:0 8px 30px #38432b26';
  box.textContent = GEN_LINE;
  box.hidden = true;
  document.body.append(box);
  let phase: 'idle' | 'beat' = 'idle', from = 0, held = 0; // held: the action second shown between beats (the end pose after one)
  const setFov = (value: number) => { if (Math.abs(camera.fov - value) > 1e-3) { camera.fov = value; camera.updateProjectionMatrix(); } };
  const card = () => document.querySelector<HTMLElement>('.resident-panel');
  const end = () => { phase = 'idle'; setFov(fov); box.hidden = true; const c = card(); if (c) c.style.opacity = ''; last = { ...last, phase, blend: 0 }; };
  let last = { phase: 'idle' as string, u: 0, blend: 0, action: 0, shot: '', headline: false };
  Object.assign(window, { cityGenDemo: () => ({ ...last, ...gen.probe(camera), tower: gen.towerUp() }) });
  return {
    gen,
    start(changeEnd: number) { phase = 'beat'; from = changeEnd; held = 0; },
    cancel() { if (phase === 'beat') end(); },
    get active() { return phase === 'beat'; },
    /** `headlineActive`: the headline camera still owns the shot (it is extended by GEN_BEAT); `u` overrides the clock (reels). */
    frame(now: number, dark: number, headlineActive: boolean, u = now - from) {
      if (phase !== 'beat') { gen.pose(held, dark > .5); return; }
      const beat = genBeat(u);
      if (!headlineActive || beat.done) { held = beat.action; end(); gen.pose(held, dark > .5); return; }
      gen.pose(beat.action, dark > .5);
      if (u < 0) return;
      const p = genCamera(u), w = beat.blend;
      position.set(...p.position); target.set(...p.target);
      base.copy(camera.position); baseTarget.copy(controls.target);
      // The headline camera sits high and far on the tower's other side, so a straight move would cut through it: the blend runs on a
      // quadratic through a point pushed 70 m sideways (on the side the tower is not) and 25 m up, swinging round the tower to the lawn.
      const control = base.clone().lerp(position, .5), side = new T.Vector3(position.z - base.z, 0, base.x - position.x).normalize();
      const toAxis = new T.Vector3(AXIS[0] - control.x, 0, AXIS[1] - control.z);
      if (side.dot(toAxis) > 0) side.negate();
      control.addScaledVector(side, 70).add(new T.Vector3(0, 25, 0));
      camera.position.copy(base).multiplyScalar((1 - w) * (1 - w)).addScaledVector(control, 2 * (1 - w) * w).addScaledVector(position, w * w);
      controls.target.copy(baseTarget).lerp(target, w);
      camera.lookAt(controls.target);
      setFov(T.MathUtils.lerp(fov, p.fov, w));
      // night, beat-local: the main loop sets the exposure every frame before this, so scaling it here never leaks past the beat
      if (dark > .5) renderer.toneMappingExposure *= 1 - NIGHT_DIM * w;
      box.hidden = !beat.caption;
      const c = card();
      if (c) c.style.opacity = (1 - w).toFixed(3);
      last = { phase, u, blend: w, action: beat.action, shot: p.shot, headline: headlineActive };
    },
  };
}

/** `?rotation&genBeat`: the beat on its own clock, starting from the q05:tower headline pose (no vote, no headline camera); a reel seeks it. */
export function startGenBeatReel(scene: T.Scene, camera: T.PerspectiveCamera, controls: Controls & { enabled: boolean }, renderer: T.WebGLRenderer) {
  const demo = startGenDemo(scene, camera, controls, renderer), shot = SHOTS['q05:tower'];
  controls.enabled = false;
  let started: number | undefined, sought: number | undefined;
  Object.assign(window, { __residentSeek: (t?: number) => { if (t !== undefined) sought = t; return { ready: demo.gen.ready && demo.gen.towerUp(), duration: GEN_BEAT }; } });
  return (now: number, dark: number) => {
    if (!demo.gen.ready || !demo.gen.towerUp()) { demo.gen.pose(0, dark > .5); return; }
    started ??= now;
    camera.position.set(...shot.position); controls.target.set(...shot.target); camera.lookAt(controls.target);
    if (!demo.active) demo.start(started);
    const u = sought ?? (now - started) % (GEN_BEAT + 2);
    if (u >= GEN_BEAT) { demo.cancel(); demo.start(started); }
    demo.frame(now, dark, true, Math.min(u, GEN_BEAT - 1e-3));
  };
}

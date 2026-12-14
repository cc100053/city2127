// The accepted review figures share one eight-frame walk per outfit. Three interpolates
// the two adjacent poses per instance. No per-walker skeletons or material clones.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { resident } from '../review2027/cast.js';

const FRAMES = 8, DETAIL = 85;
const labels = ['office', 'youth', 'tourist', 'shopper', 'family', 'runner'];
const fabric = new T.MeshStandardMaterial({ vertexColors: true, roughness: .87 });

// At a distance keep the palette and joint silhouette, including bags and the child's
// shorter limbs. Discard face pixels, small straps and other sub-pixel details.
function distant(g: T.BufferGeometry, portrait: boolean) {
  g.computeBoundingBox();
  const box = g.boundingBox!, size = box.getSize(new T.Vector3());
  if (Math.max(size.x, size.y, size.z) < .105 || Math.min(size.x, size.y, size.z) < .018) return;
  const c = g.getAttribute('color'), centre = box.getCenter(new T.Vector3());
  const shape = new T.BoxGeometry(size.x, size.y, size.z).translate(...centre.toArray()).toNonIndexed();
  shape.deleteAttribute('uv');
  const colors = new T.Float32BufferAttribute(new Float32Array(shape.getAttribute('position').count * 3), 3);
  for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.getX(0), c.getY(0), c.getZ(0));
  shape.setAttribute('color', colors);
  // The portrait packs the face and hair into one mesh. Keep a dark crown at distance.
  if (portrait) {
    const hair = new T.BoxGeometry(size.x, size.y * .38, size.z).translate(centre.x, box.max.y - size.y * .18, centre.z).toNonIndexed();
    hair.deleteAttribute('uv');
    const dye = colors.clone();
    for (let i = 0; i < dye.count; i++) dye.setXYZ(i, .055, .027, .038);
    return mergeGeometries([shape, hair.setAttribute('color', dye)]);
  }
  return shape;
}

function bake(style: number) {
  const adult = resident(style), child = style === 4 ? resident(6) : null;
  if (child) { adult.root.position.x = -.321; child.root.position.x = .435; }
  const parts: { mesh: T.Mesh; full: T.BufferGeometry; small?: T.BufferGeometry }[] = [];
  for (const person of [adult, child]) person?.root.traverseVisible(o => {
    if (o instanceof T.Mesh) parts.push({ mesh: o, full: o.geometry, small: distant(o.geometry, o.parent?.name === 'portrait') });
  });
  function frame(tier: 'full' | 'small') {
    return mergeGeometries(parts.flatMap(p => {
      const g = p[tier];
      return g ? [g.clone().applyMatrix4(p.mesh.matrixWorld)] : [];
    }));
  }
  const tiers: T.BufferGeometry[] = [];
  // Extra samples start with both feet down, then follow the camera or knee arc.
  const extras = style <= 2 ? 5 : style === 3 ? 1 : 0;
  for (let i = 0; i < FRAMES + extras; i++) {
    const angle = i * Math.PI * 2 / FRAMES;
    for (const person of [adult, child]) {
      if (i < FRAMES) person?.pose(Math.cos(angle), Math.sin(angle));
      else person?.pose(0, 0, (i - FRAMES) / (extras - 1));
      person?.root.updateMatrixWorld();
    }
    for (const [k, tier] of (['full', 'small'] as const).entries()) {
      const g = frame(tier);
      if (!i) tiers[k] = g;
      for (const attr of ['position', 'normal'] as const) {
        (tiers[k].morphAttributes[attr] ??= []).push(g.getAttribute(attr));
      }
    }
  }
  return tiers;
}

export function cityResidents(root: T.Group, styles: number[], eye?: T.Vector3) {
  const batches = labels.map((label, style) => {
    const capacity = styles.filter(s => s === style).length;
    return bake(style).map((geometry, tier) => {
      const mesh = new T.InstancedMesh(geometry, fabric, capacity);
      mesh.name = 'z27-people-' + label + (tier ? '-far' : '');
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      root.add(mesh);
      return { mesh, weights: new T.Mesh(geometry, fabric) };
    });
  });
  const all = batches.flat();
  // One contact patch per person in the near tier, including the child.
  const pixels = new Uint8Array(32 * 32 * 4).fill(255);
  for (let i = 0; i < 1024; i++) {
    const r = Math.hypot(i % 32 - 15.5, Math.floor(i / 32) - 15.5);
    pixels[i * 4 + 3] = 135 * Math.max(0, 1 - r / 16) ** 1.5;
  }
  const map = new T.DataTexture(pixels, 32, 32);
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const shadow = new T.InstancedMesh(new T.PlaneGeometry(1.18, .84).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({ color: 0x182137, map, transparent: true, depthWrite: false }),
    styles.length + styles.filter(s => s === 4).length);
  shadow.name = 'z27-foot-contact';
  root.add(shadow);
  const patch = new T.Matrix4();
  function contact(pose: T.Object3D, x: number, scale: number) {
    patch.makeScale(scale, scale, scale).setPosition(x, .025, 0).premultiply(pose.matrix);
    shadow.setMatrixAt(shadow.count++, patch);
  }
  return {
    begin() { shadow.count = 0; for (const { mesh } of all) mesh.count = 0; },
    set(i: number, pose: T.Object3D, walked: number, stop = 0, action = 0) {
      const style = styles[i], far = eye && eye.distanceToSquared(pose.position) > DETAIL * DETAIL;
      const { mesh, weights } = batches[style][far ? 1 : 0];
      pose.updateMatrix();
      if (!far) {
        contact(pose, style === 4 ? -.321 : 0, 1);
        if (style === 4) contact(pose, .435, .64);
      }
      const slot = mesh.count++;
      mesh.setMatrixAt(slot, pose.matrix);
      const phase = (walked / (style === 5 ? 1.76 : style === 3 ? .78 : 1.08) + i * .37) * FRAMES;
      const first = Math.floor(phase), mix = phase - first, influences = weights.morphTargetInfluences!;
      influences.fill(0);
      influences[(first % FRAMES + FRAMES) % FRAMES] = (1 - mix) * (1 - stop);
      influences[((first + 1) % FRAMES + FRAMES) % FRAMES] = mix * (1 - stop);
      if (stop) {
        const f = action * (influences.length - FRAMES - 1);
        influences[FRAMES + Math.floor(f)] += stop * (1 - f % 1);
        influences[FRAMES + Math.ceil(f)] += stop * (f % 1);
      }
      // Three allocates the texture from mesh.count on first use, before all slots are filled.
      if (!mesh.morphTexture) mesh.count = mesh.instanceMatrix.count;
      mesh.setMorphAt(slot, weights);
      mesh.count = slot + 1;
    },
    flush() {
      shadow.visible = shadow.count > 0;
      shadow.instanceMatrix.needsUpdate = true;
      for (const { mesh } of all) {
        mesh.visible = mesh.count > 0;
        if (!mesh.visible) continue;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.morphTexture!.needsUpdate = true;
      }
    },
  };
}

// Resident Studio 海風, adapted from the LOD0 cross sections in 6b7407cd
// (resident-studio/resident.js). The seated atlas stays in Studio. Here each
// rigid section follows the existing guest clips and flight controls.
import * as T from 'three';
import type { GuestFrame } from './guestJourney.ts';
import type { GuestLook, Hair } from '../survey/src/shared/guestLook.ts';

type Row = [y: number, width: number, depth: number, z?: number, x?: number];
const ivory = 0xf2efe1, pant = 0x243143, skin = 0xffbc92, trim = 0xff754b;
const coat = 'coat', hair = 'hair', cap = 'cap';
type Tint = number | typeof coat | typeof hair | typeof cap | 'insert' | 'neckline' | 'shoulder' | 'sleeve';

// Keep the Studio proportions. The clips also key translations, so resize
// those keys once instead of stretching the mesh (including its shoes).
export function residentClips(clips: T.AnimationClip[]) {
  const lengths: Record<string, number> = {
    Leg: .32 / .21, Foot: .388 / .205, ForeArm: .222 / .145, Hand: .197 / .13,
    Spine: .8, Spine1: .8, Spine2: .8, Neck: .8, Head: .8,
  };
  return clips.map(source => {
    const clip = source.clone();
    for (const track of clip.tracks) {
      const [bone, property] = track.name.split('.');
      if (property !== 'position') continue;
      const factor = lengths[bone.replace(/^(Left|Right)/, '')] ?? 1;
      for (let i = 0; i < track.values.length; i++) {
        // Hip height = thigh + shin + shoe + hip offset.
        if (bone === 'Hips' && i % 3 === 1) track.values[i] += .287;
        else track.values[i] *= factor;
      }
    }
    return clip;
  });
}

export function dressResident(body: T.Object3D, bone: (name: string) => T.Object3D) {
  const old: T.Mesh[] = [];
  body.traverse(o => { if (o instanceof T.Mesh) old.push(o); });
  for (const mesh of old) mesh.removeFromParent();
  const fabric = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
  type Fabric = { colors: T.BufferAttribute; start: number; count: number };
  const dyes: Record<Exclude<Tint, number>, Fabric[]> = { coat: [], hair: [], cap: [], insert: [], neckline: [], shoulder: [], sleeve: [] };
  const pieces = new Map<T.Object3D, Map<Tint, number[]>>();
  // A row is an elliptical section, or a bevelled rectangle for the portrait.
  function loft(parent: T.Object3D, tint: Tint | ((band: number, face: number) => Tint), sides: number, ...rows: Row[]) {
    const outline = sides ? Array.from({ length: sides }, (_, i) => {
      const a = (i + .5) * 2 * Math.PI / sides;
      return [Math.sin(a), Math.cos(a)];
    }) : [[.74,1],[1,.68],[1,-.68],[.74,-1],[-.74,-1],[-1,-.68],[-1,.68],[-.74,1]];
    const rings = rows.map(([y,w,d,z=0,x=0]) => outline.map(([i,j]) => [x+i*w,y,z+j*d]));
    if (!pieces.has(parent)) pieces.set(parent, new Map());
    const parts = pieces.get(parent)!;
    for (let r = 1; r < rings.length; r++) {
      const a = rings[r-1], b = rings[r];
      for (let i = 0; i < a.length; i++) {
        const key = typeof tint === 'function' ? tint(r - 1, i) : tint;
        if (!parts.has(key)) parts.set(key, []);
        const p = parts.get(key)!;
        const k = (i+1) % a.length;
        p.push(...a[i], ...a[k], ...b[i], ...b[i], ...a[k], ...b[k]);
        if (i && k && r === 1) p.push(...a[0], ...a[k], ...a[i]);
        if (i && k && r === rings.length-1) p.push(...b[0], ...b[i], ...b[k]);
      }
    }
  }
  function mount(parent: T.Object3D, x=0, y=0, z=0) {
    const group = new T.Group();
    group.position.set(x,y,z);
    parent.add(group);
    return group;
  }
  const light = new T.MeshBasicMaterial({ color: 0xffdc4f, toneMapped: false });
  const border = new T.MeshStandardMaterial({ color: 0x142840 });
  const band = new T.CylinderGeometry(.076, .071, .104, 8);
  const edging = new T.CylinderGeometry(.074, .069, .142, 8);
  const jacket = mount(bone('Spine2'), 0, -.256);
  jacket.scale.y = .735;
  // Face 7 spans the centre of the chest. Recolour the existing facets
  // without adding a second shell, extra draws or a new material per guest.
  const panel = (band: number, face: number): Tint => {
    if (face === 7) return band < 2 ? 'insert' : 'neckline';
    return band < 2 ? coat : 'shoulder';
  };
  loft(jacket, panel, 8, [-.073,.194,.138], [.1,.168,.122],
    [.36,.229,.148], [.509,.188,.109], [.535,.093,.083]);
  loft(jacket, trim, 8, [.459,.127,.122], [.556,.132,.119]);
  loft(jacket, pant, 8, [-.081,.187,.126], [-.044,.2,.145]);
  for (const [side, sign] of [['Left',1], ['Right',-1]] as const) {
    const thigh = mount(bone(side+'UpLeg'), 0, -.32);
    thigh.scale.y = .32/.435;
    loft(thigh, pant, 7, [-.054,.069,.072], [.067,.084,.083], [.357,.103,.104], [.467,.091,.094]);
    const shin = mount(bone(side+'Leg'), 0, -.388);
    shin.scale.y = .388/.435;
    loft(shin, pant, 6, [.01,.057,.064], [.25,.078,.082,-.013], [.465,.073,.068]);
    const shoe = bone(side+'Foot');
    loft(shoe, ivory, 6, [-.079,.078,.159,.062], [-.034,.077,.158,.062], [.054,.065,.078,-.005]);
    loft(shoe, 0x172737, 6, [-.08,.08,.162,.062], [-.056,.08,.162,.062]);
    const upper = mount(bone(side+'Arm'), sign*.222), cuff = mount(bone(side+'ForeArm'), sign*.197);
    for (const arm of [upper,cuff]) { arm.rotation.z = sign*Math.PI/2; arm.scale.y = .735; }
    loft(upper, band => band === 0 ? 'sleeve' : 'shoulder', 7, [-.046,.064,.063], [.232,.08,.091], [.314,.069,.074], [.348,.039,.041]);
    loft(upper, 0x80dfd6, 7, [.169,.081,.087], [.201,.083,.09]);
    loft(cuff, 'sleeve', 6, [.006,.055,.052], [.261,.069,.066], [.301,.055,.056]);
    loft(cuff, skin, 5, [-.136,.018,.025], [-.082,.037,.054], [.033,.031,.037]);
    // At the ride's widest angle the back patch is only a few pixels.
    // Carry its colour out to both wrists, visible even in a bank.
    const wrist = mount(cuff, 0, .075);
    wrist.add(new T.Mesh(edging, border), new T.Mesh(band, light));
  }
  const face = mount(bone('Head'));
  face.scale.setScalar(1.12);
  const block = (tint: Tint, ...rows: Row[]) => loft(face, tint, 0, ...rows);
  const pixel = (x:number,y:number,w:number,h:number,tint:Tint,z=.153, parent=face) =>
    loft(parent,tint,0,[y-h/2,w/2,.001,z,x],[y+h/2,w/2,.001,z,x]);
  loft(face, skin, 6, [-0.042, 0.065, 0.064], [0.088, 0.07, 0.07]);
  block(
    skin,
    [0.027, 0.099, 0.099, 0.026],
    [0.066, 0.148, 0.143, 0.009],
    [0.234, 0.152, 0.143, 0.009],
    [0.302, 0.115, 0.11],
  );
  block(
    hair,
    [0.058, 0.138, 0.087, -0.084],
    [0.122, 0.163, 0.121, -0.057],
    [0.238, 0.171, 0.161, -0.022],
    [0.318, 0.152, 0.155, -0.013],
    [0.36, 0.108, 0.109, -0.006, -0.012],
  );
  // Stepped side-swept fringe
  block(
    hair,
    [0.219, 0.148, 0.042, 0.12],
    [0.304, 0.157, 0.079, 0.082],
    [0.349, 0.11, 0.061, 0.048, -0.014],
  );
  loft(
    face,
    hair,
    4,
    [.184, 0.035, 0.026, 0.15, -0.075],
    [0.244, 0.052, 0.029, 0.152, -0.057],
  );
  loft(
    face,
    hair,
    4,
    [.194, 0.029, 0.02, 0.153, -0.019],
    [0.249, 0.044, 0.028, 0.149, 0.003],
  );
  const glasses = mount(face), mask = mount(face);
  const styles: Record<Hair,T.Group> = {
    short: mount(face), long: mount(face), tied: mount(face), messy: mount(face), covered: mount(face),
  };
  // Hinges at the nape and high tie keep the roots fixed through a roll.
  const locks = mount(styles.long, 0, .175, -.139);
  const pony = mount(styles.tied, 0, .324, -.184);
  for (const s of [-1,1]) {
    pixel(.064*s,.137,.034,.052,0x201e35,.155);
    pixel(.064*s-.005,.15,.012,.012,0xfff9e5,.158);
    pixel(.089*s,.103,.035,.014,0xf27b70);
    pixel(.018*s,.093,.009,.009,0x853d44);
    pixel(.066*s,.177,.034,.008,hair);
    loft(face, ivory, 6, [.084,.022,.032,.016,s*.165],[.142,.024,.034,.016,s*.165]);
    loft(face, hair, 4, [.139,.014,.032,.066,s*.147],[.24,.026,.082,.075,s*.147]);
    for (const y of [.097,.176]) pixel(s*.064,y,.102,.009,0x172737,.165,glasses);
    for (const x of [.017,.111]) pixel(s*x,.137,.009,.08,0x172737,.165,glasses);
    loft(styles.short, hair, 5, [.16,.019,.055,.035,s*.164],
      [.265,.055,.107,.01,s*.139], [.331,.046,.071,-.015,s*.094]);
    loft(styles.long, hair, 6, [-.037,.034,.058,.065,s*.173],
      [.13,.057,.103,.04,s*.159], [.254,.048,.115,.018,s*.141]);
    loft(locks, hair, 6, [-.388 + s*.015,.016,.026,-.062,s*.144],
      [-.281,.076,.084,-.051,s*.14], [-.09,.063,.099,.022,s*.15],
      [.042,.046,.081,.061,s*.139]);
    loft(styles.messy,hair,5,[.25,.092,.082,.034,s*.105],[.355,.055,.05,.045,s*.132],[.39,.005,.005,.055,s*.175]);
  }
  pixel(0,.086,.03,.008,0x853d44);
  pixel(0,.147,.03,.009,0x172737,.165,glasses);
  loft(mask,ivory,0,[.022,.107,.04,.11],[.07,.148,.056,.112],[.11,.143,.056,.105]);
  // A swept crown with a second, shorter layer above the fringe.
  loft(styles.short, hair, 7, [.257,.143,.112,.065], [.337,.167,.112,.053,-.019],
    [.393,.089,.082,.04,-.082], [.419,.012,.018,.014,-.148]);
  loft(locks, hair, 0, [-.306,.105,.028,-.073], [-.248,.16,.063,-.06],
    [-.15,.179,.072,-.052], [.047,.144,.064,.015]);
  loft(styles.tied, hair, 7, [.217,.059,.063,-.142], [.31,.09,.084,-.145],
    [.37,.063,.063,-.144]);
  loft(pony, hair, 7, [-.431,.025,.029,-.087,.053], [-.32,.071,.072,-.108,.017],
    [-.12,.101,.089,-.112], [.023,.094,.089,-.061], [.087,.075,.067,-.031], [.115,.033,.03,-.013]);
  loft(styles.tied, trim, 8, [.293,.1,.101,-.188], [.349,.1,.1,-.19]);
  loft(styles.covered, cap, 0, [.232,.184,.205], [.326,.174,.191], [.394,.117,.132]);
  // Keep the backwards cap and its front strap. Widen the bill and extend it behind the head.
  loft(styles.covered, cap, 8, [.231,.204,.17,-.247], [.265,.209,.17,-.247]);
  loft(styles.covered,pant,8,[.246,.084,.014,.208],[.269,.084,.014,.208]);

  // The same gold diamond reads against light and dark coats, coming or going.
  for (const sign of [-1,1]) {
    const badge = mount(jacket,0,.296,sign*.136);
    badge.rotation.y = sign > 0 ? 0 : Math.PI;
    badge.scale.setScalar(sign > 0 ? .68 : 1.15);
    for (const [size,material,z] of [[.162,border,0],[.125,light,.012],[.043,border,.022]] as const) {
      const tile = new T.Mesh(new T.BoxGeometry(size,size,.018),material);
      tile.rotation.z = Math.PI/4;
      tile.position.z = z;
      badge.add(tile);
    }
  }
  for (const [parent, parts] of pieces) {
    // Batch all fabrics moving with this joint. Repaint only the scanned ranges.
    const geometry = new T.BufferGeometry();
    const positions = [...parts.values()].flat();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    const colors = new T.Float32BufferAttribute(new Float32Array(positions.length), 3);
    geometry.setAttribute('color', colors);
    let start = 0;
    for (const [key, vertices] of parts) {
      const range = { colors, start, count: vertices.length / 3 };
      if (typeof key === 'number') paint(range, new T.Color(key));
      else dyes[key].push(range);
      start += range.count;
    }
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, fabric);
    mesh.castShadow = true;
    parent.add(mesh);
  }
  function paint({ colors, start, count }: Fabric, color: T.Color) {
    for (let i = start; i < start + count; i++) colors.setXYZ(i, color.r, color.g, color.b);
    colors.needsUpdate = true;
  }
  const setLook = (look: GuestLook | null, tone: string) => {
    for (const [name,part] of Object.entries(styles)) part.visible = !look || name === look.hair;
    glasses.visible = !look || look.glasses;
    mask.visible = !look || look.mask;
    if (!look) return;
    const second = look.accent !== look.top ? look.accent : undefined;
    const inner = look.topMode === 'layered' ? second : undefined;
    const panels = look.topMode === 'two-tone' ? second : undefined;
    const palette = {
      coat: look.top, hair: tone, cap: look.cap,
      insert: inner ?? look.top, neckline: inner ?? panels ?? ivory,
      shoulder: inner ? look.top : panels ?? ivory, sleeve: panels ?? look.top,
    };
    for (const key of Object.keys(palette) as (keyof typeof palette)[]) {
      const value = palette[key];
      const color = new T.Color(value);
      for (const attr of dyes[key]) paint(attr,color);
    }
  };
  // Sample the journey clock directly so seeking and early departures replay identically.
  function poseHair({ fly, time, roll, lean }: Pick<GuestFrame, 'fly' | 'time' | 'roll' | 'lean'>) {
    const wind = fly * (.28 + .72 * Math.sin(lean));
    const bank = fly * Math.sin(roll);
    locks.rotation.set(.08 + wind * (.78 + .08 * Math.sin(time * 5)), 0, -.23 * bank);
    pony.rotation.set(.11 + wind * (.96 + .14 * Math.sin(time * 5 - .6)), 0,
      -.38 * bank + (.045 + .09 * wind) * Math.sin(time * 3));
  }
  return { setLook, poseHair };
}

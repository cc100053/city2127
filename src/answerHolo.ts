// 答一題，大屏即刻起一座樓 (rex 2026-12-10): while the guest answers in HAL223, each pick cuts the big screen to that option's real lot
// in 2027, where the building is printed as a hologram, layer by layer under a scan line, and stays standing there glowing until the
// wave turns it into the real 2127 building. The hologram is the model itself (the 2127 root, hidden on its layer until the wave),
// drawn again in light: its meshes share their geometry with ghost meshes on a print material. Only the building is kept, by the iPad
// hologram's own rows (survey/src/shared/hologram.ts: root, radius, materials left out); while it stands the lot's own 2027 parts and the
// trees and lamps round it are gone whole, everything else stays whole (src/lotClearing.ts).
import * as T from 'three';
import { HOLOGRAMS } from '../survey/src/shared/hologram.ts';
import { openWater } from './city2027Map.ts';
import type { LotCircle } from './lotClearing.ts';
import { cutUniforms } from './timeJumpCut.ts';

/** One answer's hologram now: `print` 0–1 how far up the scan line has printed, `level` 0–1 its brightness (0 hides it). */
export type AnswerHolo = { id: string; print: number; level: number; color?: string };
/** A built hologram: where it stands, for the host's camera and label. */
export type HoloSite = { id: string; centre: [number, number, number]; base: number; top: number; radius: number };

const CYAN = new T.Color('#8fe3ff');
// What the city adds round a model, and its plants (scripts/bakeHologram.mjs keeps the same out).
const GROUNDS = /surroundings|quay|walkers|people|audience|garden$|court$/;
const PLANTS = /bark|crown|(in|kit)_(green|leaf_l|wood|crop)|^Leaf/i;
// Lawns, soil and a model's own trees, which the iPad bake drops by shape (its rows keep them): q05b_leaf is Q05B's building, so not `leaf`.
const GREENS = /lawn|soil|trunk|^q12a_leaf$/;
/** Seconds the print line glows on after it reaches the top. */
const SETTLE = .6;
/** Print units after the top in which the top ring flares and goes. */
const DONE = .1;

const VERT = `varying vec3 vW,vN;
void main(){vec4 p=vec4(position,1.);vec3 n=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
#endif
vec4 w=modelMatrix*p;vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;}`;
// Additive light: a faint fill, a bright rim where the surface turns away, thin floor lines every 1.6 m, and the print line burning
// white at the top of what is printed so far. Nothing above the line; nothing where the wave has already brought 2127.
// `max(0.,…)`: on a surface seen head-on f rounds above 1, and pow of a negative is NaN, which bloom spreads into a big black square.
const FRAG = `uniform float printY,level,settle;uniform vec3 color;uniform vec2 centre;uniform float reach,tjRadius;uniform vec2 tjOrigin;varying vec3 vW,vN;
void main(){if(vW.y>printY||distance(vW.xz,centre)>reach||distance(vW.xz,tjOrigin)<tjRadius)discard;
vec3 v=normalize(cameraPosition-vW);float f=abs(dot(normalize(vN),v)),rim=pow(max(0.,1.-f),2.5);
vec3 g=abs(fract(vW/1.6)-.5);float up=abs(normalize(vN).y);
float lines=max(smoothstep(.43,.48,g.y)*(1.-up),max(smoothstep(.45,.49,g.x),smoothstep(.45,.49,g.z))*up);
float band=exp(-(printY-vW.y)/1.2)*settle;
float a=level*(.16+.75*rim+.45*lines+2.2*band);
gl_FragColor=vec4(mix(color,vec3(1.),min(1.,band*.8))*a,a);}`;

type Built = HoloSite & { group: T.Group; material: T.ShaderMaterial; ring: T.Mesh; plane: T.Mesh; model: T.Object3D; parts: number; checks: number; checkedAt: number };
const countOf = (root: T.Object3D) => { let n = 0; root.traverse(o => { if ((o as T.Mesh).isMesh) n++; }); return n; };

export function createAnswerHolos(scene: T.Scene, holes: (list: LotCircle[]) => void) {
  const root = new T.Group();
  root.name = 'timejump-answer-holos';
  scene.add(root);
  const built = new Map<string, Built>();
  const box = new T.Box3(), part = new T.Box3();

  /** The ghost of `id`'s model, once its root is in the scene; undefined until then. */
  function build(id: string): Built | undefined {
    const row = HOLOGRAMS[id];
    const model = row && scene.getObjectByName(row.root);
    if (!model) return undefined;
    model.updateWorldMatrix(true, true);
    const left = row.without ? new RegExp(row.without) : null;
    const material = new T.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: T.AdditiveBlending, premultipliedAlpha: true,
      uniforms: { printY: { value: -1e4 }, level: { value: 0 }, settle: { value: 1 }, color: { value: CYAN.clone() },
        centre: { value: new T.Vector2() }, reach: { value: row.radius }, tjRadius: cutUniforms.tjRadius, tjOrigin: cutUniforms.tjOrigin },
    });
    const group = new T.Group();
    group.name = `answer-holo-${id}`;
    box.makeEmpty();
    // Where the model's main mass stands: the bounding box of the kept meshes, round its centre.
    model.traverse(object => {
      const mesh = object as T.Mesh;
      if (!mesh.isMesh || (mesh as T.SkinnedMesh).isSkinnedMesh || !mesh.geometry?.attributes.normal) return;
      for (let o: T.Object3D | null = mesh; o && o !== model.parent; o = o.parent) if (!o.visible || GROUNDS.test(o.name)) return;
      const first = [mesh.material].flat()[0] as T.Material;
      if (!first || (first as T.ShaderMaterial).isShaderMaterial) return; // effects (mist, beams, water) draw their own light
      const finish = first.name || 'plain';
      if (left?.test(finish) || PLANTS.test(finish) || GREENS.test(finish)) return;
      part.setFromObject(mesh);
      if (part.isEmpty() || part.max.y - part.min.y < .3 && part.max.y < 3) return; // paving and lawn
      const ghost = (mesh as T.InstancedMesh).isInstancedMesh
        ? new T.InstancedMesh(mesh.geometry, material, (mesh as T.InstancedMesh).count)
        : new T.Mesh(mesh.geometry, material);
      if ((ghost as T.InstancedMesh).isInstancedMesh) (ghost as T.InstancedMesh).instanceMatrix = (mesh as T.InstancedMesh).instanceMatrix;
      ghost.matrixAutoUpdate = false;
      ghost.matrix.copy(mesh.matrixWorld);
      ghost.frustumCulled = false;
      ghost.renderOrder = 6;
      group.add(ghost);
      box.union(part);
    });
    if (box.isEmpty()) return undefined;
    // The ghost stays in world space. Ignore underground piles and submerged hulls for framing and scan time.
    // Only a wholly offshore rig may start below street level (shared bay surface at y = -1.2).
    const c = box.getCenter(new T.Vector3());
    const radius = Math.min(row.radius, Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2);
    const surface = openWater(c.x, c.z, radius) ? -1.2 : 0;
    const base = Math.max(surface, box.min.y);
    if (base >= box.max.y) { material.dispose(); return undefined; }
    c.y = (base + box.max.y) / 2;
    material.uniforms.centre.value.set(c.x, c.z);
    // The scan rig: a ring of light on the ground and the print plane that rises with the line.
    const glow = (inner: number) => new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, premultipliedAlpha: true, side: T.DoubleSide,
      uniforms: { level: { value: 0 }, color: { value: CYAN.clone() } },
      vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float level;uniform vec3 color;varying vec2 q;void main(){float r=length(q);
        float a=level*(smoothstep(${inner.toFixed(2)},.985,r)*(1.-smoothstep(.985,1.,r))*1.2+${inner > .92 ? '.05' : '0.'});gl_FragColor=vec4(color*a,a);}`,
    });
    const ring = new T.Mesh(new T.CircleGeometry(1, 96), glow(.9));
    const plane = new T.Mesh(new T.CircleGeometry(1, 96), glow(.94));
    for (const disc of [ring, plane]) { disc.rotation.x = -Math.PI / 2; disc.position.set(c.x, surface + .4, c.z); disc.scale.setScalar(radius * 1.08); disc.renderOrder = 6; group.add(disc); }
    root.add(group);
    const holo: Built = { id, centre: [c.x, c.y, c.z], base, top: box.max.y, radius, group, material, ring, plane, model, parts: countOf(model), checks: 0, checkedAt: performance.now() };
    built.set(id, holo);
    return holo;
  }

  /** `id`'s hologram, built again while its model is still streaming in or was swapped (a pick shows its option just before:
   *  opening.js), checked twice a second for its first ten seconds. */
  function fresh(id: string) {
    let holo = built.get(id);
    const now = performance.now();
    if (holo && holo.checks < 20 && now - holo.checkedAt > 500) {
      holo.checks++; holo.checkedAt = now;
      const gone = !holo.model.parent;
      if (gone || countOf(holo.model) !== holo.parts) {
        root.remove(holo.group);
        holo.material.dispose(); (holo.ring.material as T.Material).dispose(); (holo.plane.material as T.Material).dispose();
        built.delete(id);
        holo = undefined;
      }
    }
    return holo ?? build(id);
  }

  return {
    /** The holograms standing now; any not listed is hidden. Returns those built so far (their models may still be loading). */
    set(items: readonly AnswerHolo[]): HoloSite[] {
      const shown = new Set<string>(), list: LotCircle[] = [];
      for (const item of items) {
        const holo = fresh(item.id);
        if (!holo || item.level <= 0) continue;
        shown.add(item.id);
        const h = holo.top - holo.base, y = holo.base + h * Math.min(1, item.print) + (item.print >= 1 ? 2 : 0);
        const u = holo.material.uniforms;
        u.printY.value = item.print <= 0 ? -1e4 : y;
        u.level.value = item.level;
        // In its vote light's colour, so the light that lands on it later is plainly its own.
        for (const m of [holo.material, holo.ring.material, holo.plane.material] as T.ShaderMaterial[]) m.uniforms.color.value.set(item.color ?? CYAN);
        // Past the top the line fades as it settles (print 1 → 1 + SETTLE/print seconds is given by the host as print > 1).
        u.settle.value = 1 - T.MathUtils.smoothstep(item.print, 1, 1 + SETTLE);
        const ringLevel = item.level * (item.print <= 0 ? 0 : .5 + .5 * u.settle.value);
        (holo.ring.material as T.ShaderMaterial).uniforms.level.value = ringLevel;
        // The top ring rides the print line; when the print reaches the top it flares once, widens and is gone (rex 2026-12-10: its going
        // says the print is done). DONE is in print units (× PRINT s on the host's clock: ≈ 0.25 s).
        const done = Math.max(0, item.print - 1) / DONE;
        (holo.plane.material as T.ShaderMaterial).uniforms.level.value = item.print <= 0 || done >= 1 ? 0 : item.level * (item.print < 1 ? 1 : 1.8 * (1 - done));
        holo.plane.scale.setScalar(holo.radius * 1.08 * (1 + .25 * Math.min(1, done)));
        holo.plane.position.y = Math.max(holo.base + .4, Math.min(y, holo.top));
        // The wave takes the rig with the hologram.
        const away = Math.hypot(holo.centre[0] - cutUniforms.tjOrigin.value.x, holo.centre[2] - cutUniforms.tjOrigin.value.y);
        const gone = away < cutUniforms.tjRadius.value, clear = holo.radius * 1.1;
        holo.ring.visible = holo.plane.visible = !gone;
        // The lot stays clear until the wave has passed all of it, or its far trees would stand up again in what is left of the hologram.
        if (item.print > 0 && away + clear > cutUniforms.tjRadius.value) list.push([holo.centre[0], holo.centre[2], clear]);
      }
      for (const holo of built.values()) holo.group.visible = shown.has(holo.id);
      holes(list);
      return [...built.values()].filter(holo => shown.has(holo.id)).map(({ id, centre, base, top, radius }) => ({ id, centre, base, top, radius }));
    },
    /** Where `id`'s hologram stands, building it if its model is in. */
    site(id: string): HoloSite | undefined {
      const holo = fresh(id);
      return holo && { id, centre: holo.centre, base: holo.base, top: holo.top, radius: holo.radius };
    },
    fx: root as T.Object3D,
  };
}

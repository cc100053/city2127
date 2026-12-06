"""Check a 2027 site GLB against the 2027 scene spec: raw glTF JSON, then a re-import into an empty scene
(world position, orientation, ground contact, names, materials, textures, triangles, size).

Blender -b --factory-startup --python-exit-code 1 -P asset/models/odaiba2027-kit/z27_check.py -- asset/models/<site>/site.py
Prints PASS/FAIL lines, a JSON summary line (Z27STATS {...}) and exits non-zero when a check fails.
"""
import hashlib
import json
import math
import os
import struct
import sys

import bpy
from mathutils import Vector

KIT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, KIT)
import z27_site as ZS  # noqa: E402
import z27_kit as K  # noqa: E402

S = ZS.load(sys.argv[sys.argv.index('--') + 1])
GLB = os.path.join(S.HERE, S.GLB)
BUDGET = S.BUDGET
fails = []


def check(ok, msg):
    print(('PASS ' if ok else 'FAIL ') + msg)
    if not ok:
        fails.append(msg)


with open(GLB, 'rb') as fh:
    data = fh.read()
magic, ver, total = struct.unpack_from('<III', data, 0)
jlen, _ = struct.unpack_from('<II', data, 12)
gl = json.loads(data[20:20 + jlen])
bin_off = 20 + jlen + 8
print(f'GLB {total / 1e6:.2f} MB (json {jlen / 1e3:.0f} kB)')
views = gl.get('bufferViews', [])
img_hash = {}
for im in gl.get('images', []):
    v = views[im['bufferView']]
    blob = data[bin_off + v.get('byteOffset', 0): bin_off + v.get('byteOffset', 0) + v['byteLength']]
    img_hash[im.get('name')] = hashlib.sha1(blob).hexdigest()[:12]
    print(f'  image {im.get("name")}: {im.get("mimeType")} {v["byteLength"] / 1e3:.0f} kB sha1 {img_hash[im.get("name")]}')
check(magic == 0x46546C67 and ver == 2, 'glTF 2.0 binary')
ext = set(gl.get('extensionsUsed', []))
check('KHR_draco_mesh_compression' not in ext and 'EXT_meshopt_compression' not in ext, f'no Draco/meshopt (extensions {sorted(ext)})')
check(not gl.get('cameras') and not gl.get('animations') and 'KHR_lights_punctual' not in ext, 'no cameras, lights or animations')
nodes = gl['nodes']
moved = [n['name'] for n in nodes if 'mesh' in n and any(k in n for k in ('translation', 'rotation', 'scale', 'matrix'))]
check(not moved, f'mesh nodes carry no transform (world position in the vertices) {moved[:5]}')
roots = [nodes[i] for i in gl['scenes'][gl.get('scene', 0)]['nodes']]
check(all(not any(k in n for k in ('translation', 'rotation', 'scale', 'matrix')) for n in roots), f'root nodes at identity {[n["name"] for n in roots]}')
check(not [n for n in nodes if any(c < 0 for c in n.get('scale', [1, 1, 1]))], 'no negative scale')
lo, hi = [1e9] * 3, [-1e9] * 3
for m in gl['meshes']:
    for p in m['primitives']:
        a = gl['accessors'][p['attributes']['POSITION']]
        lo = [min(x, y) for x, y in zip(lo, a['min'])]
        hi = [max(x, y) for x, y in zip(hi, a['max'])]
ax, ay, az = S.ANCHOR
print('glTF POSITION min', [round(c, 1) for c in lo], 'max', [round(c, 1) for c in hi])
check(lo[0] < ax < hi[0] and lo[2] < -ay < hi[2], f'glTF bbox holds the anchor at x {ax}, z {-ay} (Y up, north = -Z)')
check(all('COLOR_0' in p['attributes'] for m in gl['meshes'] for p in m['primitives']), 'every primitive carries COLOR_0')
for m in gl.get('materials', []):
    if m['name'].endswith('_GLASS'):
        check(m.get('alphaMode') == 'BLEND', f'{m["name"]}: alphaMode BLEND')
    if m['name'].endswith('_WIN'):
        check('emissiveTexture' in m, f'{m["name"]}: emissive texture')
mesh_nodes = [n['name'] for n in nodes if 'mesh' in n]
emp = [n for n in nodes if 'mesh' not in n and n['name'] != S.NAME_PREFIX]
trees = [n for n in emp if n['name'].startswith('TREE27_')]
lamps = [n for n in emp if n['name'].startswith('LAMP27_')]
check(len(trees) + len(lamps) == len(emp), f'Empties: {len(trees)} TREE27_, {len(lamps)} LAMP27_, other {[n["name"] for n in emp if n not in trees + lamps][:5]}')
bad = [n for n in mesh_nodes if not (n.startswith(S.NAME_PREFIX + '_') or n.startswith('LOT27_'))]
check(not bad, f'mesh names {S.NAME_PREFIX}_* or LOT27_<lot> {bad[:5]}')
lot_nodes = sorted(n for n in mesh_nodes if n.startswith('LOT27_'))
check(lot_nodes == sorted(S.LOT_OBJECTS), f'LOT27_ objects {lot_nodes} == expected {sorted(S.LOT_OBJECTS)}')

# ---------------------------------------------------------------- re-import into an empty scene
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
scn = bpy.context.scene
meshes = [o for o in scn.objects if o.type == 'MESH']
empties = [o for o in scn.objects if o.type == 'EMPTY']
dg = bpy.context.evaluated_depsgraph_get()
tris = 0
blo, bhi = Vector((1e9, 1e9, 1e9)), Vector((-1e9, -1e9, -1e9))
per = {}
for o in meshes:
    me = o.evaluated_get(dg).to_mesh()
    me.calc_loop_triangles()
    per[o.name] = len(me.loop_triangles)
    tris += len(me.loop_triangles)
    for v in me.vertices:
        w = o.matrix_world @ v.co
        blo = Vector(map(min, blo, w))
        bhi = Vector(map(max, bhi, w))
    o.evaluated_get(dg).to_mesh_clear()
print(f'meshes {len(meshes)}, empties {len(empties)}, tris {tris}')
for k, v in sorted(per.items(), key=lambda kv: -kv[1]):
    print('   ', k, v)
print('Blender bbox min', tuple(round(c, 2) for c in blo), 'max', tuple(round(c, 2) for c in bhi), 'size', tuple(round(c, 1) for c in bhi - blo))
check(all(o.matrix_world.to_translation().length < 1e-4 and abs(o.matrix_world.to_scale().x - 1) < 1e-4 and
          o.matrix_world.to_euler().z == 0 for o in meshes), 'imported meshes at identity (Z up restored, no rotation)')
x0, x1, y0, y1, z0, z1, tol = S.EXPECT_BBOX
check(abs(blo.x - x0) < tol and abs(bhi.x - x1) < tol and abs(blo.y - y0) < tol and abs(bhi.y - y1) < tol,
      f'world X {blo.x:.1f}..{bhi.x:.1f} Y {blo.y:.1f}..{bhi.y:.1f} vs expected X {x0}..{x1} Y {y0}..{y1} (±{tol})')
check(abs(blo.z - z0) < tol and abs(bhi.z - z1) < tol, f'heights Z {blo.z:.2f}..{bhi.z:.2f} vs expected {z0}..{z1} (±{tol}) (up axis)')
for name, (x, y, z_exp, z_from) in S.PROBES.items():
    hit, loc, nrm, *_ = scn.ray_cast(dg, Vector((x, y, z_from)), Vector((0, 0, -1)))
    ok = hit and abs(loc.z - z_exp) < .03 and nrm.z > .5
    check(ok, f'ground contact {name} at ({x:.1f}, {y:.1f}): z {loc.z if hit else float("nan"):.3f} expected {z_exp:.3f}' +
          (f', normal z {nrm.z:+.2f}' if hit else ''))
for name, (p, q) in getattr(S, 'NORTH_CHECK', {}).items():
    check(p[1] < q[1], f'north: {name}')
mats = {m for o in meshes for m in o.data.materials if m}
imgs = [i for i in bpy.data.images if i.size[0] > 0]
missing = [i.name for i in bpy.data.images if i.size[0] == 0 and i.type == 'IMAGE']
print('materials', sorted(m.name for m in mats))
print('textures', [(i.name, tuple(i.size)) for i in imgs])
check(not missing, f'textures embedded, missing {missing}')
check(not [i.name for i in imgs if max(i.size) > BUDGET['tex_px']], f'texture size <= {BUDGET["tex_px"]} px')
check(all(m.name.startswith(('z27_', 'tp27_', S.MAT_PREFIX)) for m in mats), f'material names z27_/tp27_/{S.MAT_PREFIX}')
check(len(meshes) <= BUDGET['meshes'], f'meshes {len(meshes)} <= {BUDGET["meshes"]}')
check(len(mats) <= BUDGET['materials'], f'materials {len(mats)} <= {BUDGET["materials"]}')
check(len(imgs) <= BUDGET['textures'], f'textures {len(imgs)} <= {BUDGET["textures"]}')
check(tris <= BUDGET['tris'], f'triangles {tris} <= {BUDGET["tris"]}')
check(total / 1e6 <= BUDGET['mb'], f'size {total / 1e6:.2f} MB <= {BUDGET["mb"]} MB')
tree_e = [o for o in empties if o.name.startswith('TREE27_')]
lamp_e = [o for o in empties if o.name.startswith('LAMP27_')]
far = [o.name for o in tree_e + lamp_e if not (x0 - tol < o.location.x < x1 + tol and y0 - tol < o.location.y < y1 + tol)]
check(not far, f'TREE27_ {len(tree_e)} / LAMP27_ {len(lamp_e)} Empties lie at the site {far[:3]}')
glass = [m for m in mats if m.name.endswith('_GLASS')]
check(all(m.surface_render_method == 'BLENDED' for m in glass), f'_GLASS materials blended {[m.name for m in glass]}')
# lots: no part of the GLB inside a sea lot ring + 15 m; land-lot geometry only in its LOT27_ object, under 30 m
for lot, (lx, ly, dia) in K.LOTS.items():
    r_sea = dia / 2 + K.SEA_LOT_CLEAR
    for o in meshes:
        inside = [o.matrix_world @ v.co for v in o.data.vertices if math.hypot((o.matrix_world @ v.co).x - lx, (o.matrix_world @ v.co).y - ly) < (r_sea if lot in K.SEA_LOTS else dia / 2 - .5)]
        if not inside:
            continue
        if lot in K.SEA_LOTS:
            check(False, f'{o.name}: {len(inside)} vertices inside sea lot {lot} ring + 15 m')
        elif not o.name.startswith(f'LOT27_{lot}') and lot in getattr(S, 'LOT_KEEP', {}):
            # round 9: the site keeps its park ground and street furniture in this lot when the swap hides the lot
            # (S.LOT_KEEP gives the reason); they must stay low (<= LOT_KEEP_H) so nothing tall survives the swap
            hk = getattr(S, 'LOT_KEEP_H', 6.0)
            check(max(p.z for p in inside) <= hk, f'{o.name}: {len(inside)} vertices kept in land lot {lot} as park ground, '
                  f'max z {max(p.z for p in inside):.1f} <= {hk} m ({S.LOT_KEEP[lot]})')
        elif not o.name.startswith(f'LOT27_{lot}'):
            check(False, f'{o.name}: {len(inside)} vertices inside land lot {lot} (belong in LOT27_{lot})')
        else:
            check(max(p.z for p in inside) <= K.LOT_MAX_H, f'LOT27_{lot}: max height {max(p.z for p in inside):.1f} m <= 30 m')
stats = {'site': S.TAG, 'glb': GLB, 'bytes': total, 'tris': tris, 'meshes': len(meshes), 'empties': len(empties),
         'materials': sorted(m.name for m in mats), 'textures': [(i.name, list(i.size)) for i in imgs], 'image_sha1': img_hash,
         'bbox': [list(map(lambda c: round(c, 2), blo)), list(map(lambda c: round(c, 2), bhi))], 'fails': fails}
print('Z27STATS ' + json.dumps(stats, ensure_ascii=False))
print('CHECK', 'FAIL' if fails else 'OK', len(fails))
sys.exit(1 if fails else 0)

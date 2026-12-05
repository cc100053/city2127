"""Check odaiba2027_core_teleport.glb against the 2027 scene spec: raw glTF JSON first, then a re-import into an
empty Blender scene (world position, orientation, ground contact, names, materials, textures, triangles).

Blender -b --factory-startup --python-exit-code 1 -P asset/models/odaiba2027-teleport-station/check_glb.py [-- <glb>]
Exits non-zero when a check fails.
"""
import json
import math
import os
import struct
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import site_frame as S  # noqa: E402
from tp_geom import P  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
GLB = argv[0] if argv else os.path.join(HERE, 'odaiba2027_core_teleport.glb')
# This station's share of the island budget (spec: 1,000,000 tris, 60 MB, 400 meshes, 48 materials, 40 textures).
BUDGET = dict(tris=80_000, mb=4.0, meshes=16, materials=12, textures=8, tex_px=2048)
OX, OY, OZ = S.ORIGIN_WORLD
fails = []


def check(ok, msg):
    print(('PASS ' if ok else 'FAIL ') + msg)
    if not ok:
        fails.append(msg)


def W(u, v, z=0.0):
    x, y, _ = P(u, v)
    return Vector((x + OX, y + OY, z + OZ))


# ---------------------------------------------------------------- raw glTF
with open(GLB, 'rb') as fh:
    data = fh.read()
magic, ver, total = struct.unpack_from('<III', data, 0)
jlen, _jtype = struct.unpack_from('<II', data, 12)
gl = json.loads(data[20:20 + jlen])
blen = struct.unpack_from('<I', data, 20 + jlen)[0] if len(data) > 20 + jlen else 0
print(f'GLB {total / 1e6:.2f} MB (json {jlen / 1e3:.0f} kB, bin {blen / 1e6:.2f} MB)')
views = gl.get('bufferViews', [])
for i, im in enumerate(gl.get('images', [])):
    print(f'  image {im.get("name")}: {im.get("mimeType")} {views[im["bufferView"]]["byteLength"] / 1e3:.0f} kB')
check(magic == 0x46546C67 and ver == 2, 'glTF 2.0 binary')
ext = set(gl.get('extensionsUsed', []))
check('KHR_draco_mesh_compression' not in ext and 'EXT_meshopt_compression' not in ext, f'no Draco/meshopt (extensions {sorted(ext)})')
check(not gl.get('cameras') and not gl.get('animations') and 'KHR_lights_punctual' not in ext, 'no cameras, lights or animations')
nodes = gl['nodes']
moved = [n['name'] for n in nodes if 'mesh' in n and any(k in n for k in ('translation', 'rotation', 'scale', 'matrix'))]
check(not moved, f'mesh nodes carry no transform (world position is in the vertices); offenders {moved[:5]}')
roots = [nodes[i] for i in gl['scenes'][gl.get('scene', 0)]['nodes']]
check(all(not any(k in n for k in ('translation', 'rotation', 'scale', 'matrix')) for n in roots), f'root nodes at identity: {[n["name"] for n in roots]}')
neg = [n['name'] for n in nodes if any(c < 0 for c in n.get('scale', [1, 1, 1]))]
check(not neg, f'no negative scale {neg}')
# glTF is +Y up: vertex (x, y, z)_gltf = Blender (X, Z, -Y). Exit A anchor (472.3, 54.9, 0.25) -> (472.3, 0.25, -54.9).
lo = [1e9] * 3
hi = [-1e9] * 3
for m in gl['meshes']:
    for p in m['primitives']:
        a = gl['accessors'][p['attributes']['POSITION']]
        lo = [min(x, y) for x, y in zip(lo, a['min'])]
        hi = [max(x, y) for x, y in zip(hi, a['max'])]
print('glTF POSITION min', [round(c, 1) for c in lo], 'max', [round(c, 1) for c in hi])
check(lo[0] < OX < hi[0] and lo[2] < -OY < hi[2], f'glTF bbox contains the anchor at x {OX}, z {-OY} (Y up, north = -Z)')
check(320 < lo[0] and hi[0] < 600 and -250 < lo[2] and hi[2] < 110, 'glTF bbox lies at the station (incl. the north stair), not at the origin')
colour = all('COLOR_0' in p['attributes'] for m in gl['meshes'] for p in m['primitives'])
check(colour, 'every primitive carries COLOR_0 (vertex colour tint)')
mats_g = gl.get('materials', [])
for m in mats_g:
    n = m['name']
    if n.endswith('_GLASS'):
        check(m.get('alphaMode') == 'BLEND', f'{n}: alphaMode BLEND')
    if n.endswith('_WIN'):
        check('emissiveTexture' in m, f'{n}: emissive texture')
emp = [n for n in nodes if 'mesh' not in n and n['name'] != S.NAME_PREFIX]
trees = [n for n in emp if n['name'].startswith('TREE27_')]
lamps = [n for n in emp if n['name'].startswith('LAMP27_')]
check(len(trees) + len(lamps) == len(emp), f'Empties: {len(trees)} TREE27_, {len(lamps)} LAMP27_, other {[n["name"] for n in emp if n not in trees + lamps][:5]}')
bad = [n['name'] for n in nodes if 'mesh' in n and not n['name'].startswith(S.NAME_PREFIX + '_')]
check(not bad, f'mesh names start with {S.NAME_PREFIX}_ (Z27_<zone>_<name>) {bad[:5]}')

# ---------------------------------------------------------------- re-import
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
scn = bpy.context.scene
meshes = [o for o in scn.objects if o.type == 'MESH']
empties = [o for o in scn.objects if o.type == 'EMPTY']
dg = bpy.context.evaluated_depsgraph_get()
tris = 0
blo = Vector((1e9, 1e9, 1e9))
bhi = -blo
for o in meshes:
    me = o.evaluated_get(dg).to_mesh()
    me.calc_loop_triangles()
    tris += len(me.loop_triangles)
    for v in me.vertices:
        w = o.matrix_world @ v.co
        blo = Vector(map(min, blo, w))
        bhi = Vector(map(max, bhi, w))
    o.evaluated_get(dg).to_mesh_clear()
print(f'meshes {len(meshes)}, empties {len(empties)}, tris {tris}')
print('Blender bbox min', tuple(round(c, 2) for c in blo), 'max', tuple(round(c, 2) for c in bhi), 'size', tuple(round(c, 1) for c in bhi - blo))
check(all(o.matrix_world.is_identity or o.matrix_world == o.matrix_world.Identity(4) for o in meshes) or
      all((o.matrix_world.to_translation().length < 1e-4 and abs(o.matrix_world.to_scale().x - 1) < 1e-4) for o in meshes),
      'imported meshes at identity (Blender Z up restored)')
u0, u1, v0, v1 = S.SITE
corners = [W(u, v) for u in (u0, u1) for v in (v0, v1)]
exp_x = (min(c.x for c in corners), max(c.x for c in corners))
check(abs(blo.x - exp_x[0]) < 12 and abs(bhi.x - exp_x[1]) < 12, f'world X {blo.x:.1f}..{bhi.x:.1f} vs site corners {exp_x[0]:.1f}..{exp_x[1]:.1f}')
check(50 < bhi.z - OZ < 60, f'up axis: max Z {bhi.z:.2f} (pylon top 55 m above the anchor)')
check(-5.1 < blo.z - OZ < -4.0, f'pit depth: min Z {blo.z:.2f} (landing -4.0 m, truss -5.0 m below the anchor)')
top = W(*S.PYLON['top'][:2])
check(top.y > OY, f'north: pylon top at world Y {top.y:.1f} north of the anchor {OY}')
for name, (u, v, z_exp, z0) in {'forecourt A (anchor)': (0.0, -2.0, 0.0, 2.5), 'bus lane': (-40.0, -20.0, S.ROAD_Z, 2.5),
                                'plaza north': (-30.0, 28.0, 0.0, 2.5), 'bridge deck v60': (S.BRIDGE_U + 1.2, 60.0, S.DECK_Z, 80.0),
                                'bridge deck over Route 357 v120': (S.BRIDGE_U + 1.2, 120.0, S.DECK_Z, 80.0),
                                'tactile line on the deck (+6 cm)': (S.BRIDGE_U, 120.0, S.DECK_Z + .06, 80.0)}.items():
    o = W(u, v, z0)
    hit, loc, nrm, *_ = scn.ray_cast(dg, o, Vector((0, 0, -1)))
    ok = hit and abs(loc.z - (z_exp + OZ)) < .03
    check(ok, f'ground contact {name}: world z {loc.z if hit else float("nan"):.3f} expected {z_exp + OZ:.3f}' + (f', normal z {nrm.z:+.2f}' if hit else ''))
    if hit and name.startswith(('forecourt', 'bridge deck v60')):
        check(nrm.z > .9, f'{name}: face normal points up ({nrm.z:+.2f})')
mats = {m for o in meshes for m in o.data.materials if m}
imgs = [i for i in bpy.data.images if i.size[0] > 0]
big = [i.name for i in imgs if max(i.size) > BUDGET['tex_px']]
missing = [i.name for i in bpy.data.images if i.size[0] == 0 and i.type == 'IMAGE']
print('materials', sorted(m.name for m in mats))
print('textures', [(i.name, tuple(i.size)) for i in imgs])
check(not missing, f'textures embedded, missing {missing}')
check(not big, f'texture size <= {BUDGET["tex_px"]} px {big}')
check(all(m.name.startswith(('z27_', 'tp27_')) for m in mats), 'material names z27_/tp27_')
check(len(meshes) <= BUDGET['meshes'], f'meshes {len(meshes)} <= {BUDGET["meshes"]}')
check(len(mats) <= BUDGET['materials'], f'materials {len(mats)} <= {BUDGET["materials"]}')
check(len(imgs) <= BUDGET['textures'], f'textures {len(imgs)} <= {BUDGET["textures"]}')
check(tris <= BUDGET['tris'], f'triangles {tris} <= {BUDGET["tris"]}')
check(total / 1e6 <= BUDGET['mb'], f'size {total / 1e6:.2f} MB <= {BUDGET["mb"]} MB')
tree_e = [o for o in empties if o.name.startswith('TREE27_')]
lamp_e = [o for o in empties if o.name.startswith('LAMP27_')]
inside = sum(1 for o in tree_e + lamp_e if corners and min(c.x for c in corners) - 5 < o.location.x < max(c.x for c in corners) + 5)
check(inside == len(tree_e) + len(lamp_e) and len(tree_e) > 0 and len(lamp_e) > 0,
      f'TREE27_ {len(tree_e)} / LAMP27_ {len(lamp_e)} Empties at the site (world positions)')
glass_bl = [m.name for m in mats if m.name.endswith('_GLASS') and m.surface_render_method == 'BLENDED']
check(len(glass_bl) == len([m for m in mats if m.name.endswith('_GLASS')]) > 0, f'_GLASS materials blended {glass_bl}')
print('CHECK', 'FAIL' if fails else 'OK', len(fails))
sys.exit(1 if fails else 0)

"""Re-import the three city GLBs into an empty scene and check they rebuild the whole city.

Blender -b --factory-startup --python-exit-code 1 -P asset/models/odaiba2027/city_check.py [-- --render]

Raw glTF: no Draco / no KHR extensions beyond texture transforms, mesh nodes at identity, no negative scale, COLOR_0 on
every primitive, textures <= 2048 px. After import: object / triangle / material / texture / Empty counts against
odaiba2027.blend (city_report.json) and the spec budget, names, the 13 lots (sea rings + 15 m empty, LOT27 objects of
the land lots at most 30 m), HAL223, the fly-in corridor, and the union bounding box. --render draws the hero view of
the re-imported city (preview sky and sea added) to prove the three files rebuild the scene.
Exit code 1 if anything fails.
"""
import json
import math
import os
import struct
import sys

import bpy
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import city_lib as C  # noqa: E402

fails = []
out = {}


def check(ok, msg):
    print(('PASS ' if ok else 'FAIL ') + msg, flush=True)
    if not ok:
        fails.append(msg)


rep = json.load(open(os.path.join(HERE, 'city_report.json'), encoding='utf-8'))
raw = {}
for key, path in C.OUT_GLB.items():
    data = open(path, 'rb').read()
    jlen = struct.unpack_from('<I', data, 12)[0]
    gl = json.loads(data[20:20 + jlen])
    ext = set(gl.get('extensionsUsed', []))
    nodes = gl['nodes']
    moved = [n['name'] for n in nodes if 'mesh' in n and any(k in n for k in ('translation', 'rotation', 'scale', 'matrix'))]
    neg = [n['name'] for n in nodes if any(c < 0 for c in n.get('scale', [1, 1, 1]))]
    colour = all('COLOR_0' in p['attributes'] for m in gl['meshes'] for p in m['primitives'])
    imgs = gl.get('images', [])
    raw[key] = dict(bytes=len(data), meshes=sum(1 for n in nodes if 'mesh' in n), empties=sum(1 for n in nodes if 'mesh' not in n),
                    materials=len(gl.get('materials', [])), images=len(imgs), ext=sorted(ext))
    check('KHR_draco_mesh_compression' not in ext, f'{key}: no Draco ({sorted(ext)})')
    check(not moved, f'{key}: mesh nodes at identity ({moved[:3]})')
    check(not neg, f'{key}: no negative scale')
    check(colour, f'{key}: COLOR_0 on every primitive')
out['raw'] = raw
mb = sum(r['bytes'] for r in raw.values()) / 1e6
check(mb <= C.BUDGET['mb'], f'file size {mb:.1f} MB <= {C.BUDGET["mb"]} MB')

# ---- import into an empty scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
per = {}
for key, path in C.OUT_GLB.items():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    per[key] = [o for o in bpy.data.objects if o not in before]
obs = [o for v in per.values() for o in v]
meshes = [o for o in obs if o.type == 'MESH']
empties = [o for o in obs if o.type == 'EMPTY']
dg = bpy.context.evaluated_depsgraph_get()
tris = 0
fuji_tris = 0
for o in meshes:
    me = o.evaluated_get(dg).to_mesh()
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    tris += n
    if o.name.startswith('FUJI27_'):
        fuji_tris += n
    o.evaluated_get(dg).to_mesh_clear()
mats = {m.name.split('.')[0] for o in meshes for m in o.data.materials if m}
imgs = [i for i in bpy.data.images if i.size[0] > 0]
img_names = {i.name.split('.')[0] for i in imgs}
tex_max = max((max(i.size) for i in imgs), default=0)
blend = rep['checks']
out['imported'] = dict(meshes=len(meshes), empties=len(empties), tris=tris, fuji_tris=fuji_tris, materials=sorted(mats), textures=sorted(img_names),
                       tex_px_max=tex_max, per_file={k: dict(meshes=sum(1 for o in v if o.type == 'MESH'), empties=sum(1 for o in v if o.type == 'EMPTY'))
                                                     for k, v in per.items()})
check(len(meshes) == blend['meshes'], f'meshes {len(meshes)} = blend {blend["meshes"]}')
check(len(empties) == blend['empties'], f'empties {len(empties)} = blend {blend["empties"]}')
check(tris == blend['tris'], f'triangles {tris} = blend {blend["tris"]}')
check(sorted(mats) == sorted(blend['materials']), f'materials {len(mats)} = blend {blend["materials_n"]}')
check(tris <= C.BUDGET['tris'], f'triangles {tris} <= {C.BUDGET["tris"]} (trees and lamps are Empties)')
check(fuji_tris <= C.BUDGET['fuji_tris'], f'Fuji triangles {fuji_tris} <= {C.BUDGET["fuji_tris"]}')
check(len(meshes) <= C.BUDGET['meshes'], f'meshes {len(meshes)} <= {C.BUDGET["meshes"]}')
check(len(mats) <= C.BUDGET['materials'], f'materials {len(mats)} <= {C.BUDGET["materials"]}')
check(len(img_names) <= C.BUDGET['textures'] and tex_max <= C.BUDGET['tex_px'], f'textures {len(img_names)} <= 40, largest {tex_max} px <= 2048')
check(all(m.endswith(('_WIN', '_GLASS')) or not any(k in m for k in ('glass', 'glaz', 'window')) for m in mats), 'glass / window materials carry _GLASS / _WIN')
bad = [o.name for o in meshes if not o.name.startswith(('Z27_A_', 'Z27_B_', 'LOT27_', 'FUJI27_'))]
bad += [o.name for o in empties if not o.name.startswith(('TREE27_', 'LAMP27_', 'PROP27_', 'FUJI27_HAL223'))]
check(not bad, f'names ({bad[:5]})')
ident = [o.name for o in meshes if o.matrix_world != Matrix.Identity(4)]
check(not ident, f'meshes at identity after import ({ident[:3]})')
wrong_file = [o.name for o in per['fuji'] if not o.name.startswith('FUJI27_')] + [o.name for o in per['core'] + per['mid'] if o.name.startswith('FUJI27_')]
wrong_file += [o.name for o in per['mid'] if o.type == 'MESH' and o.name.startswith('Z27_A_')] + [o.name for o in per['core'] if o.type == 'MESH' and o.name.startswith('Z27_B_')]
check(not wrong_file, f'objects in the right file ({wrong_file[:3]})')

# ---- lots
for k, (x, y, d) in C.LOTS.items():
    if k in C.SEA_LOTS:
        r = d / 2 + C.SEA_CLEAR
        hit = {}
        for o in meshes:
            n = sum(1 for p in o.data.polygons if math.hypot(p.center.x - x, p.center.y - y) < r)
            if n:
                hit[o.name] = n
        emp = [o.name for o in empties if math.hypot(o.location.x - x, o.location.y - y) < r]
        check(not hit and not emp, f'{k} sea lot: nothing in the ring or within 15 m ({hit} {emp[:3]})')
    else:
        lo = [o for o in meshes if o.name == f'LOT27_{k}']
        if not lo:
            check(False, f'{k} land lot: LOT27_{k} exists')
            continue
        zmax = max(v.co.z for v in lo[0].data.vertices)
        check(zmax <= C.LOT_MAX_H + .01, f'{k} land lot: LOT27_{k} top {zmax:.1f} m <= 30 m')
hal = [o for o in empties if o.name.startswith('FUJI27_HAL223')]
check(len(hal) == 1 and (hal[0].location - __import__('mathutils').Vector(C.HAL223)).length < .01 and
      hal[0].matrix_world.to_3x3() == Matrix.Identity(3), f'FUJI27_HAL223 at {tuple(round(v, 3) for v in hal[0].location) if hal else None}, -X out')
hx, hy, hz = C.HAL223
fly = [o.name for o in meshes if not o.name.startswith('FUJI27_') and any(
    hx - 400 <= v.co.x <= hx - 1 and abs(v.co.y - hy) <= 40 and v.co.z > 120 for v in o.data.vertices)]
check(not fly, f'fly-in corridor (400 m west of HAL223): nothing above 120 m ({fly})')
lo = [min(v.co[i] for o in meshes for v in o.data.vertices) for i in range(3)]
hi = [max(v.co[i] for o in meshes for v in o.data.vertices) for i in range(3)]
out['bbox'] = [round(v, 1) for v in lo + hi]
print('bbox', out['bbox'])
out['fails'] = fails
with open(os.path.join(HERE, 'city_check.json'), 'w', encoding='utf-8') as fh:
    json.dump(out, fh, indent=1, ensure_ascii=False)

if '--render' in sys.argv:
    sys.path.insert(0, os.path.join(C.MODELS, 'odaiba2027-kit'))
    import bmesh
    import z27_kit as K
    scn = bpy.context.scene
    coll = bpy.data.collections.new('PREVIEW')
    scn.collection.children.link(coll)
    K.world(scn, 'CHECK')
    K.preview_rig(coll, 'CHECK')
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in ((-3000, -3000, -.8), (3000, -3000, -.8), (3000, 3000, -.8), (-3000, 3000, -.8))])
    me = bpy.data.meshes.new('sea')
    bm.to_mesh(me)
    m = bpy.data.materials.new('sea')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.05, .12, .18, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .12
    me.materials.append(m)
    coll.objects.link(bpy.data.objects.new('sea', me))
    r = scn.render
    r.engine = 'BLENDER_EEVEE'
    r.resolution_x, r.resolution_y = 1920, 1080
    scn.view_settings.view_transform = 'AgX'
    sun = bpy.data.objects['Z27_SUN']
    sun.rotation_euler = (math.radians(42), 0, math.radians(200))
    r.filepath = os.path.join(C.EVIDENCE, 'reimport_hero_1920.png')
    os.makedirs(C.EVIDENCE, exist_ok=True)
    bpy.ops.render.render(write_still=True)
    print('rendered', r.filepath)
print('CITY CHECK', 'OK' if not fails else f'FAILED {len(fails)}')
sys.exit(1 if fails else 0)

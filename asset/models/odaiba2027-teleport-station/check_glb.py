"""Re-import odaiba2027_teleport_station.glb into an empty scene and report scale, orientation, materials,
ground contact, textures and triangle count.

Blender -b --factory-startup --python-exit-code 1 -P asset/models/odaiba2027-teleport-station/check_glb.py
Exits non-zero when a check fails.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import site_frame as S  # noqa: E402
from tp_geom import P  # noqa: E402

GLB = os.path.join(HERE, 'odaiba2027_teleport_station.glb')
TRI_BUDGET = 150_000
fails = []


def check(ok, msg):
    print(('PASS ' if ok else 'FAIL ') + msg)
    if not ok:
        fails.append(msg)


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
dg = bpy.context.evaluated_depsgraph_get()
tris = 0
lo = Vector((1e9, 1e9, 1e9))
hi = -lo
for o in meshes:
    me = o.evaluated_get(dg).to_mesh()
    me.calc_loop_triangles()
    tris += len(me.loop_triangles)
    for v in me.vertices:
        w = o.matrix_world @ v.co
        lo = Vector(map(min, lo, w))
        hi = Vector(map(max, hi, w))
    o.evaluated_get(dg).to_mesh_clear()
size = hi - lo
print(f'GLB {os.path.getsize(GLB) / 1e6:.2f} MB, meshes {len(meshes)}, tris {tris}')
print('bbox min', tuple(round(c, 2) for c in lo), 'max', tuple(round(c, 2) for c in hi), 'size', tuple(round(c, 1) for c in size))

# scale: the site rectangle is ~167 x 166 m in the grid; its rotated bbox must be about that order, not 100x off
u0, u1, v0, v1 = S.SITE
corners = [P(u, v) for u in (u0, u1) for v in (v0, v1)]
exp_x = max(c[0] for c in corners) - min(c[0] for c in corners)
check(.8 * exp_x < size.x < 1.6 * exp_x, f'scale: bbox X {size.x:.1f} m vs site {exp_x:.1f} m')
# orientation: Z up after import; the pylon top (~55 m) is the highest point and lies north (+Y) of the origin
check(50 < hi.z < 60, f'up axis: max Z {hi.z:.1f} m (pylon top 55 m)')
check(-5.1 < lo.z < -4.0, f'pit depth: min Z {lo.z:.2f} m (landing -4.0 m, escalator truss underside -5.0 m)')
top = P(*S.PYLON['top'][:2])
check(abs(top[1]) > 0 and top[1] > 0, f'north: pylon top at Blender +Y {top[1]:.1f}')
# ground contact: ray down at the origin and at bus island I2 hits paving at 0 / platform at 0
scn = bpy.context.scene
for name, (u, v, z_exp) in {'forecourt A': (0.0, -2.0, 0.0), 'bus lane': (-40.0, -20.0, S.ROAD_Z), 'plaza north': (-30.0, 28.0, 0.0),
                            'bridge deck': (S.BRIDGE_U, 60.0, S.DECK_Z)}.items():
    x, y, _ = P(u, v)
    hit, loc, *_ = scn.ray_cast(dg, Vector((x, y, 80.0)), Vector((0, 0, -1)))
    if name == 'bridge deck':
        ok = hit and abs(loc.z - z_exp) < .05
    else:
        hit2 = hit
        o = Vector((x, y, 2.5))
        hit2, loc, *_ = scn.ray_cast(dg, o, Vector((0, 0, -1)))
        ok = hit2 and abs(loc.z - z_exp) < .03
    check(ok, f'ground contact {name}: z {loc.z:.3f} expected {z_exp}')
# materials and textures
mats = {m for o in meshes for m in o.data.materials if m}
check(all(m.name.startswith('tp27_') for m in mats), f'materials: {len(mats)}, all tp27_ prefixed')
imgs = [i for i in bpy.data.images if i.size[0] > 0]
missing = [i.name for i in bpy.data.images if i.size[0] == 0 and i.type == 'IMAGE']
check(not missing, f'textures: {len(imgs)} embedded, missing {missing}')
signs = sorted(m.name for m in mats if m.name.startswith('tp27_sign'))
check(len(signs) >= 7, f'sign textures: {signs}')
glassy = [m.name for m in mats if m.name in ('tp27_glass', 'tp27_glass_tint', 'tp27_polycarb') and m.surface_render_method == 'BLENDED']
check(len(glassy) == 3, f'transparent materials blended: {glassy}')
check(tris <= TRI_BUDGET, f'triangles {tris} <= {TRI_BUDGET}')
print('CHECK', 'FAIL' if fails else 'OK', len(fails))
sys.exit(1 if fails else 0)

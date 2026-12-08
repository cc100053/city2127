"""Round 12: before / after renders of the owner's six screenshots, from the GLBs re-imported into an empty scene.

Blender -b --factory-startup -P asset/models/odaiba2027/compare_r12.py -- <glb_dir> <out_dir> [shot,...]
Imports odaiba2027_{core,fuji,mid}.glb from glb_dir into an empty scene (no .blend), lights it with one neutral sun
(5500 K-ish white, 45 deg) and a grey-blue sky, EEVEE, and renders the cameras below (estimated from the screenshots;
no camera data came with them):
  s1_statue   07_26_56  the statue from behind / her right, AQUA CiTY behind
  s2_stair    07_27_15  Fuji grand stair canyon from above its south mouth, looking north
  s3_garden   07_27_21  DiverCity roof-garden beds and the curved parking frame, from the west
  s4_parking  07_27_28  Q03 car park from the south-west, above
  s5_fuji_s   07_27_34  Fuji TV from the south over the DiverCity parking roof (ball vs rear corridors)
  s6_ball     07_27_40  the ball close, from the bay side (north-east)
  f_north     photo direction of Commons '2018 FCG Headquarters Building 1' (from the bay, north)
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'odaiba2027-kit'))
sys.path.insert(0, os.path.join(HERE, '..', 'odaiba2027-marine-park'))
import fuji27 as F  # noqa: E402
import marine_site as MS  # noqa: E402
from city_lib import civic  # noqa: E402

a = sys.argv[sys.argv.index('--') + 1:]
glb_dir, out = a[0], a[1]
only = set(a[2].split(',')) if len(a) > 2 else None
os.makedirs(out, exist_ok=True)
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
    bpy.ops.import_scene.gltf(filepath=os.path.join(glb_dir, n))
scn = bpy.context.scene
eng = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
scn.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in eng else 'BLENDER_EEVEE'
scn.render.resolution_x, scn.render.resolution_y = 1280, 960
scn.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in scn.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
w = bpy.data.worlds.new('neutral')
w.use_nodes = True
bg = w.node_tree.nodes['Background']
bg.inputs[0].default_value = (.62, .7, .8, 1)
bg.inputs[1].default_value = 1.0
scn.world = w
sd = bpy.data.lights.new('SUN', 'SUN')
sd.energy = 4.0
sd.color = (1.0, .98, .95)
sd.angle = math.radians(1.0)
sun = bpy.data.objects.new('SUN', sd)
sun.rotation_euler = (math.radians(45), 0, math.radians(150))
scn.collection.objects.link(sun)
cd = bpy.data.cameras.new('CMP')
cd.clip_start, cd.clip_end = .5, 6000
cam = bpy.data.objects.new('CMP', cd)
scn.collection.objects.link(cam)
scn.camera = cam


def T(x, y):
    return F.turn_xy(x, y)


sc = civic(*F.SPHERE27_C)
sx, sy = T(sc[0], sc[1])
sz = sc[2]
st = MS.STATUE_C
fw = (math.cos(MS.FACE), math.sin(MS.FACE))
zs = MS.PLAZA_Z + MS.PED_H
brg = math.radians(190)                       # bearing round her (0 front, + toward her right): behind, a little right
dirx = (math.cos(MS.FACE - brg), math.sin(MS.FACE - brg))
SHOTS = {
    's1_statue': ((st[0] + 22 * dirx[0], st[1] + 22 * dirx[1], zs + 2.0), (st[0], st[1], zs + 6.0), 40),
    's2_stair': ((*T(13.95, -175.0), 62.0), (*T(13.95, -110.0), 18.0), 30),
    's3_garden': ((5.0, -230.0, 55.0), (45.0, -188.0, 28.0), 30),
    's4_parking': ((-149.0, -132.0, 75.0), (-104.0, -77.0, 0.0), 30),
    's5_fuji_s': ((*T(sc[0] - 10.0, sc[1] - 260.0), 95.0), (sx, sy, sz - 10.0), 40),
    's6_ball': ((*T(sc[0] + 70.0, sc[1] + 90.0), sz + 10.0), (sx, sy, sz), 50),
    'f_north': ((*T(sc[0] + 60.0, sc[1] + 480.0), 30.0), (*T(sc[0] + 60.0, sc[1]), 100.0), 60),
}
for nm, b_ in (('l_front', 0), ('l_right', 90), ('l_back', 180)):        # statue three views (re-imported GLB)
    d_ = (math.cos(MS.FACE - math.radians(b_)), math.sin(MS.FACE - math.radians(b_)))
    SHOTS[nm] = ((st[0] + 34 * d_[0], st[1] + 34 * d_[1], zs + 5.0), (st[0], st[1], zs + 5.0), 85)
for name, (p, t, lens) in SHOTS.items():
    if name.startswith('l_'):
        scn.render.resolution_x, scn.render.resolution_y = 800, 1100
    else:
        scn.render.resolution_x, scn.render.resolution_y = 1280, 960
    if only and name not in only:
        continue
    cd.lens = lens
    cam.location = p
    cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    scn.render.filepath = os.path.join(out, name + '.png')
    bpy.ops.render.render(write_still=True)
    print('CMP', scn.render.filepath, flush=True)

"""Round 14: views out of the 2027 ball (はちたま) to find the white member whose end looks unsupported.

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/exit_views_r14.py -- <out_dir> <tag>
    [--only name,...] [--mark OBJ[:mat][,OBJ...]] [--glb dir] [--res WxH] [--marks-only-in R]
Cameras are given in fuji27 civic-local metres and turned with the 2027 building:
  door_e   the bridge door (east, 24F), eye 1.5 m, looking out and down along the bridge
  rib_n    25F ribbon window facing the bay (north), looking out and 25 deg down
  rib_ne   ribbon, north-east
  rib_nw   ribbon, north-west
  rib_w    ribbon end, west (towards the west tower)
--mark paints the named objects (optionally only faces of one material) bright magenta (EEVEE emission) so the
suspect reads in the frame; everything else keeps its own material.
Light: one neutral sun (45 deg, from 150 deg) and a grey-blue sky, EEVEE, the same for every run.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'odaiba2027-kit'))
import fuji27 as F  # noqa: E402
from city_lib import civic, CIVIC_X, CIVIC_Z  # noqa: E402

a = sys.argv[sys.argv.index('--') + 1:]
out, tag = a[0], a[1]
opt = {a[i]: a[i + 1] for i in range(2, len(a) - 1) if a[i].startswith('--')}
os.makedirs(out, exist_ok=True)
if '--glb' in opt:
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
        bpy.ops.import_scene.gltf(filepath=os.path.join(opt['--glb'], n))
scn = bpy.context.scene
for o in [o for o in scn.objects if o.type in ('LIGHT', 'CAMERA')]:
    bpy.data.objects.remove(o, do_unlink=True)
w = bpy.data.worlds.new('neutral')
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .7, .8, 1)
scn.world = w
sd = bpy.data.lights.new('SUN', 'SUN')
sd.energy, sd.color, sd.angle = 4.0, (1.0, .98, .95), math.radians(1.0)
sun = bpy.data.objects.new('SUN', sd)
sun.rotation_euler = (math.radians(45), 0, math.radians(150))
scn.collection.objects.link(sun)
cd = bpy.data.cameras.new('X')
cd.clip_start, cd.clip_end = .05, 4000
cam = bpy.data.objects.new('X', cd)
scn.collection.objects.link(cam)
scn.camera = cam
eng = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
scn.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in eng else 'BLENDER_EEVEE'
rw, rh = (int(v) for v in opt.get('--res', '1600x1100').split('x'))
scn.render.resolution_x, scn.render.resolution_y = rw, rh
K = 1.35


def W(x, y, z):
    p = civic(x, y, z)
    return Vector((*F.turn_xy(p[0], p[1]), p[2]))


sx, sy, sz = F.SPHERE27_C
R = F.SPHERE27_R
deck = getattr(F, 'BR_DECK', 106.3)
eye = 1.5 / K
rib_floor = sy + R * math.sin(math.radians(F.RIBBON[0])) - .3      # standing just inside the ribbon sill


def ribbon_cam(th_deg, down=25.0, lens=18):
    t = math.radians(th_deg)
    # S() azimuth: from world east (+X) towards world north (+Y) = local -z
    rr = R * math.cos(math.radians(F.RIBBON[0])) + .4          # just outside the window band (the glass hides the view)
    p = (sx + rr * math.cos(t), rib_floor + eye, sz - rr * math.sin(t))
    q = (sx + (rr + 30) * math.cos(t), rib_floor + eye - 30 * math.tan(math.radians(down)), sz - (rr + 30) * math.sin(t))
    return p, q, lens


xs_door = sx + math.sqrt(R * R - (deck - sy) ** 2)
CAMS = {
    'door_e': ((xs_door - .8, deck + eye, sz), (xs_door + 30.0, deck - 6.0, sz), 20),
    'rib_n': ribbon_cam(90.0),
    'rib_ne': ribbon_cam(45.0),
    'rib_nw': ribbon_cam(135.0),
    'rib_w': ribbon_cam(170.0),
    'rib_e': ribbon_cam(15.0),
    'rib_s': ribbon_cam(270.0),
    'rib_se': ribbon_cam(315.0),
    'rib_sw': ribbon_cam(225.0),
}
only = set(opt['--only'].split(',')) if '--only' in opt else None
WORLD_CAMS = {}
# the owner's screenshot 07_27_40 direction (compare_r12 s6_ball): north-east of the ball, a little above it
_sc = civic(*F.SPHERE27_C)
WORLD_CAMS['ball_ne'] = (Vector((*F.turn_xy(_sc[0] + 70.0, _sc[1] + 90.0), _sc[2] + 10.0)),
                         Vector((*F.turn_xy(_sc[0], _sc[1]), _sc[2])), 50)

# --mark: bright magenta emission on the named objects (or only on faces with one material)
if '--mark' in opt:
    mag = bpy.data.materials.new('MARK_MAGENTA')
    mag.use_nodes = True
    nt = mag.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs[0].default_value = (1.0, 0.0, 1.0, 1)
    em.inputs[1].default_value = 3.0
    oo = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(em.outputs[0], oo.inputs[0])
    for spec in opt['--mark'].split(';'):
        name, _, mat = spec.partition(':')
        if mat.startswith('box='):
            # faces of the object whose centre lies in a civic-local box x0,x1,y0,y1,z0,z1
            x0, x1, y0, y1, z0, z1 = (float(v) for v in mat[4:].split(','))
            ob = bpy.data.objects.get(name)
            me = ob.data
            me.materials.append(mag)
            k = len(me.materials) - 1
            mw = ob.matrix_world
            n = 0
            for p in me.polygons:
                c = mw @ p.center
                X, Y = F.turn_xy(c.x, c.y, back=True)
                lx, ly, lz = (X - CIVIC_X) / K - 75.0, c.z / K, (-Y - CIVIC_Z) / K - 12.0
                if x0 <= lx <= x1 and y0 <= ly <= y1 and z0 <= lz <= z1:
                    p.material_index = k
                    n += 1
            print('MARK', name, 'box', n, 'faces')
            continue
        ob = bpy.data.objects.get(name)
        if ob is None or ob.type != 'MESH':
            print('MARK missing', name)
            continue
        me = ob.data
        if mat:
            idx = [i for i, m in enumerate(me.materials) if m and m.name == mat]
            me.materials.append(mag)
            k = len(me.materials) - 1
            n = 0
            for p in me.polygons:
                if p.material_index in idx:
                    p.material_index = k
                    n += 1
            print('MARK', name, mat, n, 'faces')
        else:
            for i in range(len(me.materials)):
                me.materials[i] = mag
            print('MARK', name, 'all')
for name, (p, q, lens) in CAMS.items():
    if only and name not in only:
        continue
    cd.lens = lens
    cam.location = W(*p)
    cam.rotation_euler = (W(*q) - W(*p)).to_track_quat('-Z', 'Y').to_euler()
    scn.render.filepath = os.path.join(out, f'{tag}_{name}.png')
    bpy.ops.render.render(write_still=True)
    print('XV', scn.render.filepath, tuple(round(v, 2) for v in cam.location), flush=True)
for name, (p, q, lens) in WORLD_CAMS.items():
    if only and name not in only:
        continue
    cd.lens = lens
    cam.location = p
    cam.rotation_euler = (q - p).to_track_quat('-Z', 'Y').to_euler()
    scn.render.filepath = os.path.join(out, f'{tag}_{name}.png')
    bpy.ops.render.render(write_still=True)
    print('XV', scn.render.filepath, tuple(round(v, 2) for v in cam.location), flush=True)

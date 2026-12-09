"""Round 14: measure the ball's rear strut (fuji27.sphere, 'rear strut to the back corridor') and cut a side section.

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/strut_probe_r14.py -- <out_dir> <tag> [--glb dir]
  * rays from the strut's free end (local x -18, y 100, z 61): down, on (+z), up, sideways; what lies around it
  * rays down along the strut line every 2 local m: the gap to whatever is under it
  * section: orthographic, cut by the camera clip plane on local x -18 (the strut / ball centre line), looking west
    from the east, Workbench texture colours: ball, strut (if any), gondola girder, rear corridors, frame beam
Writes <tag>_strut.json and <tag>_section.png.
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'odaiba2027-kit'))
import fuji27 as F  # noqa: E402
from city_lib import civic  # noqa: E402

a = sys.argv[sys.argv.index('--') + 1:]
out, tag = a[0], a[1]
os.makedirs(out, exist_ok=True)
if '--glb' in a:
    d = a[a.index('--glb') + 1]
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
        bpy.ops.import_scene.gltf(filepath=os.path.join(d, n))
scn = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
K = 1.35


def W(x, y, z):
    p = civic(x, y, z)
    return Vector((*F.turn_xy(p[0], p[1]), p[2]))


def Wd(dx, dy, dz):
    return (W(dx, dy, dz) - W(0, 0, 0)).normalized()


def mat_of(ob, idx):
    if ob.type == 'MESH' and idx < len(ob.data.polygons):
        mi = ob.data.polygons[idx].material_index
        if mi < len(ob.data.materials) and ob.data.materials[mi]:
            return ob.data.materials[mi].name
    return ''


def ray(pl, dl, dist=80.0):
    p = W(*pl)
    ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, p, Wd(*dl), distance=dist * K)
    if not ok:
        return None
    return dict(dist_local=round((loc - p).length / K, 3), dist_m=round((loc - p).length, 3), ob=ob.name, mat=mat_of(ob, idx))


sx, sy, sz = F.SPHERE27_C
R = F.SPHERE27_R
rep = dict(strut_line_local=dict(x=sx, y=sy, z_from=round(sz + R - 1, 2), z_to=61.0),
           rear_corridors_local=[c for c in F.CORRIDORS if c[0] > 50])
end = (sx, sy, 61.0)
# from just beyond the free end (0.3 local past it) and from just under / over it
rep['from_end'] = {
    'down': ray((sx, sy - 1.6, 61.3), (0, -1, 0)),
    'on_+z': ray((sx, sy, 61.3), (0, 0, 1)),
    'up': ray((sx, sy + 1.6, 61.3), (0, 1, 0)),
    'west': ray((sx - 2.4, sy, 60.0), (-1, 0, 0)),
    'east': ray((sx + 2.4, sy, 60.0), (1, 0, 0)),
}
# under the strut along its line, from 0.05 under its soffit (soffit ~ y 100 - 1.12)
under = []
z = sz + R + 1.0
while z <= 61.0 + 1e-6:
    r_ = ray((sx, sy - 1.2, z), (0, -1, 0))
    under.append(dict(z=round(z, 1), **(r_ or dict(dist_local=None))))
    z += 2.0
rep['under_strut'] = under
# is there strut geometry at all at its mid point? (horizontal ray across the strut line)
rep['strut_present_at_mid'] = ray((sx - 6.0, sy, (sz + R + 61.0) / 2), (1, 0, 0), 12.0)
print('STRUT', json.dumps(rep, ensure_ascii=False, indent=1))
json.dump(rep, open(os.path.join(out, tag + '_strut.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# ---- side section on x = sx, looking west (from +x), texture colours
for o in [o for o in scn.objects if o.type in ('LIGHT', 'CAMERA')]:
    bpy.data.objects.remove(o, do_unlink=True)
cd = bpy.data.cameras.new('SEC')
cam = bpy.data.objects.new('SEC', cd)
scn.collection.objects.link(cam)
scn.camera = cam
cd.type = 'ORTHO'
cd.ortho_scale = 100.0 * K
x_cam = sx + 70.0
cd.clip_start = (x_cam - sx) * K - .02
cd.clip_end = 4000
tgt = W(sx, 90.0, 32.0)
cam.location = W(x_cam, 90.0, 32.0)
cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
scn.render.engine = 'BLENDER_WORKBENCH'
sh = scn.display.shading
sh.light, sh.color_type = 'STUDIO', 'TEXTURE'
sh.show_cavity, sh.cavity_type = True, 'BOTH'
scn.render.resolution_x, scn.render.resolution_y = 1800, 1100
scn.render.filepath = os.path.join(out, tag + '_section.png')
bpy.ops.render.render(write_still=True)
print('SEC', scn.render.filepath)

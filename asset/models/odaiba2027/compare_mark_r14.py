"""Round 14: before | after side by side, the same point circled in both (projected from the same camera).

Blender -b --factory-startup -P asset/models/odaiba2027/compare_mark_r14.py -- <before.png> <after.png> <cam> <out.png> [<x,y,z local>]
cam: a camera name of exit_views_r14.py (rib_s, ball_ne, ...); the camera is rebuilt from the same numbers, so the
pixel of the circled point is exact. Default point: the rear strut's free end (local -18, 100, 61).
"""
import math
import os
import sys

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'odaiba2027-kit'))
import fuji27 as F  # noqa: E402
from city_lib import civic  # noqa: E402

a = sys.argv[sys.argv.index('--') + 1:]
fb, fa, cname, out = a[:4]
pt = tuple(float(v) for v in a[4].split(',')) if len(a) > 4 else (F.SPHERE27_C[0], F.SPHERE27_C[1], 61.0)
K = 1.35


def W(x, y, z):
    p = civic(x, y, z)
    return Vector((*F.turn_xy(p[0], p[1]), p[2]))


sx, sy, sz = F.SPHERE27_C
R = F.SPHERE27_R
eye = 1.5 / K
rib_floor = sy + R * math.sin(math.radians(F.RIBBON[0])) - .3


def ribbon_cam(th_deg, down=25.0, lens=18):
    t = math.radians(th_deg)
    rr = R * math.cos(math.radians(F.RIBBON[0])) + .4
    p = (sx + rr * math.cos(t), rib_floor + eye, sz - rr * math.sin(t))
    q = (sx + (rr + 30) * math.cos(t), rib_floor + eye - 30 * math.tan(math.radians(down)), sz - (rr + 30) * math.sin(t))
    return W(*p), W(*q), lens


_sc = civic(*F.SPHERE27_C)
CAMS = {'rib_s': ribbon_cam(270.0),
        'ball_ne': (Vector((*F.turn_xy(_sc[0] + 70.0, _sc[1] + 90.0), _sc[2] + 10.0)), Vector((*F.turn_xy(_sc[0], _sc[1]), _sc[2])), 50)}
p, q, lens = CAMS[cname]
scn = bpy.context.scene
cd = bpy.data.cameras.new('C')
cd.lens = lens
cam = bpy.data.objects.new('C', cd)
scn.collection.objects.link(cam)
cam.location = p
cam.rotation_euler = (q - p).to_track_quat('-Z', 'Y').to_euler()


def load(fn):
    im = bpy.data.images.load(fn)
    w, h = im.size
    return np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4), w, h


A, w, h = load(fb)
B, _, _ = load(fa)
scn.render.resolution_x, scn.render.resolution_y = w, h
bpy.context.view_layer.update()
v = world_to_camera_view(scn, cam, W(*pt))
px, py = v.x * w, v.y * h                                    # pixel, origin bottom-left (Blender image rows)
print('POINT', pt, '-> px', round(px), round(h - py), 'depth', round(v.z, 1))
r0 = max(40, int(min(w, h) * .07))
yy, xx = np.mgrid[0:h, 0:w]
dd = np.sqrt((xx - px) ** 2 + (yy - py) ** 2)
ring = (dd > r0) & (dd < r0 + 7)
for img in (A, B):
    img[ring] = (1.0, .05, .05, 1.0)
gap = np.ones((h, 16, 4), dtype=np.float32)
sheet = np.concatenate([A, gap, B], axis=1)
# a white band on top with nothing written (labels go in the file name / report)
out_im = bpy.data.images.new('OUT', sheet.shape[1], sheet.shape[0], alpha=True)
out_im.pixels[:] = sheet.ravel()
out_im.filepath_raw = out
out_im.file_format = 'PNG'
out_im.save()
print('SHEET', out, sheet.shape)

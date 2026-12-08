"""Round 15: orthographic top plans with a 10 m grid, to read coordinates (px -> world: x = x0 + px*s, y = y1 - py*s).

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/plan_r15.py -- <out_dir> name:x0:x1:y0:y1:s [...]
  [--zcut Z]   orthographic camera from Z looking down (clip from there): cuts away everything above Z (e.g. 12 to see
               under the decks, 30 for the walk level)
"""
import math
import os
import sys

import bpy
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
out = a[0]
zcut = float(a[a.index('--zcut') + 1]) if '--zcut' in a else 400.0
os.makedirs(out, exist_ok=True)
scn = bpy.context.scene
for o in [o for o in scn.objects if o.type in ('LIGHT', 'CAMERA')]:
    bpy.data.objects.remove(o, do_unlink=True)
cd = bpy.data.cameras.new('P')
cd.type = 'ORTHO'
cam = bpy.data.objects.new('P', cd)
scn.collection.objects.link(cam)
scn.camera = cam
scn.render.engine = 'BLENDER_WORKBENCH'
sh = scn.display.shading
sh.light, sh.color_type = 'STUDIO', 'TEXTURE'
sh.show_cavity, sh.cavity_type = True, 'BOTH'
sh.show_shadows = False
# 10 m grid as thin curves at z just above the cut? no: a grid of thin boxes at the ground is hidden by roofs.
# Instead the image keeps exact scale; coordinates are read by the px formula.
for spec in a[1:]:
    if spec.startswith('--') or ':' not in spec:
        continue
    nm, x0, x1, y0, y1, s = spec.split(':')
    x0, x1, y0, y1, s = map(float, (x0, x1, y0, y1, s))
    W, H = int(round((x1 - x0) / s)), int(round((y1 - y0) / s))
    scn.render.resolution_x, scn.render.resolution_y = W, H
    cd.ortho_scale = max(x1 - x0, y1 - y0)
    cam.location = Vector(((x0 + x1) / 2, (y0 + y1) / 2, zcut))
    cam.rotation_euler = (0, 0, 0)
    cd.clip_start, cd.clip_end = .01, zcut + 20
    scn.render.filepath = os.path.join(out, f'plan_{nm}.png')
    bpy.ops.render.render(write_still=True)
    print('PLAN', nm, W, H, scn.render.filepath, flush=True)

"""Round 8: grey-clay pose check of the Statue of Liberty (liberty27) from the photo directions, Workbench, one grey.

Blender -b asset/models/odaiba2027-marine-park/odaiba2027_marine_park.blend --factory-startup -P asset/models/odaiba2027-marine-park/liberty_clay.py -- <out_dir> [clay|color]
Views (bearing round her, 0 = in front, + toward her right): front (0), front-left 40 (tablet side), left 90, back-right
205 (the geotagged view from the west), right 270 (torch-arm profile). Camera 24 m out, 1.6 m over the plaza.
"""
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import marine_site as S  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:]
out = argv[0]
mode = argv[1] if len(argv) > 1 else 'clay'
CLOSE = len(argv) > 2 and argv[2] == 'close'          # upper body only: torch hand, head, tablet
os.makedirs(out, exist_ok=True)
scn = bpy.context.scene
for o in scn.objects:
    if o.type == 'MESH' and not o.name.startswith('LOT27_Q05'):
        o.hide_render = True
scn.render.engine = 'BLENDER_WORKBENCH'
sh = scn.display.shading
sh.light = 'STUDIO'
sh.color_type = 'SINGLE' if mode == 'clay' else 'MATERIAL'
sh.single_color = (.62, .62, .62)
sh.show_cavity = True
sh.cavity_type = 'BOTH'
sh.show_shadows = True
scn.display.light_direction = (.45, -.35, .8)
scn.view_settings.view_transform = 'Standard'
scn.render.resolution_x, scn.render.resolution_y = 900, 1300
scn.render.film_transparent = False
fw = math.atan2(math.sin(S.FACE), math.cos(S.FACE))
cx, cy = S.STATUE_C
zt = S.PLAZA_Z + S.PED_H + (8.2 if CLOSE else 5.6)
cd = bpy.data.cameras.new('CLAY')
cd.lens = 120 if CLOSE else 50
cam = bpy.data.objects.new('CLAY', cd)
scn.collection.objects.link(cam)
scn.camera = cam
for name, brg in (('front', 0), ('frontleft', 40), ('left', 90), ('backright', 205), ('right', 270), ('frontright', -30)):   # round 10: frontright = photo 019's side
    a = fw - math.radians(brg)            # + bearing = toward her right (clockwise in plan)
    d = 26.0
    p = (cx + d * math.cos(a), cy + d * math.sin(a), S.PLAZA_Z + 4.0)
    cam.location = p
    dx, dy, dz = cx - p[0], cy - p[1], zt - p[2]
    cam.rotation_euler = (math.pi / 2 + math.atan2(dz, math.hypot(dx, dy)), 0, math.atan2(dy, dx) - math.pi / 2)
    scn.render.filepath = os.path.join(out, f'clay_{mode}_{name}' + ('_close' if CLOSE else '') + '.png')
    bpy.ops.render.render(write_still=True)
    print('CLAY', scn.render.filepath, flush=True)
# round 9: the acceptance view from the Skywalk deck (city camera acc_walk: eye 1.6 m over the 7.5 m deck)
cam.location = (-227.0, 95.9, 9.1)
dx, dy, dz = cx - cam.location.x, cy - cam.location.y, zt - cam.location.z
cam.rotation_euler = (math.pi / 2 + math.atan2(dz, math.hypot(dx, dy)), 0, math.atan2(dy, dx) - math.pi / 2)
scn.render.filepath = os.path.join(out, f'clay_{mode}_accwalk.png')
bpy.ops.render.render(write_still=True)
print('CLAY', scn.render.filepath, flush=True)

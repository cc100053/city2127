"""Round 12: tight views of the Statue of Liberty (liberty27) for photo comparison and the three-view sheet.

Blender -b <odaiba2027_marine_park.blend | odaiba2027.blend> --factory-startup -P liberty_views.py -- <out_dir> [clay|color]
Views (bearing round her, 0 = in front, + toward her right): front 0, right 90 (torch-arm profile), back 180, left 270
(tablet side), plus the photo directions: p000 back-left (Commons 'Odaiba Statue of Liberty 1', from the Skywalk),
p012 front from below (Commons 'New York or Japan - Tokyo'), p010 front-left (Commons 28967500801).
Camera 40 m out, 100 mm, aimed at mid-figure; the statue's own objects only (other meshes hidden).
GLB re-import views of the statue: odaiba2027/compare_r12.py (l_front, l_right, l_back).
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
os.makedirs(out, exist_ok=True)
scn = bpy.context.scene
cx, cy = S.STATUE_C
R = 30.0
for o in scn.objects:
    if o.type == 'MESH':
        bb = [o.matrix_world @ __import__('mathutils').Vector(c) for c in o.bound_box]
        mx = sum(v.x for v in bb) / 8
        my = sum(v.y for v in bb) / 8
        near = math.hypot(mx - cx, my - cy) < R and 'Q05' in o.name
        o.hide_render = not near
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
scn.render.resolution_x, scn.render.resolution_y = 700, 1100
fw = S.FACE
zs = S.PLAZA_Z + S.PED_H
cd = bpy.data.cameras.new('LV')
cam = bpy.data.objects.new('LV', cd)
scn.collection.objects.link(cam)
scn.camera = cam
# (name, bearing, camera height over mid-figure, lens, distance, aim height above her sole)
VIEWS = [('front', 0, 1.0, 100, 40.0, 5.6), ('right', 90, 1.0, 100, 40.0, 5.6), ('back', 180, 1.0, 100, 40.0, 5.6),
         ('left', 270, 1.0, 100, 40.0, 5.6), ('p000', 195, 9.0, 85, 40.0, 5.6), ('p012', 15, -5.0, 45, 16.0, 5.6),
         ('p010', -35, 2.0, 85, 40.0, 5.6), ('backclose', 180, 1.0, 135, 20.0, 5.0), ('torchhand', 20, 3.0, 300, 20.0, 9.1, 1.3, .26),
         ('tablethand', -20, .5, 240, 20.0, 5.3, -1.05, .35)]
rt = (math.sin(fw), -math.cos(fw))
for name, brg, dz, lens, d, aim, *ab in VIEWS:
    ta, tb = ab if ab else (0.0, 0.0)
    tx, ty = cx + ta * rt[0] + tb * math.cos(fw), cy + ta * rt[1] + tb * math.sin(fw)
    a = fw - math.radians(brg)
    p = (tx + d * math.cos(a), ty + d * math.sin(a), zs + 5.0 + dz)
    cd.lens = lens
    cam.location = p
    zt = zs + aim
    dx, dy, dzz = tx - p[0], ty - p[1], zt - p[2]
    cam.rotation_euler = (math.pi / 2 + math.atan2(dzz, math.hypot(dx, dy)), 0, math.atan2(dy, dx) - math.pi / 2)
    scn.render.filepath = os.path.join(out, f'lv_{mode}_{name}.png')
    bpy.ops.render.render(write_still=True)
    print('LV', scn.render.filepath, flush=True)

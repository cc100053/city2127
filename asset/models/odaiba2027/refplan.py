"""Round 7: plan check, the model from straight above with OpenStreetMap outlines drawn over it (red, 0.8 m wide).

Blender -b asset/models/odaiba2027/odaiba2027.blend --factory-startup -P asset/models/odaiba2027/refplan.py -- \
    <out.png> <cx> <cy> <size_m> <outlines.json> [<px>]
outlines.json: [{"name": ..., "pts": [[x, y], ...]}, ...] in world metres (OSM lon/lat through the masterplan's scaled
Web Mercator, refcam.gps_xy). Workbench, the vertex tints, sun from the south-east, no exposure change.
"""
import json
import math
import sys

import bmesh
import bpy

argv = sys.argv[sys.argv.index('--') + 1:]
out, cx, cy, size, src = argv[0], float(argv[1]), float(argv[2]), float(argv[3]), argv[4]
px = int(argv[5]) if len(argv) > 5 else 1600
scn = bpy.context.scene
bm = bmesh.new()
for ol in json.load(open(src, encoding='utf-8-sig')):
    p = ol['pts']
    for a, b in zip(p, p[1:]):
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1
        nx, ny = -dy / L * .4, dx / L * .4
        vs = [bm.verts.new((x, y, 180.0)) for x, y in ((a[0] + nx, a[1] + ny), (b[0] + nx, b[1] + ny), (b[0] - nx, b[1] - ny), (a[0] - nx, a[1] - ny))]
        bm.faces.new(vs)
me = bpy.data.meshes.new('OSM_OUTLINE')
bm.to_mesh(me)
ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
for d in ca.data:
    d.color = (1, 0, 0, 1)
mt = bpy.data.materials.new('osm_red')
mt.diffuse_color = (1, 0, 0, 1)
me.materials.append(mt)
ob = bpy.data.objects.new('OSM_OUTLINE', me)
scn.collection.objects.link(ob)
cam_d = bpy.data.cameras.new('PLAN')
cam_d.type, cam_d.ortho_scale, cam_d.clip_end = 'ORTHO', size, 2000
cam = bpy.data.objects.new('PLAN', cam_d)
scn.collection.objects.link(cam)
cam.location = (cx, cy, 900)
cam.rotation_euler = (0, 0, 0)
scn.camera = cam
scn.render.engine = 'BLENDER_WORKBENCH'
sh = scn.display.shading
sh.light, sh.color_type = 'STUDIO', 'VERTEX'      # the z27 vertex tints (one white texture per material)
sh.show_shadows, sh.show_cavity = True, True
scn.display.light_direction = (.4, -.5, .8)

scn.view_settings.view_transform = 'Standard'
scn.render.resolution_x = scn.render.resolution_y = px
scn.render.filepath = out
bpy.ops.render.render(write_still=True)
print('PLAN', out, flush=True)

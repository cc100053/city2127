"""Round 16 check views: perspective cameras at given points, workbench, optional temporary highlight of objects /
boxes (the highlight lives only in this render, nothing is saved).

Blender -b <odaiba2027.blend or empty> --factory-startup -P look_r16.py -- <views.json> <out_dir> [--glb dir]
views.json: [{"name", "eye":[x,y,z], "at":[x,y,z], "lens":24, "mark":[[x0,y0,z0,x1,y1,z1], ...], "caption":"..",
              "hide":["obj name prefix", ...], "xray": false}]
mark boxes are drawn as red translucent boxes; objects are kept as they are.
"""
import json
import os
import sys

import bpy
from mathutils import Vector


def _mat(name, rgba):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.diffuse_color = rgba
    return m


def box(scn, b, mat):
    x0, y0, z0, x1, y1, z1 = b
    me = bpy.data.meshes.new('mark')
    vs = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    fs = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    me.from_pydata(vs, [], fs)
    me.materials.append(mat)
    o = bpy.data.objects.new('mark', me)
    scn.collection.objects.link(o)
    return o


def main():
    a = sys.argv[sys.argv.index('--') + 1:]
    views = json.load(open(a[0], encoding='utf-8-sig'))
    out = a[1]
    os.makedirs(out, exist_ok=True)
    if '--glb' in a:
        d = a[a.index('--glb') + 1]
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
            bpy.ops.import_scene.gltf(filepath=os.path.join(d, n))
    scn = bpy.context.scene
    for o in scn.objects:
        if o.name.startswith(('REF', 'CITY27_PROXY', 'PREVIEW')):
            o.hide_render = True
    scn.render.engine = 'BLENDER_WORKBENCH'
    sh = scn.display.shading
    sh.light, sh.color_type = 'STUDIO', 'MATERIAL'
    sh.show_cavity, sh.cavity_type = True, 'BOTH'
    sh.show_object_outline = True
    sh.show_shadows = False
    scn.view_settings.view_transform = 'Standard'
    scn.render.resolution_x, scn.render.resolution_y = 1600, 1000
    red = _mat('look_red', (1, .05, .05, 1))
    cd = bpy.data.cameras.new('LOOK')
    cam = bpy.data.objects.new('LOOK', cd)
    scn.collection.objects.link(cam)
    scn.camera = cam
    for v in views:
        tmp = []
        hidden = []
        for p in v.get('hide', []):
            for o in scn.objects:
                if o.name.startswith(p) and not o.hide_render:
                    o.hide_render = True
                    hidden.append(o)
        for b in v.get('mark', []):
            tmp.append(box(scn, b, red))
        for b in v.get('frame', []):              # red outline of a box (12 bars), the part inside stays visible
            x0, y0, z0, x1, y1, z1 = b
            t = v.get('frame_t', .03)
            for (ax, ay, az, bx, by, bz) in ((x0, y0, z0, x1, y0, z0), (x0, y1, z0, x1, y1, z0), (x0, y0, z1, x1, y0, z1),
                                             (x0, y1, z1, x1, y1, z1), (x0, y0, z0, x0, y1, z0), (x1, y0, z0, x1, y1, z0),
                                             (x0, y0, z1, x0, y1, z1), (x1, y0, z1, x1, y1, z1), (x0, y0, z0, x0, y0, z1),
                                             (x1, y0, z0, x1, y0, z1), (x0, y1, z0, x0, y1, z1), (x1, y1, z0, x1, y1, z1)):
                tmp.append(box(scn, (min(ax, bx) - t, min(ay, by) - t, min(az, bz) - t, max(ax, bx) + t, max(ay, by) + t,
                                     max(az, bz) + t), red))
        sh.show_xray = bool(v.get('xray'))
        sh.xray_alpha = .35
        eye, at = Vector(v['eye']), Vector(v['at'])
        cam.location = eye
        cam.rotation_euler = (at - eye).to_track_quat('-Z', 'Y').to_euler()
        cd.lens = v.get('lens', 24)
        cd.clip_start = v.get('clip', .1)
        cd.clip_end = 5000
        if v.get('caption'):
            cu = bpy.data.curves.new('cap', 'FONT')
            cu.body = v['caption']
            cu.size = .02
            cu.materials.append(red)
            t = bpy.data.objects.new('cap', cu)
            scn.collection.objects.link(t)
            t.parent = cam
            t.location = (-.85 * 36 / cd.lens / 2 * 1.0, .52 * 36 / cd.lens / 2 * 1.0 * .62 / .52 * .95, -1.0)
            t.location = (-18 / cd.lens + .01, 18 / cd.lens * 1000 / 1600 - .04, -1.0)
            tmp.append(t)
        scn.render.filepath = os.path.join(out, v['name'] + '.png')
        bpy.ops.render.render(write_still=True)
        print('LOOK', scn.render.filepath, flush=True)
        for o in tmp:
            bpy.data.objects.remove(o, do_unlink=True)
        for o in hidden:
            o.hide_render = False


main()

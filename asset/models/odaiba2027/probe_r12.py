"""Round 12 probe: what lies along a plan line (vertical ray stack) and a quick render from a given camera.

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/probe_r12.py -- <out_dir> <tag>
    [--line x0,y0,x1,y1,n] [--cam x,y,z,tx,ty,tz,lens] [--turned] [--eevee] [--res WxH]
--turned: the plan points are pre-turn Fuji world points (fuji27.turn_xy is applied).
Writes <tag>_line.json (every surface hit top-down at each sample: object, material, z, normal z) and <tag>.png.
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
argv = sys.argv[sys.argv.index('--') + 1:]
out, tag = argv[0], argv[1]
opts = {}
i = 2
while i < len(argv):
    if argv[i] in ('--turned', '--eevee'):
        opts[argv[i]] = True
        i += 1
    else:
        opts[argv[i]] = argv[i + 1]
        i += 2
os.makedirs(out, exist_ok=True)
scn = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
tf = (lambda x, y: (x, y))
if '--turned' in opts:
    import fuji27 as F
    tf = F.turn_xy


def stack(x, y, z0=400.0):
    hits, o = [], Vector((x, y, z0))
    for _ in range(40):
        ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, o, Vector((0, 0, -1)))
        if not ok:
            break
        mat = ''
        if ob.type == 'MESH' and idx < len(ob.data.polygons):
            mi = ob.data.polygons[idx].material_index
            if mi < len(ob.data.materials) and ob.data.materials[mi]:
                mat = ob.data.materials[mi].name
        hits.append(dict(ob=ob.name, mat=mat, z=round(loc.z, 3), nz=round(nrm.z, 2)))
        o = loc - Vector((0, 0, 0.002))
    return hits


res = {}
if '--line' in opts:
    x0, y0, x1, y1, n = [float(v) for v in opts['--line'].split(',')]
    n = int(n)
    rows = []
    for k in range(n + 1):
        t = k / n
        px, py = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        wx, wy = tf(px, py)
        rows.append(dict(p=(round(px, 2), round(py, 2)), w=(round(wx, 2), round(wy, 2)), hits=stack(wx, wy)))
    res['line'] = rows
    json.dump(res, open(os.path.join(out, tag + '_line.json'), 'w', encoding='utf-8'), indent=1)
    for r in rows:
        print('ROW', r['p'], ' | '.join(f"{h['ob']}:{h['mat']}@{h['z']}" for h in r['hits'][:6]))
if '--cam' in opts:
    cx, cy, cz, tx, ty, tz, lens = [float(v) for v in opts['--cam'].split(',')]
    cx, cy = tf(cx, cy)
    tx, ty = tf(tx, ty)
    cd = bpy.data.cameras.new('PR')
    cd.lens = lens
    cd.clip_end = 5000
    cam = bpy.data.objects.new('PR', cd)
    scn.collection.objects.link(cam)
    scn.camera = cam
    cam.location = (cx, cy, cz)
    d = Vector((tx - cx, ty - cy, tz - cz))
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    w, h = [int(v) for v in opts.get('--res', '1200x900').split('x')]
    scn.render.resolution_x, scn.render.resolution_y = w, h
    scn.render.resolution_percentage = 100
    if '--eevee' in opts:
        scn.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
    else:
        scn.render.engine = 'BLENDER_WORKBENCH'
        sh = scn.display.shading
        sh.light = 'STUDIO'
        sh.color_type = 'MATERIAL'
        sh.show_cavity = True
        sh.show_shadows = True
    scn.render.filepath = os.path.join(out, tag + '.png')
    bpy.ops.render.render(write_still=True)
    print('PROBE', scn.render.filepath)

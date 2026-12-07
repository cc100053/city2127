"""Round 15: render audit candidates, the suspect faces painted magenta (EEVEE emission), one oblique + one close view.

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/cand_views_r15.py -- <cands.json> <out_dir> <tag>
    [--glb dir] [--nomark] [--res WxH]
cands.json: [{"id": "...", "objs": ["Z27_A_links", ...] or [] (all meshes), "min": [x,y,z], "max": [x,y,z],
              "az": deg (camera azimuth, from +X towards +Y; default 225), "el": deg (default 35), "dist": m (optional),
              "eye": [x,y,z], "look": [x,y,z], "lens": mm (optional fixed camera instead)}]
Light: one neutral sun (45 deg, from 150 deg) + grey-blue sky, the same as exit_views_r14.py.
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
cands = json.load(open(a[0], encoding='utf-8'))
out, tag = a[1], a[2]
os.makedirs(out, exist_ok=True)
opt = {a[i]: (a[i + 1] if i + 1 < len(a) else '') for i in range(3, len(a)) if a[i].startswith('--')}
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
cd.clip_start, cd.clip_end = .05, 5000
cam = bpy.data.objects.new('X', cd)
scn.collection.objects.link(cam)
scn.camera = cam
eng = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
scn.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in eng else 'BLENDER_EEVEE'
rw, rh = (int(v) for v in opt.get('--res', '1000x700').split('x'))
scn.render.resolution_x, scn.render.resolution_y = rw, rh
mag = bpy.data.materials.new('MARK_MAGENTA')
mag.use_nodes = True
nt = mag.node_tree
for n in list(nt.nodes):
    nt.nodes.remove(n)
em = nt.nodes.new('ShaderNodeEmission')
em.inputs[0].default_value = (1.0, 0.0, 1.0, 1)
em.inputs[1].default_value = 2.5
oo = nt.nodes.new('ShaderNodeOutputMaterial')
nt.links.new(em.outputs[0], oo.inputs[0])


def base(n):
    return n.split('.')[0]


def mark(c):
    lo = Vector(c['min']) - Vector((.05, .05, .05))
    hi = Vector(c['max']) + Vector((.05, .05, .05))
    n = 0
    for o in scn.objects:
        if o.type != 'MESH' or (c.get('objs') and base(o.name) not in c['objs']):
            continue
        me = o.data
        mw = o.matrix_world
        hit = [p for p in me.polygons if all(lo[i] <= (mw @ p.center)[i] <= hi[i] for i in range(3))]
        if not hit:
            continue
        if mag.name not in [m.name for m in me.materials if m]:
            me.materials.append(mag)
        k = [m.name if m else '' for m in me.materials].index(mag.name)
        for p in hit:
            p.material_index = k
        n += len(hit)
    return n


def shoot(name, eye, look, lens):
    cd.lens = lens
    cam.location = Vector(eye)
    cam.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
    scn.render.filepath = os.path.join(out, f'{tag}_{name}.png')
    bpy.ops.render.render(write_still=True)
    print('CV', scn.render.filepath, [round(v, 1) for v in eye], flush=True)


for c in cands:
    if '--nomark' not in opt and not c.get('nomark'):
        print('MARK', c['id'], mark(c), 'faces', flush=True)
for c in cands:
    if 'eye' in c:
        shoot(c['id'], c['eye'], c['look'], c.get('lens', 24))
        continue
    lo, hi = Vector(c['min']), Vector(c['max'])
    ctr = (lo + hi) / 2
    size = max((hi - lo).length, 4.0)
    az, el = math.radians(c.get('az', 225)), math.radians(c.get('el', 35))
    dvec = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)))
    far = c.get('dist', size * 2.2 + 25)
    shoot(c['id'] + '_far', ctr + dvec * far, ctr, 35)
    near = c.get('near', size * 1.1 + 6)
    shoot(c['id'] + '_near', ctr + dvec * near, ctr, 35)

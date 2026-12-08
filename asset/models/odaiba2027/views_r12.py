"""Round 12 (rex 2026-12-08): fixed evidence cameras rendered from the three city GLBs re-imported into an empty scene.

Blender -b --factory-startup -P asset/models/odaiba2027/views_r12.py -- <glb_dir> <out_dir> <tag> [view,...]

Same script, light and cameras for the round-11 GLBs (main b124e686) and the round-12 GLBs, so every pair is comparable.
glTF materials keep their doubleSided flag (single-sided ones are back-face culled here, as in three.js), so a hole or
an inward-facing cap shows as it would in the app. A caption (tag + view) is drawn into each frame.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import city_lib as C  # noqa: E402

a = sys.argv[sys.argv.index('--') + 1:]
GLB_DIR, OUT, TAG = a[0], a[1], a[2]
ONLY = set(a[3].split(',')) if len(a) > 3 else None
os.makedirs(OUT, exist_ok=True)
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
    bpy.ops.import_scene.gltf(filepath=os.path.join(GLB_DIR, n))
scn = bpy.context.scene
CULLED = sum(1 for m in bpy.data.materials if getattr(m, 'use_backface_culling', False))
print('VIEW materials back-face culled (single-sided in the GLB):', CULLED, 'of', len(bpy.data.materials), flush=True)
eng = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
scn.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in eng else 'BLENDER_EEVEE'
ee = scn.eevee
for k, v in (('taa_render_samples', 32), ('use_shadows', True), ('use_raytracing', True)):
    if hasattr(ee, k):
        setattr(ee, k, v)
scn.view_settings.view_transform = 'AgX'
w = bpy.data.worlds.new('neutral')
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .7, .8, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
scn.world = w
sd = bpy.data.lights.new('SUN', 'SUN')
sd.energy, sd.color, sd.angle = 4.0, (1.0, .98, .95), math.radians(1.0)
sun = bpy.data.objects.new('SUN', sd)
sun.rotation_euler = (math.radians(45), 0, math.radians(150))
scn.collection.objects.link(sun)
# preview sea (the app supplies its own)
bm = bmesh.new()
bm.faces.new([bm.verts.new(p) for p in ((-3000, -3000, -.8), (3000, -3000, -.8), (3000, 3000, -.8), (-3000, 3000, -.8))])
me = bpy.data.meshes.new('PREVIEW_sea')
bm.to_mesh(me)
bm.free()
sm = bpy.data.materials.new('preview_sea')
sm.use_nodes = True
sm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.05, .12, .18, 1)
me.materials.append(sm)
scn.collection.objects.link(bpy.data.objects.new('PREVIEW_sea', me))
cd = bpy.data.cameras.new('V')
cam = bpy.data.objects.new('V', cd)
scn.collection.objects.link(cam)
scn.camera = cam
lab_mat = bpy.data.materials.new('caption')
lab_mat.use_nodes = True
_b = lab_mat.node_tree.nodes['Principled BSDF']
_b.inputs['Base Color'].default_value = (1, 1, 1, 1)
_b.inputs['Emission Color'].default_value = (1, 1, 1, 1)
_b.inputs['Emission Strength'].default_value = 4.0
plate_mat = bpy.data.materials.new('caption_plate')
plate_mat.use_nodes = True
_b = plate_mat.node_tree.nodes['Principled BSDF']
_b.inputs['Base Color'].default_value = (0, 0, 0, 1)
_b.inputs['Emission Color'].default_value = (.02, .03, .06, 1)
_b.inputs['Emission Strength'].default_value = 1.0
FONT_PATH = r'C:\Windows\Fonts\msjhbd.ttc'
FONT = bpy.data.fonts.load(FONT_PATH) if os.path.exists(FONT_PATH) else None
HX, HY, HZ = C.HAL223
GATE = (739.96, -66.06)

# name: (location, target, lens or None, ortho scale or None, resolution)
VIEWS = {
    'hero': (C.HERO['loc'], C.HERO['target'], C.HERO['lens'] * 36 / C.HERO['sensor'], None, (1920, 1080)),
    'plan_core': ((60.0, -60.0, 1500.0), (60.0, -59.999, 0.0), None, 1300.0, (1600, 1600)),
    'fuji_top': ((35.0, -70.0, 900.0), (35.0, -69.999, 0.0), None, 360.0, (1600, 1600)),
    'fuji_nw': ((-330.0, 260.0, 150.0), (35.0, -60.0, 85.0), 40.0, None, (1920, 1080)),
    'fuji_west': ((-260.0, -110.0, 95.0), (20.0, -70.0, 60.0), 32.0, None, (1920, 1080)),
    'w1_porch_aerial': ((-150.0, -105.0, 55.0), (-72.0, -24.0, 8.0), 35.0, None, (1920, 1080)),
    'w1_porch_eye': ((-108.0, -38.0, 11.8), (-66.0, -24.0, 11.0), 26.0, None, (1920, 1080)),
    'dc_cut_aerial': ((-40.0, 10.0, 230.0), (90.0, -140.0, 15.0), 32.0, None, (1920, 1080)),
    'dc_cut_from_terrace': ((30.0, -40.0, 70.0), (95.0, -150.0, 26.0), 24.0, None, (1920, 1080)),
    'dc_cut_east': ((40.0, -20.0, 75.0), (141.0, -110.0, 25.0), 24.0, None, (1920, 1080)),
    'dc_cut_se': ((260.0, -260.0, 110.0), (135.0, -140.0, 20.0), 30.0, None, (1920, 1080)),
    'dc_cut_south': ((95.0, -300.0, 70.0), (95.0, -150.0, 20.0), 30.0, None, (1920, 1080)),
    'dc_cut_east_low': ((230.0, -95.0, 45.0), (141.0, -100.0, 25.0), 30.0, None, (1920, 1080)),
    'arena_top': ((700.0, -110.0, 900.0), (700.0, -109.999, 0.0), None, 420.0, (1600, 1600)),
    'arena_circle_top': ((720.0, -100.0, 400.0), (720.0, -99.999, 0.0), None, 70.0, (1600, 1600)),
    'arena_circle_eye': ((706.0, -122.0, 2.4), (722.0, -90.0, 1.0), 26.0, None, (1920, 1080)),
    'arena_wide': ((640.0, -210.0, 900.0), (640.0, -209.999, 0.0), None, 620.0, (1600, 1600)),
    'arena_street': ((709.0, -180.0, 2.4), (726.0, -80.0, 4.0), 24.0, None, (1920, 1080)),
    'arena_oblique': ((560.0, -330.0, 150.0), (720.0, -110.0, 0.0), 32.0, None, (1920, 1080)),
    'q08_top': ((577.2, 250.9, 900.0), (577.2, 250.901, 0.0), None, 330.0, (1600, 1600)),
    'q08_oblique': ((420.0, 60.0, 170.0), (577.2, 250.9, 0.0), 32.0, None, (1920, 1080)),
}
for d in (400, 150, 60, 20, 6):
    VIEWS[f'flyin_d{d:03d}'] = ((HX - d, HY, HZ), (HX + 20.0, HY, HZ), 30.0, None, (1920, 1080))


def caption(text, res):
    """Text fixed to the camera's top-left corner."""
    cu = bpy.data.curves.new('cap', 'FONT')
    cu.body = text
    if FONT:
        cu.font = FONT
    ob = bpy.data.objects.new('cap', cu)
    scn.collection.objects.link(ob)
    cu.materials.append(lab_mat)
    ob.parent = cam
    dist = cd.clip_start * 2.0                      # in front of the near plane (at it, the glyphs get clipped)
    if cd.type == 'ORTHO':
        wv = cd.ortho_scale
    else:
        wv = 36.0 / cd.lens * dist
    hv = wv * res[1] / res[0]
    cu.size = wv * .022
    ob.location = (-wv / 2 + wv * .015, hv / 2 - wv * .03, -dist)
    ob.visible_shadow = False
    # dark plate behind it
    bpy.context.view_layer.update()
    tw = ob.dimensions.x
    bm_ = bmesh.new()
    x0, y0 = -wv / 2, hv / 2 - wv * .05
    vs = [bm_.verts.new(v) for v in ((x0, y0, 0), (x0 + tw + wv * .03, y0, 0), (x0 + tw + wv * .03, hv / 2, 0), (x0, hv / 2, 0))]
    bm_.faces.new(vs)
    pm = bpy.data.meshes.new('plate')
    bm_.to_mesh(pm)
    bm_.free()
    pm.materials.append(plate_mat)
    pl = bpy.data.objects.new('plate', pm)
    scn.collection.objects.link(pl)
    pl.parent = cam
    pl.location = (0, 0, -dist * 1.02)
    pl.visible_shadow = False
    return [ob, pl]


for name, (loc, tgt, lens, ortho, res) in VIEWS.items():
    if ONLY and name not in ONLY:
        continue
    cam.location = loc
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if ortho:
        cd.type, cd.ortho_scale = 'ORTHO', ortho
        cd.clip_start, cd.clip_end = 10.0, 3000.0
    else:
        cd.type, cd.lens, cd.sensor_width = 'PERSP', lens, 36.0
        cd.clip_start, cd.clip_end = .3 if name.startswith(('flyin', 'w1_porch_eye')) else 1.0, 8000.0
    scn.render.resolution_x, scn.render.resolution_y = res
    scn.render.resolution_percentage = 100
    tmp = caption(f'{TAG} · {name}', res)
    scn.render.filepath = os.path.join(OUT, f'{name}.png')
    bpy.ops.render.render(write_still=True)
    print('VIEW', scn.render.filepath, flush=True)
    for o in tmp:
        bpy.data.objects.remove(o, do_unlink=True)

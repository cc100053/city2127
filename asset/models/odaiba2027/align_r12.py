"""Round 12 (rex 2026-12-08): Fuji TV orientation and era-switch alignment, measured.

Blender -b asset/models/odaiba2027/odaiba2027.blend --factory-startup -P asset/models/odaiba2027/align_r12.py -- <out.json>
Blender -b --factory-startup -P asset/models/odaiba2027/align_r12.py -- <out.json> --glb=<dir with odaiba2027_{core,fuji,mid}.glb>

Measures (R11 measured the same quantities with a script that was not kept; its numbers are in DIMENSIONS Round 11):
  long_side_deg     min-area rectangle of FUJI27_podium in plan: long side against world X (0 = square to the 2127 frame)
  pane_normal       area-weighted horizontal normal of the FUJI27 faces round the HAL223 window that face west-ish
  flyin             rays along +X (the web fly-in's straight leg) from 60 m west of HAL223 to 3 m behind it, every
                    0.05 m across and 0.25 m up over the window: clear share, clear width at eye height (floor 141 + 1.6)
  hero              silhouettes in the spec hero camera at 1920 x 1080 and 1080 x 608 (Workbench, nothing else drawn):
                    2027 = every FUJI27_ mesh; 2127 = fuji-civic-facade.glb at 1.35 (REF) + the civic sphere (r 28
                    local); IoU and centroid shift in px of that width
"""
import json
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import city_lib as C  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = next((a for a in argv if not a.startswith('--')), os.path.join(HERE, 'align_r12.json'))
GLB = next((a.split('=', 1)[1] for a in argv if a.startswith('--glb=')), None)
scn = bpy.context.scene

if GLB:
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
        bpy.ops.import_scene.gltf(filepath=os.path.join(GLB, n))
    ref = bpy.data.collections.new('REF_2127_FUJI_FACADE')
    scn.collection.children.link(ref)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(C.MODELS, 'fuji-civic-facade', 'fuji-civic-facade.glb'))
    for o in set(bpy.data.objects) - before:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        ref.objects.link(o)
        if o.parent is None:
            o.scale = (1.35, 1.35, 1.35)
            o.location = (38.25, -38.2, 0.0)
else:
    ref = bpy.data.collections['REF_2127_FUJI_FACADE']
    bpy.context.view_layer.layer_collection.children[ref.name].exclude = False
    ref.hide_render = False          # build_city saves it hidden from renders
bpy.context.view_layer.update()
hx, hy, hz = C.HAL223
fuji = [o for o in scn.objects if o.type == 'MESH' and o.name.startswith('FUJI27_')]
ref_obs = [o for o in ref.all_objects if o.type == 'MESH']
res = dict(source=GLB or bpy.data.filepath)


def world_verts(o):
    mw = o.matrix_world
    return [mw @ v.co for v in o.data.vertices]


def hull2(pts):
    pts = sorted(set((round(p[0], 3), round(p[1], 3)) for p in pts))
    cr = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])  # noqa: E731
    lo, hi = [], []
    for p in pts:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(hi) >= 2 and cr(hi[-2], hi[-1], p) <= 0:
            hi.pop()
        hi.append(p)
    return lo[:-1] + hi[:-1]


# ---------------------------------------------------------------- long side
pod = next((o for o in fuji if o.name.startswith('FUJI27_podium')), None)
h = hull2([(v.x, v.y) for v in world_verts(pod)])
best = None
for p, q in zip(h, h[1:] + h[:1]):
    a = math.atan2(q[1] - p[1], q[0] - p[0])
    c, s = math.cos(a), math.sin(a)
    us = [x * c + y * s for x, y in h]
    vs = [-x * s + y * c for x, y in h]
    du, dv = max(us) - min(us), max(vs) - min(vs)
    if best is None or du * dv < best[0]:
        long_a = a if du >= dv else a + math.pi / 2
        best = (du * dv, long_a, max(du, dv), min(du, dv))
ang = math.degrees(best[1]) % 180.0
ang = ang - 180.0 if ang > 90.0 else ang
res['long_side_deg'] = round(ang + 0.0, 3)
res['podium_rect_m'] = (round(best[2], 2), round(best[3], 2))

# ---------------------------------------------------------------- glass normal: the HAL223 pane itself (FUJI27_HAL223_glass)
nx = ny = 0.0
pane = [o for o in fuji if 'HAL223' in o.name and 'glass' in o.name.lower()]
for o in pane or fuji:
    mw = o.matrix_world
    for p in o.data.polygons:
        c = mw @ p.center
        if abs(c.z - hz) > 6 or math.hypot(c.x - hx, c.y - hy) > 9:
            continue
        n = (mw.to_3x3() @ p.normal).normalized()
        if abs(n.z) > .1:
            continue
        if n.x > 0:                  # a two-sided pane: count both faces as the west-facing normal
            n = -n
        if not pane and n.x > -.5:
            continue
        nx, ny = nx + n.x * p.area, ny + n.y * p.area
res['pane_object'] = [o.name for o in pane]
L = math.hypot(nx, ny) or 1.0
res['pane_normal_measured'] = (round(nx / L, 4), round(ny / L, 4), 0.0)
res['flyin_vs_pane_normal_deg'] = round(math.degrees(math.acos(max(-1.0, min(1.0, -nx / L)))), 2)
hal = scn.objects.get('FUJI27_HAL223')
if hal is not None:
    res['hal223'] = [round(v, 3) for v in hal.matrix_world.translation]
    res['hal223_rot'] = [round(v, 4) for v in hal.matrix_world.to_euler()]
    if 'pane_normal_2027' in hal:
        res['pane_normal_2027_prop'] = [float(v) for v in hal['pane_normal_2027']]

# ---------------------------------------------------------------- fly-in rays
for o in ref_obs:
    o.hide_viewport = True
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
ys = [hy - 6.0 + .05 * i for i in range(241)]
zs = [140.0 + .25 * k for k in range(25)]
z_eye = 141.0 + 1.6
clear_n = blocked_n = 0
row = []
first_hits = {}
for z in zs + [z_eye]:
    for y in ys:
        o_ = Vector((hx - 60.0, y, z))
        ok = True
        dist = 63.0
        while True:
            hit, loc, _n, _i, ob, _m = scn.ray_cast(dg, o_, Vector((1, 0, 0)), distance=dist)
            if not hit:
                break
            if 'HAL223' in ob.name and 'glass' in ob.name.lower():     # the window pane: the camera flies through it
                d_ = (loc - o_).length + .01
                o_, dist = o_ + Vector((d_, 0, 0)), dist - d_
                continue
            ok = False
            first_hits[ob.name] = first_hits.get(ob.name, 0) + 1
            break
        if z == z_eye:
            row.append((y, ok))
        else:
            clear_n, blocked_n = clear_n + ok, blocked_n + (not ok)
# the clear run round the window centre at eye height
idx = min(range(len(row)), key=lambda i: abs(row[i][0] - hy))
lo_i = hi_i = idx
if row[idx][1]:
    while lo_i > 0 and row[lo_i - 1][1]:
        lo_i -= 1
    while hi_i < len(row) - 1 and row[hi_i + 1][1]:
        hi_i += 1
    width = row[hi_i][0] - row[lo_i][0] + .05
    span = (round(row[lo_i][0] - hy, 2), round(row[hi_i][0] - hy, 2))
else:
    width, span = 0.0, None
# the 400 m straight leg west of the window: anything in the way at the window's centre line?
leg = scn.ray_cast(dg, Vector((hx - 400.0, hy, hz)), Vector((1, 0, 0)), distance=400.0 - 12.0)
res['flyin'] = dict(rays=dict(clear=clear_n, blocked=blocked_n, clear_share=round(clear_n / max(1, clear_n + blocked_n), 3)),
                    eye_z=z_eye, clear_width_m_at_eye=round(width, 2), clear_span_m_from_centre=span,
                    blocked_by=dict(sorted(first_hits.items(), key=lambda t: -t[1])[:6]),
                    leg_400m_hit=None if not leg[0] else (leg[4].name, [round(v, 1) for v in leg[1]]))
for o in ref_obs:
    o.hide_viewport = False

# ---------------------------------------------------------------- hero silhouettes
sph_c = C.civic(-18.0, 100.0, 23.0)
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=32, radius=28.0 * C.CIVIC_K)
me = bpy.data.meshes.new('ALIGN_2127_sphere')
bm.to_mesh(me)
bm.free()
sph = bpy.data.objects.new('ALIGN_2127_sphere', me)
sph.location = sph_c
scn.collection.objects.link(sph)
cd = bpy.data.cameras.new('ALIGN_HERO')
cd.sensor_width, cd.lens = C.HERO['sensor'], C.HERO['lens']
cd.clip_start, cd.clip_end = 1.0, 8000.0
cam = bpy.data.objects.new('ALIGN_HERO', cd)
scn.collection.objects.link(cam)
cam.location = C.HERO['loc']
cam.rotation_euler = (Vector(C.HERO['target']) - Vector(C.HERO['loc'])).to_track_quat('-Z', 'Y').to_euler()
scn.camera = cam
r = scn.render
r.engine = 'BLENDER_WORKBENCH'
r.resolution_x, r.resolution_y, r.resolution_percentage = 1920, 1080, 100
r.film_transparent = True
r.image_settings.file_format = 'PNG'
r.image_settings.color_mode = 'RGBA'
scn.display.shading.light = 'FLAT'
scn.display.shading.color_type = 'SINGLE'
scn.display.shading.single_color = (1, 1, 1)
for k in ('show_shadows', 'show_cavity', 'show_object_outline', 'use_dof'):
    if hasattr(scn.display.shading, k):
        setattr(scn.display.shading, k, False)
tmpdir = os.path.join(os.path.dirname(os.path.abspath(OUT)), 'align_masks')
os.makedirs(tmpdir, exist_ok=True)
everything = [o for o in scn.objects if o.type in ('MESH', 'EMPTY', 'CURVE', 'FONT')]


def mask(show, name, w=1920):
    keep = set(show)
    for o in everything:
        o.hide_render = o not in keep
    r.resolution_x, r.resolution_y = w, round(w * 9 / 16)
    path = os.path.join(tmpdir, f'{name}_{w}.png')
    r.filepath = path
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path, check_existing=False)
    w, h_ = im.size
    a = np.array(im.pixels[:], dtype=np.float32).reshape(h_, w, 4)[..., 3] > .5
    bpy.data.images.remove(im)
    return a


def centroid(m):
    yy, xx = np.nonzero(m)
    return (float(xx.mean()), float(m.shape[0] - 1 - yy.mean())) if len(xx) else (0.0, 0.0)   # pixels from the top


# 1920 wide is the spec's measure; the R10 / R11 records (0.517 / 19 px, 0.473 / 50 px) reproduce at 1080 wide (their
# centroid shifts are this script's 1920 values x 1080 / 1920), so both are written
for w in (1920, 1080):
    m27 = mask(fuji, 'mask_2027', w)
    m21 = mask(ref_obs + [sph], 'mask_2127', w)
    inter, union = np.logical_and(m27, m21).sum(), np.logical_or(m27, m21).sum()
    c27, c21 = centroid(m27), centroid(m21)
    res['hero' if w == 1920 else f'hero_{w}'] = dict(
        width=w, iou=round(float(inter / max(1, union)), 3), px_2027=int(m27.sum()), px_2127=int(m21.sum()),
        centroid_2027_px=[round(v) for v in c27], centroid_2127_px=[round(v) for v in c21],
        centroid_shift_px=round(math.hypot(c27[0] - c21[0], c27[1] - c21[1]), 1))
for o in everything:
    o.hide_render = False
bpy.data.objects.remove(sph, do_unlink=True)
bpy.data.objects.remove(cam, do_unlink=True)
with open(OUT, 'w', encoding='utf-8') as fh:
    json.dump(res, fh, indent=1, ensure_ascii=False)
print('ALIGN', json.dumps(res, ensure_ascii=False), flush=True)

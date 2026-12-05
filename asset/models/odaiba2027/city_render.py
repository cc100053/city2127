"""Previews of the Odaiba 2027 city (nothing is saved back to the .blend).

Blender -b asset/models/odaiba2027/odaiba2027.blend --factory-startup -P asset/models/odaiba2027/city_render.py -- \
    [--only=hero,night,top,overlay,fuji,flyin,seam1,seam2,seam3,lots] [--fast] [--out=<dir>]

hero: the spec hero camera, 3840 x 2160, day -> odaiba2027_hero.png (also next to the GLBs); night: the same at 1920.
top: plan of the island with the four 2027 sites, the 13 lot rings, zone A and the hero frustum, labelled.
overlay: hero at 1920 x 1080 over pivot artifacts/hero-fill/hero-a.jpg (2127, same camera), 50 %.
fuji / flyin: Fuji TV and the HAL223 window; the three fly-in frames. seam1-3: the three joints, before / after.
lots: one plan tile per lot (ring drawn), as a sheet.
"""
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
ONLY = next((a.split('=', 1)[1].split(',') for a in argv if a.startswith('--only=')),
            ['hero', 'night', 'top', 'overlay', 'fuji', 'flyin', 'seam1', 'seam2', 'seam3', 'lots'])
FAST = '--fast' in argv
OUT = next((a.split('=', 1)[1] for a in argv if a.startswith('--out=')), C.EVIDENCE)
os.makedirs(OUT, exist_ok=True)
scn = bpy.context.scene
FONT_PATH = r'C:\Windows\Fonts\msjhbd.ttc'
FONT = bpy.data.fonts.load(FONT_PATH) if os.path.exists(FONT_PATH) else None
CITY = bpy.data.collections['ODAIBA2027_CITY']
TMP = bpy.data.collections.new('RENDER_TMP')
scn.collection.children.link(TMP)


def log(*a):
    print('RENDER', *a, flush=True)


def emit_mat(name, rgb, strength=3.0, alpha=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Emission Color'].default_value = (*rgb, 1)
    b.inputs['Emission Strength'].default_value = strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        m.surface_render_method = 'BLENDED'
    return m


def set_emission(scale):
    for m in bpy.data.materials:
        if not m.name.endswith('_WIN') or not m.use_nodes:
            continue
        b = m.node_tree.nodes.get('Principled BSDF')
        if 'z27_emit0' not in m:
            m['z27_emit0'] = b.inputs['Emission Strength'].default_value
        b.inputs['Emission Strength'].default_value = m['z27_emit0'] * scale


def setup(mode):
    ramp = scn.world.node_tree.nodes['SKY_RAMP'].color_ramp
    bg = scn.world.node_tree.nodes['Background']
    sun = bpy.data.objects['Z27_SUN']
    if mode == 'day':
        ramp.elements[0].color = (.62, .70, .80, 1)
        ramp.elements[1].color = (.12, .28, .62, 1)
        ramp.elements[1].position = .35
        bg.inputs['Strength'].default_value = 1.0
        sun.data.energy = 4.2
        sun.data.color = (1, .97, .92)
        sun.rotation_euler = (math.radians(42), 0, math.radians(200))
        set_emission(.12)
        scn.view_settings.exposure = 0.0
    else:
        ramp.elements[0].color = (.30, .16, .10, 1)
        ramp.elements[1].color = (.008, .014, .045, 1)
        ramp.elements[1].position = .22
        bg.inputs['Strength'].default_value = .35
        sun.data.energy = .15
        sun.data.color = (1, .55, .3)
        sun.rotation_euler = (math.radians(87), 0, math.radians(255))
        set_emission(5.0)
        scn.view_settings.exposure = .6


def engine():
    r = scn.render
    r.engine = 'BLENDER_EEVEE'
    ee = scn.eevee
    for attr, val in (('taa_render_samples', 16 if FAST else 48), ('use_shadows', True), ('use_raytracing', True),
                      ('shadow_resolution_scale', 1.0)):
        if hasattr(ee, attr):
            setattr(ee, attr, val)
    scn.view_settings.view_transform = 'AgX'
    looks = [i.identifier for i in scn.view_settings.bl_rna.properties['look'].enum_items]
    scn.view_settings.look = 'AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in looks else 'None'


def cam(name, loc, target, lens=35.0, ortho=None, sensor=36.0, clip=(1.0, 8000.0)):
    d = bpy.data.cameras.new(name)
    d.lens, d.sensor_width = lens, sensor
    d.clip_start, d.clip_end = clip
    if ortho:
        d.type = 'ORTHO'
        d.ortho_scale = ortho
    o = bpy.data.objects.new(name, d)
    TMP.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o


def shot(camera, path, res, keep=None):
    for o in TMP.objects:
        o.visible_shadow = False      # annotation rings, lines and labels cast no shadows
    scn.camera = camera
    r = scn.render
    r.resolution_x, r.resolution_y = (res[0] // 2, res[1] // 2) if FAST else res
    r.resolution_percentage = 100
    r.filepath = path
    bpy.ops.render.render(write_still=True)
    log('rendered', path)
    return path


def ring_mesh(name, x, y, r, w, z, mat, dashed=False, n=128):
    bm = bmesh.new()
    inner = [bm.verts.new((x + (r - w / 2) * math.cos(2 * math.pi * k / n), y + (r - w / 2) * math.sin(2 * math.pi * k / n), z)) for k in range(n)]
    outer = [bm.verts.new((x + (r + w / 2) * math.cos(2 * math.pi * k / n), y + (r + w / 2) * math.sin(2 * math.pi * k / n), z)) for k in range(n)]
    for k in range(n):
        if dashed and k % 2:
            continue
        j = (k + 1) % n
        bm.faces.new((inner[k], inner[j], outer[j], outer[k]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    TMP.objects.link(o)
    return o


def line_mesh(name, pts, w, z, mat):
    bm = bmesh.new()
    for a, b in zip(pts, pts[1:]):
        d = Vector((b[0] - a[0], b[1] - a[1]))
        if d.length < 1e-6:
            continue
        nrm = Vector((-d.y, d.x)).normalized() * w / 2
        vs = [bm.verts.new((a[0] + s * nrm.x, a[1] + s * nrm.y, z)) for s in (-1, 1)] + \
             [bm.verts.new((b[0] + s * nrm.x, b[1] + s * nrm.y, z)) for s in (1, -1)]
        bm.faces.new(vs)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    TMP.objects.link(o)
    return o


def label(text, x, y, z, size, rgb=(1, 1, 1), plate=(.04, .07, .16), align='CENTER', pad=.35):
    cu = bpy.data.curves.new('lbl', 'FONT')
    cu.body = text
    if FONT:
        cu.font = FONT
    cu.size = size
    cu.align_x = align
    cu.align_y = 'CENTER'
    o = bpy.data.objects.new('lbl', cu)
    TMP.objects.link(o)
    o.location = (x, y, z + .5)
    cu.materials.append(emit_mat(f'lbl_{rgb}', rgb, 2.0))
    bpy.context.view_layer.update()
    w, h = o.dimensions.x, o.dimensions.y
    if plate:
        x0 = x - w / 2 if align == 'CENTER' else (x if align == 'LEFT' else x - w)
        bm = bmesh.new()
        p = size * pad
        vs = [bm.verts.new(v) for v in ((x0 - p, y - h / 2 - p, z), (x0 + w + p, y - h / 2 - p, z), (x0 + w + p, y + h / 2 + p, z), (x0 - p, y + h / 2 + p, z))]
        bm.faces.new(vs)
        me = bpy.data.meshes.new('plate')
        bm.to_mesh(me)
        bm.free()
        me.materials.append(emit_mat(f'plate_{plate}', plate, 1.0))
        TMP.objects.link(bpy.data.objects.new('plate', me))
    return o


def clear_tmp(keep_cams=True):
    for o in list(TMP.objects):
        if keep_cams and o.type == 'CAMERA':
            continue
        bpy.data.objects.remove(o, do_unlink=True)


def img_array(path):
    im = bpy.data.images.load(path, check_existing=False)
    w, h = im.size
    a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    bpy.data.images.remove(im)
    return a


def save_array(a, path):
    h, w = a.shape[:2]
    im = bpy.data.images.new('out', w, h, alpha=True)
    im.pixels.foreach_set(np.ascontiguousarray(a, dtype=np.float32).ravel())
    im.filepath_raw = path
    im.file_format = 'PNG' if path.endswith('.png') else 'JPEG'
    im.save()
    bpy.data.images.remove(im)
    log('wrote', path)


def resize(a, w, h):
    ys = np.linspace(0, a.shape[0] - 1, h).astype(int)
    xs = np.linspace(0, a.shape[1] - 1, w).astype(int)
    return a[ys][:, xs]


SITES = [('1', '東京 Teleport 站', (472.3, 54.9)), ('2', 'TOYOTA ARENA TOKYO', (770.0, -30.0)),
         ('3', '台場海濱公園・自由女神像', (-210.0, 124.0)), ('4', '百合海鷗線 台場站・高架步道', (-254.7, -95.4))]
LABEL_AT = {'1': (560.0, 250.0), '2': (820.0, 210.0), '3': (-330.0, 380.0), '4': (-560.0, -430.0)}


def overlays_plan(z=230.0, big=True):
    land, sea = emit_mat('ring_land', (1.0, .78, .1), 3.0), emit_mat('ring_sea', (.2, .6, 1.0), 3.0)
    for k, (x, y, d) in C.LOTS.items():
        m = sea if k in C.SEA_LOTS else land
        ring_mesh(f'ring_{k}', x, y, d / 2, 3.0 if big else 1.2, z, m)
        clear = C.SEA_CLEAR if k in C.SEA_LOTS else C.LAND_BUFFER
        ring_mesh(f'ring_{k}_buf', x, y, d / 2 + clear, 1.2 if big else .5, z, m, dashed=True)
        if big:
            label(k, x, y, z + 1, 16, (0, 0, 0), plate=(1.0, .78, .1) if m is land else (.2, .6, 1.0))


def plan_annotations(z=232.0):
    x0, x1, y0, y1 = C.ZONE_A
    white = emit_mat('zone_line', (1, 1, 1), 2.0)
    line_mesh('zoneA', [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)], 3.0, z, white)
    label('A 區（精細）', x0 + 10, y1 - 20, z, 22, align='LEFT')
    label('B 區（中景）', x0 + 10, y0 - 30, z, 22, align='LEFT')
    # hero camera and its horizontal frustum on the ground
    cx, cy, cz = C.HERO['loc']
    tx, ty, tz = C.HERO['target']
    head = math.atan2(ty - cy, tx - cx)
    half = math.atan(math.tan(math.radians(21)) * 16 / 9)
    red = emit_mat('hero_line', (1, .25, .2), 3.0)
    for s in (-1, 1):
        a = head + s * half
        line_mesh(f'fr{s}', [(cx, cy), (cx + 1700 * math.cos(a), cy + 1700 * math.sin(a))], 3.0, z, red)
    line_mesh('axis', [(cx, cy), (tx, ty)], 1.5, z, red)
    label('主鏡 (-660, 600, 230)', cx + 10, cy + 30, z, 20, (1, 1, 1), plate=(.55, .08, .06))
    label('富士電視台 1.35×', 35, -60, z + 2, 22, (1, 1, 1), plate=(.55, .08, .06))
    gold = emit_mat('site_badge', (1, 1, 1), 2.0)
    for num, name, (x, y) in SITES:
        lx, ly = LABEL_AT[num]
        line_mesh(f'lead{num}', [(x, y), (lx, ly)], 2.5, z, gold)
        ring_mesh(f'site{num}', x, y, 14, 5, z + .5, emit_mat('site_red', (.9, .1, .15), 3.0))
        label(f'{num}  {name}', lx, ly, z + 1, 30, (1, 1, 1), plate=(.75, .06, .12))


def hide(names, state=True):
    for n in names:
        o = bpy.data.objects.get(n)
        if o:
            o.hide_render = state
            o.hide_viewport = state


engine()
P = lambda name: os.path.join(OUT, name)

if 'hero' in ONLY:
    setup('day')
    p = shot(bpy.data.objects['CAM_HERO'], P('odaiba2027_hero.png'), C.HERO['res'])
    if not FAST:
        import shutil
        shutil.copyfile(p, os.path.join(HERE, 'odaiba2027_hero.png'))
if 'night' in ONLY:
    setup('night')
    shot(bpy.data.objects['CAM_HERO'], P('odaiba2027_hero_night.png'), (1920, 1080))
if 'overlay' in ONLY:
    setup('day')
    p = shot(bpy.data.objects['CAM_HERO'], P('hero_1920_day.png'), (1920, 1080))
    a = img_array(p)
    for nm in ('hero-a', 'hero-b'):
        ref = os.path.join(C.REPO, 'artifacts', 'hero-fill', f'{nm}.jpg')
        b = img_array(ref)
        b = resize(b, a.shape[1], a.shape[0])
        out = a.copy()
        out[..., :3] = .5 * a[..., :3] + .5 * b[..., :3]
        out[..., 3] = 1
        save_array(out, P(f'overlay_2027_over_2127_{nm}.png'))
    # anchor marks: where the hero camera projects Fuji's sphere, HAL223 and three shoreline / named-building points
    out = img_array(P('overlay_2027_over_2127_hero-a.png'))
    h, w = out.shape[:2]
    for p3 in (C.civic(-18, 100, 23), C.HAL223, (-63.8, 114.8, 30.0), (150.0, 255.2, 30.0), (-322.5, -57.6, 60.0), (-235.1, -181.0, 90.0)):
        px, py, _ = C.project_hero(p3, (w, h))
        x, y = int(px), int(h - py)
        if 3 <= x < w - 3 and 3 <= y < h - 3:
            out[y - 1:y + 2, x - 12:x + 13, :3] = (1, 0, 0)
            out[y - 12:y + 13, x - 1:x + 2, :3] = (1, 0, 0)
    save_array(out, P('overlay_2027_over_2127_hero-a_marks.png'))
if 'top' in ONLY:
    setup('day')
    overlays_plan()
    plan_annotations()
    c = cam('CAM_TOP', (90.0, -400.0, 2000.0), (90.0, -399.999, 0.0), ortho=2150.0, clip=(10.0, 4000.0))
    shot(c, P('plan_four_sites.png'), (2400, 2800))
    clear_tmp()
if 'fuji' in ONLY:
    setup('day')
    hx, hy, hz = C.HAL223
    shot(cam('CAM_FUJI_WEST', (hx - 70, hy - 8, hz + 4), (hx, hy, hz), lens=35), P('fuji_hal223_west.png'), (1920, 1080))
    shot(cam('CAM_FUJI_NW', (-330.0, 260.0, 150.0), (35.0, -60.0, 85.0), lens=40), P('fuji_nw.png'), (1920, 1080))
    shot(cam('CAM_FUJI_FAR', (-500.0, 330.0, 140.0), (20.0, -50.0, 90.0), lens=60), P('fuji_from_bay.png'), (1920, 1080))
    setup('night')
    shot(bpy.data.objects['CAM_FUJI_NW'], P('fuji_nw_night.png'), (1920, 1080))
if 'flyin' in ONLY:
    setup('day')
    for k in (1, 2, 3):
        shot(bpy.data.objects[f'CAM_FLYIN_{k}'], P(f'flyin_{k}.png'), (1920, 1080))
if 'seam1' in ONLY:
    setup('day')
    c = cam('CAM_SEAM1', (560.0, 230.0, 190.0), (770.0, -40.0, 0.0), lens=32)
    hide(['Z27_B_arena_ground'])
    shot(c, P('seam1_arena_before.png'), (1920, 1080))
    hide(['Z27_B_arena_ground'], False)
    shot(c, P('seam1_arena_after.png'), (1920, 1080))
    red = emit_mat('edge700', (1, .2, .2), 3.0)
    line_mesh('x700', [(700.0, -400.0), (700.0, 300.0)], 2.0, 3.0, red)
    c2 = cam('CAM_SEAM1_TOP', (770.0, -30.0, 900.0), (770.0, -29.999, 0.0), ortho=420.0, clip=(10.0, 2000.0))
    shot(c2, P('seam1_arena_plan.png'), (1600, 1600))
    clear_tmp()
if 'seam2' in ONLY:
    setup('day')
    c = cam('CAM_SEAM2', (-262.0, 210.0, 62.0), (-212.0, 128.0, 6.0), lens=35)
    shot(c, P('seam2_q05_normal.png'), (1920, 1080))
    lot = bpy.data.objects['LOT27_Q05']
    mats = list(lot.data.materials)
    glow = emit_mat('lot_glow', (1.0, .78, .1), 6.0)
    for i in range(len(lot.data.materials)):
        lot.data.materials[i] = glow
    x, y, d = C.LOTS['Q05']
    ring_mesh('ringQ05', x, y, d / 2, .8, 1.3, emit_mat('ring_land', (1.0, .78, .1), 3.0))
    shot(c, P('seam2_q05_lot_glow.png'), (1920, 1080))
    for i, m in enumerate(mats):
        lot.data.materials[i] = m
    hide(['LOT27_Q05'])
    shot(c, P('seam2_q05_lot_hidden.png'), (1920, 1080))
    hide(['LOT27_Q05'], False)
    clear_tmp()
if 'seam3' in ONLY:
    setup('day')
    sys.path.insert(0, os.path.join(C.MODELS, 'odaiba2027-kit'))
    import z27_site as ZS
    D = ZS.load(os.path.join(C.MODELS, 'odaiba2027-daiba-station', 'daiba_site.py'))
    red = emit_mat('seam3_removed', (1.0, .1, .1), 2.0, alpha=.55)
    before = [m for m in bpy.data.meshes if m.name.startswith('SEAM3_BEFORE')]
    cx, cy = D.W(-26.0, 5.0)
    ex, ey = D.W(-80.0, 5.0)
    sec = cam('CAM_SEAM3_SECTION', (ex, ey, 9.5), (cx, cy, 9.5), ortho=34.0, clip=(38.0, 400.0))
    sx, sy = D.W(-58.0, 28.0)
    tx, ty = D.W(-22.0, 4.0)
    low = cam('CAM_SEAM3_LOW', (sx, sy, 3.0), (tx, ty, 11.0), lens=24)
    shot(sec, P('seam3_daiba_section_after.png'), (1600, 1200))
    shot(low, P('seam3_daiba_street_after.png'), (1920, 1080))
    for me in before:
        o = bpy.data.objects.new('before', me.copy())
        o.data.materials.clear()
        o.data.materials.append(red)
        TMP.objects.link(o)
    shot(sec, P('seam3_daiba_section_before.png'), (1600, 1200))
    shot(low, P('seam3_daiba_street_before.png'), (1920, 1080))
    clear_tmp()
if 'lots' in ONLY:
    setup('day')
    overlays_plan(z=60.0, big=False)
    tiles = []
    for k, (x, y, d) in C.LOTS.items():
        s = d + 2 * (C.SEA_CLEAR if k in C.SEA_LOTS else C.LAND_BUFFER) + 30
        c = cam(f'CAM_LOT_{k}', (x, y, 600.0), (x, y + .001, 0.0), ortho=s, clip=(10.0, 1000.0))
        tiles.append((k, shot(c, P(f'lot_{k}.png'), (640, 640))))
    clear_tmp()
    arrs = [img_array(p) for _, p in tiles]
    th, tw = arrs[0].shape[:2]
    cols = 5
    rows = math.ceil(len(arrs) / cols)
    sheet = np.ones((rows * th, cols * tw, 4), dtype=np.float32)
    for i, a in enumerate(arrs):
        r_, c_ = divmod(i, cols)
        sheet[(rows - 1 - r_) * th:(rows - r_) * th, c_ * tw:(c_ + 1) * tw] = a
    save_array(sheet, P('lots_sheet.png'))
log('done')

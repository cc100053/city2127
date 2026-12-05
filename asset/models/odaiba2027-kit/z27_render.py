"""Acceptance previews for a 2027 site: the spec hero shot (4K), fly-in frames and the site's close-ups, day and
evening, with odaiba-masterplan appended as context (cut by the site's CUTS, as masterplan_overlap.json lists).

Blender -b asset/models/<site>/<site>.blend --factory-startup -P asset/models/odaiba2027-kit/z27_render.py -- \
    asset/models/<site>/site.py [<out_dir>] [--fast] [--only=hero,flyin,...] [--mode=day,evening] [--rings] [--no-context]

Writes <prefix>_<stem>_<mode>[_rings].png into ~/city2127-evidence/<EVIDENCE>/ (or out_dir), plus for the hero a
native-pixel 1920 x 1080 crop around the site anchor. Nothing is saved back to the .blend.
"""
import math
import os
import sys

import bmesh
import bpy

KIT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, KIT)
import z27_site as ZS  # noqa: E402
import z27_kit as K  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:]
S = ZS.load(argv[0])
rest = argv[1:]
OUT = rest[0] if rest and not rest[0].startswith('--') else os.path.join(os.path.expanduser('~'), 'city2127-evidence', S.EVIDENCE)
FAST = '--fast' in rest
RINGS = '--rings' in rest
CONTEXT = '--no-context' not in rest
ONLY = next((a.split('=', 1)[1].split(',') for a in rest if a.startswith('--only=')), list(S.SHOTS))
MODES = next((a.split('=', 1)[1].split(',') for a in rest if a.startswith('--mode=')), ['day', 'evening'])
MASTER = os.path.join(K.MODELS, 'odaiba-masterplan', 'odaiba_masterplan_v01_phase03d.blend')
os.makedirs(OUT, exist_ok=True)


def cut_mesh(ob):
    from mathutils import Vector
    mw = ob.matrix_world.copy()
    cuts = [c for c in S.CUTS if c.get('objects') is None or ob.name in c['objects'] or ob.name in c.get('islands', [])]
    if not cuts:
        return 0
    corners = [mw @ Vector(c) for c in ob.bound_box]
    x0, x1 = min(c.x for c in corners), max(c.x for c in corners)
    y0, y1 = min(c.y for c in corners), max(c.y for c in corners)
    cuts = [c for c in cuts if min(p[0] for p in c['poly']) < x1 and max(p[0] for p in c['poly']) > x0 and
            min(p[1] for p in c['poly']) < y1 and max(p[1] for p in c['poly']) > y0]
    if not cuts:
        return 0
    me = ob.data.copy()
    ob.data = me
    me.transform(mw)
    ob.parent = None
    ob.matrix_world.identity()
    bm = bmesh.new()
    bm.from_mesh(me)
    kill = set()
    for cut in cuts:
        if ob.name in cut.get('islands', []):
            seen = set()
            for f in bm.faces:
                if f.index in seen:
                    continue
                stack, isl = [f], []
                seen.add(f.index)
                while stack:
                    g = stack.pop()
                    isl.append(g)
                    for e in g.edges:
                        for h in e.link_faces:
                            if h.index not in seen:
                                seen.add(h.index)
                                stack.append(h)
                pts = [v.co for g in isl for v in g.verts]
                c = (sum(p.x for p in pts) / len(pts), sum(p.y for p in pts) / len(pts), sum(p.z for p in pts) / len(pts))
                z = cut.get('z')
                if ZS.point_in_poly(c, cut['poly']) and (z is None or z[0] <= c[2] <= z[1]):
                    kill.update(isl)
            continue
        poly = cut['poly']
        for i in range(len(poly)):
            a, b = poly[i], poly[(i + 1) % len(poly)]
            no = Vector((b[1] - a[1], -(b[0] - a[0]), 0)).normalized()
            geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector((a[0], a[1], 0)), plane_no=no)
        bm.faces.ensure_lookup_table()
    for f in bm.faces:
        c = f.calc_center_median()
        if any(ob.name not in cut.get('islands', []) and ZS.face_cut(cut, ob.name, c) for cut in cuts):
            kill.add(f)
    if kill:
        bmesh.ops.delete(bm, geom=list(kill), context='FACES')
    bm.to_mesh(me)
    bm.free()
    return len(kill)


def append_masterplan():
    with bpy.data.libraries.load(MASTER, link=False) as (src, dst):
        dst.objects = list(src.objects)
    coll = bpy.data.collections.new('Z27_CONTEXT_MASTERPLAN')
    bpy.context.scene.collection.children.link(coll)
    obs = [ob for ob in dst.objects if ob is not None and ob.type in {'MESH', 'EMPTY', 'CURVE'}]
    for ob in obs:
        coll.objects.link(ob)
    bpy.context.view_layer.update()
    n = sum(cut_mesh(ob) for ob in obs if ob.type == 'MESH')
    print(S.TAG, 'masterplan objects', len(obs), 'faces cut', n)


def lot_rings():
    coll = bpy.data.collections.new('Z27_LOT_RINGS')
    bpy.context.scene.collection.children.link(coll)
    mats = {}
    for key, rgb in (('land', (1.0, .78, .1)), ('sea', (.2, .55, 1.0))):
        m = bpy.data.materials.new('ring_' + key)
        m.use_nodes = True
        bsdf = m.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = (*rgb, 1)
        bsdf.inputs['Emission Color'].default_value = (*rgb, 1)
        bsdf.inputs['Emission Strength'].default_value = 4.0
        mats[key] = m
    for name, (x, y, dia) in K.LOTS.items():
        clear = K.SEA_LOT_CLEAR if name in K.SEA_LOTS else K.LOT_BUFFER
        for r, w in ((dia / 2, 2.5), (dia / 2 + clear, 1.0)):
            bm = bmesh.new()
            n = 96
            inner = [bm.verts.new((x + (r - w / 2) * math.cos(2 * math.pi * k / n), y + (r - w / 2) * math.sin(2 * math.pi * k / n), 1.2)) for k in range(n)]
            outer = [bm.verts.new((x + (r + w / 2) * math.cos(2 * math.pi * k / n), y + (r + w / 2) * math.sin(2 * math.pi * k / n), 1.2)) for k in range(n)]
            for k in range(n):
                if w < 2 and k % 2:
                    continue
                j = (k + 1) % n
                bm.faces.new((inner[k], inner[j], outer[j], outer[k]))
            me = bpy.data.meshes.new(f'ring_{name}')
            bm.to_mesh(me)
            bm.free()
            me.materials.append(mats['sea' if name in K.SEA_LOTS else 'land'])
            coll.objects.link(bpy.data.objects.new(me.name, me))


def water():
    """Flat preview sea at -0.7 m (the program supplies the real sea; this is preview only)."""
    if bpy.data.objects.get('WATER_MAIN'):
        return
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in ((-2500, -2500, -.7), (2500, -2500, -.7), (2500, 2500, -.7), (-2500, 2500, -.7))]
    bm.faces.new(vs)
    me = bpy.data.meshes.new('preview_sea')
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.new('preview_sea')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (.05, .12, .18, 1)
    b.inputs['Roughness'].default_value = .12
    me.materials.append(m)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new('preview_sea', me))


def set_emission(scale):
    for m in bpy.data.materials:
        if not m.name.endswith('_WIN') or not m.use_nodes:
            continue
        b = m.node_tree.nodes.get('Principled BSDF')
        if b is None:
            continue
        if 'z27_emit0' not in m:
            m['z27_emit0'] = b.inputs['Emission Strength'].default_value
        b.inputs['Emission Strength'].default_value = m['z27_emit0'] * scale


def setup(mode):
    scn = bpy.context.scene
    ramp = scn.world.node_tree.nodes['SKY_RAMP'].color_ramp
    bg = scn.world.node_tree.nodes['Background']
    sun = bpy.data.objects['Z27_SUN']
    ev = bpy.data.collections['Z27_EVENING_LIGHTS']
    if mode == 'day':
        ramp.elements[0].color = (.62, .70, .80, 1)
        ramp.elements[1].color = (.12, .28, .62, 1)
        ramp.elements[1].position = .35
        bg.inputs['Strength'].default_value = 1.0
        sun.data.energy = 4.2
        sun.data.color = (1, .97, .92)
        sun.rotation_euler = (math.radians(42), 0, math.radians(200))
        ev.hide_render = True
        set_emission(.15)
        scn.view_settings.exposure = 0.0
    else:
        ramp.elements[0].color = (.50, .26, .14, 1)
        ramp.elements[1].color = (.012, .022, .07, 1)
        ramp.elements[1].position = .22
        bg.inputs['Strength'].default_value = .5
        sun.data.energy = .35
        sun.data.color = (1, .55, .3)
        sun.rotation_euler = (math.radians(86), 0, math.radians(255))
        ev.hide_render = False
        set_emission(6.0)
        scn.view_settings.exposure = .4


def crop_hero(path):
    import numpy as np
    img = bpy.data.images.load(path)
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    px, py, _ = K.project_hero(S.ANCHOR)
    cy = h - py
    x0 = int(min(max(px - 960, 0), w - 1920))
    y0 = int(min(max(cy - 540, 0), h - 1080))
    out = bpy.data.images.new('crop', 1920, 1080, alpha=True)
    out.pixels.foreach_set(a[y0:y0 + 1080, x0:x0 + 1920].ravel())
    p = path.replace('_hero_', '_hero_crop_')
    out.filepath_raw = p
    out.file_format = 'PNG'
    out.save()
    print(S.TAG, 'anchor at hero pixel', round(px), round(py), 'crop', p)


def main():
    scn = bpy.context.scene
    if CONTEXT:
        append_masterplan()
    water()
    if RINGS:
        lot_rings()
    r = scn.render
    r.engine = 'BLENDER_EEVEE'
    ee = scn.eevee
    for attr, val in (('taa_render_samples', 16 if FAST else 64), ('use_shadows', True), ('use_raytracing', True)):
        if hasattr(ee, attr):
            setattr(ee, attr, val)
    scn.view_settings.view_transform = 'AgX'
    looks = [i.identifier for i in scn.view_settings.bl_rna.properties['look'].enum_items]
    scn.view_settings.look = 'AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in looks else 'None'
    for mode in MODES:
        setup(mode)
        for key in ONLY:
            for cam, stem, (rx, ry) in S.SHOTS[key]:
                if key in ('hero', 'flyin') and mode == 'evening' and 'hero' not in S.EVENING_WIDE:
                    continue
                scn.camera = bpy.data.objects[cam]
                r.resolution_x, r.resolution_y = (rx // 2, ry // 2) if FAST else (rx, ry)
                r.filepath = os.path.join(OUT, f'{S.PREFIX}_{stem}_{mode}{"_rings" if RINGS else ""}.png')
                bpy.ops.render.render(write_still=True)
                print(S.TAG, 'rendered', r.filepath)
                if key == 'hero' and not FAST:
                    crop_hero(r.filepath)


main()

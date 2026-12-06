"""Acceptance previews for the 2027 Teleport station (v2): the 2027 scene spec hero shot, fly-in frames and the
station close-ups, with odaiba-masterplan as context.

Blender -b asset/models/odaiba2027-teleport-station/odaiba2027_teleport_v2.blend --factory-startup \
    -P asset/models/odaiba2027-teleport-station/render_previews.py -- <out_dir> [--fast] \
    [--only=hero,flyin,front,closeup,top] [--mode=day,evening] [--rings]

The masterplan is appended only into this render session at its own world position (the v2 asset is in world
coordinates too, so nothing is shifted). Its faces inside site_frame.CUT_RECTS go, and the CTX blocks that the
station replaces go whole (masterplan_overlap.json lists the same). --rings draws the 13 lot rings and their 20 m
buffers (yellow land, blue sea) for the alignment image. Nothing is saved back.
"""
import math
import os
import sys

import bmesh
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import site_frame as S  # noqa: E402
from tp_geom import P, to_uv  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv and not argv[0].startswith('--') else os.path.join(os.path.expanduser('~'), 'city2127-evidence', 'odaiba2027-teleport', 'v2')
FAST = '--fast' in argv
RINGS = '--rings' in argv
ONLY = next((a.split('=', 1)[1].split(',') for a in argv if a.startswith('--only=')), ['hero', 'flyin', 'front', 'closeup', 'top'])
MODES = next((a.split('=', 1)[1].split(',') for a in argv if a.startswith('--mode=')), ['day'])
MASTER = os.path.join(HERE, '..', 'odaiba-masterplan', 'odaiba_masterplan_v01_phase03d.blend')
OX, OY, OZ = S.ORIGIN_WORLD
os.makedirs(OUT, exist_ok=True)


def inside_cut(x, y, pad=0.0):
    u, v = to_uv(x - OX, y - OY)
    return any(a - pad < u < b + pad and c - pad < v < d + pad for a, b, c, d in S.CUT_RECTS)


def cut_mesh(ob):
    """Bake the object's transform, bisect along the cut rectangles' edges and drop the faces inside."""
    from mathutils import Vector
    mw = ob.matrix_world.copy()
    corners = [mw @ Vector(c) for c in ob.bound_box]
    us = [to_uv(c.x - OX, c.y - OY) for c in corners]
    if not any(min(p[0] for p in us) < b and max(p[0] for p in us) > a and min(p[1] for p in us) < d and max(p[1] for p in us) > c
               for a, b, c, d in S.CUT_RECTS):
        return 0
    me = ob.data.copy()
    ob.data = me
    me.transform(mw)
    ob.parent = None
    ob.matrix_world.identity()
    bm = bmesh.new()
    bm.from_mesh(me)
    nu, nv = Vector(P(1, 0, 0)), Vector(P(0, 1, 0))
    if ob.name.startswith('CTX_'):
        # whole blocks: an island whose centre is in (or within 3 m of) the cut goes
        seen, kill = set(), []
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
            if inside_cut(sum(p.x for p in pts) / len(pts), sum(p.y for p in pts) / len(pts), pad=3.0):
                kill += isl
    else:
        for a, b, c, d in S.CUT_RECTS:
            for co, no in ((Vector(P(a, 0, 0)), nu), (Vector(P(b, 0, 0)), nu), (Vector(P(0, c, 0)), nv), (Vector(P(0, d, 0)), nv)):
                co = co + Vector((OX, OY, 0))
                geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
                bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no)
        kill = [f for f in bm.faces if inside_cut(*f.calc_center_median()[:2])]
    if kill:
        bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.to_mesh(me)
    bm.free()
    return len(kill)


def append_masterplan():
    if not os.path.exists(MASTER):
        print('TP27 no masterplan context', MASTER)
        return
    with bpy.data.libraries.load(MASTER, link=False) as (src, dst):
        dst.objects = list(src.objects)
    coll = bpy.data.collections.new('TP27_CONTEXT_MASTERPLAN')
    bpy.context.scene.collection.children.link(coll)
    obs = [ob for ob in dst.objects if ob is not None and ob.type in {'MESH', 'EMPTY', 'CURVE'}]
    for ob in obs:
        coll.objects.link(ob)
    bpy.context.view_layer.update()
    cut = sum(cut_mesh(ob) for ob in obs if ob.type == 'MESH')
    print('TP27 masterplan context objects', len(obs), 'faces cut', cut)


def lot_rings():
    """Flat emissive rings for the lot circles (2.5 m wide) and their buffers (1 m), 1.2 m above ground."""
    coll = bpy.data.collections.new('TP27_LOT_RINGS')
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
    for name, (x, y, dia) in S.LOTS.items():
        for r, w in ((dia / 2, 2.5), (dia / 2 + S.LOT_BUFFER, 1.0)):
            bm = bmesh.new()
            n = 96
            inner = [bm.verts.new((x + (r - w / 2) * math.cos(2 * math.pi * k / n), y + (r - w / 2) * math.sin(2 * math.pi * k / n), 1.2)) for k in range(n)]
            outer = [bm.verts.new((x + (r + w / 2) * math.cos(2 * math.pi * k / n), y + (r + w / 2) * math.sin(2 * math.pi * k / n), 1.2)) for k in range(n)]
            for k in range(n):
                if w < 2 and k % 2:
                    continue   # dashed buffer
                j = (k + 1) % n
                bm.faces.new((inner[k], inner[j], outer[j], outer[k]))
            me = bpy.data.meshes.new(f'ring_{name}')
            bm.to_mesh(me)
            bm.free()
            me.materials.append(mats['sea' if name in S.SEA_LOTS else 'land'])
            coll.objects.link(bpy.data.objects.new(me.name, me))


def set_emission(scale):
    for m in bpy.data.materials:
        if not (m.name.endswith('_WIN')) or not m.use_nodes:
            continue
        b = m.node_tree.nodes.get('Principled BSDF')
        if b is None:
            continue
        key = 'tp27_emit0'
        if key not in m:
            m[key] = b.inputs['Emission Strength'].default_value
        b.inputs['Emission Strength'].default_value = m[key] * scale


def setup(mode):
    scn = bpy.context.scene
    ramp = scn.world.node_tree.nodes['SKY_RAMP'].color_ramp
    bg = scn.world.node_tree.nodes['Background']
    sun = bpy.data.objects['TP27_SUN']
    ev = bpy.data.collections['TP27_EVENING_LIGHTS']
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


SHOTS = {  # key: [(camera, file stem, resolution)]
    'hero': [('CAM_HERO', 'hero', (3840, 2160))],
    'flyin': [(f'CAM_FLYIN_{k}', f'flyin_{k}', (1920, 1080)) for k in (1, 2, 3)],
    'front': [('CAM_FRONT_OBLIQUE', 'front', (3840, 2160))],
    'closeup': [('CAM_EXIT_CLOSEUP', 'closeup', (1920, 1080))],
    'top': [('CAM_PLAZA_TOP', 'top', (2000, 2000))],
}


def main():
    scn = bpy.context.scene
    append_masterplan()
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
            for cam, stem, (rx, ry) in SHOTS[key]:
                scn.camera = bpy.data.objects[cam]
                r.resolution_x, r.resolution_y = (rx // 2, ry // 2) if FAST else (rx, ry)
                r.filepath = os.path.join(OUT, f'tp27v2_{stem}_{mode}{"_rings" if RINGS else ""}.png')
                bpy.ops.render.render(write_still=True)
                print('TP27 rendered', r.filepath)


main()

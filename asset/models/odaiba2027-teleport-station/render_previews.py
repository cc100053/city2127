"""Acceptance previews for the 2027 Teleport station: three cameras, day and evening.

Blender -b asset/models/odaiba2027-teleport-station/odaiba2027_teleport_station.blend --factory-startup \
    -P asset/models/odaiba2027-teleport-station/render_previews.py -- <out_dir> [--fast] [--only=front,closeup,top] [--mode=day,evening]

The masterplan (odaiba-masterplan) is appended only into this render session as far-shore context, shifted by
-ORIGIN_WORLD, with its ground cut inside the station site and the bridge corridor. Nothing is saved back.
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
OUT = argv[0] if argv and not argv[0].startswith('--') else os.path.join(os.path.expanduser('~'), 'city2127-evidence', 'odaiba2027-teleport', 'r1')
FAST = '--fast' in argv
ONLY = next((a.split('=', 1)[1].split(',') for a in argv if a.startswith('--only=')), ['front', 'closeup', 'top'])
MODES = next((a.split('=', 1)[1].split(',') for a in argv if a.startswith('--mode=')), ['day', 'evening'])
MASTER = os.path.join(HERE, '..', 'odaiba-masterplan', 'odaiba_masterplan_v01_phase03d.blend')
CAMS = {'front': 'CAM_FRONT_OBLIQUE', 'closeup': 'CAM_EXIT_CLOSEUP', 'top': 'CAM_PLAZA_TOP'}
os.makedirs(OUT, exist_ok=True)


CUT_RECTS = [(S.SITE[0] + .3, S.SITE[1] - .3, S.SITE[2] + .3, S.SITE[3] - .3),
             (S.BRIDGE_U - 3.2, S.BRIDGE_U + 3.2, S.SITE[3] - 1.0, S.V_BRIDGE_END)]   # site, bridge corridor


def inside_cut(x, y):
    u, v = to_uv(x, y)
    return any(a < u < b and c < v < d for a, b, c, d in CUT_RECTS)


def cut_mesh(ob):
    """Bake the object's transform, bisect it along the cut rectangles' edges and drop the faces inside."""
    from mathutils import Vector
    mw = ob.matrix_world.copy()
    corners = [mw @ Vector(c) for c in ob.bound_box]
    us = [to_uv(c.x, c.y) for c in corners]
    if not any(min(p[0] for p in us) < b and max(p[0] for p in us) > a and min(p[1] for p in us) < d and max(p[1] for p in us) > c
               for a, b, c, d in CUT_RECTS):
        return 0
    me = ob.data.copy()
    ob.data = me
    me.transform(mw)
    ob.parent = None
    ob.matrix_world.identity()
    bm = bmesh.new()
    bm.from_mesh(me)
    nu, nv = Vector(P(1, 0, 0)), Vector(P(0, 1, 0))
    for a, b, c, d in CUT_RECTS:
        for co, no in ((Vector(P(a, 0, 0)), nu), (Vector(P(b, 0, 0)), nu), (Vector(P(0, c, 0)), nv), (Vector(P(0, d, 0)), nv)):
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
    off = bpy.data.objects.new('masterplan_offset', None)
    coll.objects.link(off)
    off.location = (-S.ORIGIN_WORLD[0], -S.ORIGIN_WORLD[1], -S.ORIGIN_WORLD[2])
    obs = [ob for ob in dst.objects if ob is not None and ob.type in {'MESH', 'EMPTY', 'CURVE'}]
    for ob in obs:
        coll.objects.link(ob)
        if ob.parent is None:
            ob.parent = off
    bpy.context.view_layer.update()
    cut = sum(cut_mesh(ob) for ob in obs if ob.type == 'MESH')
    print('TP27 masterplan context objects', len(obs), 'faces cut', cut)


def set_emission(scale):
    for m in bpy.data.materials:
        if not m.name.startswith('tp27_') or not m.use_nodes:
            continue
        b = m.node_tree.nodes.get('Principled BSDF')
        if b is None:
            continue
        key = 'tp27_emit0'
        if key not in m:
            m[key] = b.inputs['Emission Strength'].default_value
        base = m[key]
        k = scale
        if m.name.startswith('tp27_sign') or m.name == 'tp27_vending':
            k = 1.0 if scale < 1 else 1.6
        b.inputs['Emission Strength'].default_value = base * k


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
        set_emission(.08)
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
        set_emission(1.0)
        scn.view_settings.exposure = .4


def main():
    scn = bpy.context.scene
    append_masterplan()
    r = scn.render
    r.engine = 'BLENDER_EEVEE'
    ee = scn.eevee
    for attr, val in (('taa_render_samples', 16 if FAST else 64), ('use_shadows', True), ('use_raytracing', True)):
        if hasattr(ee, attr):
            setattr(ee, attr, val)
    r.resolution_x, r.resolution_y = (1280, 720) if FAST else (1920, 1080)
    scn.view_settings.view_transform = 'AgX'
    scn.view_settings.look = 'AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in [
        i.identifier for i in scn.view_settings.bl_rna.properties['look'].enum_items] else 'None'
    for mode in MODES:
        setup(mode)
        for key in ONLY:
            cam = bpy.data.objects[CAMS[key]]
            scn.camera = cam
            if key == 'top':
                r.resolution_x, r.resolution_y = (1100, 1100) if FAST else (2000, 2000)
            else:
                r.resolution_x, r.resolution_y = (1280, 720) if FAST else (1920, 1080)
            r.filepath = os.path.join(OUT, f'tp27_{key}_{mode}.png')
            bpy.ops.render.render(write_still=True)
            print('TP27 rendered', r.filepath)


main()

"""Review renders, the 5-degree clash sweep and the GLB check for the Q08-A calendar hall (EEVEE, building only).

  Blender -b --factory-startup --python-exit-code 1 -P review_calendar_hall.py -- <out_dir> [--cams main,...]
      renders main / closeA / top at the target moment (sea wall open, front wall at 55 deg), closeB fully open, and the four states
      on the main camera: state_closed, state_sea_half (55 / 90), state_moment (25 / 55), state_open (25 / 25), plus
      states.png.
  Blender -b --factory-startup --python-exit-code 1 -P review_calendar_hall.py -- --sweep
      opens the .blend and, every 5 deg from 90 to 25, tests each wall and each re-laid chain against every other part
      (triangle overlap, BVH); chain contact within 0.9 m of its drum or lug is the attachment and is not counted.
      Also reports the plan and height, open and closed.
  Blender -b --factory-startup --python-exit-code 1 -P review_calendar_hall.py -- --check
      imports the GLB into an empty scene: bounds, plan, materials, runtime nodes and pivots, link template, cloth sides.

Staging: a plain world colour and the sun only; no ground plane, sky or sea (owner 2026-11-30).
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
BLEND = os.path.join(HERE, 'q08a-calendar-hall-2127.blend')
GLB = os.path.join(HERE, 'q08a-calendar-hall-2127.glb')
CAMERAS = {   # Blender coordinates: (location, look-at, lens mm; 0 = orthographic)
    'main': ((-16, -56, 40), (2, 4, 6), 28),
    'closeA': ((-33, -27, 2.2), (-15, -8, 11), 20),        # west end: hinge, wall skin, chain, drum
    'closeB': ((-4, 17.4, 9.8), (0, 0, 4.5), 20),
    'top': ((0, 0, 120), (0, 0, 0), 0),
}
RES = {'main': (1448, 1086), 'closeA': (1448, 1086), 'closeB': (1448, 1086), 'top': (1400, 1200)}
STATES = {'closed': (90, 90), 'sea_half': (55, 90), 'moment': (25, 55), 'open': (25, 25)}


def _world(sc):
    world = bpy.data.worlds.new('q08a_review_world')
    sc.world = world
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (.62, .68, .74, 1)
    bg.inputs['Strength'].default_value = .45


def _glare(sc):
    try:
        ng = bpy.data.node_groups.get('q08a_review_comp') or bpy.data.node_groups.new('q08a_review_comp', 'CompositorNodeTree')
        ng.nodes.clear()
        if not ng.interface.items_tree:
            ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
        rl, go = ng.nodes.new('CompositorNodeRLayers'), ng.nodes.new('NodeGroupOutput')
        gl = ng.nodes.new('CompositorNodeGlare')
        gl.inputs['Type'].default_value = 'Bloom'
        gl.inputs['Highlights Threshold'].default_value = 3.0
        gl.inputs['Strength'].default_value = .6
        gl.inputs['Size'].default_value = .4
        ng.links.new(rl.outputs['Image'], gl.inputs['Image'])
        ng.links.new(gl.outputs['Image'], go.inputs[0])
        sc.compositing_node_group = ng
    except Exception as e:
        print('glare skipped:', e)


def stage():
    sc = bpy.context.scene
    for ob in list(bpy.data.objects):
        if ob.name.startswith('review_'):
            bpy.data.objects.remove(ob, do_unlink=True)
    try:
        sc.render.engine = 'BLENDER_EEVEE'
    except TypeError:
        sc.render.engine = 'BLENDER_EEVEE_NEXT'
    sc.view_settings.view_transform = 'AgX'
    looks = [i.identifier for i in sc.view_settings.bl_rna.properties['look'].enum_items]
    sc.view_settings.look = next((k for k in looks if 'Medium High' in k), 'None')
    _world(sc)
    _glare(sc)
    sun = bpy.data.objects.new('review_sun', bpy.data.lights.new('review_sun', 'SUN'))
    sun.data.energy = 5.0
    sun.data.angle = math.radians(1.5)
    sun.rotation_euler = Vector((.35, .8, -.6)).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('review_cam', bpy.data.cameras.new('review_cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    use_cam('main')
    set_state('moment')


def use_cam(name):
    sc = bpy.context.scene
    cam = sc.camera
    pos, tgt, lens = CAMERAS[name]
    cam.location = pos
    cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.clip_end = 2000
    if lens:
        cam.data.type, cam.data.lens = 'PERSP', lens
    else:
        cam.data.type, cam.data.ortho_scale = 'ORTHO', 56
    sc.render.resolution_x, sc.render.resolution_y = RES[name]


def set_state(name):
    import build_calendar_hall as B
    n, s = STATES[name]
    B.pose(bpy, n, s)


def panel(paths, out):
    import numpy as np
    ims = []
    for p in paths:
        im = bpy.data.images.load(p)
        w, h = im.size
        ims.append(np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4))
        bpy.data.images.remove(im)
    h, w = ims[0].shape[:2]
    pad = 8
    sheet = np.ones((2 * h + pad, 2 * w + pad, 4), dtype=np.float32)
    for i, a in enumerate(ims):
        r, c = 1 - i // 2, i % 2
        sheet[r * (h + pad):r * (h + pad) + h, c * (w + pad):c * (w + pad) + w] = a
    img = bpy.data.images.new('q08a_states', 2 * w + pad, 2 * h + pad, alpha=True)
    img.pixels[:] = sheet.ravel()
    img.filepath_raw = out
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)
    return out


def render(out, name, cam, state):
    sc = bpy.context.scene
    use_cam(cam)
    set_state(state)
    sc.render.filepath = os.path.join(out, name + '.png')
    bpy.ops.render.render(write_still=True)
    return sc.render.filepath


# ---------------------------------------------------------------- clash sweep and bounds

def world_bvh(ob):
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get()
    mw = ob.matrix_world
    me = ob.data
    verts = [mw @ v.co for v in me.vertices]
    polys = [tuple(p.vertices) for p in me.polygons]
    return BVHTree.FromPolygons(verts, polys), verts, polys


def bounds(obs):
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in obs:
        if o.type != 'MESH' or o.name == 'q08a_chain_link':
            continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo, hi = Vector(map(min, lo, w)), Vector(map(max, hi, w))
    return lo, hi


def sweep():
    import build_calendar_hall as B
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    root = bpy.data.objects['Q08A_CALENDAR_HALL']
    meshes = [o for o in root.children_recursive if o.type == 'MESH' and o.name != 'q08a_chain_link']
    walls = [bpy.data.objects['q08a_wall_n'], bpy.data.objects['q08a_wall_s']]
    chains = [bpy.data.objects[f'q08a_chain_{k}'] for k in B.CHAINS]
    moving = set(walls + chains + [o for o in meshes if o.name.startswith(('q08a_streamer_', 'q08a_counterweight_'))])
    statics = [o for o in meshes if o not in moving]
    pivot = {'q08a_steel_pol'}                                                 # hinge pins: the wall turns on them
    results = []
    for ang in range(90, 24, -5):
        B.pose(bpy, ang, ang)
        bpy.context.view_layer.update()
        st = {o.name: world_bvh(o) for o in statics}
        wb = {w.name: world_bvh(w) for w in walls}
        row = {'deg': ang, 'wall_hits': {}, 'chain_hits': {}, 'chain_ends_m': {}}
        for w in walls:
            for name, (bvh, _, _) in st.items():
                if name in pivot:
                    continue
                n = len(wb[w.name][0].overlap(bvh))
                if n:
                    row['wall_hits'][f'{w.name}/{name}'] = n
            other = wb[walls[1].name if w is walls[0] else walls[0].name][0]
            if w is walls[0] and wb[w.name][0].overlap(other):
                row['wall_hits']['walls'] = len(wb[w.name][0].overlap(other))
        for key, (sx, s) in B.CHAINS.items():
            ch = bpy.data.objects[f'q08a_chain_{key}']
            p0, p1 = B.chain_ends(sx, s, ang)
            cb, cv, cp = world_bvh(ch)
            targets = dict(st)
            targets.update({k: v for k, v in wb.items()})
            drum = bpy.data.objects[f'q08a_drum_{key}']
            for name, (bvh, _, _) in targets.items():
                pairs = cb.overlap(bvh)
                real = 0
                for i, _ in pairs:
                    c = sum((cv[k] for k in cp[i]), Vector()) / len(cp[i])
                    if (c - Vector(p0)).length > .9 and (c - Vector(p1)).length > .9:
                        real += 1
                if real:
                    row['chain_hits'][f'{ch.name}/{name}'] = real
            lug = Vector(B.wall_point(s, ang, sx * B.LUG[0], B.LUG[1], B.LUG[2]))
            dr = Vector(B.drum_centre(sx, s)) - Vector((0, 0, B.DRUM_R))
            row['chain_ends_m'][key] = (round((Vector(p0) - dr).length, 3), round((Vector(p1) - lug).length, 3))
        results.append(row)
    clean = all(not r['wall_hits'] and not r['chain_hits'] for r in results)
    B.pose(bpy, B.OPEN, B.OPEN)
    bpy.context.view_layer.update()
    lo, hi = bounds(meshes)
    B.pose(bpy, B.CLOSED, B.CLOSED)
    bpy.context.view_layer.update()
    clo, chi = bounds(meshes)
    print('@@SWEEP@@', {
        'angles': [r['deg'] for r in results], 'clean': clean,
        'hits': [r for r in results if r['wall_hits'] or r['chain_hits']],
        'chain_end_offsets_max_m': max(max(v) for r in results for v in r['chain_ends_m'].values()),
        'open_size_xyz': tuple(round(v, 2) for v in hi - lo), 'open_bounds': [tuple(round(v, 2) for v in lo), tuple(round(v, 2) for v in hi)],
        'closed_size_xyz': tuple(round(v, 2) for v in chi - clo),
        'plan_within_48x40_open': (hi - lo).x <= 48 and (hi - lo).y <= 40, 'height_within_40': hi.z <= 40,
    })


def check():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    obs = [o for o in bpy.data.objects if o.type == 'MESH']
    lo, hi = bounds(obs)
    tris = 0
    for o in obs:
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
    nodes = ['q08a_wall_n', 'q08a_wall_s', *[f'q08a_chain_{k}' for k in ('nw', 'ne', 'sw', 'se')],
             *[f'q08a_drum_{k}' for k in ('nw', 'ne', 'sw', 'se')], *[f'q08a_streamer_{k}' for k in ('nw', 'ne', 'sw', 'se')],
             'q08a_counterweight_w', 'q08a_counterweight_e', 'q08a_flag_w', 'q08a_flag_e', 'q08a_chain_link']
    loc = lambda n: tuple(round(v, 2) for v in bpy.data.objects[n].matrix_world.translation) if n in bpy.data.objects else None
    link = bpy.data.objects.get('q08a_chain_link')
    cloth = {m.name: not m.use_backface_culling for m in bpy.data.materials if 'cloth' in m.name}
    size = hi - lo
    print('@@CHECK@@', {
        'glb_bytes': os.path.getsize(GLB), 'meshes': len(obs), 'materials': len(bpy.data.materials), 'tris': tris,
        'bounds_blender_open': [tuple(round(v, 2) for v in lo), tuple(round(v, 2) for v in hi)],
        'size_xyz_open': tuple(round(v, 2) for v in size), 'plan_within_48x40': size.x <= 48 and size.y <= 40,
        'height_within_40': hi.z <= 40,
        'runtime_nodes_present': all(n in bpy.data.objects for n in nodes), 'missing': [n for n in nodes if n not in bpy.data.objects],
        'wall_origins': {n: loc(n) for n in ('q08a_wall_n', 'q08a_wall_s')},
        'wall_rotation_x_deg': {n: round(math.degrees(bpy.data.objects[n].matrix_world.to_euler().x), 1)
                                for n in ('q08a_wall_n', 'q08a_wall_s')},
        'drum_origins': {n: loc(n) for n in nodes if 'drum' in n},
        'chain_link_template': {'verts': len(link.data.vertices), 'tris': len(link.data.loop_triangles),
                                'location': loc('q08a_chain_link')} if link else None,
        'streamer_parents': {n: bpy.data.objects[n].parent.name for n in nodes if 'streamer' in n and n in bpy.data.objects},
        'cloth_double_sided': cloth,
        'roots': [o.name for o in bpy.data.objects if o.parent is None],
    })


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if '--check' in argv:
        check()
        return
    if '--sweep' in argv:
        sweep()
        return
    out = argv[0] if argv else os.path.join(HERE, 'review')
    cams = argv[argv.index('--cams') + 1].split(',') if '--cams' in argv else ['main', 'closeA', 'closeB', 'top']
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    stage()
    os.makedirs(out, exist_ok=True)
    for cam in cams:
        render(out, cam, cam, 'open' if cam == 'closeB' else 'moment')               # closeB: both stands open
    if '--no-states' not in argv:
        paths = [render(out, 'state_' + s, 'main', s) for s in STATES]
        paths.append(panel(paths, os.path.join(out, 'states.png')))
        print('@@STATES@@', paths)


if __name__ == '__main__':
    main()

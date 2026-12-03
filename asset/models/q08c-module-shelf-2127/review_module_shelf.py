"""Review renders, the moving-part checks (design section 5) and the GLB check for the Q08-C module shelf.

  Blender -b --factory-startup --python-exit-code 1 -P review_module_shelf.py -- <out_dir> [--cams main,...] [--clay]
          [--target png] [--no-states]
      renders main and closeA at the target moment (module halfway down), closeB beside the target cell at 7.3 s (forks
      fully out, module 0.2 m above them), top in the GLB state without the airship; the four states on a wider main
      camera (state_start, state_moment, state_catch, state_done) and states.png; compare.png = target | main when
      --target is given. --cams front (elevation) and catalog (every shell kind on the chassis) are for checking. --clay
      renders every opaque surface in one grey (grey-model pass).
  Blender -b --factory-startup --python-exit-code 1 -P review_module_shelf.py -- --sweep
      opens the .blend and measures section 5: the timeline every 0.05 s from 0 to 18 s (every moving part against every
      other part, triangle overlap by BVH), the guide ring against cable and hook every 0.01 s, airship clearance over
      the shelf, the lowering path (X range, gap to the
      column face), guide ring against cable and hook, both trolleys along their whole run, fork reach and the module's
      side gaps, and every module kind lowered and slid into every one of the 40 cells; bounds of the shelf.
  Blender -b --factory-startup --python-exit-code 1 -P review_module_shelf.py -- --check
      imports the GLB into an empty scene: bounds (shelf without the airship), tris in the file and expanded, materials
      and glow colours, runtime nodes and origins, shared module meshes.

Staging: a plain world colour and the sun only; no ground plane, sky or sea (owner 2026-11-30).
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_module_shelf as B  # noqa: E402

BLEND = os.path.join(HERE, B.NAME + '.blend')
GLB = os.path.join(HERE, B.NAME + '.glb')
CAMERAS = {   # Blender coordinates: (location, look-at, lens mm; 0 = orthographic)
    'main': ((60.0, -84.0, 58.0), (2.0, -5.0, 28.5), 37),
    'closeA': ((-7.0, -46.0, 7.0), (5.0, -16.0, 33.0), 22),     # front plaza, looking up at the module coming down
    'closeB': ((-3.4, -25.5, 21.2), (5.2, -14.5, 22.7), 24),    # beside the target cell, just under the sill
    'states': ((60.0, -84.0, 62.0), (2.0, -5.0, 32.0), 32),
    'top': ((0, 0, 140), (0, 0, 0), 0),
    'front': ((0, -150, 19.5), (0, 0, 19.5), 0),               # elevation, airship hidden
    'catalog': ((0, -366, 30), (0, -310, 1.5), 34),            # every shell kind on the common chassis
}
ORTHO = {'top': 56, 'front': 50}
RES = {k: (1448, 1086) for k in CAMERAS}
RES['top'] = (1400, 1050)
RES['states'] = (1448, 1086)
CAM_STATE = {'main': 'moment', 'closeA': 'moment', 'closeB': 'reach', 'top': 'glb', 'front': 'glb',
             'catalog': 'glb'}
STATE_ORDER = ('start', 'moment', 'catch', 'done')
LOOK = 'Punchy'
AIR = ('q08cs_airship', 'q08cs_fan_1', 'q08cs_fan_2', 'q08cs_fan_3', 'q08cs_fan_4', 'q08cs_cable', 'q08cs_hook')


def _world(sc):
    world = bpy.data.worlds.new('q08cs_review_world')
    sc.world = world
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (.62, .68, .74, 1)
    bg.inputs['Strength'].default_value = .5


def _glare(sc):
    try:
        ng = bpy.data.node_groups.get('q08cs_review_comp') or bpy.data.node_groups.new('q08cs_review_comp', 'CompositorNodeTree')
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


def stage(clay=False):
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
    sc.view_settings.look = next((k for k in looks if LOOK in k), 'None')
    _world(sc)
    _glare(sc)
    sun = bpy.data.objects.new('review_sun', bpy.data.lights.new('review_sun', 'SUN'))
    sun.data.energy = 4.4
    sun.data.angle = math.radians(4)
    sun.rotation_euler = Vector((.45, .7, -.55)).to_track_quat('-Z', 'Y').to_euler()     # from the front left, as the target
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('review_cam', bpy.data.cameras.new('review_cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    if clay:
        for m in bpy.data.materials:
            bsdf = m.node_tree and next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if bsdf and m.name.startswith('q08cs_') and bsdf.inputs['Alpha'].default_value >= 1:
                bsdf.inputs['Base Color'].default_value = (.62, .62, .6, 1)
                bsdf.inputs['Emission Strength'].default_value = 0
                bsdf.inputs['Metallic'].default_value = 0
                bsdf.inputs['Roughness'].default_value = .7


def use_cam(name):
    sc = bpy.context.scene
    cam = sc.camera
    pos, tgt, lens = CAMERAS[name]
    cam.location = pos
    cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.clip_start, cam.data.clip_end = .05, 2000
    if lens:
        cam.data.type, cam.data.lens = 'PERSP', lens
    else:
        cam.data.type, cam.data.ortho_scale = 'ORTHO', ORTHO[name]
    sc.render.resolution_x, sc.render.resolution_y = RES[name]


def show_air(on):
    for n in AIR:
        ob = bpy.data.objects.get(n)
        if ob:
            ob.hide_render = not on


def _load(p):
    import numpy as np
    im = bpy.data.images.load(p)
    w, h = im.size
    a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    bpy.data.images.remove(im)
    return a


def _save(arr, out):
    h, w = arr.shape[:2]
    img = bpy.data.images.new('q08cs_sheet', w, h, alpha=True)
    img.pixels[:] = arr.ravel()
    img.filepath_raw = out
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)
    return out


def _fit(a, h, w):
    import numpy as np
    ys = (np.arange(h) * a.shape[0] / h).astype(int)
    xs = (np.arange(w) * a.shape[1] / w).astype(int)
    return a[ys][:, xs]


def panel(paths, out):
    import numpy as np
    ims = [_load(p) for p in paths]
    h, w = ims[0].shape[:2]
    pad = 8
    sheet = np.ones((2 * h + pad, 2 * w + pad, 4), dtype=np.float32)
    for i, a in enumerate(ims):
        r, c = 1 - i // 2, i % 2
        sheet[r * (h + pad):r * (h + pad) + h, c * (w + pad):c * (w + pad) + w] = _fit(a, h, w)
    return _save(sheet, out)


def pair(left, right, out):
    import numpy as np
    a, b = _load(left), _load(right)
    h, w = b.shape[:2]
    pad = 8
    sheet = np.ones((h, 2 * w + pad, 4), dtype=np.float32)
    sheet[:, :w] = _fit(a, h, w)
    sheet[:, w + pad:] = b
    return _save(sheet, out)


def catalog_objects(on):
    """Copies of the common chassis with each shell variant in rows far in front of the shelf (catalog camera only)."""
    for ob in list(bpy.data.objects):
        if ob.name.startswith('review_cat'):
            bpy.data.objects.remove(ob, do_unlink=True)
    for ob in bpy.data.objects:
        if ob.type == 'MESH' and ob.name.startswith('q08cs_'):
            ob.hide_render = on
    if not on:
        return
    ch = bpy.data.meshes['q08cs_chassis']
    for i, key in enumerate(B.SHELLS):
        a = bpy.data.objects.new(f'review_cat_{key}', ch)
        bpy.context.scene.collection.objects.link(a)
        a.location = ((i % 5) * 11.0 - 22.0, -310.0 + (i // 5) * 12.0, 0.0)
        b = bpy.data.objects.new(f'review_cat_{key}_shell', bpy.data.meshes['q08cs_shell_' + key])
        bpy.context.scene.collection.objects.link(b)
        b.parent = a


EXTRA = {'reach': B.state_at(7.3)}       # forks fully out under the module, 0.2 m before it settles on them


def render(out, name, cam, state):
    sc = bpy.context.scene
    catalog_objects(cam == 'catalog')
    use_cam(cam)
    B.apply(bpy, B.STATES[state] if state in B.STATES else EXTRA[state])
    show_air(cam not in ('top', 'front', 'catalog'))
    sc.render.filepath = os.path.join(out, name + '.png')
    bpy.ops.render.render(write_still=True)
    return sc.render.filepath


# ---------------------------------------------------------------- measurements

def world_mesh(ob, mw=None):
    mw = mw or ob.matrix_world
    return [mw @ v.co for v in ob.data.vertices], [tuple(p.vertices) for p in ob.data.polygons]


def bvh_of(vs, fs):
    from mathutils.bvhtree import BVHTree
    return BVHTree.FromPolygons(vs, fs)


def aabb(vs):
    return (Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs))),
            Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs))))


def touch(a, b, pad=.01):
    return all(a[0][i] - pad <= b[1][i] and b[0][i] - pad <= a[1][i] for i in range(3))


def entry(ob, lift=0.0):
    mw = Matrix.Translation((0, 0, lift)) @ ob.matrix_world
    vs, fs = world_mesh(ob, mw)
    return bvh_of(vs, fs), vs, aabb(vs)


def bounds(obs):
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in obs:
        if o.type != 'MESH':
            continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo, hi = Vector(map(min, lo, w)), Vector(map(max, hi, w))
    return lo, hi


MOVING = ['q08cs_module_hoist', 'q08cs_module_hoist_shell', 'q08cs_forks_t', 'q08cs_forks_t_mid', 'q08cs_guide_f',
          'q08cs_guide_f_ring_l', 'q08cs_guide_f_ring_r', 'q08cs_guide_b', 'q08cs_hook', 'q08cs_cable',
          'q08cs_airship', 'q08cs_fan_1', 'q08cs_fan_2', 'q08cs_fan_3', 'q08cs_fan_4']
FIXED_GROUPS = ['q08cs_frame', 'q08cs_corridor', 'q08cs_cores', 'q08cs_arcade', 'q08cs_roof', 'q08cs_lock_t']
SAME = [{'q08cs_module_hoist', 'q08cs_module_hoist_shell'}, {'q08cs_guide_f', 'q08cs_guide_f_ring_l'},
        {'q08cs_guide_f', 'q08cs_guide_f_ring_r'}, {'q08cs_cable', 'q08cs_hook'}, {'q08cs_cable', 'q08cs_airship'},
        {'q08cs_forks_t', 'q08cs_forks_t_mid'}]          # attached or nested by design (slider on its bar, telescoping)


def statics():
    O = bpy.data.objects
    mods = [n for c in B.OCC for n in (B.mname(c), B.mname(c) + '_shell')]
    return FIXED_GROUPS + mods


def module_pair(a, b):
    return a.startswith('q08cs_module_') and b.startswith('q08cs_module_') and a.replace('_shell', '') == b.replace('_shell', '')


def timeline_clashes(st, cache_fixed):
    O = bpy.data.objects
    B.apply(bpy, st)
    bpy.context.view_layer.update()
    resting = st['t'] is not None and st['t'] >= 7.3
    cache = {}
    for n in MOVING:
        cache[n] = entry(O[n], .01 if n.startswith('q08cs_module_hoist') else 0.0)
    hits = {}
    names = MOVING
    for i, a in enumerate(names):
        for b in names[i + 1:] + list(cache_fixed):
            if {a, b} in SAME:
                continue
            if {a, b} & {'q08cs_hook'} and {a, b} & {'q08cs_module_hoist', 'q08cs_module_hoist_shell'} and st['t'] < 8.0:
                continue                                    # drops shackled to the chassis lugs
            ea = cache[a]
            eb = cache[b] if b in cache else cache_fixed[b]
            if not touch(ea[2], eb[2]):
                continue
            n = len(ea[0].overlap(eb[0]))
            if n:
                hits[f'{a}/{b}'] = n
    return hits


def sweep():
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    O = bpy.data.objects
    report = {}
    fixed = {n: entry(O[n]) for n in statics()}
    # 1. timeline
    hits, ring_hook, ring_cable = {}, 1e9, 1e9
    steps = [round(.05 * i, 2) for i in range(int(B.T_END / .05) + 1)]
    for t in steps:
        st = B.state_at(t)
        h = timeline_clashes(st, fixed)
        for k, v in h.items():
            hits.setdefault(k, []).append(t)
        if st['ring'] < .02:                                # closed ring: cable inside, hook below
            rl = [O[n].matrix_world @ v.co for n in ('q08cs_guide_f_ring_l', 'q08cs_guide_f_ring_r')
                  for v in O[n].data.vertices]
            ax = Vector((st['module'][0], -B.HANG_Y))
            ring_cable = min(ring_cable, min((Vector((v.x, v.y)) - ax).length for v in rl) - .04)
            hk = [O['q08cs_hook'].matrix_world @ v.co for v in O['q08cs_hook'].data.vertices]
            ring_hook = min(ring_hook, min(v.z for v in rl) - max(v.z for v in hk if (Vector((v.x, v.y)) - ax).length < 1.5))
    report['timeline'] = {'steps': len(steps), 'seconds': [0, B.T_END], 'clean': not hits,
                          'hits': {k: [v[0], v[-1], len(v)] for k, v in hits.items()},
                          'ring_closed_cable_gap_m': round(ring_cable, 3), 'ring_closed_hook_gap_m': round(ring_hook, 3)}
    report['ring_vs_cable'] = ring_cable_check()
    # 2. airship over the shelf
    shelf_names = [n for n in statics()] + ['q08cs_guide_f', 'q08cs_guide_f_ring_l', 'q08cs_guide_f_ring_r',
                                            'q08cs_guide_b', 'q08cs_forks_t', 'q08cs_forks_t_mid', 'q08cs_module_hoist',
                                            'q08cs_module_hoist_shell']
    B.apply(bpy, B.STATES['glb'])
    bpy.context.view_layer.update()
    lo, hi = bounds([O[n] for n in shelf_names])
    air_lo = min(bounds([O[n]])[0].z for n in AIR if n not in ('q08cs_hook', 'q08cs_cable'))
    report['airship'] = {'lowest_z': round(air_lo, 3), 'shelf_top_z': round(hi.z, 3), 'clearance_m': round(air_lo - hi.z, 3),
                         'ok': air_lo - hi.z >= 7.49}
    report['airship']['lowest_after_rise_over_shelf_m'] = round(air_lo + 8.0 - hi.z, 3)
    # 3. lowering path: X range and gap to the column face, start and end
    lp = {}
    for name, t in (('start', 1.0), ('end', 6.5)):
        B.apply(bpy, B.state_at(t))
        bpy.context.view_layer.update()
        vs = [O[n].matrix_world @ v.co for n in ('q08cs_module_hoist', 'q08cs_module_hoist_shell') for v in O[n].data.vertices]
        a = aabb(vs)
        lp[name] = {'bottom_z': round(a[0].z, 3), 'x': [round(a[0].x, 3), round(a[1].x, 3)],
                    'back_y': round(a[1].y, 3), 'gap_to_column_face_m': round(-(B.FORK_TIP + .5) - a[1].y, 3)}
    report['lowering'] = lp
    # 4. trolleys along their whole run, ring open and closed
    run_hits = {}
    roof_like = {n: fixed[n] for n in fixed}
    for gx in [-15 + .25 * i for i in range(121)]:
        for ring in (0.0, 1.0):
            st = dict(B.STATES['glb'])
            st.update({'guide_f': gx, 'guide_b': gx, 'ring': ring})
            B.apply(bpy, st)
            bpy.context.view_layer.update()
            for n in ('q08cs_guide_f', 'q08cs_guide_f_ring_l', 'q08cs_guide_f_ring_r', 'q08cs_guide_b'):
                e = entry(O[n])
                for m, em in roof_like.items():
                    if touch(e[2], em[2]) and e[0].overlap(em[0]):
                        run_hits.setdefault(f'{n}/{m}', []).append(gx)
    trees = [O['q08cs_roof'].matrix_world @ v.co for v in O['q08cs_roof'].data.vertices]
    report['trolley_run'] = {'x': [-15, 15], 'clean': not run_hits, 'hits': {k: v[:3] for k, v in run_hits.items()},
                             'roof_garden_top_z': round(max(v.z for v in trees), 3)}
    report['trolley_run']['roof_garden_under_35_5'] = max(v.z for v in trees) <= 35.5
    # 5. forks: reach beyond the module at the catch, module side gaps once in
    B.apply(bpy, B.STATES['catch'])
    bpy.context.view_layer.update()
    fv = [O['q08cs_forks_t'].matrix_world @ v.co for v in O['q08cs_forks_t'].data.vertices]
    mv = [O[n].matrix_world @ v.co for n in ('q08cs_module_hoist', 'q08cs_module_hoist_shell') for v in O[n].data.vertices]
    tip, front = min(v.y for v in fv), min(v.y for v in mv)
    B.apply(bpy, B.STATES['glb'])
    bpy.context.view_layer.update()
    mv = [O[n].matrix_world @ v.co for n in ('q08cs_module_hoist', 'q08cs_module_hoist_shell') for v in O[n].data.vertices]
    cx = B.CELL_X[B.TARGET[2]]
    side = min(min(v.x for v in mv) - (cx - 4.5), (cx + 4.5) - max(v.x for v in mv))
    back = -1.9 - max(v.y for v in mv)
    report['forks'] = {'tip_y': round(tip, 3), 'module_front_y': round(front, 3), 'beyond_m': round(front - tip, 3),
                       'inserted_side_gap_to_columns_m': round(side, 3), 'inserted_gap_to_gangway_m': round(back, 3)}
    # 6. every kind into every cell
    report['cells'] = every_cell(fixed)
    # 7. bounds per state (shelf without the airship)
    bb = {}
    for s in B.STATES:
        B.apply(bpy, B.STATES[s])
        bpy.context.view_layer.update()
        lo, hi = bounds([O[n] for n in shelf_names])
        size = hi - lo
        bb[s] = {'size_xyz': tuple(round(v, 2) for v in size), 'min': tuple(round(v, 2) for v in lo),
                 'max': tuple(round(v, 2) for v in hi)}
    report['bounds'] = bb
    plan_ok = all(v['size_xyz'][0] <= 48 and v['size_xyz'][1] <= 40 and v['max'][2] <= 40 for v in bb.values())
    report['plan_within_48x40_height_within_40'] = plan_ok
    report['all_pass'] = (report['timeline']['clean'] and report['airship']['ok'] and report['trolley_run']['clean']
                          and report['trolley_run']['roof_garden_under_35_5'] and report['ring_vs_cable']['ok']
                          and report['cells']['all_clear'] and report['forks']['beyond_m'] >= .8 - 1e-3
                          and report['timeline']['ring_closed_hook_gap_m'] > 0 and report['timeline']['ring_closed_cable_gap_m'] > 0
                          and plan_ok)
    print('@@SWEEP@@', report)


def ring_cable_check():
    """Guide ring halves against the main cable and the hook block every 0.01 s (both move fast enough to pass each
    other between timeline steps): nearest ring vertex to the cable axis, wherever the cable or hook crosses the ring."""
    O = bpy.data.objects
    loc = {n: [v.co.copy() for v in O[n].data.vertices] for n in ('q08cs_guide_f_ring_l', 'q08cs_guide_f_ring_r')}
    zr = [v.z for vs in loc.values() for v in vs]
    zlo, zhi = min(zr), max(zr)
    gap_cable, gap_hook, worst = 1e9, 1e9, None
    for i in range(int(B.T_END * 100) + 1):
        t = i / 100
        st = B.state_at(t)
        d = B.GRING_SHUT + (B.GRING_OPEN - B.GRING_SHUT) * st['ring']
        c = Vector((st['guide_f'], -11.2 - B.GUIDE_ARM, B.TOP_Z + B.GUIDE_DZ))
        axis = Vector((B.AIR_C[0] + st['air'][0], B.AIR_C[1] + st['air'][1]))
        winch = B.AIR_C[2] + st['air'][2] + B.WINCH
        hook = st['hook']
        cz = c.z
        if hook > cz + zhi or winch < cz + zlo:
            continue
        dist = min((Vector((c.x + s * d + v.x, c.y + v.y)) - axis).length
                   for s, n in ((-1, 'q08cs_guide_f_ring_l'), (1, 'q08cs_guide_f_ring_r')) for v in loc[n])
        if hook - B.HOOK_H - .1 <= cz + zhi:                 # hook block (0.4 m square, 0.28 to its corners) at ring level
            if dist - .29 < gap_hook:
                gap_hook = dist - .29
        if dist - .04 < gap_cable:
            gap_cable, worst = dist - .04, t
    return {'step_s': .01, 'min_cable_gap_m': round(gap_cable, 3), 'at_s': worst,
            'min_hook_gap_m': round(gap_hook, 3) if gap_hook < 1e8 else None,
            'ok': gap_cable > 0 and gap_hook > 0}


def every_cell(fixed):
    """Each module kind (chassis + shell) lowered at the hoist line from 29.0 to 0.2 m over the sill, then slid into the
    cell 1 cm above its forks, against the frame, corridor, cores, arcade, roof, lock, the parked trolleys and forks and
    every static module except the cell's own."""
    O = bpy.data.objects
    B.apply(bpy, B.STATES['glb'])
    bpy.context.view_layer.update()
    extra = {n: entry(O[n]) for n in ('q08cs_guide_f', 'q08cs_guide_f_ring_l', 'q08cs_guide_f_ring_r', 'q08cs_guide_b',
                                      'q08cs_forks_t', 'q08cs_forks_t_mid')}
    allfix = dict(fixed)
    allfix.update(extra)
    chassis = O['q08cs_module_hoist'].data
    kinds = {}
    for key in B.SHELLS:
        kinds.setdefault(B.KIND[key], key)
    kinds['pod_garden'] = 'pod_garden'
    geo = {}
    for kind, key in kinds.items():
        me = bpy.data.meshes['q08cs_shell_' + key]
        vs = [v.co.copy() for v in chassis.vertices] + [v.co.copy() for v in me.vertices]
        n0 = len(chassis.vertices)
        fs = [tuple(p.vertices) for p in chassis.polygons] + [tuple(i + n0 for i in p.vertices) for p in me.polygons]
        lo, hi = aabb(vs)
        geo[kind] = (vs, fs, tuple(round(v, 3) for v in (hi - lo)), round(hi.z, 3))
    out, fails = {}, []
    for cell in B.cells():
        row, k, c = cell
        sy = -1 if row == 'f' else 1
        home = B.cell_origin(cell)
        own = {B.mname(cell), B.mname(cell) + '_shell'} | ({'q08cs_module_hoist', 'q08cs_module_hoist_shell'} if cell == B.TARGET else set())
        obst = {n: e for n, e in allfix.items() if n not in own}
        rot = Matrix.Rotation(0.0 if row == 'f' else math.pi, 4, 'Z')
        for kind, (vs, fs, _, _) in geo.items():
            path = []
            z = B.HOIST_Z0
            while z > home[2] + .2 + 1e-6:
                path.append((home[0], sy * B.HANG_Y, z))
                z -= .5
            n = int(B.FORK_TRAVEL / .25)
            for i in range(n + 1):
                d = B.FORK_TRAVEL * (1 - i / n)
                path.append((home[0], home[1] + sy * d, home[2] + (.2 if i == 0 else .01)))
            bad = []
            for pos in path:
                mw = Matrix.Translation(pos) @ rot
                wv = [mw @ v for v in vs]
                tree, box = bvh_of(wv, fs), aabb(wv)
                for nme, e in obst.items():
                    if touch(box, e[2]) and tree.overlap(e[0]):
                        bad.append((tuple(round(q, 2) for q in pos), nme))
                        break
                if len(bad) >= 2:
                    break
            if bad:
                fails.append((B.mname(cell), kind, bad[:2]))
        out[B.mname(cell)] = True
    return {'cells': len(out), 'kinds': sorted(geo), 'kind_sizes': {k: g[2] for k, g in geo.items()},
            'all_clear': not fails, 'fails': fails[:8], 'fail_count': len(fails)}


def check():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    O = bpy.data.objects
    obs = [o for o in O if o.type == 'MESH']
    air_names = set(AIR)
    shelf = [o for o in obs if o.name not in air_names]
    lo, hi = bounds(shelf)
    alo, ahi = bounds([o for o in obs if o.name in air_names])
    expanded, uniq = 0, {}
    for o in obs:
        o.data.calc_loop_triangles()
        expanded += len(o.data.loop_triangles)
        uniq[o.data.name] = len(o.data.loop_triangles)
    glow = {}
    for m in bpy.data.materials:
        if not m.node_tree:
            continue
        bsdf = next((nd for nd in m.node_tree.nodes if nd.type == 'BSDF_PRINCIPLED'), None)
        if bsdf and bsdf.inputs['Emission Strength'].default_value > 0 and any(bsdf.inputs['Emission Color'].default_value[:3]):
            c = bsdf.inputs['Emission Color'].default_value
            glow[m.name] = '#%02X%02X%02X' % tuple(round(255 * (x * 12.92 if x <= .0031308 else 1.055 * x ** (1 / 2.4) - .055))
                                                    for x in c[:3])
    loc = lambda n: tuple(round(v, 3) for v in O[n].matrix_world.translation) if n in O else None
    nodes = ['q08cs_airship', 'q08cs_fan_1', 'q08cs_fan_2', 'q08cs_fan_3', 'q08cs_fan_4', 'q08cs_cable', 'q08cs_hook',
             'q08cs_module_hoist', 'q08cs_module_hoist_shell', 'q08cs_guide_f', 'q08cs_guide_b', 'q08cs_guide_f_ring',
             'q08cs_guide_f_ring_l', 'q08cs_guide_f_ring_r', 'q08cs_forks_t', 'q08cs_forks_t_mid', 'q08cs_lock_t']
    mods = [o for o in obs if o.name.startswith('q08cs_module_') and not o.name.endswith('_shell')]
    shells = [o for o in obs if o.name.startswith('q08cs_module_') and o.name.endswith('_shell')]
    share = {}
    for o in shells:
        share.setdefault(o.data.name, []).append(o.name)
    print('@@CHECK@@', {
        'glb_bytes': os.path.getsize(GLB), 'mesh_objects': len(obs), 'unique_meshes': len(uniq),
        'materials': len(bpy.data.materials), 'tris_expanded': expanded, 'tris_in_file': sum(uniq.values()),
        'shelf_bounds': [tuple(round(v, 3) for v in lo), tuple(round(v, 3) for v in hi)],
        'shelf_size_xyz': tuple(round(v, 3) for v in hi - lo),
        'plan_within_48x40': (hi - lo).x <= 48 and (hi - lo).y <= 40, 'height_within_40': hi.z <= 40,
        'airship_bounds': [tuple(round(v, 3) for v in alo), tuple(round(v, 3) for v in ahi)],
        'glow_materials': glow, 'missing_nodes': [n for n in nodes if n not in O],
        'origins': {n: loc(n) for n in nodes},
        'parents': {n: (O[n].parent.name if O[n].parent else None) for n in nodes if n in O},
        'chassis_users': len({o.data.name for o in mods}), 'module_objects': len(mods),
        'shell_meshes_shared': {k: len(v) for k, v in share.items()},
        'roots': [o.name for o in O if o.parent is None],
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
    target = argv[argv.index('--target') + 1] if '--target' in argv else None
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    stage(clay='--clay' in argv)
    os.makedirs(out, exist_ok=True)
    done = {}
    for cam in cams:
        done[cam] = render(out, cam, cam, CAM_STATE[cam])
    if target and 'main' in done:
        print('@@COMPARE@@', pair(target, done['main'], os.path.join(out, 'compare.png')))
    if '--no-states' not in argv:
        paths = [render(out, 'state_' + s, 'states', s) for s in STATE_ORDER]
        print('@@STATES@@', panel(paths, os.path.join(out, 'states.png')))


if __name__ == '__main__':
    main()

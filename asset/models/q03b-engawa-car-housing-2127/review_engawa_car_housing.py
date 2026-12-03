"""Review renders, the moving-part checks (design section 5) and the GLB check for the Q03-B engawa car housing.

  Blender -b --factory-startup --python-exit-code 1 -P review_engawa_car_housing.py -- <out_dir> [--cams main,...]
          [--clay] [--target png] [--no-states]
      renders main, closeA (a car room at eye height on the engawa), closeB (the empty socket and the departing car from
      the engawa edge) and top in the GLB state (the target moment), the four states on the states camera
      (state_start, state_leave, state_moment, state_normal) and states.png; compare.png = target | main when --target
      is given. --cams joint (socket 3 close-up) and side (a car from the side, open and closed) are for checking.
      --clay renders every opaque surface in one grey (grey-model pass).
  Blender -b --factory-startup --python-exit-code 1 -P review_engawa_car_housing.py -- --sweep
      opens the .blend and measures section 5: both routes every 0.02 s (clearance of the moving car to the eave posts,
      the railing, the other cars with their open roofs and flaps, the building, chains; the turn out-swing of nose and
      tail), the plug-ring gap when parked, the open roof under the eave and between neighbours, the lowered flap on the
      engawa, the wheels on the engawa, a timeline clash test every 0.05 s (triangle overlap by BVH), and the bounds.
  Blender -b --factory-startup --python-exit-code 1 -P review_engawa_car_housing.py -- --check
      imports the GLB into an empty scene: bounds, tris in the file and expanded, materials and glow colours, runtime
      nodes and origins, shared car meshes.

Staging: a plain world colour and the sun only; no ground plane, road, sky or sea (owner 2026-11-30).
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_engawa_car_housing as B  # noqa: E402

BLEND = os.path.join(HERE, B.NAME + '.blend')
GLB = os.path.join(HERE, B.NAME + '.glb')
CAMERAS = {   # Blender coordinates: (location, look-at, lens mm; 0 = orthographic)
    'main': ((9.0, -29.0, 2.6), (-1.0, 0.0, 6.0), 23),
    'closeA': ((1.6, -8.2, 1.75), (-.2, -1.0, 2.15), 21),     # on the engawa at eye height, the socket-3 room
    'closeB': ((6.2, -10.6, 3.4), (13.6, -1.0, 1.8), 24),     # engawa front edge: empty socket 5, the car leaving
    'states': ((26.0, -60.0, 24.0), (4.0, -3.0, 4.5), 28),
    'top': ((0, 3, 120), (0, 3, 0), 0),
    'joint': ((-2.6, -9.6, 2.8), (.3, -1.5, 1.9), 26),
    'side': ((23.0, -3.2, 1.9), (14.4, -4.2, 1.7), 30),
}
ORTHO = {'top': 58}
RES = {k: (1448, 1086) for k in CAMERAS}
RES['top'] = (1400, 1050)
CAM_STATE = {'main': 'moment', 'closeA': 'moment', 'closeB': 'moment', 'top': 'moment', 'joint': 'moment',
             'side': 'moment'}
STATE_ORDER = ('start', 'leave', 'moment', 'normal')
LOOK = 'Punchy'


def _world(sc):
    world = bpy.data.worlds.new('q03b_review_world')
    sc.world = world
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (.62, .68, .74, 1)
    bg.inputs['Strength'].default_value = .6


def _glare(sc):
    try:
        ng = bpy.data.node_groups.get('q03b_review_comp') or bpy.data.node_groups.new('q03b_review_comp', 'CompositorNodeTree')
        ng.nodes.clear()
        if not ng.interface.items_tree:
            ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
        rl, go = ng.nodes.new('CompositorNodeRLayers'), ng.nodes.new('NodeGroupOutput')
        gl = ng.nodes.new('CompositorNodeGlare')
        gl.inputs['Type'].default_value = 'Bloom'
        gl.inputs['Highlights Threshold'].default_value = 3.0
        gl.inputs['Strength'].default_value = .5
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
    sun.data.energy = 4.2
    sun.data.angle = math.radians(4)
    sun.rotation_euler = Vector((.5, .75, -.6)).to_track_quat('-Z', 'Y').to_euler()     # from the front left, high
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('review_cam', bpy.data.cameras.new('review_cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    if clay:
        for m in bpy.data.materials:
            bsdf = m.node_tree and next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if bsdf and m.name.startswith('q03b_') and bsdf.inputs['Alpha'].default_value >= 1:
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


def _load(p):
    import numpy as np
    im = bpy.data.images.load(p)
    w, h = im.size
    a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    bpy.data.images.remove(im)
    return a


def _save(arr, out):
    h, w = arr.shape[:2]
    img = bpy.data.images.new('q03b_sheet', w, h, alpha=True)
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


def render(out, name, cam, state):
    sc = bpy.context.scene
    use_cam(cam)
    B.apply(bpy, B.STATES[state])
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
        if o.type != 'MESH' or o.hide_render:
            continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo, hi = Vector(map(min, lo, w)), Vector(map(max, hi, w))
    return lo, hi


CARS = ('car_in', 'car_2', 'car_3', 'car_4', 'car_out')
PARTS = ('', '_roof', '_flap', '_room')
STATIC = ['q03b_ground', 'q03b_eave', 'q03b_house', 'q03b_engawa', 'q03b_green'] + \
    [f'q03b_socket_{i}' for i in range(1, 6)] + [f'q03b_socket_light_{i}' for i in range(1, 6)]


def car_objs(name):
    return ['q03b_' + name + s for s in PARTS]


def split_static():
    """The static groups split into named obstacle sets for the route report: eave posts, railing, chains, deck, wall,
    sockets. Built from the static meshes' faces by position (world)."""
    O = bpy.data.objects
    sets = {}

    def add(key, ob, keep):
        vs = [ob.matrix_world @ v.co for v in ob.data.vertices]
        fs = [tuple(p.vertices) for p in ob.data.polygons if keep(sum((vs[i] for i in p.vertices), Vector()) / len(p.vertices), p)]
        if not fs:
            return
        used = sorted({i for f in fs for i in f})
        rm = {i: k for k, i in enumerate(used)}
        sub = [vs[i] for i in used]
        sets.setdefault(key, ([], []))
        base = len(sets[key][0])
        sets[key][0].extend(sub)
        sets[key][1].extend(tuple(base + rm[i] for i in f) for f in fs)

    eave = O['q03b_eave']
    add('eave_posts', eave, lambda c, p: abs(c.y - B.POST_Y) < .3 and c.z < B.WALL1_Z1 - .01)
    add('eave_chains', eave, lambda c, p: c.y < B.EAVE_Y0 - .05 and c.z < B.WALL1_Z1 - .1)
    add('eave', eave, lambda c, p: c.z >= B.WALL1_Z1 - .01)
    eng = O['q03b_engawa']
    add('railing', eng, lambda c, p: c.z > B.DECK_Z + .002 and c.y < B.HY0 - .2 and
        (abs(c.y - B.RAIL_Y) < .1 or abs(abs(c.x) - (B.DECK_X - .15)) < .1))
    add('deck', eng, lambda c, p: not (c.z > B.DECK_Z + .002 and (abs(c.y - B.RAIL_Y) < .1 or abs(abs(c.x) - (B.DECK_X - .15)) < .1)))
    for n in ('q03b_ground', 'q03b_house', 'q03b_green'):
        add('building', O[n], lambda c, p: True)
    out = {}
    for k, (vs, fs) in sets.items():
        out[k] = (bvh_of(vs, fs), vs, aabb(vs))
    return out


def car_geom(name):
    """Vertices / faces of the whole car (body, roof, flap, room) in world space as posed."""
    O = bpy.data.objects
    vs, fs = [], []
    for n in car_objs(name):
        ob = O[n]
        v, f = world_mesh(ob)
        base = len(vs)
        vs += v
        fs += [tuple(base + i for i in q) for q in f]
    return vs, fs


def clearance(a, b, cap=1.5):
    """Smallest distance between two (bvh, verts, aabb) entries, capped: vertices of each against the other's BVH."""
    if not touch(a[2], b[2], cap):
        return cap
    best = cap
    for (ta, va, ba), (tb, vb, bb) in ((a, b), (b, a)):
        lo, hi = ba[0] - Vector((cap,) * 3), ba[1] + Vector((cap,) * 3)
        for v in vb:
            if lo.x <= v.x <= hi.x and lo.y <= v.y <= hi.y and lo.z <= v.z <= hi.z:
                hit = ta.find_nearest(v, best)
                if hit[0] is not None and hit[3] < best:
                    best = hit[3]
    return best


def route_check(name, t0, t1, step, obstacles, socket_skip):
    """Moving car `name` from t0 to t1: the smallest clearance to each obstacle set; also the turn out-swing."""
    O = bpy.data.objects
    res = {k: (9.9, None) for k in obstacles}
    hits = {}
    t = t0
    while t <= t1 + 1e-9:
        st = B.state_at(t)
        B.apply(bpy, st)
        bpy.context.view_layer.update()
        vs, fs = car_geom(name)
        lift = Matrix.Translation((0, 0, .003))
        vs = [lift @ v for v in vs]
        me = (bvh_of(vs, fs), vs, aabb(vs))
        for k, ob in obstacles.items():
            if k in socket_skip(t):
                continue
            d = clearance(me, ob)
            if d < res[k][0]:
                res[k] = (d, round(t, 2))
            if touch(me[2], ob[2]) and me[0].overlap(ob[0]):
                hits.setdefault(k, []).append(round(t, 2))
        t += step
    return {k: {'min_m': round(v[0], 3), 'at_s': v[1]} for k, v in res.items()}, {k: (v[0], v[-1], len(v)) for k, v in hits.items()}


def outswing(route, c, r, s0, s1, front_first):
    """Car outline (a 6.0 x 2.7 box at the waist, the egg's widest plan) along a turn: largest radius from the turn
    centre reached by the nose and by the tail, minus the reference radius."""
    best = {'nose': 0.0, 'tail': 0.0}
    n = 200
    for i in range(n + 1):
        s = s0 + (s1 - s0) * i / n
        (x, y), yaw = route.pose(s)
        f = (math.sin(yaw), -math.cos(yaw))
        l = (-f[1], f[0])
        for end, d in (('nose', B.Y_NOSE), ('tail', B.Y_PLUG)):
            for side in (-1, 1):
                px = x - d * f[0] + side * 1.35 * l[0]
                py = y - d * f[1] + side * 1.35 * l[1]
                best[end] = max(best[end], math.dist((px, py), c) - r)
    return {k: round(v, 3) for k, v in best.items()}


def sweep():
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    O = bpy.data.objects
    report = {}
    B.STATES.update(B.make_states())
    # 0. fixed numbers
    report['angles'] = {'roof_open_deg': B.ROOF_OPEN, 'flap_open_deg': B.FLAP_OPEN}
    # 1. routes
    obst = split_static()
    B.apply(bpy, B.STATES['glb'])
    bpy.context.view_layer.update()
    for n in ('car_2', 'car_3', 'car_4'):
        obst[n] = entry_many(car_objs(n))
    for i in range(1, 6):
        obst[f'socket_{i}'] = entry_many([f'q03b_socket_{i}', f'q03b_socket_light_{i}'])
    o_out = dict(obst)
    o_out['car_in'] = None
    o_in = dict(obst)
    # the other moving car: parked in its GLB pose while this one moves (they never meet: car_in is parked by 7.0 s,
    # car_out leaves the engawa at about 6.3 s)
    B.apply(bpy, B.normal_state())
    bpy.context.view_layer.update()
    o_out['car_in'] = entry_many(car_objs('car_in'))
    o_out = {k: v for k, v in o_out.items() if v is not None}
    st0 = B.STATES['start']
    B.apply(bpy, st0)
    bpy.context.view_layer.update()
    o_in['car_out_parked'] = entry_many(car_objs('car_out'))
    skip_out = lambda t: {'socket_5'} if t < 5.0 else set()
    skip_in = lambda t: {'socket_1'} if t > 6.6 else set()
    out_res, out_hits = route_check('car_out', 4.5, 10.0, .02, o_out, skip_out)
    in_res, in_hits = route_check('car_in', 2.0, 7.0, .02, o_in, skip_in)
    report['route_out'] = {'clearance': out_res, 'overlaps': out_hits,
                           'outswing_m': outswing(B.OUT_ROUTE, (B.SOCK_X[4] + 5.0, -7.5), 5.0, B.OUT_S1,
                                                  B.OUT_S1 + 5.0 * math.pi / 2, True)}
    report['route_in'] = {'clearance': in_res, 'overlaps': in_hits,
                          'outswing_m': outswing(B.IN_ROUTE, (B.SOCK_X[0] + 5.0, -9.0), 5.0, B.IN_S1,
                                                 B.IN_S1 + 5.0 * math.pi / 2, False)}
    keys = ('eave_posts', 'railing', 'car_2', 'car_3', 'car_4', 'car_in', 'car_out_parked', 'eave_chains', 'eave')
    route_min = min(v['min_m'] for r in (out_res, in_res) for k, v in r.items() if k in keys)
    report['route_min_clearance_m'] = round(route_min, 3)     # 0.3 rule: posts, railing, cars, eave, chains
    # the wall and the other sockets once the car is clear of its own socket (1 m out)
    bo = route_check('car_out', 5.0, 10.0, .02, {k: obst[k] for k in ('building', 'socket_4')}, lambda t: set())[0]
    bi = route_check('car_in', 2.0, 6.55, .02, {k: obst[k] for k in ('building', 'socket_2')}, lambda t: set())[0]
    report['route_building_away_from_socket'] = {'out_from_5.0s': bo, 'in_until_6.55s': bi}
    # 2. plug in the socket (car_in parked)
    B.apply(bpy, B.STATES['glb'])
    bpy.context.view_layer.update()
    plug = [v for v in world_mesh(O['q03b_car_in'])[0] if v.y > B.PARK_Y + B.Y_TAIL + .01]
    sock = entry_many(['q03b_socket_1', 'q03b_socket_light_1'])
    gap = min(sock[0].find_nearest(v)[3] for v in plug)
    ax = Vector((B.SOCK_X[0], B.SOCK_Z))
    radial = [(Vector((v.x, v.z)) - ax).length for v in plug if v.y > B.RING_Y0 + .01]
    report['plug'] = {'insert_m': round(max(v.y for v in plug) - B.HY0, 3), 'min_gap_m': round(gap, 3),
                      'radial_gap_m': round(B.RING_IN - max(radial), 3)}
    # 3. open roofs under the eave and between neighbours (normal state: sockets 1-4 open)
    B.apply(bpy, B.normal_state())
    bpy.context.view_layer.update()
    roofs = {}
    for n in ('car_in', 'car_2', 'car_3', 'car_4'):
        vs = world_mesh(O[f'q03b_{n}_roof'])[0]
        roofs[n] = max(v.z for v in vs)
    eave_low = B.WALL1_Z1
    nb = {}
    for a, b in (('car_in', 'car_2'), ('car_2', 'car_3'), ('car_3', 'car_4')):
        nb[f'{a}/{b}'] = round(clearance(entry(O[f'q03b_{a}_roof']), entry(O[f'q03b_{b}_roof']), 6.0), 3)
    report['roof'] = {'open_deg': B.ROOF_OPEN, 'top_z': round(max(roofs.values()), 3),
                      'eave_gap_m': round(eave_low - max(roofs.values()), 3), 'neighbour_roof_gap_m': nb}
    # 4. lowered flaps on the engawa
    fl = {}
    for n in ('car_in', 'car_2', 'car_3', 'car_4'):
        vs = world_mesh(O[f'q03b_{n}_flap'])[0]
        fl[n] = round(min(v.z for v in vs) - B.DECK_Z, 4)
    tip = world_mesh(O['q03b_car_3_flap'])[0]
    report['flap'] = {'open_deg': B.FLAP_OPEN, 'gap_to_engawa_m': fl,
                      'reach_m': round((B.PARK_Y + B.Y_H) - min(v.y for v in tip), 3)}
    # 5. wheels on the engawa (GLB state: all five cars on the deck)
    B.apply(bpy, B.STATES['glb'])
    bpy.context.view_layer.update()
    wh = {}
    for n in CARS:
        vs = world_mesh(O['q03b_' + n])[0]
        wh[n] = round(min(v.z for v in vs) - B.DECK_Z, 4)
    report['wheels_on_engawa_m'] = wh
    # 5b. car interiors inside the hull
    report['interior_inside_hull'] = interior_inside()
    # 6. timeline clash test
    report['timeline'] = timeline()
    # 7. bounds
    bb = {}
    for s in ('glb', 'normal'):
        B.apply(bpy, B.STATES[s])
        bpy.context.view_layer.update()
        lo, hi = bounds([o for o in O if o.type == 'MESH'])
        bb[s] = {'size_xyz': tuple(round(v, 2) for v in hi - lo), 'min': tuple(round(v, 2) for v in lo),
                 'max': tuple(round(v, 2) for v in hi)}
    report['bounds'] = bb
    inside = all(v['min'][0] >= -B.ROAD_X and v['max'][0] <= B.ROAD_X and v['min'][1] >= B.ROAD_Y0 and
                 v['max'][1] <= B.ROAD_Y1 for v in bb.values())
    report['inside_ring'] = inside
    green = [O['q03b_green'].matrix_world @ v.co for v in O['q03b_green'].data.vertices]
    report['roof_planting_top_z'] = round(max(v.z for v in green), 3)
    report['all_pass'] = (route_min >= .3 - 1e-6 and not out_hits and not in_hits and report['roof']['eave_gap_m'] >= .5 - 1e-6
                          and all(0 <= v <= .02 for v in fl.values()) and all(abs(v) < .002 for v in wh.values())
                          and report['timeline']['clean'] and inside and report['roof_planting_top_z'] <= 16.5
                          and abs(report['plug']['radial_gap_m'] - .15) < .01
                          and all(v['side_m'] <= 0 and v['below_m'] <= 0 for v in report['interior_inside_hull'].values()))
    print('@@SWEEP@@', report)


def entry_many(names):
    O = bpy.data.objects
    vs, fs = [], []
    for n in names:
        v, f = world_mesh(O[n])
        base = len(vs)
        vs += v
        fs += [tuple(base + i for i in q) for q in f]
    return bvh_of(vs, fs), vs, aabb(vs)


SHELL_MATS = {'car_body', 'car_skirt', 'car_glass', 'car_lining', 'cool', 'car_steel', 'tyre'}


def interior_inside():
    """Car body and room meshes (car-local, shell closed): how far any non-shell vertex (floor, shelves, books, wheel
    wells, room furniture) stands outside the outer hull, sideways or below. Both must be 0."""
    out = {}
    names = ['q03b_car_body'] + sorted(m.name for m in bpy.data.meshes if m.name.endswith('_room'))
    for name in names:
        me = bpy.data.meshes[name]
        side = below = 0.0
        for p in me.polygons:
            if me.materials[p.material_index].name[len('q03b_'):] in SHELL_MATS:
                continue
            for i in p.vertices:
                v = me.vertices[i].co
                if not (B.Y_NOSE + .05 < v.y < B.Y_TAIL - .05) or v.z < .3:
                    continue
                zb = B.lt(B.BOT, v.y)
                if v.z < zb + .002:
                    below = max(below, zb - v.z)
                    continue
                side = max(side, abs(v.x) - B.pt(v.y, B.a_of_z(v.y, v.z, 0.0), 0.0)[0])
        out[name] = {'side_m': round(side, 4), 'below_m': round(below, 4)}
    return out


MOVING = [n for c in ('car_in', 'car_out') for n in car_objs(c)]
SAME = [{'q03b_car_in_room', 'q03b_car_in'}, {'q03b_car_out_room', 'q03b_car_out'}]


def timeline():
    """Every 0.05 s from 0 to T_END: each moving part against every other part (static groups, sockets, parked cars,
    the other moving car, its own body / roof / flap / room), triangle overlap, cars lifted 3 mm off the deck."""
    O = bpy.data.objects
    B.apply(bpy, B.STATES['glb'])
    bpy.context.view_layer.update()
    fixed = {n: entry(O[n]) for n in STATIC}
    for c in ('car_2', 'car_3', 'car_4'):
        for n in car_objs(c):
            fixed[n] = entry(O[n])
    hits = {}
    steps = [round(.05 * i, 2) for i in range(int(B.T_END / .05) + 1)]
    for t in steps:
        st = B.state_at(t)
        B.apply(bpy, st)
        bpy.context.view_layer.update()
        cache = {n: entry(O[n], .003) for n in MOVING}
        for i, a in enumerate(MOVING):
            for b in MOVING[i + 1:] + list(fixed):
                if {a, b} in SAME:
                    continue
                ea = cache[a]
                eb = cache[b] if b in cache else fixed[b]
                if not touch(ea[2], eb[2]):
                    continue
                if ea[0].overlap(eb[0]):
                    hits.setdefault(f'{a}/{b}', []).append(t)
    return {'steps': len(steps), 'seconds': [0, B.T_END], 'clean': not hits,
            'hits': {k: [v[0], v[-1], len(v)] for k, v in hits.items()}}


def check():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    O = bpy.data.objects
    obs = [o for o in O if o.type == 'MESH']
    lo, hi = bounds(obs)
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
    nodes = ['q03b_car_out', 'q03b_car_out_roof', 'q03b_car_out_flap', 'q03b_car_in', 'q03b_car_in_roof',
             'q03b_car_in_flap'] + [f'q03b_socket_light_{i}' for i in range(1, 6)]
    rot = lambda n: tuple(round(math.degrees(v), 2) for v in O[n].matrix_world.to_euler()) if n in O else None
    cars = [o for o in obs if o.name in ['q03b_' + c for c in CARS]]
    print('@@CHECK@@', {
        'glb_bytes': os.path.getsize(GLB), 'mesh_objects': len(obs), 'unique_meshes': len(uniq),
        'materials': len(bpy.data.materials), 'tris_expanded': expanded, 'tris_in_file': sum(uniq.values()),
        'bounds': [tuple(round(v, 3) for v in lo), tuple(round(v, 3) for v in hi)],
        'size_xyz': tuple(round(v, 3) for v in hi - lo),
        'inside_ring': lo.x >= -B.ROAD_X and hi.x <= B.ROAD_X and lo.y >= B.ROAD_Y0 and hi.y <= B.ROAD_Y1,
        'glow_materials': glow, 'missing_nodes': [n for n in nodes if n not in O],
        'origins': {n: loc(n) for n in nodes}, 'rotations_deg': {n: rot(n) for n in nodes[:6]},
        'parents': {n: (O[n].parent.name if O[n].parent else None) for n in nodes if n in O},
        'car_body_meshes': sorted({o.data.name for o in cars}), 'car_nodes': len(cars),
        'roof_meshes': sorted({O['q03b_' + c + '_roof'].data.name for c in CARS if 'q03b_' + c + '_roof' in O}),
        'flap_meshes': sorted({O['q03b_' + c + '_flap'].data.name for c in CARS if 'q03b_' + c + '_flap' in O}),
        'socket_meshes': sorted({O[f'q03b_socket_{i}'].data.name for i in range(1, 6) if f'q03b_socket_{i}' in O}),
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
    B.STATES.update(B.make_states())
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

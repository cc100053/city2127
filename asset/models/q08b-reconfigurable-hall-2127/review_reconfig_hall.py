"""Review renders, the moving-part checks (design section 5) and the GLB check for the Q08-B reconfigurable hall.

  Blender -b --factory-startup --python-exit-code 1 -P review_reconfig_hall.py -- <out_dir> [--cams main,...] [--clay]
      renders main / closeA / closeB at the target moment and top in today's plan; the four states on the main camera
      (state_yesterday, state_half, state_moment, state_today) and states.png; compare.png = target | main when the
      target is given with --target <png>. --clay renders every surface in one grey (grey-model pass).
  Blender -b --factory-startup --python-exit-code 1 -P review_reconfig_hall.py -- --sweep
      opens the .blend and measures section 5: the timeline every 0.25 s from 0 to 11 s (every moving part against every
      other part, triangle overlap by BVH; skirt feet below the floor top; front aisle), the wall slides yesterday ->
      today every 0.25 m (walls against rows, walls, furniture, shell, rails; trolleys on their rail), rail and trolley
      clearance to the ribs, moving parts against shell and roof in the four states, clear widths, plan and height.
  Blender -b --factory-startup --python-exit-code 1 -P review_reconfig_hall.py -- --check
      imports the GLB into an empty scene: bounds, plan, tris, materials and glow colours, runtime nodes and origins.

Staging: a plain world colour and the sun only; no ground plane, sky or sea (owner 2026-11-30).
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_reconfig_hall as B  # noqa: E402

BLEND = os.path.join(HERE, B.NAME + '.blend')
GLB = os.path.join(HERE, B.NAME + '.glb')
CAMERAS = {   # Blender coordinates: (location, look-at, lens mm; 0 = orthographic)
    'main': ((-11.0, -45.0, 29.0), (-1.0, 2.5, .5), 34),
    'closeA': ((-2.4, -3.4, 5.6), (-15.0, 1.5, .8), 18),      # over the market cross passage, looking west at the stand
    'closeB': ((8.6, -.6, 7.4), (14.4, 4.8, 2.4), 20),        # over the east corridor, looking east at n3 sliding
    'top': ((0, 0, 120), (0, 0, 0), 0),
}
RES = {'main': (1448, 1086), 'closeA': (1448, 1086), 'closeB': (1448, 1086), 'top': (1400, 1050)}
STATE_ORDER = ('yesterday', 'half', 'moment', 'today')


def _world(sc):
    world = bpy.data.worlds.new('q08b_review_world')
    sc.world = world
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (.62, .68, .74, 1)
    bg.inputs['Strength'].default_value = .6


def _glare(sc):
    try:
        ng = bpy.data.node_groups.get('q08b_review_comp') or bpy.data.node_groups.new('q08b_review_comp', 'CompositorNodeTree')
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
    sc.view_settings.look = next((k for k in looks if 'Medium High' in k), 'None')
    _world(sc)
    _glare(sc)
    sun = bpy.data.objects.new('review_sun', bpy.data.lights.new('review_sun', 'SUN'))
    sun.data.energy = 3.6
    sun.data.angle = math.radians(4)
    sun.rotation_euler = Vector((-.45, .5, -.75)).to_track_quat('-Z', 'Y').to_euler()      # from the south-east, as the target
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('review_cam', bpy.data.cameras.new('review_cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    if clay:                                    # grey model: one grey for every opaque surface, glass kept clear
        for m in bpy.data.materials:
            bsdf = m.node_tree and next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if bsdf and m.name.startswith('q08b_') and bsdf.inputs['Alpha'].default_value >= 1:
                bsdf.inputs['Base Color'].default_value = (.62, .62, .6, 1)
                bsdf.inputs['Emission Strength'].default_value = 0
                bsdf.inputs['Metallic'].default_value = 0
                bsdf.inputs['Roughness'].default_value = .7
    use_cam('main')
    B.apply(bpy, B.STATES['moment'])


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
        cam.data.type, cam.data.ortho_scale = 'ORTHO', 52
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
    img = bpy.data.images.new('q08b_sheet', w, h, alpha=True)
    img.pixels[:] = arr.ravel()
    img.filepath_raw = out
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)
    return out


def _fit(a, h, w):
    """Nearest-neighbour resize to h x w (sheets only)."""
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
        r, c = 1 - i // 2, i % 2                                   # Blender pixel rows run bottom-up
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

def world_bvh(ob):
    from mathutils.bvhtree import BVHTree
    mw = ob.matrix_world
    verts = [mw @ v.co for v in ob.data.vertices]
    return BVHTree.FromPolygons(verts, [tuple(p.vertices) for p in ob.data.polygons]), verts


def aabb(verts):
    lo = Vector((min(v.x for v in verts), min(v.y for v in verts), min(v.z for v in verts)))
    hi = Vector((max(v.x for v in verts), max(v.y for v in verts), max(v.z for v in verts)))
    return lo, hi


def touch(a, b, pad=.01):
    return all(a[0][i] - pad <= b[1][i] and b[0][i] - pad <= a[1][i] for i in range(3))


def bounds(obs):
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in obs:
        if o.type != 'MESH':
            continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo, hi = Vector(map(min, lo, w)), Vector(map(max, hi, w))
    return lo, hi


def moving_names():
    names = ['q08b_stage']
    for i in range(B.ROWS):
        for k in range(5):
            names.append(B.pname(i, k))
            if B.has_rail(i, k):
                names.append(B.pname(i, k) + '_rail')
            if k in (1, 3):
                names.append(B.pname(i, k) + '_step')
    return names


WALLS = [f'q08b_wall_{s}{j}' for s in 'ns' for j in range(1, 5)]
STATICS = list(B.STATIC)


def clashes(names, against, cache):
    """Triangle overlaps between names and against (dicts name -> (bvh, verts, aabb)); returns {pair: count}."""
    hits = {}
    for a in names:
        ba = cache[a]
        for b in against:
            if b == a or (b in names and b < a):
                continue
            bb = cache[b]
            if not touch(ba[2], bb[2]):
                continue
            n = len(ba[0].overlap(bb[0]))
            if n:
                hits[f'{a}/{b}'] = n
    return hits


def build_cache(names):
    out = {}
    for n in names:
        bvh, verts = world_bvh(bpy.data.objects[n])
        out[n] = (bvh, verts, aabb(verts))
    return out


def sweep():
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    O = bpy.data.objects
    mov = moving_names()
    static_cache = build_cache(STATICS)
    report = {}

    # 1. Timeline 0 .. 11 s every 0.25 s: panels, rails, steps and stage.
    hits_t, foot_max, front_aisle_min, rows = {}, -1e9, 1e9, []
    for j in range(45):
        t = .25 * j
        B.apply(bpy, B.state_at(t))
        cache = dict(static_cache)
        cache.update(build_cache(mov + WALLS))
        h = clashes(mov, mov + STATICS + WALLS, cache)
        if h:
            hits_t[t] = h
        for n in ['q08b_stage'] + [B.pname(i, k) for i in range(B.ROWS) for k in range(5)]:
            foot_max = max(foot_max, cache[n][2][0].z)
        st_r = max(math.hypot(v.x - B.SC[0], v.y - B.SC[1]) for v in cache['q08b_stage'][1])
        r0 = min(math.hypot(v.x - B.SC[0], v.y - B.SC[1]) for k in range(5) for v in cache[B.pname(0, k)][1])
        front_aisle_min = min(front_aisle_min, r0 - st_r)
    report['timeline'] = {'steps': 45, 'seconds': [0, 11], 'clean': not hits_t, 'hits': hits_t,
                          'skirt_foot_max_z': round(foot_max, 3), 'floor_top': B.FLOOR,
                          'feet_below_floor': foot_max < B.FLOOR, 'front_aisle_min_m': round(front_aisle_min, 3)}

    # Panel gaps (today): nearest distance between neighbouring panels.
    B.apply(bpy, B.STATES['today'])
    cache = build_cache([B.pname(i, k) for i in range(B.ROWS) for k in range(5)])
    gaps = []
    for i in range(B.ROWS):
        for k in range(5):
            a = B.pname(i, k)
            for b in ([B.pname(i, k + 1)] if k < 4 else []) + ([B.pname(i + 1, k)] if i < B.ROWS - 1 else []):
                bv = cache[b][0]
                d = min((bv.find_nearest(v)[3] for v in cache[a][1]), default=1e9)
                gaps.append(d)
    report['panel_gaps_m'] = {'min': round(min(gaps), 4), 'max': round(max(gaps), 4), 'pairs': len(gaps)}

    # 2. Walls: yesterday -> today every 0.25 m (s2 12.0 -> 9.6, n3 15.0 -> 13.4).
    B.apply(bpy, B.STATES['today'])
    wall_hits, trolley_ok, positions = {}, True, []
    rails = O['q08b_rails']
    rv = [rails.matrix_world @ v.co for v in rails.data.vertices]
    rail_x = {}
    for sy in (-1, 1):
        xs = [v.x for v in rv if abs(v.y - sy * B.RAIL_Y[1]) < .11 and B.RZ0 - .001 <= v.z <= B.RZ0 + B.TF + .001]
        rail_x[sy] = (min(xs), max(xs))
    for name, x0, x1 in (('q08b_wall_s2', 12.0, 9.6), ('q08b_wall_n3', 15.0, 13.4)):
        n = int(round(abs(x1 - x0) / .25))
        for j in range(n + 1):
            x = x0 + (x1 - x0) * j / n
            O[name].location.x = x
            bpy.context.view_layer.update()
            cache = dict(static_cache)
            cache.update(build_cache(WALLS))
            h = clashes([name], [w for w in WALLS if w != name] + ['q08b_room_rows', 'q08b_furniture', 'q08b_shell',
                                                                  'q08b_rails', 'q08b_roof', 'q08b_floor'], cache)
            if h:
                wall_hits[f'{name}@{x:.2f}'] = h
            positions.append((name, round(x, 2)))
        O[name].location.x = x1
    for w in WALLS:                                                               # every wall, both plans
        sy = 1 if '_n' in w else -1
        for xs in (B.YESTERDAY_X['n' if sy > 0 else 's'], B.TODAY_X, (14.2,)):
            for x in xs:
                O[w].location.x = x
                bpy.context.view_layer.update()
                tv = [O[w].matrix_world @ v.co for v in O[w].data.vertices if (O[w].matrix_world @ v.co).z > 4.79]
                lo, hi = min(v.x for v in tv), max(v.x for v in tv)
                trolley_ok &= rail_x[sy][0] <= lo and hi <= rail_x[sy][1]
    B.apply(bpy, B.STATES['today'])
    report['walls'] = {'steps_m': .25, 'positions': len(positions), 'clean': not wall_hits, 'hits': wall_hits,
                       'trolleys_on_rail': trolley_ok, 'rail_x_n': [round(v, 2) for v in rail_x[1]],
                       'rail_x_s': [round(v, 2) for v in rail_x[-1]]}

    # 3. Rails and trolleys to the ribs: rays straight up from points every 0.1 m along each rail's top (centre and
    # flange edges) and from every trolley vertex in three plans (the hangers belong to the rails group, not the ribs).
    roof_bvh = static_cache['q08b_roof'][0]
    clear = 1e9
    tops = []
    for y in B.RAIL_Y:
        x0, x1 = B.rail_span(y)
        for sy in (-1, 1):
            for j in range(int((x1 - x0) / .1) + 1):
                for dy in (-.09, 0, .09):
                    tops.append(Vector((x0 + .1 * j, sy * y + dy, B.RZ1)))
    for st in ('yesterday', 'moment', 'today'):
        B.apply(bpy, B.STATES[st])
        for w in WALLS:
            tops += [O[w].matrix_world @ v.co for v in O[w].data.vertices if (O[w].matrix_world @ v.co).z > 4.79]
    for v in tops:
        hit = roof_bvh.ray_cast(v + Vector((0, 0, .001)), Vector((0, 0, 1)))
        if hit[0] is not None:
            clear = min(clear, hit[3] + .001)
    report['rib_clearance_m'] = {'min': round(clear, 3), 'ok': clear >= .1, 'points': len(tops)}

    # 4. Moving parts against shell and roof in the four states.
    sr = {}
    for st in B.STATES:
        B.apply(bpy, B.STATES[st])
        cache = dict(static_cache)
        cache.update(build_cache(mov + WALLS))
        h = clashes(mov + WALLS, ['q08b_shell', 'q08b_roof', 'q08b_roof_glass', 'q08b_gallery', 'q08b_doors'], cache)
        if h:
            sr[st] = h
    report['shell_roof'] = {'clean': not sr, 'hits': sr}

    # 5. Clear widths (today).
    B.apply(bpy, B.STATES['today'])
    rr = [O['q08b_room_rows'].matrix_world @ v.co for v in O['q08b_room_rows'].data.vertices]
    corridor = min(v.y for v in rr if 0 < v.y < 2) - max(v.y for v in rr if -2 < v.y < 0)
    aisles = []
    for i in range(B.ROWS):
        for k in (1, 3):
            phi = B.AISLE_PHI * (1 if k == 3 else -1)
            nrm = (-math.sin(phi), math.cos(phi))
            ob = O[B.pname(i, k)]
            d = [(ob.matrix_world @ v.co - Vector((B.SC[0], B.SC[1], 0))).to_2d().dot(Vector(nrm)) for v in ob.data.vertices]
            aisles.append(max(d) - min(d))
    from mathutils.bvhtree import BVHTree
    sd = [O[n] for n in ('q08b_shell', 'q08b_doors')]
    verts, polys = [], []
    for o in sd:
        base = len(verts)
        verts += [o.matrix_world @ v.co for v in o.data.vertices]
        polys += [tuple(base + i for i in p.vertices) for p in o.data.polygons]
    door_bvh = BVHTree.FromPolygons(verts, polys)

    def span(y, z=1.5):
        d = [door_bvh.ray_cast(Vector((0, y, z)), Vector((sx, 0, 0)))[3] for sx in (1, -1)]
        return sum(d) if None not in d else None
    entry = [min(span(sy * y) for y in (15.3, 16.0, 16.7)) for sy in (-1, 1)]       # passage between its side walls
    dv = [O['q08b_doors'].matrix_world @ v.co for v in O['q08b_doors'].data.vertices]
    doors = [2 * min(abs(v.x) for v in dv if sy * v.y > 0 and v.z < 3.1) for sy in (-1, 1)]  # between the parked leaves
    report['clear_widths_m'] = {'corridor': round(corridor, 3), 'radial_aisles_min': round(min(aisles), 3),
                                'front_aisle_min': report['timeline']['front_aisle_min_m'],
                                'entrances': [round(e, 3) for e in entry], 'door_openings': [round(d, 3) for d in doors],
                                'ok': corridor >= 2.8 and min(aisles) >= 1.2 - 1e-3
                                and report['timeline']['front_aisle_min_m'] >= 1.2 - 1e-3 and min(entry) >= 6.0 - 1e-3}

    # 6. Plan and height in every state.
    root = O[B.ROOT]
    meshes = [o for o in root.children_recursive if o.type == 'MESH']
    bb = {}
    for st in B.STATES:
        B.apply(bpy, B.STATES[st])
        lo, hi = bounds(meshes)
        bb[st] = {'size_xyz': tuple(round(v, 2) for v in hi - lo), 'min': tuple(round(v, 2) for v in lo),
                  'max': tuple(round(v, 2) for v in hi)}
    plan_ok = all(v['size_xyz'][0] <= 48 and v['size_xyz'][1] <= 40 and v['max'][2] <= 40 for v in bb.values())
    report['bounds'] = bb
    report['plan_within_48x40_height_within_40'] = plan_ok
    B.apply(bpy, B.STATES['today'])
    report['all_pass'] = (report['timeline']['clean'] and report['timeline']['feet_below_floor']
                          and report['walls']['clean'] and report['walls']['trolleys_on_rail']
                          and report['rib_clearance_m']['ok'] and report['shell_roof']['clean']
                          and report['clear_widths_m']['ok'] and plan_ok)
    print('@@SWEEP@@', report)


def check():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    obs = [o for o in bpy.data.objects if o.type == 'MESH']
    lo, hi = bounds(obs)
    tris = 0
    for o in obs:
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
    nodes = moving_names() + WALLS
    O = bpy.data.objects
    loc = lambda n: tuple(round(v, 3) for v in O[n].matrix_world.translation) if n in O else None
    glow = {}
    for m in bpy.data.materials:
        if not m.node_tree:
            continue
        bsdf = next((nd for nd in m.node_tree.nodes if nd.type == 'BSDF_PRINCIPLED'), None)
        if bsdf and bsdf.inputs['Emission Strength'].default_value > 0 and any(bsdf.inputs['Emission Color'].default_value[:3]):
            c = bsdf.inputs['Emission Color'].default_value
            glow[m.name] = '#%02X%02X%02X' % tuple(round(255 * (x * 12.92 if x <= .0031308 else 1.055 * x ** (1 / 2.4) - .055))
                                                    for x in c[:3])
    size = hi - lo
    panels = [B.pname(i, k) for i in range(B.ROWS) for k in range(5)]
    rails = [n for n in nodes if n.endswith('_rail')]
    steps = [n for n in nodes if n.endswith('_step')]
    print('@@CHECK@@', {
        'glb_bytes': os.path.getsize(GLB), 'meshes': len(obs), 'materials': len(bpy.data.materials), 'tris': tris,
        'bounds_blender': [tuple(round(v, 3) for v in lo), tuple(round(v, 3) for v in hi)],
        'size_xyz': tuple(round(v, 3) for v in size), 'plan_within_48x40': size.x <= 48 and size.y <= 40,
        'height_within_40': hi.z <= 40, 'glow_materials': glow,
        'roof_glass_material': [m.name for m in O['q08b_roof_glass'].data.materials] if 'q08b_roof_glass' in O else None,
        'runtime_nodes_present': all(n in O for n in nodes), 'missing': [n for n in nodes if n not in O],
        'counts': {'panels': sum(n in O for n in panels), 'rails': sum(n in O for n in rails),
                   'steps': sum(n in O for n in steps), 'walls': sum(n in O for n in WALLS)},
        'stage_origin': loc('q08b_stage'),
        'panel_origin_z': sorted({loc(n)[2] for n in panels if n in O}),
        'panel_origins_sample': {n: loc(n) for n in (B.pname(0, 0), B.pname(7, 2), B.pname(3, 1))},
        'rail_local': sorted({tuple(round(v, 3) for v in O[n].location) for n in rails if n in O}),
        'rail_parents_ok': all(O[n].parent and O[n].parent.name == n[:-5] for n in rails if n in O),
        'step_parents_ok': all(O[n].parent and O[n].parent.name == n[:-5] for n in steps if n in O),
        'wall_origins': {n: loc(n) for n in WALLS},
        'roots': [o.name for o in O if o.parent is None],
        'static_nodes': [n for n in B.STATIC if n in O],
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
        done[cam] = render(out, cam, cam, 'today' if cam == 'top' else 'moment')
    if target and 'main' in done:
        print('@@COMPARE@@', pair(target, done['main'], os.path.join(out, 'compare.png')))
    if '--no-states' not in argv:
        paths = [render(out, 'state_' + s, 'main', s) for s in STATE_ORDER]
        print('@@STATES@@', panel(paths, os.path.join(out, 'states.png')))


if __name__ == '__main__':
    main()

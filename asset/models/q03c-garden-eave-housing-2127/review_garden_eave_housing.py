"""Review renders, the section 5 measurements and the GLB check for the Q03-C garden eave housing (design v1.1).

  Blender -b --factory-startup --python-exit-code 1 -P review_garden_eave_housing.py -- <out_dir> [--cams main,...]
          [--clay] [--massing] [--blend path] [--target png] [--no-states]
      renders main (the target's view: from the street, high, the three blocks behind the front garden, the eave
      running away to the +X end), closeA (under the eave at eye height along the bays: bay 6 lit, the car sliding in),
      closeB (3F terrace height: staggered slab edges, planters, glass and curtains, the front garden between the wings,
      the eave beyond), closeC (back garden at eye height: back terraces, the kitchen's sliding doors and deck, the
      passage's back end), back (the whole back from +Y, high), passage (from the front garden at eye height through
      the passage) and top in the target moment, the three states on the states cameras (state_*, states.png);
      compare.png = target | main when --target is given. --cams front (the design's "from -Y, a little +X") and joint
      (bay 6 close-up) are for checking. --clay renders every opaque q03c surface in one grey; --massing opens
      massing.blend (grey-model pass); --blend renders another .blend (e.g. the v1.0 model) with the same cameras.
  Blender -b --factory-startup --python-exit-code 1 -P review_garden_eave_housing.py -- --check
      imports the GLB into an empty scene and measures: bounds, the site rule (X +-30.9, Y -9.4 ... +31.0; only the
      eave's street overhang, above 3.2 m, may pass Y -9.4) and the ring road's rounded front corners, the clearance to
      the neighbouring tower's corner (+36, +28), the passage's clear width and height, tris, file size, materials and
      glow colours, the 20 light nodes, nothing that is not building; then imports car_pod from car-family-2127.glb
      (unchanged) at (3.0, -10.4) and in the sliding-in pose and measures the roof-to-eave gap and the clearance to the
      posts and the kerb.

The car_pod is the city's street pod (asset/models/car-family-2127/car-family-2127.glb); it is only ever imported here,
never written into the Q03-C GLB. Staging: a plain world colour and the sun only; no ground plane, road or garden.
"""
import math
import os
import re
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_garden_eave_housing as B  # noqa: E402

BLEND = os.path.join(HERE, B.NAME + '.blend')
MASSING_BLEND = os.path.join(HERE, 'massing.blend')
GLB = os.path.join(HERE, B.NAME + '.glb')
CAR_GLB = os.path.join(os.path.dirname(HERE), 'car-family-2127', 'car-family-2127.glb')
CAMERAS = {   # Blender coordinates: (location, look-at, lens mm; 0 = orthographic)
    'main': ((-34.0, -40.0, 28.0), (5.0, 8.0, 8.0), 25),
    'front': ((16.0, -70.0, 34.0), (-1.0, 8.0, 9.0), 28),
    'closeA': ((-3.5, -7.0, 1.6), (6.0, -9.5, 2.3), 20),      # under the eave at eye height, along the bays
    'closeB': ((13.0, 3.0, 9.3), (-8.0, 7.0, 6.0), 24),       # 3F terrace height in front of the +X wing
    'closeC': ((7.0, 41.0, 1.6), (-1.0, 27.0, 4.6), 22),      # back garden at eye height
    'back': ((-32.0, 80.0, 36.0), (0.0, 18.0, 9.0), 28),      # the whole back from +Y, high
    'passage': ((0.6, 2.0, 1.6), (0.0, 27.0, 2.1), 26),       # front garden at eye height, through the passage
    'states': ((-15.0, -31.0, 9.5), (4.0, -7.0, 2.6), 32),     # state sheet, row 1: the whole eave, one bay lit
    'statesClose': ((0.8, -4.0, 1.7), (4.5, -10.5, 1.9), 20),   # state sheet, row 2: under the eave, garden side
    'top': ((0, 9.6, 120), (0, 9.6, 0), 0),
    'joint': ((11.0, -13.5, 2.8), (3.0, -8.0, 2.0), 26),
}
ORTHO = {'top': 66}
RES = {k: (1448, 1086) for k in CAMERAS}
RES['top'] = (1400, 1050)
CAM_STATE = {k: 'moment' for k in CAMERAS}
CAM_STATE['joint'] = 'stopped'
STATE_ORDER = ('normal', 'moment', 'stopped')
SUN = (-.45, .8, -.65)                     # light travelling from the front right, high
SUN_BY_CAM = {'back': (-.45, -.8, -.65), 'closeC': (-.45, -.8, -.65)}   # back views: from the back right
LOOK = 'Punchy'


def _world(sc):
    world = bpy.data.worlds.new('q03c_review_world')
    sc.world = world
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (.62, .68, .74, 1)
    bg.inputs['Strength'].default_value = .6


def _glare(sc):
    try:
        ng = bpy.data.node_groups.get('q03c_review_comp') or bpy.data.node_groups.new('q03c_review_comp', 'CompositorNodeTree')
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
    sun.rotation_euler = Vector(SUN).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('review_cam', bpy.data.cameras.new('review_cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    if clay:
        for m in bpy.data.materials:
            bsdf = m.node_tree and next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if bsdf and m.name.startswith('q03c_') and bsdf.inputs['Alpha'].default_value >= 1 and '_on' not in m.name:
                bsdf.inputs['Base Color'].default_value = (.62, .62, .6, 1)
                bsdf.inputs['Emission Strength'].default_value = 0
                bsdf.inputs['Metallic'].default_value = 0
                bsdf.inputs['Roughness'].default_value = .7


def import_car():
    """car_pod from the city's car family GLB (unchanged): keep the pod and its meshes, drop the human-driven car and
    the root, prefix everything review_ so restaging removes it."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=CAR_GLB)
    new = [o for o in bpy.data.objects if o not in before]
    pod = next(o for o in new if o.name.split('.')[0] == 'car_pod')
    keep = {pod, *pod.children_recursive}
    for o in new:
        if o not in keep:
            bpy.data.objects.remove(o, do_unlink=True)
    mw = pod.matrix_world.copy()
    pod.parent = None
    pod.matrix_world = mw
    for o in keep:
        o.name = 'review_' + o.name.split('.')[0]
    for name in ('car_shadow', 'car_pool'):          # ground decals: the runtime blends them; Blender draws discs
        m = bpy.data.materials.get(name)
        if m:
            next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Alpha'].default_value = 0
            m.surface_render_method = 'BLENDED'
    return pod


def place_car(pod, pose):
    hidden = pose is None
    for o in [pod, *pod.children_recursive]:
        o.hide_render = hidden
        o.hide_viewport = hidden
    if not hidden:
        x, y, yaw = pose
        pod.location = (x, y, B.CAR_Z)
        pod.rotation_mode = 'XYZ'
        pod.rotation_euler = (0, 0, math.radians(yaw))
    bpy.context.view_layer.update()


def set_state(name, pod=None):
    st = B.STATES[name]
    B.apply(bpy, st)
    if pod is not None:
        place_car(pod, st.get('car'))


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
    sun = bpy.data.objects.get('review_sun')
    if sun is not None:
        sun.rotation_euler = Vector(SUN_BY_CAM.get(name, SUN)).to_track_quat('-Z', 'Y').to_euler()


def _load(p):
    import numpy as np
    im = bpy.data.images.load(p)
    w, h = im.size
    a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    bpy.data.images.remove(im)
    return a


def _save(arr, out):
    h, w = arr.shape[:2]
    img = bpy.data.images.new('q03c_sheet', w, h, alpha=True)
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


def stack(paths, out):
    import numpy as np
    ims = [_load(p) for p in paths]
    w = ims[0].shape[1]
    pad = 8
    parts = []
    for i, a in enumerate(ims):
        if i:
            parts.append(np.ones((pad, w, 4), dtype=np.float32))
        parts.append(_fit(a, round(a.shape[0] * w / a.shape[1]), w))
    return _save(np.concatenate(parts[::-1]), out)      # Blender images are stored bottom row first


def row(paths, out):
    import numpy as np
    ims = [_load(p) for p in paths]
    h, w = ims[0].shape[:2]
    pad = 8
    sheet = np.ones((h, len(ims) * w + (len(ims) - 1) * pad, 4), dtype=np.float32)
    for i, a in enumerate(ims):
        sheet[:, i * (w + pad):i * (w + pad) + w] = _fit(a, h, w)
    return _save(sheet, out)


def render(out, name, cam, state, pod):
    sc = bpy.context.scene
    use_cam(cam)
    set_state(state, pod)
    sc.render.filepath = os.path.join(out, name + '.png')
    bpy.ops.render.render(write_still=True)
    return sc.render.filepath


# ---------------------------------------------------------------- measurements

def world_verts(ob):
    mw = ob.matrix_world
    return [mw @ v.co for v in ob.data.vertices]


def bvh(obs, skip_mats=()):
    from mathutils.bvhtree import BVHTree
    vs, fs = [], []
    for ob in obs:
        mw = ob.matrix_world
        me = ob.data
        base = len(vs)
        vs += [mw @ v.co for v in me.vertices]
        for p in me.polygons:
            if me.materials and me.materials[p.material_index] and me.materials[p.material_index].name.split('.')[0] in skip_mats:
                continue
            fs.append(tuple(base + i for i in p.vertices))
    return BVHTree.FromPolygons(vs, fs), vs, fs


def car_metrics(pod, building):
    """Roof-to-eave gap (rays straight up from every car vertex), horizontal clearance to the eave posts below the eave,
    nearest distance to the platform and kerb, triangle overlap with any part of the building."""
    decals = ('car_shadow', 'car_pool')
    car_obs = [o for o in pod.children_recursive if o.type == 'MESH']
    tree_c, cvs, cfs = bvh(car_obs, decals)
    used = sorted({i for f in cfs for i in f})
    pts = [cvs[i] for i in used]
    tree_b, _, _ = bvh(building)
    up = min((h[3] for h in (tree_b.ray_cast(p, Vector((0, 0, 1))) for p in pts) if h[0] is not None), default=None)
    top = max(p.z for p in pts)
    plat = [o for o in building if o.name == 'q03c_platform']
    tree_p, _, _ = bvh(plat)
    kerb = min(tree_p.find_nearest(p)[3] for p in pts)
    posts = min(math.hypot(p.x - x, p.y - B.POST_Y) - B.POST_R - .035 for p in pts for x in B.POST_X)
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), top))
    return {'car_top_z': round(top, 3), 'roof_to_eave_gap_m': round(up, 3) if up is not None else None,
            'post_clearance_m': round(posts, 3), 'platform_kerb_clearance_m': round(kerb, 3),
            'overlaps_building': bool(tree_c.overlap(tree_b)),
            'car_bounds': [tuple(round(v, 3) for v in lo), tuple(round(v, 3) for v in hi)]}


def passage_metrics(building):
    """The 1F passage through the centre block: rays across and up from points along its axis (clear width, clear
    height), rays along it (through from the front garden to the back garden), and whether any building triangle
    enters the clear box X -2.97 ... 2.97, Y 15 ... 27, Z 0.16 ... 3.65."""
    from mathutils.bvhtree import BVHTree
    tree, _, _ = bvh(building)
    widths, heights = [], []
    for y in (16.0, 18.5, 21.0, 23.5, 26.0):
        for z in (.5, 1.5, 2.5, 3.4):
            l = tree.ray_cast(Vector((0, y, z)), Vector((-1, 0, 0)))
            r = tree.ray_cast(Vector((0, y, z)), Vector((1, 0, 0)))
            if l[0] is not None and r[0] is not None:
                widths.append(l[3] + r[3])
        u = tree.ray_cast(Vector((0, y, .3)), Vector((0, 0, 1)))
        if u[0] is not None:
            heights.append(u[0].z - B.LEVELS[0])
    through = []
    for x in (-2.0, 0.0, 2.0):
        for z in (1.0, 2.5):
            h = tree.ray_cast(Vector((x, 12.0, z)), Vector((0, 1, 0)), 20.0)
            through.append(h[0] is None)
    x0, x1 = B.PASSAGE[0] + .03, B.PASSAGE[1] - .03
    vs = [(x, y, z) for z in (B.LEVELS[0] + .01, 3.65) for x, y in ((x0, 15.0), (x1, 15.0), (x1, 27.0), (x0, 27.0))]
    box = BVHTree.FromPolygons(vs, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    lo, hi = Vector((x0, 15.0, B.LEVELS[0] + .01)), Vector((x1, 27.0, 3.65))
    inside = sorted({o.name for o in building for v in world_verts(o)
                     if all(lo[i] < v[i] < hi[i] for i in range(3))})
    return {'verts_in_clear_box_by_object': inside,'clear_width_m': round(min(widths), 3) if widths else None,
            'clear_height_m': round(min(heights), 3) if heights else None,
            'open_front_to_back': all(through), 'clear_box_empty': not box.overlap(tree)}


def hexcol(c):
    return '#%02X%02X%02X' % tuple(round(255 * (x * 12.92 if x <= .0031308 else 1.055 * x ** (1 / 2.4) - .055)) for x in c[:3])


def check():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    O = bpy.data.objects
    obs = [o for o in O if o.type == 'MESH']
    allv = [v for o in obs for v in world_verts(o)]
    lo = Vector((min(v.x for v in allv), min(v.y for v in allv), min(v.z for v in allv)))
    hi = Vector((max(v.x for v in allv), max(v.y for v in allv), max(v.z for v in allv)))
    tris, uniq = 0, set()
    for o in obs:
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
        uniq.add(o.data.name)
    glow = {}
    for m in bpy.data.materials:
        bsdf = m.node_tree and next((nd for nd in m.node_tree.nodes if nd.type == 'BSDF_PRINCIPLED'), None)
        if bsdf and bsdf.inputs['Emission Strength'].default_value > 0 and any(bsdf.inputs['Emission Color'].default_value[:3]):
            glow[m.name] = hexcol(bsdf.inputs['Emission Color'].default_value)
    # ring road: rectangle rule (only the eave's street overhang, above 3.2 m, may pass Y -9.4) and the rounded corners
    over = [v for v in allv if v.y < B.ROAD_Y0 - 1e-4]
    rect_bad = [v for v in allv if abs(v.x) > B.ROAD_X + 1e-4 or v.y > B.ROAD_Y1 + 1e-4 or v.y < B.EAVE_Y0 - 1e-4
                or (v.y < B.ROAD_Y0 - 1e-4 and v.z < 3.2 - 1e-4)]
    region = B.inner_region()
    low = [v for v in allv if v.z < 2.2]
    corner_bad = [v for v in low if not B.inside_region((v.x, v.y), region, 1e-3)]
    # light nodes
    names = [f'q03c_bay_{k}_{i:02d}' for k in ('light', 'spot') for i in range(1, B.SEGS + 1)]
    nodes = {}
    for n in names:
        o = O.get(n)
        if o is None:
            continue
        nodes[n] = {'origin': tuple(round(v, 3) for v in o.matrix_world.translation), 'mesh': o.data.name,
                    'tris': len(o.data.loop_triangles), 'material': [m.name for m in o.data.materials],
                    'parent': o.parent.name if o.parent else None}
    words = ('car', 'pod', 'person', 'people', 'figure', 'human', 'lawn', 'road', 'ring', 'ground', 'path')
    not_building = [o.name for o in O if o.name != B.ROOT
                    and set(re.split(r'[^a-z0-9]+', o.name.lower())) & set(words)]
    not_building += [m.name for m in bpy.data.materials if set(re.split(r'[^a-z0-9]+', m.name.lower())) & set(words)]
    ground_level = {o.name: round(min(v.z for v in world_verts(o)), 3) for o in obs}
    nx, ny = B.NEIGHBOUR
    neighbour = min(math.hypot(v.x - nx, v.y - ny) for v in allv)
    passage = passage_metrics(obs)
    report = {
        'glb_bytes': os.path.getsize(GLB), 'mesh_objects': len(obs), 'unique_meshes': len(uniq),
        'materials': len(bpy.data.materials), 'tris': tris,
        'bounds': [tuple(round(v, 3) for v in lo), tuple(round(v, 3) for v in hi)],
        'size_xyz': tuple(round(v, 3) for v in hi - lo),
        'ring_rectangle_violations': len(rect_bad),
        'over_ring_edge': {'verts': len(over), 'min_z': round(min(v.z for v in over), 3) if over else None,
                           'min_y': round(min(v.y for v in over), 3) if over else None},
        'below_2_2m_on_ring_corners': len(corner_bad),
        'neighbour_corner_clearance_m': round(neighbour, 3),
        'passage': passage,
        'glow_materials': glow,
        'light_nodes_present': sum(n in nodes for n in names), 'light_nodes_missing': [n for n in names if n not in nodes],
        'light_nodes_unique_meshes': len({v['mesh'] for v in nodes.values()}),
        'lit': sorted(n for n, v in nodes.items() if any(m.endswith('_on') for m in v['material'])),
        'nodes': nodes,
        'not_building_names': not_building,
        'lowest_z_by_object': ground_level,
        'roots': [o.name for o in O if o.parent is None],
        'root_origin': tuple(round(v, 3) for v in O[B.ROOT].matrix_world.translation) if B.ROOT in O else None,
    }
    building = [o for o in obs]
    pod = import_car()
    for pose in ('stopped', 'moment'):
        place_car(pod, B.STATES[pose]['car'])
        report['car_' + pose] = dict(car_metrics(pod, building), pose=B.STATES[pose]['car'])
    st = report['car_stopped']
    report['limits'] = {'tris<=200000': tris <= 200000, 'materials<=35': report['materials'] <= 35,
                        'glow only #BFE0FF/#EEF6FF': set(glow.values()) <= {'#BFE0FF', '#EEF6FF'},
                        'glow only bay 6': report['lit'] == ['q03c_bay_light_06', 'q03c_bay_spot_06'],
                        '20 light nodes, own meshes': report['light_nodes_present'] == 20 and report['light_nodes_unique_meshes'] == 20,
                        'inside site (rectangle rule)': not rect_bad,
                        'neighbour corner >= 6 m': neighbour >= B.NEIGHBOUR_CLEAR,
                        'passage 6 m wide, >= 3.5 m clear, through': passage['clear_box_empty']
                        and passage['clear_width_m'] >= 5.95 and passage['clear_height_m'] >= 3.5,
                        'roof gap >= 1.0': st['roof_to_eave_gap_m'] is not None and st['roof_to_eave_gap_m'] >= 1.0,
                        'car clear of posts and kerb': st['post_clearance_m'] > 0 and st['platform_kerb_clearance_m'] > 0
                        and not st['overlaps_building'],
                        'no car / people / garden': not not_building}
    print('@@CHECK@@', report)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if '--check' in argv:
        check()
        return
    for a in argv:                                   # --camset name:x,y,z,tx,ty,tz,lens (iteration only)
        if a.startswith('camset='):
            name, v = a[7:].split(':')
            v = [float(t) for t in v.split(',')]
            CAMERAS[name] = (tuple(v[:3]), tuple(v[3:6]), v[6])
            RES.setdefault(name, (1448, 1086))
            CAM_STATE.setdefault(name, 'moment')
    out = argv[0] if argv else os.path.join(HERE, 'review')
    cams = (argv[argv.index('--cams') + 1].split(',') if '--cams' in argv
            else ['main', 'closeA', 'closeB', 'closeC', 'back', 'passage', 'top'])
    target = argv[argv.index('--target') + 1] if '--target' in argv else None
    massing = '--massing' in argv
    blend = argv[argv.index('--blend') + 1] if '--blend' in argv else (MASSING_BLEND if massing else BLEND)
    bpy.ops.wm.open_mainfile(filepath=blend)
    stage(clay='--clay' in argv or massing)
    pod = import_car()
    os.makedirs(out, exist_ok=True)
    done = {}
    for cam in cams:
        done[cam] = render(out, cam, cam, CAM_STATE[cam], pod)
    if target and 'main' in done:
        print('@@COMPARE@@', pair(target, done['main'], os.path.join(out, 'compare.png')))
    if '--no-states' not in argv:
        rows = []
        for cam in ('states', 'statesClose'):
            paths = [render(out, f'{cam}_{s}', cam, s, pod) for s in STATE_ORDER]
            rows.append(row(paths, os.path.join(out, f'{cam}_row.png')))
        print('@@STATES@@', stack(rows, os.path.join(out, 'states.png')))


def pair(left, right, out):
    return row([left, right], out)


if __name__ == '__main__':
    main()

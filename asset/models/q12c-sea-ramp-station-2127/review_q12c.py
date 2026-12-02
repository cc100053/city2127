# Q12-C review: puts the city's train-2127 (3 cars, v1.1) on the station path, renders the states and measures clearance.
# Run inside Blender after build_q12c.py:
#   ns = {'__name__': 'review', '__file__': p}; exec(compile(open(p).read(), p, 'exec'), ns); ns['run']()
# The train is review-only (collection Q12C_review_train); the station GLB never contains it (design section 4).
import bpy, math, os
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '')
TRAIN_GLB = os.path.join(HERE, '..', 'train-2127', 'train-2127.glb')   # the city's train (owner R3, unmodified)
OUT = os.path.join(os.environ.get('CITY2127_EVIDENCE_ROOT', os.path.expanduser('~/city2127-evidence')), 'q12-stations', 'q12c', '')
os.makedirs(OUT, exist_ok=True)
REVIEW = 'Q12C_review_train'
STATION = 'Q12C_sea_ramp_station'
CARS = ('train_lead', 'train_mid', 'train_tail')     # car k = 0, 1, 2
B = {'__name__': 'lib', '__file__': HERE + 'build_q12c.py'}
exec(compile(open(HERE + 'build_q12c.py').read(), HERE + 'build_q12c.py', 'exec'), B)   # profile functions only

# ---------------------------------------------------------------- arrival timing (design section 5, recomputed for 3 cars)
V, DEC, ACC = 10.0, 2.0, 1.2
S0 = B['s_at_y'](43.4)                    # lead-car centre when the blade breaks the water (t = 0), 73.6
T_FLAT = (S0 - B['S_FLAT']) / V           # lead enters the level and starts braking, 4.86
T_STOP = T_FLAT + V / DEC                 # 9.86
# a car is clear of the water when its seaward belly corner (centre + 4.4 along the path, 1.02 above the beam) is above it
S_CLEAR = B['s_at_y'](B['Y_OPEN'] + 1.02 * math.cos(math.radians(25)) / math.tan(math.radians(25))) - 4.4

def s_lead(t):
    if t <= T_FLAT:
        return S0 - V * t
    if t <= T_STOP:
        u = t - T_FLAT
        return B['S_FLAT'] - V * u + 0.5 * DEC * u * u
    return 0.0

def t_at(s_target, k=0):
    """Arrival time when car k's centre reaches path distance s_target."""
    lo, hi = -5.0, T_STOP
    for _ in range(60):
        mid = (lo + hi) / 2
        if s_lead(mid) + 10 * k > s_target:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2

T_LEAD_OUT, T_TAIL_OUT = t_at(S_CLEAR, 0), t_at(S_CLEAR, 2)   # 1.5, 3.5

def car_matrix(s):
    y, z, a = B['pose_at'](s)
    return Matrix.Translation((B['X_TC'], y, z)) @ Matrix.Rotation(-a, 4, 'X')   # front -Y, nose up on the climb

# ---------------------------------------------------------------- train import and placement
def import_train():
    coll = bpy.data.collections.get(REVIEW)
    if coll and all(bpy.data.objects.get(n) for n in CARS):
        return coll
    coll = coll or bpy.data.collections.new(REVIEW)
    if coll.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(coll)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=TRAIN_GLB)
    for o in set(bpy.data.objects) - before:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        coll.objects.link(o)
    return coll

def place(t):
    s = s_lead(t)
    root = bpy.data.objects.get('ROOT_TRAIN_2127')
    if root:
        root.location, root.rotation_euler, root.scale = (0, 0, 0), (0, 0, 0), (1, 1, 1)
        root.rotation_mode = 'XYZ'
    poses = []
    for k, name in enumerate(CARS):
        e = bpy.data.objects[name]
        sk = s + 10 * k
        M = car_matrix(sk)
        e.matrix_world = M
        hidden = sk > B['s_at_y'](B['K1Y'])                       # inside the tunnel
        for o in [e] + list(e.children_recursive):
            o.hide_render = o.hide_viewport = hidden
        poses.append((sk, M))
    bpy.context.view_layer.update()
    return poses

def station_state(t):
    """Foam, gate light and platform doors as the runtime would show them at arrival time t."""
    foam = bpy.data.objects['q12c_foam']
    foam.hide_render = foam.hide_viewport = not (-0.1 <= t <= T_TAIL_OUT + 1.0)   # fades out over 1 s
    s_gate = B['s_at_y'](0.0)
    lit = t_at(s_gate, 0) <= t <= t_at(s_gate, 2) + 0.5
    m = bpy.data.materials['q12c_gate_light_mat']
    next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = 2.5 if lit else 0.0
    open_ = min(max(t - (T_STOP + 1.0), 0.0), 1.0)                # doors open 1 s after the stop, over 1 s
    bpy.data.objects['q12c_psd_leaves_a'].location = (0, -0.8 * open_, 0)
    bpy.data.objects['q12c_psd_leaves_b'].location = (0, 0.8 * open_, 0)

def drips(poses):
    """Preview stand-ins for the runtime InstancedMesh: 8 streams a side under each car between the water and the gate."""
    coll = bpy.data.collections[REVIEW]
    for o in [o for o in coll.objects if o.name.startswith('REVIEW_drip')]:
        bpy.data.objects.remove(o, do_unlink=True)
    tmpl = bpy.data.objects['q12c_drip_stream']
    n = 0
    for sk, M in poses:
        c = M.translation
        if not (0.0 < c.y < B['Y_OPEN'] + 2.0) or sk > B['s_at_y'](B['K1Y']):
            continue
        fade = min(1.0, c.y / 6.0)                                  # streams thin out toward the gate
        for side in (-1, 1):
            for u in np.linspace(-3.6, 3.6, 8):
                top = M @ Vector((side * 1.2, u, 1.02))
                if top.z < B['Z_WATER'] + 0.3:
                    continue
                bottom = B['Z_WATER'] if top.y > B['Y_CH'] else B['path_z'](top.y) + 0.02
                L = (top.z - bottom) * (0.55 + 0.45 * fade)
                if L < 0.3:
                    continue
                o = bpy.data.objects.new(f'REVIEW_drip_{n:03d}', tmpl.data)
                coll.objects.link(o)
                o.location = top
                o.rotation_euler = (0, 0, math.pi / 2)              # face the -X side (the quad is upright in XZ)
                o.scale = (1.0, 1.0, L)
                n += 1
    return n

# ---------------------------------------------------------------- renders
def render(cam, path, sea=True):
    sc = bpy.context.scene
    s = bpy.data.objects['REVIEW_sea']
    s.hide_render = s.hide_viewport = not sea
    sc.camera = bpy.data.objects[cam]
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)

def montage(paths, out, cols=2):
    imgs = [bpy.data.images.load(p, check_existing=False) for p in paths]
    w, h = imgs[0].size
    rows = math.ceil(len(imgs) / cols)
    canvas = np.ones((rows * h, cols * w, 4), dtype=np.float32)
    for i, im in enumerate(imgs):
        px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
        r, c = divmod(i, cols)
        canvas[(rows - 1 - r) * h:(rows - r) * h, c * w:(c + 1) * w] = px     # Blender images start bottom-left
    o = bpy.data.images.new('REVIEW_montage', cols * w, rows * h, alpha=True)
    o.pixels = canvas.ravel()
    o.filepath_raw = out
    o.file_format = 'PNG'
    o.save()
    for im in imgs + [o]:
        bpy.data.images.remove(im)

STATES = [(0.0, 'blade breaks the water'), (2.3, 'reference pose'), (6.0, 'lead braking on the level, tail on the crest'),
          (round(T_STOP + 2.0, 2), 'stopped, platform doors open')]

def render_states(tag='r2'):
    paths = []
    for t, _ in STATES:
        poses = place(t)
        station_state(t)
        drips(poses)
        p = f'{OUT}{tag}_state_t{t:05.2f}.png'
        render('CAM_main', p, sea=True)
        paths.append(p)
    montage(paths, f'{OUT}{tag}_states.png')
    # hero shots in the reference pose, then the platform with the doors open
    poses = place(2.3); station_state(2.3); drips(poses)
    render('CAM_main', f'{OUT}{tag}_main_review_sea.png', sea=True)
    render('CAM_main', f'{OUT}{tag}_main.png', sea=False)
    render('CAM_closeA', f'{OUT}{tag}_closeA.png', sea=True)
    poses = place(STATES[-1][0]); station_state(STATES[-1][0]); drips(poses)
    render('CAM_closeB', f'{OUT}{tag}_closeB.png', sea=False)
    return paths

# ---------------------------------------------------------------- clearance along the path (design section 6 step 10)
# the field membrane in the tunnel portal is what the train passes through (design section 1), so it is not an obstacle
EXCLUDE = {'q12c_water_channel', 'q12c_foam', 'q12c_drip_stream', 'q12c_membrane', 'q12c_lawn', 'q12c_leaf', 'q12c_trunk', 'q12c_soil'}

def static_tree():
    """Station faces the train can touch: everything except the running surface under it (deck tops, beam, grates,
    stator band and slits) and whatever lies wholly below the beam top in the track band."""
    verts, polys, tags = [], [], []
    for o in bpy.data.collections[STATION].objects:
        if o.type != 'MESH' or o.name in EXCLUDE:
            continue
        mw = o.matrix_world
        base = len(verts)
        vw = [mw @ v.co for v in o.data.vertices]
        verts.extend(vw)
        for p in o.data.polygons:
            pts = [vw[i] for i in p.vertices]
            # running surface: every face in the track band that lies wholly at or below beam top + 0.03
            # (deck tops and ends, beam plate, stator band, light slits, grates, and all below them)
            if all(-15.6 <= q.x <= -6.9 for q in pts) and all(q.z <= B['path_z'](q.y) + 0.03 for q in pts):
                continue
            polys.append([base + i for i in p.vertices])
            tags.append(o.name)
    return BVHTree.FromPolygons(verts, polys), tags

def car_geometry():
    """Per car: local vertices and faces of the shell plus the joint ring (light fields and the cabin excluded)."""
    out = []
    for name in CARS:
        e = bpy.data.objects[name]
        inv = e.matrix_world.inverted()
        V, F = [], []
        for o in e.children_recursive:
            if o.type != 'MESH':
                continue
            ml = inv @ o.matrix_world
            mats = [m.name if m else '' for m in o.data.materials]
            keep = [p for p in o.data.polygons if o.name.endswith('_shell') or mats[p.material_index].startswith('train_ring')]
            used = sorted({i for p in keep for i in p.vertices})
            remap = {}
            for i in used:
                remap[i] = len(V)
                V.append(ml @ o.data.vertices[i].co)
            F.extend([[remap[i] for i in p.vertices] for p in keep])
        out.append((V, F))
    return out

def clearance(step=0.5):
    tree, tags = static_tree()
    geo = car_geometry()
    s_portal = B['s_at_y'](B['K1Y'])
    best, best_pf, hits = (1e9, None, None, None), (1e9, None, None, None), []
    s = 0.0
    while s <= s_portal + 1e-6:
        for k, (Vl, F) in enumerate(geo):
            sk = s + 10 * k
            if sk > s_portal:
                continue
            M = car_matrix(sk)
            Vw = [M @ v for v in Vl]
            ct = BVHTree.FromPolygons(Vw, F)
            ov = ct.overlap(tree)
            if ov:
                hits.append((round(s, 2), CARS[k], sorted({tags[j] for _, j in ov})))
            for v in Vw[::2]:
                loc, nrm, idx, d = tree.find_nearest(v)
                if loc is None:
                    continue
                at_platform = (-9.0 < loc.x < -8.0 and 6.9 < loc.z < 11.8 and -37.0 < loc.y < -1.0) or tags[idx].startswith('q12c_psd_leaves')
                rec = (d, round(s, 2), CARS[k], tags[idx], tuple(round(c, 2) for c in loc))
                if at_platform:
                    if d < best_pf[0]:
                        best_pf = rec
                elif d < best[0]:
                    best = rec
        s += step
    return best, best_pf, hits

def run(tag='r2', measure=True):
    import_train()
    paths = render_states(tag)
    result = clearance() if measure else None
    place(2.3); station_state(2.3); drips(place(2.3))
    m = bpy.data.materials['q12c_gate_light_mat']   # built default back, so a later save or export does not carry the t 2.3 state
    next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = 2.5
    return paths, result

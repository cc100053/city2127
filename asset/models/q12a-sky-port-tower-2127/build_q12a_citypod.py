# Q12-A station pods from the city's existing air pod (owner 2026-12-02: 「現有の交通機関にしてください」).
# Run inside Blender after build_q12a.py: exec(compile(open(p).read(), p, 'exec'), {'__name__': '__main__', '__file__': p})
# Source: src/skyRing.ts airPod() (owner R5; "the mobility fleet's rounded pod at its 5x scale"), ported part for part:
#   pearl rounded body, two pill visors along the top edges, docking-light keel, four ring ducts, two chrome skids.
# Uniformly scaled by K so the whole craft (19.5 m across the ducts in the city) fits the v1.1 berth (5.3 m cap).
# Not invented: no interior, no doors, no rotor blades (the city pod has none). Two deviations:
#   - option B (owner 2026-12-02 「Bを試してみる」): the body is 7.2 tall instead of 4.0 (city units) so adults can sit;
#     its bottom, plan, corner radius and every other part stay as in the city pod.
#   - the keel glows #BFE0FF instead of the city's mint futureLight (Q12 stations use only #EEF6FF / #BFE0FF light).
# Pod local axes: origin = skid bottom centre, +Y nose (three.js +Z heading), +Z up.
import bpy, bmesh, math, os
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '')
A = {'__name__': 'lib', '__file__': HERE + 'build_q12a.py'}
exec(compile(open(HERE + 'build_q12a.py').read(), HERE + 'build_q12a.py', 'exec'), A)
mat, srgb, fpt, face_frame, LN, S = A['mat'], A['srgb'], A['fpt'], A['face_frame'], A['LN'], A['S']

POD_COLL = 'Q12A_pods'
MESH = 'q12a_citypod'
CITY_W = 2 * (6.2 + 3.0 + 0.55)          # 19.5 m across the ducts (skyRing.ts)
K = 5.3 / CITY_W                         # 0.2718: city pod -> station pod
LIFT0 = 1.85 + 0.2                       # skid bottom below the city pod's origin
BODY_H = 7.2                             # city pod 4.0; 7.2 -> body top 2.15 m above the skid bottom
DOCK_DEPTH = 2.25                        # docked centre: front ducts 0.07 over the lip, rear ducts 0.13 short of the door glass
DOCK_LIFT, SLIDE_LIFT = 0.06, 0.36       # skid bottom above the deck: docked (2 cm over the rail lights) / sliding (+0.3)
H_DEPTH = -9.0 * S                       # turn point H, 7.2 m outside the face (design section 2)
DOCK_U = {'F1': (-5.872 + 2.528) / 2 * S, 'F2': (-5.872 + 2.528) / 2 * S, 'F3': 0.0}   # berth axis u per face
SLOTS = ['pearl', 'visor', 'keel', 'chrome']

def materials():
    return {
        'pearl': mat('q12a_citypod_pearl', srgb('#EEF1F2'), 0.2, 0.35),              # skyRing.ts pearl
        'visor': mat('q12a_citypod_visor', srgb('#5F7D90'), 0.08, 0.55),             # skyRing.ts visor (opaque)
        'keel': mat('q12a_citypod_keel', srgb('#BFE0FF'), 0.65, emit=srgb('#BFE0FF'), strength=1.5),
        'chrome': mat('q12a_citypod_chrome', srgb('#F1F4F6'), 0.05, 0.92),           # cityRig.ts chrome
    }

class B:
    def __init__(self):
        self.bm = bmesh.new()
    def tag(self, faces, slot, smooth):
        for f in faces:
            f.material_index = SLOTS.index(slot)
            f.smooth = smooth
    def rbox(self, slot, size, c, r, seg):
        """three.js RoundedBoxGeometry: a box with every edge rounded by r (more segments than the city's 2, same shape)."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((*size, 1.0)))
        bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=r, segments=seg, profile=0.5, affect='EDGES',
                        clamp_overlap=False)
        self.merge(bm, slot, Matrix.Translation(c), True)
    def merge(self, bm, slot, M, smooth):
        bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
        vmap = {v: self.bm.verts.new(v.co) for v in bm.verts}
        new = [self.bm.faces.new([vmap[v] for v in f.verts]) for f in bm.faces]
        self.tag(new, slot, smooth)
        bm.free()
    def capsule_y(self, slot, r, length, c, seg=24, cap=8):
        """three.js CapsuleGeometry(r, length) turned to lie along Y."""
        prof = [(r * math.sin(math.pi / 2 * i / cap), -length / 2 - r * math.cos(math.pi / 2 * i / cap)) for i in range(cap + 1)]
        prof += [(r * math.sin(math.pi / 2 * i / cap), length / 2 + r * math.cos(math.pi / 2 * i / cap)) for i in range(cap, -1, -1)]
        bm = bmesh.new()
        rings = [[bm.verts.new((rad * math.cos(2 * math.pi * k / seg), y, rad * math.sin(2 * math.pi * k / seg))) for rad, y in prof]
                 for k in range(seg)]
        for k in range(seg):
            a, b = rings[k], rings[(k + 1) % seg]
            for j in range(len(prof) - 1):
                if prof[j][0] < 1e-9:      # pole: triangle
                    bm.faces.new((a[j], b[j + 1], a[j + 1]))
                elif prof[j + 1][0] < 1e-9:
                    bm.faces.new((a[j], b[j], a[j + 1]))
                else:
                    bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        self.merge(bm, slot, Matrix.Translation(c), True)
    def torus_flat(self, slot, R, r, c, seg=40, tube=14):
        """three.js TorusGeometry(R, r).rotateX(pi/2): a ring lying flat."""
        bm = bmesh.new()
        rings = [[bm.verts.new(((R + r * math.cos(2 * math.pi * j / tube)) * math.cos(2 * math.pi * i / seg),
                                (R + r * math.cos(2 * math.pi * j / tube)) * math.sin(2 * math.pi * i / seg),
                                r * math.sin(2 * math.pi * j / tube))) for j in range(tube)] for i in range(seg)]
        for i in range(seg):
            a, b = rings[i], rings[(i + 1) % seg]
            for j in range(tube):
                bm.faces.new((a[j], b[j], b[(j + 1) % tube], a[(j + 1) % tube]))
        self.merge(bm, slot, Matrix.Translation(c), True)
    def box(self, slot, size, c):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((*size, 1.0)))
        self.merge(bm, slot, Matrix.Translation(c), False)

def pod_mesh(mats, body_h=4.0, name=None):
    """skyRing.ts airPod(), three.js (x, y, z) -> Blender (x, z, y), in city metres before K.
    body_h 4.0 is the city pod. A taller body (review option) keeps its bottom, corner radius and every other part;
    the visors stay 0.6 below the top edge."""
    name = name or MESH
    b = B()
    b.rbox('pearl', (7.5, 12.0, body_h), (0, 0, -1.5 + body_h / 2), 1.75, 6)  # body
    for x in (-2.75, 2.75):
        b.capsule_y('visor', 0.75, 7.5, (x, 0.4, -1.5 + body_h - 0.6))        # pill visors
    b.rbox('keel', (6.0, 10.0, 0.4), (0, 0, -1.5), 0.15, 3)                   # docking-light keel
    for x in (-6.2, 6.2):
        for y in (-5.0, 5.0):
            b.torus_flat('pearl', 3.0, 0.55, (x, y, 1.2))                       # ring ducts
    for x in (-2.6, 2.6):
        b.box('chrome', (0.4, 9.0, 0.4), (x, 0, -1.85))                        # skids
    bmesh.ops.transform(b.bm, matrix=Matrix.Diagonal((K, K, K, 1.0)) @ Matrix.Translation((0, 0, LIFT0)), verts=b.bm.verts)
    bmesh.ops.recalc_face_normals(b.bm, faces=list(b.bm.faces))
    old = bpy.data.meshes.get(name)
    if old is not None:
        old.name = name + '_old'
    me = bpy.data.meshes.new(name)
    b.bm.to_mesh(me)
    b.bm.free()
    for s in SLOTS:
        me.materials.append(mats[s])
    if hasattr(me, 'set_sharp_from_angle'):
        me.set_sharp_from_angle(angle=math.radians(40))
    return me

# ---------------------------------------------------------------- placement (design section 5 reference pose, v1.1)
def berth_pose(face, n, depth, lift):
    nrm, t, m = face_frame(face)
    p = fpt(face, DOCK_U[face], depth)
    yaw = math.atan2(nrm.y, nrm.x) - math.pi / 2                     # local +Y (nose) along the outward normal
    return Vector((p.x, p.y, LN(n) - A['DECK_DROP'] + lift)), yaw

def poses():
    out = {}
    out['q12a_pod_arrive'] = berth_pose('F2', 6, H_DEPTH + 0.7 * (DOCK_DEPTH - H_DEPTH), SLIDE_LIFT) + (0.0,)   # 70 % slid in
    hd = Vector((0.577, 0.817))
    out['q12a_pod_depart'] = (Vector((34 * S, -28 * S, 90 * S)), math.atan2(hd.y, hd.x) - math.pi / 2, math.radians(-8))
    # design: 20 m / 26 m beyond H (its coordinates are 29 m / 35 m from the face in v1.0), x0.8
    for name, n, dist in (('q12a_pod_wait_1', 8, 29 * S), ('q12a_pod_wait_2', 11, 35 * S)):
        nrm, _, _ = face_frame('F1')
        p = fpt('F1', DOCK_U['F1'], -dist)
        out[name] = (Vector((p.x, p.y, LN(n))), math.atan2(-nrm.y, -nrm.x) - math.pi / 2, 0.0)   # nose to the tower
    for n in (8, 11):
        out[f'q12a_pod_docked_f1l{n:02d}'] = berth_pose('F1', n, DOCK_DEPTH, DOCK_LIFT) + (0.0,)
    return out

def tower_tree():
    verts, polys, tags = [], [], []
    for o in bpy.data.collections[A['COLL']].objects:
        if o.type != 'MESH':
            continue
        mw = o.matrix_world
        base = len(verts)
        verts.extend(mw @ v.co for v in o.data.vertices)
        for p in o.data.polygons:
            polys.append([base + i for i in p.vertices])
            tags.append(o.name)
    return BVHTree.FromPolygons(verts, polys), tags, verts, polys

def pose_matrix(loc, yaw, roll=0.0):
    return Matrix.Translation(loc) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(roll, 4, 'Y')

def build_pods():
    coll = bpy.data.collections.get(POD_COLL)
    if coll is None:
        coll = bpy.data.collections.new(POD_COLL)
        bpy.context.scene.collection.children.link(coll)
    for o in list(coll.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    me = pod_mesh(materials(), BODY_H)
    for m in [m for m in bpy.data.meshes if m.users == 0 and (m.name.endswith('_old') or m.name.startswith('q12a_pod_'))]:
        bpy.data.meshes.remove(m)
    objs = []
    for name, (loc, yaw, roll) in poses().items():
        o = bpy.data.objects.new(name, me)
        coll.objects.link(o)
        o.location = loc
        o.rotation_mode = 'XYZ'
        o.rotation_euler = (0.0, roll, yaw)
        objs.append(o)
    bpy.context.view_layer.update()
    return objs, sum(len(p.vertices) - 2 for p in me.polygons)

def clearance():
    """Measured: pod hull vs tower on the F2-L06 slide-in, the 180 deg turn at H, and docked in all twelve berths."""
    tree, tags, _, _ = tower_tree()
    me = bpy.data.meshes[MESH]
    V = [v.co.copy() for v in me.vertices]
    F = [list(p.vertices) for p in me.polygons]
    H = H_DEPTH
    def measure(M, deck):
        Vw = [M @ v for v in V]
        hits = sorted({tags[j] for _, j in BVHTree.FromPolygons(Vw, F).overlap(tree)})
        best = (1e9, None, None)
        for v in Vw[::3]:
            loc, _, idx, d = tree.find_nearest(v)
            if loc is None or (loc.z < deck + 0.05 and v.z < deck + 0.12):   # running surface under the skids
                continue
            if d < best[0]:
                best = (round(d, 3), tags[idx], tuple(round(c, 2) for c in loc))
        return hits, best
    res = {}
    deck6 = LN(6) - A['DECK_DROP']
    worst, d = (1e9,), H
    while d <= DOCK_DEPTH + 1e-6:
        hits, best = measure(pose_matrix(*berth_pose('F2', 6, d, SLIDE_LIFT)), deck6)
        if hits or best[0] < worst[0]:
            worst = (best[0], round(d, 2), best[1], best[2], hits)
        d += 0.25
    res['slide'] = worst
    worst = (1e9,)
    loc, yaw = berth_pose('F2', 6, H, SLIDE_LIFT)
    for a in range(0, 181, 10):
        hits, best = measure(pose_matrix(loc, yaw + math.radians(a) + math.pi), deck6)
        if hits or best[0] < worst[0]:
            worst = (best[0], a, best[1], best[2], hits)
    res['turn'] = worst
    worst = (1e9,)
    for n, face, *_ in A['FLOORS']:
        hits, best = measure(pose_matrix(*berth_pose(face, n, DOCK_DEPTH, DOCK_LIFT)), LN(n) - A['DECK_DROP'])
        if hits or best[0] < worst[0]:
            worst = (best[0], f'{face}-L{n:02d}', best[1], best[2], hits)
    res['docked'] = worst
    loc, yaw = berth_pose('F2', 6, DOCK_DEPTH, DOCK_LIFT)
    res['skid_gap_to_deck'] = round(min((pose_matrix(loc, yaw) @ v).z for v in V) - deck6, 3)
    return res

if __name__ == '__main__':
    objs, tris = build_pods()
    print('K', round(K, 4), 'tris per pod', tris, 'bounds', [round(v, 3) for v in objs[0].dimensions])
    for o in objs:
        print(o.name, tuple(round(c, 2) for c in o.location), round(math.degrees(o.rotation_euler.z), 1))

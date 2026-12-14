# Chibi guest character (owner's design sheet, 2026-12-09): primitives skinned to the Polyfork (Itsuki, CC BY 4.0) skeleton moved to
# chibi joints, its own Idle/Walk clips kept. From the repo root:
# blender -b --factory-startup -P asset/models/guest-chibi/build.py -- <out.blend> asset/models/guest-chibi/guest-chibi.glb [head=1.12] [shrink=.667] [blush=1.0]
import bpy, bmesh, math, sys, json, os
from mathutils import Vector, Matrix, Quaternion

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT_BLEND = argv[0] if argv else 'chibi.blend'
OUT_GLB = argv[1] if len(argv) > 1 else 'chibi.glb'
opts = dict(a.split('=') for a in argv[2:])
HEADK = float(opts.get('head', 1.12))      # head size variant
BLUSH = float(opts.get('blush', 1.0))     # blush strength variant

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'resident-polyfork-cast', 'resident-itsuki-polyfork.glb'))
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for o in list(bpy.data.objects):
    if o.type != 'ARMATURE': bpy.data.objects.remove(o)
for a in list(bpy.data.actions):
    if a.name not in ('Idle', 'Walk'): bpy.data.actions.remove(a)
coll = bpy.context.scene.collection
if arm.name not in coll.objects:
    for c in arm.users_collection: c.objects.unlink(arm)
    coll.objects.link(arm)
arm.name = 'guest-chibi'; arm.data.name = 'guest-chibi'

# ---- proportions (metres, Blender: z up, front -y) ----
HC = Vector((0, 0, 1.32))                  # head centre
HR = Vector((.30, .27, .28)) * HEADK       # head radii
HC.z = 1.0 + HR.z                         # head sits on the neck
SH_Z, SH_X = .95, .19                       # shoulder joint
JOINTS = {
    'Hips': (0, 0, .54), 'LeftUpLeg': (.10, 0, .50), 'LeftLeg': (.10, 0, .29), 'LeftFoot': (.10, 0, .085), 'LeftToeBase': (.10, -.10, .04),
    'Spine': (0, 0, .66), 'Spine1': (0, 0, .76), 'Spine2': (0, 0, .86), 'LeftShoulder': (.04, 0, SH_Z), 'LeftArm': (SH_X, 0, SH_Z),
    'LeftForeArm': (.335, 0, SH_Z), 'LeftHand': (.465, 0, SH_Z), 'Neck': (0, 0, .985), 'Head': (0, 0, 1.05),
}
for k, v in list(JOINTS.items()):
    if k.startswith('Left'): JOINTS['Right' + k[4:]] = (-v[0], v[1], v[2])
KEEP = set(JOINTS)

bpy.context.view_layer.objects.active = arm; arm.select_set(True)
assert bpy.ops.object.mode_set(mode='EDIT') == {'FINISHED'} and arm.mode == 'EDIT'
inv = arm.matrix_world.inverted()
eb = arm.data.edit_bones
for b in list(eb):
    if b.name not in KEEP: eb.remove(b)
lengths = {'Hips': .06}
for b in eb:
    d = (b.tail - b.head).normalized(); roll = b.roll
    head = inv @ Vector(JOINTS[b.name])
    b.use_connect = False
    b.head = head; b.tail = head + d * lengths.get(b.name, .06); b.roll = roll
assert bpy.ops.object.mode_set(mode='OBJECT') == {'FINISHED'}
assert abs(arm.data.bones['LeftArm'].head_local.z - SH_Z) < 1e-4, arm.data.bones['LeftArm'].head_local

# Clips: rotations only; the hips keep their bob scaled to the shorter legs.
HIPK = .54 / .95
def fcurves(action):
    for layer in action.layers:
        for strip in layer.strips:
            for cb in strip.channelbags: yield cb, list(cb.fcurves)
for a in bpy.data.actions:
    for cb, fcs in fcurves(a):
        for fc in fcs:
            bone = fc.data_path.split('"')[1] if '"' in fc.data_path else ''
            if bone not in KEEP or (fc.data_path.endswith('location') and bone != 'Hips') or fc.data_path.endswith('scale'):
                cb.fcurves.remove(fc); continue
            if fc.data_path.endswith('location'):
                for kp in fc.keyframe_points:
                    kp.co.y *= HIPK; kp.handle_left.y *= HIPK; kp.handle_right.y *= HIPK

# ---- materials ----
def mat(name, hexc, rough=.8):
    m = bpy.data.materials.new(name)
    c = tuple(((int(hexc[i:i + 2], 16) / 255) ** 2.2) for i in (1, 3, 5)) + (1,)
    n = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    n.inputs['Base Color'].default_value = c; n.inputs['Roughness'].default_value = rough
    m.diffuse_color = c
    return m
def mix(a, b, t): return '#' + ''.join('%02x' % round(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t) for i in (1, 3, 5))
M = dict(skin=mat('skin', '#f3c3a1'), top=mat('top', '#f0803c'), pants=mat('pants', '#232838'), shoe=mat('shoe', '#f3f2ee'),
         eye=mat('eye', '#2a201c', .5), blush=mat('blush', mix('#f3c3a1', '#f08a8a', min(1, .75 * BLUSH))), mouth=mat('mouth', '#6b2d28', .6),
         hair=mat('hair', '#2e2522'), frame=mat('frame', '#3a3330', .45), mask=mat('mask', '#f6f6f4', .9), cap=mat('cap', '#2f6fde', .75), cap_seam=mat('cap_seam', '#1f4a94', .75))

# ---- mesh helpers ----
def obj(name, bm, material, smooth=True):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    o = bpy.data.objects.new(name, me); coll.objects.link(o); me.materials.append(M[material])
    return o
def ellipsoid(c, r, segs=24, rings=16):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1)
    for v in bm.verts: v.co = Vector((v.co.x * r[0] + c[0], v.co.y * r[1] + c[1], v.co.z * r[2] + c[2]))
    return bm
def rbox(c, s, bevel=.04, segs=3):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segs, profile=.5, affect='EDGES')
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(c))
    return bm
def tube(points, radii, segs=10, closed=False, cap=True):
    """A tube through points (radius per point); round ends."""
    bm = bmesh.new(); rings = []
    n = len(points)
    for i, p in enumerate(points):
        p = Vector(p)
        t = (Vector(points[(i + 1) % n]) - Vector(points[i - 1])) if closed else (Vector(points[min(i + 1, n - 1)]) - Vector(points[max(i - 1, 0)]))
        t.normalize()
        if i == 0: a = t.cross(Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))).normalized()
        else: a = (a - t * a.dot(t)).normalized()
        b = t.cross(a)
        rings.append([bm.verts.new(p + (a * math.cos(2 * math.pi * k / segs) + b * math.sin(2 * math.pi * k / segs)) * radii[i]) for k in range(segs)])
    for i in range(n if closed else n - 1):
        r0, r1 = rings[i], rings[(i + 1) % n]
        for k in range(segs): bm.faces.new((r0[k], r0[(k + 1) % segs], r1[(k + 1) % segs], r1[k]))
    if not closed and cap:
        for r, rev in ((rings[0], True), (rings[-1], False)):
            f = bm.faces.new(list(reversed(r)) if rev else r)
            bmesh.ops.poke(bm, faces=[f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm
def shell(c, r, keep, thick=.018, segs=32, rings=20, planes=(), edge=None):
    """Part of an ellipsoid surface (faces whose centre passes keep(x,y,z)), cut cleanly along `planes` ((point, normal) pairs),
    its open edge moved by edge(v) (optional), thickened inwards."""
    bm = ellipsoid(c, r, segs, rings)
    for pl in planes:
        co, no = pl[0], pl[1]
        faces = [f for f in bm.faces if len(pl) < 3 or pl[2](f.calc_center_median())]
        geom = list({e for f in faces for e in f.edges}) + list({v for f in faces for v in f.verts}) + faces
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector(co), plane_no=Vector(no).normalized())
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(*f.calc_center_median())], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    if edge:
        for v in bm.verts:
            if v.is_boundary: edge(v)
    ret = bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=thick)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm
def on_head(x, z, lift=0.0, r=None):
    """Point on the head's front surface at (x, z), lifted along its normal; returns (point, normal)."""
    r = r or HR
    dz = (z - HC.z) / r.z; dx = x / r.x
    y = -r.y * math.sqrt(max(0, 1 - dx * dx - dz * dz))
    n = Vector((x / r.x ** 2, y / r.y ** 2, (z - HC.z) / r.z ** 2)).normalized()
    return Vector((x, y, z)) + n * lift, n
def oriented(bm, at, normal):
    q = normal.to_track_quat('-Y', 'Z')
    bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(), matrix=q.to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=at)
    return bm

# ---- body ----
parts = []   # (object, weights(v) -> {bone: w})
def rigid(bone): return lambda co: {bone: 1}
def smooth(e0, e1, t): t = max(0, min(1, (t - e0) / (e1 - e0))); return t * t * (3 - 2 * t)
def arm_w(co):
    side = 'Left' if co.x > 0 else 'Right'; x = abs(co.x)
    if x > .455: return {side + 'Hand': 1}
    e = smooth(.30, .37, x); s = smooth(.13, .20, x)
    return {k: w for k, w in ((side + 'Arm', s * (1 - e)), (side + 'ForeArm', e), ('Spine2', 1 - s)) if w > 1e-3}
def leg_w(co):
    side = 'Left' if co.x > 0 else 'Right'
    if co.z < .095: return {side + 'Foot': 1}
    k = smooth(.24, .33, co.z); h = smooth(.45, .55, co.z)
    return {k_: w for k_, w in ((side + 'Leg', 1 - k), (side + 'UpLeg', k * (1 - h)), ('Hips', k * h)) if w > 1e-3}
def torso_w(co):
    a = smooth(.62, .70, co.z); b = smooth(.72, .80, co.z); c = smooth(.82, .90, co.z)
    w = {'Hips': 1 - a, 'Spine': a * (1 - b), 'Spine1': b * (1 - c), 'Spine2': c}
    return {k: v for k, v in w.items() if v > 1e-3}

# head + neck + ears
parts.append((obj('head', ellipsoid(HC, HR, 32, 22), 'skin'), rigid('Head')))
parts.append((obj('neck', tube([(0, 0, .93), (0, 0, 1.08)], [.06, .06], 12), 'skin'), lambda co: {'Head': smooth(.99, 1.06, co.z), 'Neck': 1 - smooth(.99, 1.06, co.z)}))
for s in (1, -1):
    parts.append((obj('ear', ellipsoid((s * HR.x * .98, .01, HC.z - .03 * HEADK), (.035, .03, .05), 12, 8), 'skin'), rigid('Head')))
# torso: a slightly tapered rounded box (the shirt), pants block, legs, shoes
bm = rbox((0, 0, .80), (.41, .28, .42), .10, 4)
for v in bm.verts:
    t = (v.co.z - .59) / .42; v.co.x *= 1.10 - .20 * t; v.co.y *= 1.05 - .10 * t   # a T-shirt: narrow shoulders, hem a little flared
parts.append((obj('torso', bm, 'top'), torso_w))
parts.append((obj('pelvis', rbox((0, 0, .57), (.32, .21, .10), .045, 3), 'pants'), torso_w))
for s in (1, -1):
    parts.append((obj('leg', tube([(s * .10, 0, .55), (s * .10, 0, .29), (s * .10, 0, .09)], [.09, .086, .082], 14, cap=False), 'pants'), leg_w))
    parts.append((obj('shoe', rbox((s * .10, -.03, .055), (.15, .25, .11), .05, 3), 'shoe'), leg_w))
    # arms: short sleeve, skin arm, mitten hand
    parts.append((obj('sleeve', tube([(s * (SH_X - .01), 0, SH_Z - .02), (s * .285, 0, SH_Z - .015)], [.058, .076], 14), 'top'), arm_w))
    parts.append((obj('arm', tube([(s * .26, 0, SH_Z), (s * .335, 0, SH_Z), (s * .44, 0, SH_Z)], [.045, .043, .042], 12, cap=False), 'skin'), arm_w))
    parts.append((obj('hand', ellipsoid((s * .49, -.005, SH_Z - .005), (.055, .045, .055), 14, 10), 'skin'), arm_w))
# face: eyes (with a tiny highlight), blush discs, smile
EYE_X, EYE_Z = .112 * HEADK, HC.z - .035 * HEADK
for s in (1, -1):
    at, n = on_head(s * EYE_X, EYE_Z, -.004)
    parts.append((obj('eye', oriented(ellipsoid((0, 0, 0), (.029, .012, .041), 16, 10), at, n), 'eye'), rigid('Head')))
    at, n = on_head(s * .19 * HEADK, HC.z - .085 * HEADK, -.006)
    parts.append((obj('blush', oriented(ellipsoid((0, 0, 0), (.042, .01, .028), 16, 8), at, n), 'blush'), rigid('Head')))
smile = [on_head(.042 * math.cos(a), HC.z - .085 * HEADK + .028 * math.sin(a), .001)[0] for a in [math.pi * (1.15 + .7 * i / 8) for i in range(9)]]
parts.append((obj('mouth', tube(smile, [.0055] * 9, 8), 'mouth'), rigid('Head')))

# ---- hair (each cap-like, solid, on the same head) ----
def hair_shell(r_add, keep, thick=.03):
    r = HR + Vector(r_add) * HEADK
    return shell(HC, r, keep, thick, 40, 26)
H = HEADK
def fringe_arc(depth, half):
    """Lower the fringe edge into a soft arc (deepest at the middle)."""
    def edge(v):
        if v.co.y < -.05 * H and v.co.z > HC.z + .04 * H and abs(v.co.x) < half: v.co.z -= depth * (1 - (v.co.x / half) ** 2)
    return edge
SHORT_PLANES = [((0, -.06 * H, 0), (0, 1, 0)), ((0, 0, HC.z + .085 * H), (0, 0, 1)), ((0, 0, HC.z), (0, 0, 1), lambda c: c.y < .16 * H), ((0, .10 * H, 0), (0, 1, 0), lambda c: c.z < HC.z + .02), ((0, 0, HC.z - .27 * H), (0, 0, 1))]
def zigzag(depth, half, n):
    def edge(v):
        if v.co.y < -.05 * H and v.co.z > HC.z + .04 * H and abs(v.co.x) < half:
            u = (v.co.x / half + 1) / 2 * n; f = math.sin(math.pi * (u - math.floor(u))) ** 1.5   # soft locks, not a saw
            v.co.z -= depth * f * (1 - .4 * (v.co.x / half) ** 2)
    return edge
def short_keep(x, y, z):
    zr = z - HC.z
    if y < -.06 * H and zr < .085 * H: return False      # face opening under the fringe
    if y < .10 * H and zr < 0: return False             # above the ears
    if zr < -.27 * H: return False                      # nape
    return True
BOB_PLANES = [((0, -.11 * H, 0), (0, 1, 0)), ((0, 0, HC.z + .075 * H), (0, 0, 1)), ((.245 * H, 0, 0), (1, 0, 0)), ((-.245 * H, 0, 0), (1, 0, 0)), ((0, 0, HC.z - .25 * H), (0, 0, 1))]
def bob_keep(x, y, z):
    zr = z - HC.z
    if y < -.11 * H and zr < .075 * H and abs(x) < .245 * H: return False
    if zr < -.25 * H: return False
    return True
PONY_N = (.2, 0, 1)
PONY_PLANES = [((0, 0, HC.z + .10 * H), PONY_N), ((0, -.06 * H, 0), (0, 1, 0)), ((0, 0, HC.z + .02 * H), (0, 0, 1), lambda c: c.y < .16 * H), ((0, .10 * H, 0), (0, 1, 0), lambda c: c.z < HC.z + .04), ((0, 0, HC.z - .27 * H), (0, 0, 1))]
def pony_keep(x, y, z):
    zr = z - HC.z
    if y < -.06 * H and zr + .2 * x < .10 * H: return False   # side-swept fringe
    if y < .10 * H and zr < .02 * H: return False
    if zr < -.27 * H: return False
    return True
def hair_shell(r_add, keep, planes, thick=.03, edge=None):
    return shell(HC, HR + Vector(r_add) * H, keep, thick, 48, 32, planes, edge)
HAIR = {}
HAIR['hair_short'] = [obj('hair_short', hair_shell((.025, .03, .045), short_keep, SHORT_PLANES, edge=zigzag(.028 * H, .21 * H, 3)), 'hair')]
HAIR['hair_bob'] = [obj('hair_bob', hair_shell((.045, .05, .04), bob_keep, BOB_PLANES, .04, fringe_arc(.015 * H, .25 * H)), 'hair')]
def lobes(chain):
    bm = bmesh.new()
    for (c, r, tilt) in chain:
        e = ellipsoid((0, 0, 0), r, 16, 10)
        bmesh.ops.rotate(e, verts=e.verts, cent=Vector(), matrix=Matrix.Rotation(tilt, 3, 'X'))
        bmesh.ops.translate(e, verts=e.verts, vec=Vector(c))
        me = bpy.data.meshes.new('t'); e.to_mesh(me); e.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    return bm
by, bz = .22 * H, HC.z + .20 * H    # where the tail is tied: high on the back of the head
HAIR['hair_ponytail'] = [obj('hair_ponytail', hair_shell((.025, .03, .045), pony_keep, PONY_PLANES), 'hair'),
                         obj('hair_ponytail_tail', tube([(.04 * H, by - .02 * H, bz + .02 * H), (.06 * H, by + .07 * H, bz + .02 * H), (.08 * H, by + .14 * H, bz - .06 * H),
                                                          (.09 * H, by + .16 * H, bz - .18 * H), (.10 * H, by + .14 * H, bz - .30 * H), (.10 * H, by + .10 * H, bz - .39 * H)],
                                                         [.08 * H, .10 * H, .095 * H, .08 * H, .055 * H, .015 * H], 16), 'hair')]
# messy: the short cap plus tufts; the tufts on the crown hide under the cap
def tufts(spec):
    """Soft leaf-shaped tufts on the hair: (azimuth from the front, angle from the top, lean 0 down..1 out, size)."""
    r = HR + Vector((.025, .03, .045)) * H; bm = bmesh.new()
    for th, ph, k, size, twist in spec:
        th, ph = math.radians(th), math.radians(ph)
        p = Vector((r.x * math.sin(ph) * math.sin(th), -r.y * math.sin(ph) * math.cos(th), r.z * math.cos(ph))) + HC
        n = Vector(((p.x - HC.x) / r.x ** 2, (p.y - HC.y) / r.y ** 2, (p.z - HC.z) / r.z ** 2)).normalized()
        down = Vector((r.x * math.cos(ph) * math.sin(th), -r.y * math.cos(ph) * math.cos(th), -r.z * math.sin(ph))).normalized()
        side = n.cross(down)
        d = (n * k + down * (1 - k) + side * twist).normalized()
        c = bmesh.new(); bmesh.ops.create_cone(c, cap_ends=True, segments=8, radius1=.085 * size * H, radius2=.022, depth=.12 * size * H)
        for v in c.verts: v.co.x *= .65          # flat like a lock of hair
        bmesh.ops.translate(c, verts=c.verts, vec=Vector((0, 0, .05 * size * H)))
        flat = d.cross(n).normalized() if abs(d.dot(n)) < .99 else side
        m = Matrix((flat, d.cross(flat), d)).transposed()   # cone x -> flat axis, z -> d
        bmesh.ops.transform(c, verts=c.verts, matrix=m.to_4x4())
        bmesh.ops.translate(c, verts=c.verts, vec=p - n * .025 * H)
        me = bpy.data.meshes.new('t'); c.to_mesh(me); c.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    return bm
crown = [(10, 12, .75, 1.1, .4), (70, 22, .6, 1, .5), (-65, 25, .6, 1, -.5), (150, 25, .55, 1.05, .3), (-140, 30, .55, 1, -.3), (105, 55, .3, .9, .4), (-105, 55, .3, .9, -.4)]
fringe = []
HAIR['hair_messy'] = [obj('hair_messy', hair_shell((.025, .03, .045), short_keep, SHORT_PLANES, edge=zigzag(.05 * H, .23 * H, 4)), 'hair'),
                      obj('hair_messy_tufts', tufts(crown), 'hair'), ]
for objs in HAIR.values():
    for o in objs: parts.append((o, rigid('Head')))

# ---- accessories ----
ACC = {}
g = []
for s in (1, -1):
    c, n = on_head(s * EYE_X, EYE_Z + .005, .026)
    ring = [c + (Matrix.Rotation(2 * math.pi * k / 20, 3, n) @ (Vector((1, 0, 0)) * .062)) for k in range(20)]
    # keep the rim in the plane facing straight out of the face, not along the head normal (reads as round from the front)
    yaw = Matrix.Rotation(math.atan2(n.x, -n.y) * 1.3, 3, 'Z')   # the rim follows the cheek round, not the screen
    ring = [c + yaw @ Vector((.057 * math.cos(2 * math.pi * k / 20), 0, .057 * math.sin(2 * math.pi * k / 20))) for k in range(20)]
    g.append(tube(ring, [.009] * 20, 6, closed=True))
    temple = [c + yaw @ Vector((s * .057, 0, 0)), (s * HR.x * 1.0, -.02, EYE_Z + .02), (s * HR.x * 1.03, .09, EYE_Z + .0)]
    g.append(tube(temple, [.007] * 3, 6))
bridge_y = on_head(0, EYE_Z, .026)[0].y
g.append(tube([(-(EYE_X - .057), bridge_y, EYE_Z + .012), (0, bridge_y - .006, EYE_Z + .018), (EYE_X - .057, bridge_y, EYE_Z + .012)], [.008] * 3, 6))
bm = bmesh.new()
for part in g:
    me = bpy.data.meshes.new('t'); part.to_mesh(me); part.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
ACC['acc_glasses'] = [obj('acc_glasses', bm, 'frame')]
mz0, mz1 = HC.z - .175 * HEADK, EYE_Z - .045 * HEADK
ACC['acc_mask'] = [obj('acc_mask', shell(HC, HR + Vector((.012, .014, .012)), lambda x, y, z: y < -.06 and mz0 < z < mz1 and abs(x) < .225 * HEADK, .012, 48, 36), 'mask')]
loops = bmesh.new()
for s in (1, -1):
    pts = [(s * .19 * HEADK, -.19 * HEADK, mz1 - .01), (s * HR.x * 1.02, -.04, HC.z - .03 * HEADK), (s * .2 * HEADK, -.17 * HEADK, mz0 + .02)]
    t = tube(pts, [.006] * 3, 6); me = bpy.data.meshes.new('t'); t.to_mesh(me); t.free(); loops.from_mesh(me); bpy.data.meshes.remove(me)
ACC['acc_mask'].append(obj('acc_mask_loops', loops, 'mask'))
capr = HR + Vector((.052, .058, .075)) * HEADK
CAP_Z = HC.z + .12 * HEADK                      # the crown's lower rim
# Worn backwards (rex 2026-12-10: it must read as a cap): the snapback's arched opening sits over the forehead with the hair showing
# through and the strap across it; six panels meet at the button; the brim sticks out behind and to one side.
ARCH_W, ARCH_H = .10 * HEADK, .095 * HEADK
def crown_keep(x, y, z):
    if z <= CAP_Z: return False
    return not (y < 0 and abs(x) < ARCH_W and z < CAP_Z + ARCH_H * math.sqrt(max(0, 1 - (x / ARCH_W) ** 2)))
def arch_edge(v):
    """The opening's jagged edge (faces cut whole) moved onto the arch itself, on the crown's surface."""
    x, y, z = v.co
    if y >= 0 or z < CAP_Z + .004 or abs(x) > ARCH_W * 1.4 or z > CAP_Z + ARCH_H * 1.4: return
    th = math.atan2((z - CAP_Z) / ARCH_H, x / ARCH_W)
    nx, nz = ARCH_W * math.cos(th), CAP_Z + ARCH_H * math.sin(th)
    ny = HC.y - capr.y * math.sqrt(max(0, 1 - ((nx - HC.x) / capr.x) ** 2 - ((nz - HC.z) / capr.z) ** 2))
    v.co = Vector((nx, ny, nz))
dome = shell(HC, capr, crown_keep, .025, 64, 40, [((0, 0, CAP_Z), (0, 0, 1))], edge=arch_edge)
ACC['acc_cap'] = [obj('acc_cap', dome, 'cap')]
def on_cap(x, z, lift=0.0): return on_head(x, z, lift, capr)
strap = [on_cap(ARCH_W * (i / 6 - 1) * 1.08, CAP_Z + .014, -.004)[0] for i in range(13)]
seams = tube(strap, [.014] * 13, 8)
# panel seams: six meridians from the button to the rim (the front two meet the arch)
for k in range(6):
    a = math.pi / 6 + k * math.pi / 3
    pts = []
    for j in range(9):
        el = math.radians(85 - j * 9.2)                  # from the top down
        d = Vector((math.cos(el) * math.sin(a), -math.cos(el) * math.cos(a), math.sin(el)))
        p = Vector((HC.x + d.x * capr.x, HC.y + d.y * capr.y, HC.z + d.z * capr.z))
        if p.z < CAP_Z + .006 or not crown_keep(p.x, p.y, p.z - .004): break
        pts.append(p * 1.0 + (p - HC).normalized() * .002)
    if len(pts) > 2:
        t = tube(pts, [.0045] * len(pts), 6); me = bpy.data.meshes.new('tmp'); t.to_mesh(me); t.free(); seams.from_mesh(me); bpy.data.meshes.remove(me)
ACC['acc_cap'].append(obj('acc_cap_seams', seams, 'cap_seam'))
brim = ellipsoid((0, 0, 0), (.20 * HEADK, .25 * HEADK, .022), 32, 8)
bmesh.ops.delete(brim, geom=[v for v in brim.verts if v.co.y < 0], context='VERTS')     # half disc, worn backwards
bmesh.ops.rotate(brim, verts=brim.verts, cent=Vector(), matrix=Matrix.Rotation(.12, 3, 'X'))  # tips down a little
bmesh.ops.translate(brim, verts=brim.verts, vec=Vector((0, capr.y * .78, CAP_Z + .01 * HEADK)))
bmesh.ops.rotate(brim, verts=brim.verts, cent=HC, matrix=Matrix.Rotation(math.radians(-40), 3, 'Z'))   # back and to one side, as drawn
ACC['acc_cap'].append(obj('acc_cap_brim', brim, 'cap'))
ACC['acc_cap'].append(obj('acc_cap_button', ellipsoid((0, 0, HC.z + capr.z + .006), (.03, .03, .015), 12, 6), 'cap'))
for objs in ACC.values():
    for o in objs: parts.append((o, rigid('Head')))

# ---- head size (rex 2026-12-10: a third smaller): every part that rides the head alone shrinks about the chin, so the face keeps its look ----
SHRINK = float(opts.get('shrink', 2 / 3))
for o, wf in parts:
    if wf(Vector()) == {'Head': 1}:
        for v in o.data.vertices: v.co = Vector((0, 0, HC.z - HR.z)) + (v.co - Vector((0, 0, HC.z - HR.z))) * SHRINK

# ---- skin: vertex groups, armature modifier; body parts joined into one mesh ----
for o, wf in parts:
    for v in o.data.vertices:
        for bone, w in wf(o.matrix_world @ v.co).items():
            vg = o.vertex_groups.get(bone) or o.vertex_groups.new(name=bone)
            vg.add([v.index], w, 'REPLACE')
    o.parent = arm; o.matrix_parent_inverse = arm.matrix_world.inverted()
    mod = o.modifiers.new('Armature', 'ARMATURE'); mod.object = arm
modular = {o.name for objs in list(HAIR.values()) + list(ACC.values()) for o in objs}
body = [o for o, _ in parts if o.name not in modular]
with bpy.context.temp_override(active_object=body[0], selected_editable_objects=body, selected_objects=body, object=body[0]):
    bpy.ops.object.join()
body[0].name = 'body'; body[0].data.name = 'body'
arm.animation_data_create()
arm.animation_data.action = bpy.data.actions['Idle']
if arm.animation_data.action.slots: arm.animation_data.action_slot = arm.animation_data.action.slots[0]

SCALE = float(opts.get('scale', 1.04))
arm.scale = (SCALE,) * 3
tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'}
dims = [round(d, 3) for d in body[0].dimensions]
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_skins=True,
                          export_yup=True, export_apply=False, export_force_sampling=True, export_def_bones=False)
print('@@' + json.dumps({'tris': tris, 'total': sum(tris.values()), 'body_dims': dims, 'top_z': max((o.matrix_world @ Vector(c)).z for o in bpy.data.objects if o.type == 'MESH' for c in o.bound_box)}))

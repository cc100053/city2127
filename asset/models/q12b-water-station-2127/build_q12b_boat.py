# Q12-B station boats and wake from the city's existing water taxi (owner 2026-12-02: 「現有の交通機関にしてください」,
# same rule as Q12-A option B 「Bを試してみる」: the city vehicle part for part, only the cabin raised so people fit).
# Run inside Blender after build_q12b.py: exec(compile(open(p).read(), p, 'exec'), {'__name__': '__main__', '__file__': p})
# Source: src/mobility.ts water taxi `boatParts` and `wake()` at 1x (the B canal fits the 12 m hull, not the city's 1.7x).
# Changes from the city taxi, all recorded in Q12-B_Design.md:
#   - cabin glass 1.1 -> 2.3 m tall (bottom kept), roof raised with it;
#   - struts and hydrofoils added: the adopted option is a hydrofoil boat (front pair, rear one with a drive pod);
#   - the waterline band follows the hull (the city's 3.7 x 11.1 box only shows where it pokes out of the bow taper);
#   - the coral bar sits on the flat stern (the city puts it at +5.5, the narrow bow, where it sticks out of the hull);
#   - light: the band glows #BFE0FF instead of the city's mint #74DACE (Q12 rule).
# Not built (the city taxi has none): doors, gangway, roof sensor dome, interior.
# Boat local axes (design section 2): origin = hull plan midpoint on the centreline at the hull-borne waterline,
# bow -Y, +Z up. City three.js (x, y, z) -> Blender (x, -z + MID, y), MID = 0.35 (bow 6.35 / stern 5.65 about the city origin).
import bpy, bmesh, math, os
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '')
Q = {'__name__': 'lib', '__file__': HERE + 'build_q12b.py'}
exec(compile(open(HERE + 'build_q12b.py').read(), HERE + 'build_q12b.py', 'exec'), Q)
mat, get_coll = Q['mat'], Q['get_coll']

BOAT_COLL = 'Q12B_boats'
MID = 0.35
GLASS_H = 2.3                 # city 1.1; bottom stays at 1.0, top 3.3 (about 2.0 m headroom over the 1.25 deck)
FOIL_Z = -1.2                                    # foilborne origin: keel 1.05 m over the water, foils 0.6 m under it
HULL_Z = -2.45                                   # hull-borne origin (owner 2026-12-02 「泊岸時嘅高度←調整する」): the city
                                                 # deck (+1.25) meets the quay at Z -1.2; draft 0.2 m under the Z -2.6 water
ARRIVE = (Vector((2.0, 26.5, FOIL_Z)), 0.0)      # reference moment: foilborne, bow -Y (section 5)
DOCKED = (Vector((-6.75, -20.0, HULL_Z)), 0.0)   # B1, hull-borne
WAKE_Z = -2.58
SLOTS = ['shell', 'glass', 'band', 'coral', 'foil']

def materials():
    return {
        'shell': mat('q12b_boat_shell', '#F4F3EE', 0.45),                       # city shell
        'glass': mat('q12b_boat_glass', '#284F65', 0.2, 0.3),                   # city glass, opaque like the city
        'band': mat('q12b_boat_band', '#BFE0FF', 0.4, emit='#BFE0FF', strength=1.5),
        'coral': mat('q12b_boat_coral', '#E7A097', 0.65),                        # city coral, not lit (as in the city)
        'foil': mat('q12b_boat_foil', '#C9CDD2', 0.35, 0.8),                    # design section 4: brushed metal
    }

def offset_convex(pts, d):
    """Mitred outward offset of a convex polygon (x, y)."""
    n = len(pts)
    cx, cy = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    lines = []
    for i in range(n):
        a, b = Vector(pts[i]), Vector(pts[(i + 1) % n])
        t = (b - a).normalized()
        nm = Vector((t.y, -t.x))
        if nm.dot(a - Vector((cx, cy))) < 0:
            nm = -nm
        lines.append((a + nm * d, t))
    out = []
    for i in range(n):
        (p1, t1), (p2, t2) = lines[i - 1], lines[i]
        den = t1.x * t2.y - t1.y * t2.x
        s = ((p2.x - p1.x) * t2.y - (p2.y - p1.y) * t2.x) / den
        out.append((p1 + t1 * s).to_tuple())
    return out

# city hull plan in Blender (x, y): shape (x, ys) -> Blender y = ys (bow -Y), then + MID
PLAN = [(-1.8, 5.5), (1.8, 5.5), (1.8, -2.0), (0.0, -6.2), (-1.8, -2.0)]
PLAN = [(x, y + MID) for x, y in PLAN]

class B:
    def __init__(self):
        self.bm = bmesh.new()
    def merge(self, bm, slot, smooth):
        vmap = {v: self.bm.verts.new(v.co) for v in bm.verts}
        for f in bm.faces:
            nf = self.bm.faces.new([vmap[v] for v in f.verts])
            nf.material_index = SLOTS.index(slot)
            nf.smooth = smooth
        bm.free()
    def prism(self, slot, poly, z0, z1, bevel=0.0, seg=2, smooth=False):
        bm = bmesh.new()
        lo = [bm.verts.new((x, y, z0)) for x, y in poly]
        hi = [bm.verts.new((x, y, z1)) for x, y in poly]
        bm.faces.new(lo[::-1])
        top = bm.faces.new(hi)
        n = len(poly)
        for i in range(n):
            bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bevel:
            caps = [e for e in bm.edges if all(abs(v.co.z - z0) < 1e-6 for v in e.verts) or all(abs(v.co.z - z1) < 1e-6 for v in e.verts)]
            bmesh.ops.bevel(bm, geom=caps, offset=bevel, segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
        self.merge(bm, slot, smooth)
    def rbox(self, slot, size, c, r, seg=4, smooth=True):
        """three.js RoundedBoxGeometry (every edge rounded by r)."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*size, 1.0)))
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(r, *(s / 2 - 1e-4 for s in size)), segments=seg, profile=0.5,
                        affect='EDGES', clamp_overlap=True)
        self.merge(bm, slot, smooth)
    def cyl_y(self, slot, r, y0, y1, c, seg=16):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=y1 - y0,
                              matrix=Matrix.Translation((c[0], (y0 + y1) / 2, c[2])) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        self.merge(bm, slot, True)

def boat_mesh(mats):
    b = B()
    hull = offset_convex(PLAN, 0.15)                                    # ExtrudeGeometry bevelSize 0.15
    b.prism('shell', hull, -0.35, 1.25, bevel=0.15, seg=2)             # depth 1.3 + bevel 0.15 each side, translated -0.2
    gz0 = 1.0                                                            # city glass: 2.9 x 5.4, bottom 1.0, centre z -1 -> y +1
    b.rbox('glass', (2.9, 5.4, GLASS_H), (0, 1.0 + MID, gz0 + GLASS_H / 2), 0.4)
    b.rbox('shell', (3.0, 5.8, 0.3), (0, 1.1 + MID, gz0 + GLASS_H + 0.1), 0.15)   # roof: city 0.1 above the glass top
    b.prism('band', offset_convex(PLAN, 0.17), 0.19, 0.31)              # waterline band, 2 cm proud of the hull
    b.rbox('coral', (2.4, 0.12, 0.12), (0, PLAN[0][1] + 0.15 + 0.02, 1.0), 0.05, seg=2)   # on the stern transom
    # struts and foils (design section 2; front pair moved to 2.4 from the midpoint so the struts stand on the flat bottom)
    for x in (-1.4, 1.4):
        b.rbox('foil', (0.08, 0.35, 1.75), (x, -2.4, -1.125), 0.03, seg=2)
    b.rbox('foil', (3.4, 0.6, 0.07), (0, -2.4, -2.0), 0.03, seg=2)
    b.rbox('foil', (0.08, 0.35, 1.75), (0, 4.6, -1.125), 0.03, seg=2)
    b.rbox('foil', (2.4, 0.45, 0.06), (0, 4.6, -2.0), 0.025, seg=2)
    b.cyl_y('foil', 0.175, 4.0, 5.2, (0, 0, -2.0))
    bmesh.ops.recalc_face_normals(b.bm, faces=list(b.bm.faces))
    old = bpy.data.meshes.get('q12b_boat')
    if old is not None:
        old.name = 'q12b_boat_old'
    me = bpy.data.meshes.new('q12b_boat')
    b.bm.to_mesh(me)
    b.bm.free()
    for s in SLOTS:
        me.materials.append(mats[s])
    me.set_sharp_from_angle(angle=math.radians(40))
    return me

def wake_mesh():
    """mobility.ts wake(): two diverging arms and a centre wash from the stern (city -5.5 -> +5.85 here), 30 m long,
    alpha a0 (1 - t)^1.6. Flat at z 0; the node sits at WAKE_Z."""
    bm = bmesh.new()
    col = bm.loops.layers.float_color.new('Col')
    y0 = 5.5 + MID
    def strip(x0, x1, w0, w1, a0):
        for i in range(12):
            u, v = i / 12, (i + 1) / 12
            x = lambda t: x0 + (x1 - x0) * t
            w = lambda t: w0 + (w1 - w0) * t
            a = lambda t: a0 * (1 - t) ** 1.6
            q = [(x(u) - w(u), y0 + u * 30, a(u)), (x(u) + w(u), y0 + u * 30, a(u)), (x(v) + w(v), y0 + v * 30, a(v)), (x(v) - w(v), y0 + v * 30, a(v))]
            f = bm.faces.new([bm.verts.new((px, py, 0.0)) for px, py, _ in q])
            for loop, (_, _, al) in zip(f.loops, q):
                loop[col] = (1.0, 1.0, 1.0, al)
    strip(-1.2, -6, 0.22, 0.6, 0.45)
    strip(1.2, 6, 0.22, 0.6, 0.45)
    strip(0, 0, 0.9, 2.2, 0.5)
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()
    old = bpy.data.meshes.get('q12b_wake')
    if old is not None:
        old.name = 'q12b_wake_old'
    me = bpy.data.meshes.new('q12b_wake')
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.get('q12b_wake') or bpy.data.materials.new('q12b_wake')
    m.use_nodes = True
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (1, 1, 1, 1)
    p.inputs['Roughness'].default_value = 0.4
    vc = next((n for n in nt.nodes if n.type == 'VERTEX_COLOR'), None) or nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Col'
    nt.links.new(vc.outputs['Color'], p.inputs['Base Color'])     # white x white; glTF exports COLOR_0 as RGBA
    nt.links.new(vc.outputs['Alpha'], p.inputs['Alpha'])
    m.surface_render_method = 'BLENDED'
    m.use_backface_culling = False
    me.materials.append(m)
    return me

def build_boats():
    coll = get_coll(BOAT_COLL)
    for o in list(coll.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    boat, wake = boat_mesh(materials()), wake_mesh()
    for me in [m for m in bpy.data.meshes if m.name.endswith('_old') and m.users == 0]:
        bpy.data.meshes.remove(me)
    out = []
    for name, (loc, yaw) in (('q12b_boat_arrive', ARRIVE), ('q12b_boat_docked', DOCKED)):
        o = bpy.data.objects.new(name, boat)
        coll.objects.link(o)
        o.location, o.rotation_euler = loc, (0, 0, yaw)
        out.append(o)
    w = bpy.data.objects.new('q12b_wake', wake)
    coll.objects.link(w)
    w.location, w.rotation_euler = (ARRIVE[0].x, ARRIVE[0].y, WAKE_Z), (0, 0, ARRIVE[1])
    w.visible_shadow = False
    out.append(w)
    bpy.context.view_layer.update()
    return out, sum(len(p.vertices) - 2 for p in boat.polygons)

# ---------------------------------------------------------------- clearance (section 5 可動件核算, measured)
def path_poses(step=0.5):
    """Arrival (section 5, original speed), as (label, loc, yaw): straight foilborne run, set-down, sidestep into B2."""
    def smooth(t):
        t = max(0.0, min(1.0, t))
        return t * t * (3 - 2 * t)
    out = []
    y = 44.0
    while y > 2.25:                                         # 0-6.5 s: foilborne at X +2.0
        out.append(('foil', Vector((2.0, y, FOIL_Z)), 0.0)); y -= step
    for i in range(9):                                      # 6.5-8.5 s: set-down to HULL_Z, Y +2.25 -> -4.05
        t = i / 8
        out.append(('down', Vector((2.0, 2.25 - 6.3 * t, FOIL_Z + (HULL_Z - FOIL_Z) * smooth(t))), 0.0))
    for i in range(1, 11):                                  # 8.5-12 s: sidestep to X +6.75 while Y -4.05 -> -8.0
        t = i / 10
        out.append(('side', Vector((2.0 + 4.75 * smooth(t), -4.05 - 3.95 * t, HULL_Z)), 0.0))
    return out

def clearance():
    root = bpy.data.collections[Q['COLL']]
    skip = {'q12b_water', 'q12b_water_mouth'}
    V, P, tags = [], [], []
    for o in root.objects:
        if o.type != 'MESH' or o.name in skip:
            continue
        mw, base = o.matrix_world, len(V)
        V.extend(mw @ v.co for v in o.data.vertices)
        for p in o.data.polygons:
            P.append([base + i for i in p.vertices]); tags.append(o.name)
    tree = BVHTree.FromPolygons(V, P)
    me = bpy.data.meshes['q12b_boat']
    bv = [v.co.copy() for v in me.vertices]
    bf = [list(p.vertices) for p in me.polygons]
    def measure(loc, yaw):
        M = Matrix.Translation(loc) @ Matrix.Rotation(yaw, 4, 'Z')
        W = [M @ v for v in bv]
        hits = sorted({tags[j] for _, j in BVHTree.FromPolygons(W, bf).overlap(tree)})
        best = (1e9, None)
        for v in W[::2]:
            l, _, idx, d = tree.find_nearest(v)
            if l is not None and d < best[0]:
                best = (round(d, 3), tags[idx], tuple(round(c, 2) for c in l))
        return hits, best
    res = {}
    for label in ('foil', 'down', 'side'):
        worst = (1e9,)
        for lb, loc, yaw in path_poses():
            if lb != label:
                continue
            hits, best = measure(loc, yaw)
            if hits or best[0] < worst[0]:
                worst = (best[0], tuple(round(c, 2) for c in loc), best[1], best[2], hits)
        res[label] = worst
    res['docked_B1'] = measure(*DOCKED)
    res['docked_B2'] = measure(Vector((6.75, -8.0, HULL_Z)), 0.0)
    return res

if __name__ == '__main__':
    objs, tris = build_boats()
    deck = DOCKED[0].z + 1.25
    print('docked deck Z', round(deck, 3), 'keel Z', round(DOCKED[0].z - 0.35, 3))
    print('tris per boat', tris, 'boat bounds', [round(v, 3) for v in bpy.data.objects['q12b_boat_arrive'].dimensions])
    bb = [Vector(c) for c in bpy.data.objects['q12b_boat_docked'].bound_box]
    print('boat local z', round(min(c.z for c in bb), 3), round(max(c.z for c in bb), 3), 'y', round(min(c.y for c in bb), 3), round(max(c.y for c in bb), 3))

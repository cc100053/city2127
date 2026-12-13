"""Pass 5 (2026-12-13): where the masterplan streets meet the 1.35 x Fuji TV -- road ends become kerbed forecourts.

Why: Fuji TV is locked by spec (1.35 x, civic frame, ~70 m from the real FCG building, DIMENSIONS.md). Its footprint
(X -69.75 .. 140.85, Y -148.9 .. -5.8) stands across the masterplan's R357 band (S face -> E face) and the end of the
road from the north, which the footprint cut left running into the building base (owner screenshot 1).

Options tried, in the brief's order: A move the building -- ruled out by the spec lock; B regenerate the band -- there is
no free corridor (DiverCity south and east); C underpass -- built (6 m deep trough, 7 % ramps, portals) and rejected:
the program draws the sea as one plane at y -0.8 (src/layout.ts), so any road below it renders under water (r1 review,
up_sw / up_ne); D elevated -- over a 170 m tower, no. So E: R357 traffic turns into the existing streets that already
meet each stub (west: the street along the S face to the west diagonal; north-east: the band's junction with the north
road), and every road end at the building becomes a forecourt:

    the carriageway stops 7 m short of the face at a 0.15 m granite kerb; the strip is paved (drop-off / pedestrian
    forecourt), with a stop line 2 m before the kerb, planters every 12 m along the kerb, and bollards every 1.8 m
    (detail file). Kerbs, markings and Empties in the strip go.

run(rep, roads, cut_objs, detail_objs, empties, coll, dcoll) -> (city objects, detail objects, legit zones for city_clash).
"""
import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

FUJI = (-69.75, 140.85, -148.9, -5.8)          # the 1.35 x footprint (build_city 'fuji' footprint_world)
DEPTH = 7.0                                     # forecourt depth in front of the face
KERB = .15


def _mat(name, rgb, rough=.8):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*rgb, 1)
        b.inputs['Roughness'].default_value = rough
    return m


def _road_bvh(objs):
    vs, fs = [], []
    for o in objs:
        mw = o.matrix_world
        base = len(vs)
        vs += [mw @ v.co for v in o.data.vertices]
        mats = [m.name if m else '' for m in o.data.materials]
        fs += [[base + i for i in p.vertices] for p in o.data.polygons
               if p.normal.z > .7 and mats[p.material_index].startswith(('z27_road', 'z27_asphalt'))]
    return BVHTree.FromPolygons(vs, fs) if fs else None


class _Mesh:
    def __init__(self):
        self.v, self.f, self.m, self.mats, self.key = [], [], [], [], {}

    def mi(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def quad(self, pts, mat):
        idx = []
        for p in pts:
            k = (round(p[0], 3), round(p[1], 3), round(p[2], 3))
            i = self.key.get(k)
            if i is None:
                i = self.key[k] = len(self.v)
                self.v.append(tuple(p))
            idx.append(i)
        if len(set(idx)) >= 3:
            self.f.append(tuple(idx))
            self.m.append(self.mi(mat))

    def box(self, c, a, o, ha, ho, z0, z1, mat):
        def P(sa, so, z):
            q = c + a * (sa * ha) + o * (so * ho)
            return (q.x, q.y, z)
        self.quad([P(-1, -1, z1), P(1, -1, z1), P(1, 1, z1), P(-1, 1, z1)], mat)
        for (s0, t0), (s1, t1) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
            self.quad([P(s0, t0, z0), P(s1, t1, z0), P(s1, t1, z1), P(s0, t0, z1)], mat)

    def obj(self, name, coll, group):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        for m in self.mats:
            me.materials.append(m)
        for p, mi in zip(me.polygons, self.m):
            p.material_index = mi
        uv = me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            for li in p.loop_indices:
                co = me.vertices[me.loops[li].vertex_index].co
                uv.data[li].uv = (co.x / 4.0 + co.z / 4.0, co.y / 4.0)
        me.validate()
        me.update()
        o = bpy.data.objects.new(name, me)
        coll.objects.link(o)
        o['z27_group'] = group
        return o


def _cut(o, origin, a, out, lo, hi, d0, d1, zmax):
    """Bisect o on the strip's four lines and delete faces centred in it (along a: lo .. hi, out: d0 .. d1) below zmax."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    mw = o.matrix_world
    bm.transform(mw)

    def loc(p):
        q = Vector((p.x, p.y)) - origin
        return q.dot(a), q.dot(out)

    def near_f(f):
        for v in f.verts:
            s, d = loc(v.co)
            if lo - 30 <= s <= hi + 30 and d0 - 30 <= d <= d1 + 30:
                return True
        return False
    for co, no in ((origin + a * lo, a), (origin + a * hi, a), (origin + out * d0, out), (origin + out * d1, out)):
        near = [f for f in bm.faces if near_f(f)]
        if not near:
            break
        geom = list({e for f in near for e in f.edges}) + list({v for f in near for v in f.verts}) + near
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(co.x, co.y, 0), plane_no=(no.x, no.y, 0))
    kill = []
    for f in bm.faces:
        c = f.calc_center_median()
        s, d = loc(c)
        if lo <= s <= hi and d0 <= d <= d1 and c.z < zmax:
            kill.append(f)
    if kill:
        bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.transform(mw.inverted())
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
    return len(kill)


def run(rep, roads, cut_objs, detail_objs, empties, coll, dcoll):
    mats = dict(pave=bpy.data.materials.get('z27_pave') or _mat('z27_pave', (.55, .53, .5)),
                kerb=bpy.data.materials.get('z27_granite') or _mat('z27_granite', (.6, .6, .6)),
                white=_mat('z27_mark_white', (.82, .82, .80), .6),
                hedge=bpy.data.materials.get('z27_hedge') or _mat('z27_hedge', (.12, .25, .1)),
                planter=bpy.data.materials.get('z27_stone') or _mat('z27_stone', (.5, .5, .5)),
                steel=bpy.data.materials.get('z27_metal') or _mat('z27_metal', (.35, .36, .38), .4))
    road = _road_bvh(roads)
    sides = (('W', Vector((FUJI[0], 0)), Vector((0, 1)), Vector((-1, 0)), FUJI[2], FUJI[3]),
             ('E', Vector((FUJI[1], 0)), Vector((0, 1)), Vector((1, 0)), FUJI[2], FUJI[3]),
             ('S', Vector((0, FUJI[2])), Vector((1, 0)), Vector((0, -1)), FUJI[0], FUJI[1]),
             ('N', Vector((0, FUJI[3])), Vector((1, 0)), Vector((0, 1)), FUJI[0], FUJI[1]))
    C, D = _Mesh(), _Mesh()
    ends, legit = [], []
    rep['cut'] = {}
    for name, origin, a, out, lo, hi in sides:
        # road presence 1 m in front of the face, every metre -> runs (gaps < 3 m bridged)
        runs, cur, gap = [], None, 0
        zs = {}
        s = lo
        while s <= hi:
            p = origin + a * s + out * 1.0
            h = road.ray_cast(Vector((p.x, p.y, 10)), Vector((0, 0, -1)), 20) if road else (None,)
            if h[0] is not None:
                zs[round(s)] = h[0].z
                if cur is None:
                    cur = [s, s]
                cur[1] = s
                gap = 0
            elif cur is not None:
                gap += 1
                if gap > 3:
                    runs.append(cur)
                    cur, gap = None, 0
            s += 1.0
        if cur is not None:
            runs.append(cur)
        for r0, r1 in runs:
            if r1 - r0 < 4.0:
                continue
            r0, r1 = max(lo, r0 - 1.0), min(hi, r1 + 1.0)
            zr = sorted(v for k, v in zs.items() if r0 - 1 <= k <= r1 + 1)
            zr = zr[len(zr) // 2] if zr else 0.0
            for o in cut_objs + detail_objs:
                n = _cut(o, origin, a, out, r0, r1, -.5, DEPTH, zr + 1.5)
                if n:
                    rep['cut'][o.name] = rep['cut'].get(o.name, 0) + n
            zt = zr + KERB

            def P(s_, d_, z_):
                q = origin + a * s_ + out * d_
                return (q.x, q.y, z_)
            # paved forecourt (to the face), kerb face at DEPTH, end faces
            C.quad([P(r0, 0, zt), P(r1, 0, zt), P(r1, DEPTH, zt), P(r0, DEPTH, zt)], mats['pave'])
            C.quad([P(r0, DEPTH, zr - .05), P(r1, DEPTH, zr - .05), P(r1, DEPTH, zt), P(r0, DEPTH, zt)], mats['kerb'])
            C.quad([P(r0, DEPTH - .3, zt + .005), P(r1, DEPTH - .3, zt + .005), P(r1, DEPTH, zt + .005), P(r0, DEPTH, zt + .005)], mats['kerb'])
            for se in (r0, r1):
                C.quad([P(se, 0, zr - .05), P(se, DEPTH, zr - .05), P(se, DEPTH, zt), P(se, 0, zt)], mats['kerb'])
            # stop line 2 m before the kerb on the carriageway
            C.quad([P(r0 + .5, DEPTH + 2.0, zr + .02), P(r1 - .5, DEPTH + 2.0, zr + .02), P(r1 - .5, DEPTH + 2.45, zr + .02),
                    P(r0 + .5, DEPTH + 2.45, zr + .02)], mats['white'])
            # planters (1.2 x 2.4 x .6, hedge top) every 12 m, 1.4 m behind the kerb
            k = r0 + 6.0
            while k < r1 - 3.0:
                q = origin + a * k + out * (DEPTH - 1.4)
                C.box(q, a, out, 1.2, .6, zt, zt + .55, mats['planter'])
                C.quad([P(k - 1.1, DEPTH - 1.9, zt + .6), P(k + 1.1, DEPTH - 1.9, zt + .6), P(k + 1.1, DEPTH - .9, zt + .6),
                        P(k - 1.1, DEPTH - .9, zt + .6)], mats['hedge'])
                k += 12.0
            # bollards (detail file) every 1.8 m, .5 m behind the kerb
            k = r0 + .9
            while k < r1:
                q = origin + a * k + out * (DEPTH - .5)
                D.box(q, a, out, .08, .08, zt, zt + .9, mats['steel'])
                k += 1.8
            ends.append(dict(face=name, from_m=round(r0, 1), to_m=round(r1, 1), road_z=round(zr, 2)))
            mid = origin + a * ((r0 + r1) / 2) + out * (DEPTH / 2)
            legit.append((mid.x, mid.y, (r1 - r0) / 2 + 4))
    # Empties (trees, lamps, parked props) left standing on the new forecourts
    gone = 0
    for e in list(empties):
        for name, origin, a, out, lo, hi in sides:
            q = Vector((e['loc'][0], e['loc'][1])) - origin
            s, d = q.dot(a), q.dot(out)
            if -.5 <= d <= DEPTH + 2.5 and any(x['face'] == name and x['from_m'] <= s <= x['to_m'] for x in ends):
                if e['name'].startswith('PROP27_'):
                    empties.remove(e)
                    ob = e.get('obj')
                    if ob is not None and ob.name in bpy.data.objects:
                        bpy.data.objects.remove(ob, do_unlink=True)
                    gone += 1
                break
    rep.update(forecourts=ends, depth_m=DEPTH, kerb_m=KERB, props_removed=gone,
               detour='R357 traffic turns at the S-face street (west) and at the band / north-road junction (north-east)')
    objs = [C.obj('Z27_A_fuji_forecourt', coll, 'roads')] if C.f else []
    dets = [D.obj('D27_fuji_bollards', dcoll, 'detail')] if D.f else []
    rep['tris'] = sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons)
    return objs, dets, legit

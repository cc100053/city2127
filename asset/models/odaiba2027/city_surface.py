"""Ground pass (2026-12-13): streets, paving, lawn and street furniture for the 2027 city.

Why: from above the 2027 island read as pale grey strips on a flat bright green. The masterplan draws each street as a
road strip (ROAD_*, 5-10 m) inside a sidewalk strip about 2 m wider (SIDEWALK_NETWORK), and the sidewalk lies 10 cm
higher, so every carriageway was covered by sidewalk stone (census of the built city: no asphalt visible from above).
Here, before city_ground conforms the layers:
  1. prepare(): every road face is recorded (axis, width, island, open ends) while the masterplan is intact; the road
     footprints are cut out of the paved layers above them (exact boolean, the cutter walls dropped), so each street
     shows its asphalt with a real kerb (city_ground.kerbs) down to it; secondary / access roads are cut under the
     major roads (no coplanar overlap where two asphalt tones meet); the masterplan's zero-width MAJOR_ROAD_MARKINGS go.
  2. ground_role() (called by build_city.retexture): one material role per ground layer and use (lawn, planting,
     sidewalk blocks, forecourt / plaza stone, promenade pavers, service asphalt, three road classes, kerbs, medians),
     paving laid along its own street (UV angle) and a low-frequency tone variation in the vertex colour.
  3. streets(): road markings for left-hand traffic (edge lines, lane / centre lines, junction approaches with
     crosswalk, stop line and lane arrows), L-gutters with grates, signals at junction approaches, tree pits; trees that
     stood on a carriageway go, lamps on one move to the kerb.
Colours: Commons daytime photos, samples in ~/city2127-evidence/odaiba2027-ground/refs (GROUND.md has the table).
"""
import math

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import intersect_point_quad_2d

import z27_geom as G
import z27_kit as K

ROADS = ('ROAD_MAJOR', 'ROAD_SECONDARY', 'ROAD_ACCESS')
ROAD_CLASS = {'ROAD_MAJOR': 'major', 'ROAD_SECONDARY': 'road', 'ROAD_ACCESS': 'access'}
CUT_LAYERS = ('SIDEWALK_NETWORK', 'PHASE03C_PLAZA', 'PHASE03C_SERVICE_AREA', 'PHASE03C_LANDSCAPE', 'WATERFRONT_PROMENADE',
              'PRIMARY_PLAZA_ACCENTS', 'BUILDING_PADS')
GRID_DEG = 33.5                       # the Daiba street grid (city_streets frames, DECKS / AQUA CiTY)

# layer -> role for the upward faces; vertical faces of paved layers are kerbs
# LAND_MAIN: what city_ground leaves of it is the coast fringe the clipped terrain grid misses (pass 2: it read as white
# saw teeth along the shore); it is lawn like the terrain, settled to the terrain height (city_env.settle_land)
LAYER_ROLE = {'TERRAIN_LOW_DENSITY': 'lawn27', 'LAND_MAIN': 'lawn27', 'SIDEWALK_NETWORK': 'walk_block',
              'BUILDING_PADS': 'forecourt', 'PHASE03C_PLAZA': 'plaza_stone', 'PRIMARY_PLAZA_ACCENTS': 'plaza_accent',
              'PHASE03C_SERVICE_AREA': 'asphalt_service', 'PHASE03C_LANDSCAPE': 'planting', 'WATERFRONT_PROMENADE': 'promenade',
              'COAST_REVETMENT': 'revetment', 'COAST_SEAWALL': 'revetment', 'ROAD_MAJOR': 'asphalt_major',
              'ROAD_SECONDARY': 'asphalt_road', 'ROAD_ACCESS': 'asphalt_service', 'SERVICE_BAY_MARKINGS': 'road_paint'}
ALONG = ('SIDEWALK_NETWORK', 'WATERFRONT_PROMENADE', 'LAND_MAIN') + ROADS     # paving / texture along the face's long edge
ON_GRID = ('BUILDING_PADS', 'PHASE03C_PLAZA', 'PRIMARY_PLAZA_ACCENTS', 'PHASE03C_SERVICE_AREA')
VARY = {'lawn27': 'lawn', 'planting': 'lawn', 'walk_block': 'pave', 'forecourt': 'pave', 'plaza_stone': 'pave', 'promenade': 'pave',
        'plaza_accent': 'pave', 'asphalt_major': 'asphalt', 'asphalt_road': 'asphalt', 'asphalt_service': 'asphalt'}

# environment pass 2: the お台場海浜公園 beach, from the GSI orthophoto (sand strip along the north shore, model metres)
BEACH = [(21, 278), (83, 344), (199, 419), (265, 501), (298, 592), (314, 592), (281, 476), (215, 394), (100, 311), (34, 262)]

STATE = dict(faces=[], tree=None, grid={}, fill=[], fill_tree=None)
# lifts over the road surface: the project's depth budget (city_ground: ~3 cm per depth step at 700 m) — paint and
# grates stand clear of the asphalt, the gutter band of the paint
LIFT = dict(gutter=.025, paint=.035, grate=.04, pit=.03)


# ------------------------------------------------------------------------------------------------ 1. prepare

def _record_roads():
    """Every road quad: left / right edges along its axis d (d canonical: x > 0), width, length, island, open ends."""
    import city_streets as CS
    out = []
    for name in ROADS:
        o = bpy.data.objects.get(name)
        if o is None:
            continue
        mw = o.matrix_world
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.faces.ensure_lookup_table()
        for isl_i, isl in enumerate(CS._islands(bm)):
            for f in isl:
                if len(f.verts) != 4:
                    continue
                vs = [(mw @ v.co).xy.copy() for v in f.verts]
                es = [(vs[i], vs[(i + 1) % 4], f.loops[i].edge) for i in range(4)]
                lon = max(es, key=lambda e: (e[1] - e[0]).length)
                # road pass 3: the axis from the topology. The build cuts strips into pieces shorter than they are wide
                # (the 10 m Wangan carriageway at (-91, -152) became 2 m 'cross streets' running across it: no corridor
                # fill, lane lines across the road). The edges a piece shares with the next piece of its strip are its
                # ends, so a side is an edge next to a shared one; the longest edge only for a lone face.
                sh = [len(e[2].link_faces) > 1 for e in es]
                ends_i = [i for i in range(4) if sh[i]]
                if len(ends_i) == 2 and (ends_i[1] - ends_i[0]) == 2:
                    lon = es[(ends_i[0] + 1) % 4]
                elif len(ends_i) == 1:
                    lon = es[(ends_i[0] + 1) % 4]
                d = (lon[1] - lon[0]).normalized()
                if d.x < -1e-6 or (abs(d.x) <= 1e-6 and d.y < 0):
                    d = -d
                n = Vector((-d.y, d.x))
                sides = [e for e in es if (e[1] - e[0]).length > 1e-3 and abs((e[1] - e[0]).normalized().dot(d)) > .85]
                ends = [e for e in es if e not in sides]
                if len(sides) != 2 or len(ends) != 2:
                    continue
                oriented = []
                for a, b, _e in sides:
                    oriented.append((a, b) if (b - a).dot(d) > 0 else (b, a))
                oriented.sort(key=lambda ab: -((ab[0] + ab[1]) / 2).dot(n))
                (L0, L1), (R0, R1) = oriented
                w = ((L0 + L1) / 2 - (R0 + R1) / 2).dot(n)
                if w < 2.0:
                    continue
                c = (L0 + L1 + R0 + R1) / 4
                opens = []
                for a, b, e in ends:
                    mid = (a + b) / 2
                    opens.append(((mid - c).dot(d) > 0, len(e.link_faces) == 1))
                end_open = {True: False, False: False}
                for at_end1, op in opens:
                    end_open[at_end1] = end_open[at_end1] or op
                out.append(dict(obj=name, cls=ROAD_CLASS[name], island=(name, isl_i), d=d, n=n, L0=L0, L1=L1, R0=R0, R1=R1,
                                w=w, length=((L1 + R1) / 2 - (L0 + R0) / 2).dot(d), c=c, open0=end_open[False], open1=end_open[True],
                                poly=[L0, L1, R1, R0]))
        bm.free()
    return out


def _tree2d(faces):
    vs, ps = [], []
    for f in faces:
        b = len(vs)
        vs += [Vector((p.x, p.y, 0.0)) for p in f['poly']]
        ps.append([b, b + 1, b + 2, b + 3])
    return BVHTree.FromPolygons(vs, ps) if ps else None


def road_at(x, y):
    """The recorded road face at (x, y) (before the cuts), or None."""
    t = STATE['tree']
    if t is None:
        return None
    h = t.ray_cast(Vector((x, y, 1.0)), Vector((0, 0, -1)), 2.0)
    return STATE['faces'][h[2]] if h[0] is not None else None


def _unrecorded_roads():
    """Road pass 3: upward ROAD_* faces that _record_roads skipped (kinked joints, trapezoids at strip ends, < 2 m):
    their real outlines, so the cut takes the walk stone off them too (in front of Nikko the walk lay over such a joint
    between two 10 m carriageway faces)."""
    out = []
    for name in ROADS:
        o = bpy.data.objects.get(name)
        if o is None:
            continue
        mw = o.matrix_world
        for p in o.data.polygons:
            if abs(p.normal.z) < .5 or p.area < .05:
                continue
            c = (mw @ p.center).xy
            if road_at(c.x, c.y) is not None:
                continue
            out.append(dict(poly=[(mw @ o.data.vertices[i].co).xy.copy() for i in p.vertices], raw=True))
    return out


def _prism(faces, name):
    bm = bmesh.new()
    for f in faces:
        pts = f['poly']
        s = sum(a.x * b.y - b.x * a.y for a, b in zip(pts, pts[1:] + pts[:1]))
        seq = pts if s > 0 else pts[::-1]
        n = len(seq)
        lo = [bm.verts.new((p.x, p.y, -4.0)) for p in seq]
        hi = [bm.verts.new((p.x, p.y, 4.0)) for p in seq]
        bm.faces.new(hi)
        bm.faces.new(lo[::-1])
        for i in range(n):
            bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _cut(o, cutter):
    """o minus the cutter volume (exact boolean); the cutter's walls the solver leaves in an open sheet are dropped."""
    up0 = sum(p.area for p in o.data.polygons if p.normal.z > .5)
    vert0 = sum(1 for p in o.data.polygons if abs(p.normal.z) <= .5)
    zs0 = [v.co.z for v in o.data.vertices]
    zlo, zhi = (min(zs0) - .3, max(zs0) + .3) if zs0 else (-1e9, 1e9)
    m = o.modifiers.new('z27_road_cut', 'BOOLEAN')
    m.operation, m.solver, m.object = 'DIFFERENCE', 'EXACT', cutter
    m.use_self, m.use_hole_tolerant = True, True
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.remove(m)
    old = o.data
    o.data = me
    bpy.data.meshes.remove(old)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    walls = [f for f in bm.faces if abs(f.normal.z) <= .5] if vert0 == 0 else []
    # road pass 3 (2026-12-12): the solver also leaves pieces of the cutter's caps (z -4 / +4) in the layer; city_ground
    # conforms every vertex to the terrain, so a cap piece rose to walk height and covered the road (the off-white over
    # the asphalt in front of Fuji TV / Nikko). Anything outside the layer's own height range goes.
    caps = [f for f in bm.faces if f not in walls and any(not zlo <= v.co.z <= zhi for v in f.verts)]
    rep_caps = len(caps)
    if walls or caps:
        bmesh.ops.delete(bm, geom=list(set(walls) | set(caps)), context='FACES')
    bm.to_mesh(o.data)
    bm.free()
    o.data.validate()                      # the exact solver can leave zero-area slivers on shared edges
    up1 =sum(p.area for p in o.data.polygons if p.normal.z > .5)
    return dict(up_m2_before=round(up0), up_m2_after=round(up1), removed_m2=round(up0 - up1), faces=len(o.data.polygons),
                cutter_cap_faces_removed=rep_caps)


GAP_MAX = 24.0          # longest masterplan gap a road strip is extended across (m)
PED_TOPS = ('PHASE03C_PLAZA', 'PRIMARY_PLAZA_ACCENTS', 'BUILDING_PADS', 'WATERFRONT_PROMENADE')


def _bridge_gaps(faces):
    """Environment pass 2 (2026-12-14): road strips that stop short. The masterplan draws many streets as separate strips
    with 1-24 m of sidewalk / lawn between a strip's open end and the next road (pale gaps, roads that end in the
    paving). An open end with no crossing street (no _junction) is extended along its axis to the first road it meets,
    0.5 m into it, when (a) all three probes (15 / 50 / 85 % of the width) meet a road within GAP_MAX and within 8 m of
    each other, (b) the corridor is under open sky to 4.5 m (no building, station or deck foot), (c) it stays on land
    and (d) less than a third of it crosses a pedestrian plaza / forecourt / promenade (those gaps are meant). The new
    quads join the strip's own layer, so they are recorded, cut, kerbed, retextured and marked like any road; an end
    already reached by another extension stops at it (no doubled asphalt)."""
    scn = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    added = []                                   # (poly 2D, obj)
    rep = dict(extended=0, length_m=0.0, rejected_cover=0, rejected_plaza=0, rejected_sea=0, rejected_probe=0)

    def in_added(q):
        return any(intersect_point_quad_2d(q, *p) for p, _o in added)

    def top(x, y):
        ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, Vector((x, y, 3.0)), Vector((0, 0, -1)), distance=8.0)
        return ob.name.split('.')[0] if ok else None
    for f in faces:
        for at1, op in ((False, f['open0']), (True, f['open1'])):
            if not op or _junction(f, at1) is not None:
                continue
            o = f['d'] if at1 else -f['d']
            Le, Re = (f['L1'], f['R1']) if at1 else (f['L0'], f['R0'])
            hits = []
            for t in (.15, .5, .85):
                p0 = Le.lerp(Re, t)
                k, hit = .5, None
                while k <= GAP_MAX:
                    q = p0 + o * k
                    r = road_at(q.x, q.y)
                    if (r is not None and r['island'] != f['island']) or in_added(q):
                        hit = k
                        break
                    k += .5
                hits.append(hit)
            if None in hits or max(hits) - min(hits) > 8.0 or min(hits) < 1.0:
                rep['rejected_probe'] += 1 if None not in hits or any(h is not None for h in hits) else 0
                continue
            kL, kR = hits[0] + .5, hits[2] + .5
            corridor = [Le.lerp(Re, t) + o * (k * s) for t, k in ((.15, kL), (.5, (kL + kR) / 2), (.85, kR))
                        for s in (.2, .4, .6, .8)]
            if any(scn.ray_cast(dg, Vector((q.x, q.y, .4)), Vector((0, 0, 1)), distance=4.5)[0] for q in corridor):
                rep['rejected_cover'] += 1
                continue
            tops = [top(q.x, q.y) for q in corridor]
            if any(t_ is None or t_.startswith('WATER') for t_ in tops):
                rep['rejected_sea'] += 1
                continue
            if sum(1 for t_ in tops if t_ in PED_TOPS) * 3 > len(tops):
                rep['rejected_plaza'] += 1
                continue
            ob = bpy.data.objects[f['obj']]
            mi = ob.matrix_world.inverted()
            me = ob.data
            # the end's own height (nearest vertices of the strip's end edge)
            zs = {}
            for v in me.vertices:
                w = ob.matrix_world @ v.co
                for key, p in (('L', Le), ('R', Re)):
                    dd = (w.xy - p).length
                    if dd < .05 and (key not in zs or dd < zs[key][0]):
                        zs[key] = (dd, w.z)
            if len(zs) < 2:
                continue
            zl, zr = zs['L'][1], zs['R'][1]
            quad = [Le, Le + o * kL, Re + o * kR, Re]
            bm = bmesh.new()
            bm.from_mesh(me)
            vs = [bm.verts.new(mi @ Vector((p.x, p.y, z))) for p, z in zip(quad, (zl, zl, zr, zr))]
            fc = bm.faces.new(vs)
            fc.normal_update()
            if fc.normal.z < 0:
                fc.normal_flip()
            if me.polygons:
                fc.material_index = me.polygons[0].material_index
            bm.to_mesh(me)
            bm.free()
            added.append(([Le, Le + o * kL, Re + o * kR, Re], f['obj']))
            rep['extended'] += 1
            rep['length_m'] += (kL + kR) / 2
    rep['length_m'] = round(rep['length_m'], 1)
    return rep


FILL_MAX = 9.0          # widest gap between two parallel carriageways that is one road corridor (m)
FILL_KERB = 3.5         # narrower: a raised planted median; wider: a hatched channelising zone (導流帯) on asphalt
FILL_WIDE = 24.0        # between two major carriageways a gap FILL_MAX-FILL_WIDE m is a wide planted median (trees stay)


def _side(f, toward):
    """The side (a, b along d) of road face f that faces the point `toward`."""
    return (f['L0'], f['L1']) if (toward - f['c']).dot(f['n']) > 0 else (f['R0'], f['R1'])


def _hit_line(p, v, a, b):
    """p + v * g meets the line a-b: (g, u along a-b) or None."""
    e = b - a
    den = v.x * e.y - v.y * e.x
    if abs(den) < 1e-9:
        return None
    w = a - p
    return (w.x * e.y - w.y * e.x) / den, (w.x * v.y - w.y * v.x) / den


NOT_COVER = ('ROADSIDE_TREE_INSTANCES', 'STREETLIGHT_INSTANCES', 'LANDSCAPE_TREE_GROUPS', 'PUBLIC_LIGHTING', 'PUBLIC_PLANTERS',
             'PUBLIC_BENCHES', 'PHASE03D_GUARDRAILS', 'TERRAIN_LOW_DENSITY', 'LAND_MAIN') + CUT_LAYERS
# (ground layers: where the ground stands above the 0.4 m ray start the ray met its underside: 1,361 m rejected, r3)


def _covered(scn, dg, p, h=4.5):
    """Something solid over p from 0.4 to h m (a building, deck, station or pier), not a street tree, lamp or bench."""
    o = Vector((p.x, p.y, .4))
    for _ in range(6):
        ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, o, Vector((0, 0, 1)), distance=h - o.z)
        if not ok:
            return None
        nm = ob.name.split('.')[0]
        if nm not in NOT_COVER and not nm.startswith(ROADS):
            return nm
        o = loc + Vector((0, 0, .01))
        if o.z >= h:
            return None
    return None


def _fill_corridors(faces):
    """Road pass 3 (2026-12-12): one corridor, not strips. The masterplan draws the Wangan / Daiba-route corridor in front
    of Fuji TV and Grand Nikko (and other dual carriageways) as separate 5-7 m road strips, each wrapped in its own
    sidewalk strip, with terrain between: after the cut, bands of sidewalk stone and lawn ran between the carriageways and
    across the corridor (the 'off-white ground through the asphalt'). Here every pair of parallel road faces (within
    20 deg) whose facing sides lie 0.25-9 m apart over at least 2 m is joined by a fill quad on the gap: no other road in
    it, on land, under open sky (a Yurikamome pier may stand in it) and not a pedestrian plaza. The quads join
    ROAD_MAJOR (asphalt, conformed with the roads, cut out of the walks); they are not recorded as roads (no lanes on
    them): streets() lays a raised planted median on gaps under FILL_KERB m and a hatched channelising zone on wider ones."""
    scn = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    rep = dict(fills=0, area_m2=0.0, median=0, hatched=0, rejected_road=0, rejected_cover=0, rejected_sea=0, rejected_plaza=0)
    fills = []
    grid = STATE['grid']

    def top(x, y):
        ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, Vector((x, y, 3.0)), Vector((0, 0, -1)), distance=8.0)
        return ob.name.split('.')[0] if ok else None
    seen = set()
    for i, A in enumerate(faces):
        xs, ys = [p.x for p in A['poly']], [p.y for p in A['poly']]
        near = set()
        for cx in range(math.floor((min(xs) - FILL_WIDE) / CELL), math.floor((max(xs) + FILL_WIDE) / CELL) + 1):
            for cy in range(math.floor((min(ys) - FILL_WIDE) / CELL), math.floor((max(ys) + FILL_WIDE) / CELL) + 1):
                near.update(grid.get((cx, cy), ()))
        for j in near:
            if j <= i or (i, j) in seen:
                continue
            seen.add((i, j))
            B = faces[j]
            # r5: not 'another island': in the build the site cuts weld the corridor's strips into one island; faces of one
            # strip touch (gap < 0.05 m) and are skipped by the gap test
            if abs(A['d'].dot(B['d'])) < .87:      # r4: 30 deg (gores of slip roads)
                continue
            # two major carriageways: the corridor may carry a wide planted median (in front of Fuji TV / Nikko ~20 m)
            gmax = FILL_WIDE if A['cls'] == B['cls'] == 'major' else FILL_MAX
            a0, a1 = _side(A, B['c'])
            b0, b1 = _side(B, A['c'])
            d = (a1 - a0)
            La = d.length
            if La < 2.0:
                continue
            d = d / La
            v = Vector((-d.y, d.x))
            if (B['c'] - A['c']).dot(v) < 0:
                v = -v
            pb = sorted(((b0 - a0).dot(d), (b1 - a0).dot(d)))
            s0, s1 = max(0.0, pb[0]), min(La, pb[1])
            if s1 - s0 < 2.0:
                continue
            # r2: judged metre by metre, every continuous good run becomes a fill (a crossing street, a pier, a taper
            # past FILL_MAX only interrupt it)
            n_ = max(2, int(math.ceil(s1 - s0)) + 1)
            ok_s = []
            for k_ in range(n_):
                s = s0 + (s1 - s0) * k_ / (n_ - 1)
                h = _hit_line(a0 + d * s, v, b0, b1)
                why = None
                if h is None or not (.05 < h[0] < gmax and -.02 <= h[1] <= 1.02):
                    why = 'gap'
                else:
                    pa = a0 + d * s
                    pts = [pa + v * (h[0] * u) for u in (.2, .5, .8)]
                    # r4: a crossing secondary / access street in the gap is cut under the fill (junction boxes);
                    # a parallel strip or a major road there stops it
                    if any((lambda r: r is not None and (r['cls'] == 'major' or abs(r['d'].dot(d)) > .87))(road_at(q.x, q.y))
                           for q in pts):
                        why = 'road'
                    elif any(intersect_point_quad_2d(pts[1], *f_['poly']) for f_ in fills):
                        why = 'filled'
                    elif _covered(scn, dg, pts[1]):
                        why = 'cover'
                        cb = rep.setdefault('cover_by', {})
                        nm_ = _covered(scn, dg, pts[1])
                        cb[nm_] = cb.get(nm_, 0) + 1
                    else:
                        t_ = top(pts[1].x, pts[1].y)
                        if t_ is None or t_.startswith('WATER'):
                            why = 'sea'
                        elif t_ in PED_TOPS:
                            why = 'plaza'
                if why and why not in ('gap', 'filled'):
                    rep['rejected_' + why] = rep.get('rejected_' + why, 0) + 1
                ok_s.append((s, h[0] if h else 0.0, why is None))
            runs, cur = [], []
            for item in ok_s + [(None, 0.0, False)]:
                if item[2]:
                    cur.append(item)
                else:
                    if len(cur) >= 2 and cur[-1][0] - cur[0][0] >= 2.0:
                        runs.append(cur)
                    cur = []
            for run in runs:
                (sa, ga, _), (sb, gb, _) = run[0], run[-1]
                pa0, pa1 = a0 + d * sa, a0 + d * sb
                pq0, pq1 = pa0 + v * ga, pa1 + v * gb
                gap = (ga + gb) / 2
                kind = 'median' if gap < FILL_KERB or gap >= FILL_MAX else 'hatch'
                fills.append(dict(poly=[pa0, pa1, pq1, pq0], gap=gap, kind=kind, d=d,
                                  v=v, a=(pa0, pa1), b=(pq0, pq1), z=A['obj'], pair=(i, j)))
                rep['fills'] += 1
                rep['area_m2'] += gap * (sb - sa)
                rep['median' if kind == 'median' else 'hatched'] += 1
    # into ROAD_MAJOR: asphalt like the roads, conformed with them
    ob = bpy.data.objects.get('ROAD_MAJOR')
    if ob is not None and fills:
        mi = ob.matrix_world.inverted()
        me = ob.data
        z0 = sum((ob.matrix_world @ v_.co).z for v_ in me.vertices) / max(1, len(me.vertices))
        bm = bmesh.new()
        bm.from_mesh(me)
        for f_ in fills:
            vs = [bm.verts.new(mi @ Vector((p.x, p.y, z0))) for p in f_['poly']]
            fc = bm.faces.new(vs)
            fc.normal_update()
            if fc.normal.z < 0:
                fc.normal_flip()
            if me.polygons:
                fc.material_index = me.polygons[0].material_index
        bm.to_mesh(me)
        bm.free()
    rep['area_m2'] = round(rep['area_m2'])
    STATE['fill'] = fills
    STATE['fill_tree'] = _tree2d(fills)
    return rep


def on_fill(x, y):
    """The corridor fill (median / channelising zone) at (x, y), or None."""
    t = STATE.get('fill_tree')
    if t is None:
        return None
    h = t.ray_cast(Vector((x, y, 1.0)), Vector((0, 0, -1)), 2.0)
    return STATE['fill'][h[2]] if h[0] is not None else None


def _still_covered(polys):
    """Road / fill footprints that a paved layer still lies over after the cut: 9 samples a face; returns
    {layer: [face, ...]}."""
    scn = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    out = {}
    for f in polys:
        q = f['poly']
        hit = None
        if len(q) == 4:
            nt = max(3, int(math.ceil((q[1] - q[0]).length / 4.0)))      # every 4 m along (a 204 m face hid 10 m)
            pts = [q[0].lerp(q[1], t).lerp(q[3].lerp(q[2], t), u) for t in [(.5 + k) / nt for k in range(nt)]
                   for u in (.08, .5, .92)]
        else:                                                           # an unrecorded n-gon: centre and toward each corner
            c0 = sum(q, Vector((0.0, 0.0))) / len(q)
            pts = [c0] + [c0.lerp(v_, .8) for v_ in q]
        for p in pts:
            if True:
                o = Vector((p.x, p.y, 3.0))
                for _ in range(8):           # through street trees / lamps / benches to the first ground layer or road
                    ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, o, Vector((0, 0, -1)), distance=6.0)
                    nm = ob.name.split('.')[0] if ok else ''
                    if not ok or nm in CUT_LAYERS or nm in ROADS or nm in ('TERRAIN_LOW_DENSITY', 'LAND_MAIN') or loc.z < -1.0:
                        break
                    o = loc + Vector((0, 0, -.002))
                if nm in CUT_LAYERS:
                    hit = nm
                    break
            if hit:
                break
        if hit:
            out.setdefault(hit, []).append(f)
    return out


def _recut(polys):
    """Road pass 3 (2026-12-12): the exact boolean with one cutter of ~900 overlapping prisms leaves pieces uncut (in front
    of Nikko the walk stone still lay over 10 m carriageways, measured: pave at -0.19 over road at -0.29). Every footprint
    still covered is cut again with a cutter of only those faces, up to three rounds; what is left is reported."""
    obj = bpy.data.objects
    rep = []
    for rnd in range(3):
        cov = _still_covered(polys)
        rep.append({k: len(v) for k, v in cov.items()})
        if not cov:
            break
        for n, fs in cov.items():
            _clip_out(obj[n], fs)
    return rep


def _clip_out(o, polys):
    """Remove the parts of layer o over the footprints: split its faces along each footprint's four sides (bisect,
    vertical planes) and delete the faces whose centre lies inside. Deterministic where the exact boolean's winding test
    failed."""
    mw = o.matrix_world
    mi = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for f in polys:
        q = _ccw([Vector(p[:2]) for p in f['poly']])
        nq = len(q)
        xs, ys = [p.x for p in q], [p.y for p in q]
        lo, hi = Vector((min(xs) - 1, min(ys) - 1)), Vector((max(xs) + 1, max(ys) + 1))

        def near(face):
            c = mw @ face.calc_center_median()
            return lo.x <= c.x <= hi.x and lo.y <= c.y <= hi.y or any(
                lo.x <= (mw @ v.co).x <= hi.x and lo.y <= (mw @ v.co).y <= hi.y for v in face.verts)
        for i in range(nq):
            a, b_ = q[i], q[(i + 1) % nq]
            e = b_ - a
            if e.length < 1e-4:
                continue
            nrm = Vector((e.y, -e.x, 0.0)).normalized()          # outward of a CCW polygon
            sel = [fc for fc in bm.faces if near(fc)]
            if not sel:
                break
            geom = list({v for fc in sel for v in fc.verts}) + list({ed for fc in sel for ed in fc.edges}) + sel
            co = mi @ Vector((a.x, a.y, 0.0))
            no = (mi.to_3x3() @ nrm).normalized()
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no, clear_inner=False, clear_outer=False)
        kill = []
        for fc in bm.faces:
            c = mw @ fc.calc_center_median()
            if lo.x <= c.x <= hi.x and lo.y <= c.y <= hi.y and abs(fc.normal.z) > .5 and \
                    G.point_in_poly((c.x, c.y), [(v_.x, v_.y) for v_ in q]):
                kill.append(fc)
        if kill:
            bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.to_mesh(o.data)
    bm.free()
    o.data.validate()


def prepare():
    obj = bpy.data.objects
    faces = _record_roads()
    STATE['faces'] = faces
    STATE['tree'] = _tree2d(faces)
    STATE['grid'] = _grid(faces)
    gaps = _bridge_gaps(faces)
    if gaps['extended']:                      # record again: the extensions are roads like any other
        faces = _record_roads()
        STATE['faces'] = faces
        STATE['tree'] = _tree2d(faces)
        STATE['grid'] = _grid(faces)
    corridor = _fill_corridors(faces)
    rep =dict(road_faces=len(faces), by_class={k: sum(1 for f in faces if f['cls'] == k) for k in ('major', 'road', 'access')},
              gaps_bridged=gaps, corridor_fill=corridor)
    mk = obj.get('MAJOR_ROAD_MARKINGS')
    if mk is not None:
        rep['masterplan_markings_removed'] = len(mk.data.polygons)
        obj.remove(mk, do_unlink=True)
    raw = _unrecorded_roads()
    rep['unrecorded_road_faces'] = len(raw)
    cut_all = _prism(faces + STATE['fill'] + raw, 'Z27TMP_cut_roads')
    cut_major = _prism([f for f in faces if f['cls'] == 'major'] + STATE['fill'], 'Z27TMP_cut_major')
    cut_mr = _prism([f for f in faces if f['cls'] in ('major', 'road')] + STATE['fill'], 'Z27TMP_cut_major_road')
    rep['cut'] = {}
    for n in CUT_LAYERS:
        if n in obj:
            rep['cut'][n] = _cut(obj[n], cut_all)
    rep['recut'] = _recut(faces + STATE['fill'] + raw)
    if 'ROAD_SECONDARY' in obj:
        rep['cut']['ROAD_SECONDARY'] = _cut(obj['ROAD_SECONDARY'], cut_major)
    if 'ROAD_ACCESS' in obj:
        rep['cut']['ROAD_ACCESS'] = _cut(obj['ROAD_ACCESS'], cut_mr)
    for c in (cut_all, cut_major, cut_mr):
        me = c.data
        obj.remove(c, do_unlink=True)
        bpy.data.meshes.remove(me)
    return rep


# ------------------------------------------------------------------------------------------------ 2. ground roles

def _hash(i, j, seed):
    h = (i * 374761393 + j * 668265263 + seed * 2147483647) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFF) / 65535.0


def vnoise(x, y, s, seed):
    """Smooth value noise in -1..1, cell s metres."""
    gx, gy = x / s, y / s
    i, j = math.floor(gx), math.floor(gy)
    fx, fy = gx - i, gy - j
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a = _hash(i, j, seed) * (1 - fx) + _hash(i + 1, j, seed) * fx
    b = _hash(i, j + 1, seed) * (1 - fx) + _hash(i + 1, j + 1, seed) * fx
    return (a * (1 - fy) + b * fy) * 2 - 1


def vary(role, x, y):
    """RGB multipliers for the vertex tint: lawn patches (light / dark, a drier yellow cast), paving and asphalt tone."""
    k = VARY.get(role)
    if k == 'lawn':
        m = 1 + .20 * vnoise(x, y, 37.0, 1) + .09 * vnoise(x, y, 9.0, 2)
        dry = max(0.0, vnoise(x, y, 61.0, 3))
        return (m * (1 + .07 * dry), m * (1 + .01 * dry), m * (1 - .08 * dry))
    if k == 'pave':
        m = 1 + .05 * vnoise(x, y, 11.0, 4)
        return (m, m, m)
    if k == 'asphalt':
        m = 1 + .07 * vnoise(x, y, 17.0, 5) + .03 * vnoise(x, y, 4.0, 6)
        return (m, m, m)
    return None


def _median(c):
    """A paved face between two carriageways (a median): road within 6 m on one side and again on the far side."""
    t = STATE['tree']
    if t is None:
        return False
    p, _n, idx, dist = t.find_nearest(Vector((c.x, c.y, 0.0)), 6.0)
    if p is None or dist < .05:
        return False
    v = Vector((c.x - p.x, c.y - p.y))
    if v.length < 1e-3:
        return False
    v.normalize()
    f0 = STATE['faces'][idx]
    for k in (2.0, 4.0, 6.0, 8.0):
        r = road_at(c.x + v.x * k, c.y + v.y * k)
        if r is not None and r['island'] != f0['island'] and abs(r['d'].dot(f0['d'])) > .8:
            return True
    return False


def _median_face(f):
    """Road pass 3: a walk-stone face lying between carriageways: of samples over the face (centre and toward each
    corner) that are not on a road, at least 3 and 80 % have carriageway within 9 m on two opposite sides. (A
    centre-only test turned the U-shaped walk pieces that wrap a street into medians.)"""
    c = f.calc_center_median()
    pts = [c] + [c.lerp(v.co, .75) for v in f.verts]
    off = [p for p in pts if road_at(p.x, p.y) is None and on_fill(p.x, p.y) is None]
    if len(off) < 3:
        return False
    return sum(1 for p in off if _between_roads(p)) >= .8 * len(off)


def _between_roads(c, reach=9.0):
    """Road pass 3: carriageway (or corridor fill) within `reach` m on two opposite sides of c, in any of 12 directions:
    a strip of walk stone between carriageways is a median, not a sidewalk (it read as off-white bands through the
    corridor)."""
    def road(x, y):
        return road_at(x, y) is not None or on_fill(x, y) is not None
    for k in range(12):
        a = math.pi * k / 12
        u = Vector((math.cos(a), math.sin(a)))
        hit = 0
        for sg in (1, -1):
            s = 1.0
            while s <= reach:
                q = Vector((c.x, c.y)) + u * (sg * s)
                if road(q.x, q.y):
                    hit += 1
                    break
                s += 1.0
        if hit == 2:
            return True
    return False


def ground_role(oname, f):
    """(role, uv angle in degrees or None) for a face of a masterplan ground layer, or None (classify() decides)."""
    base = oname.split('.')[0]
    role = LAYER_ROLE.get(base)
    if role is None:
        return None
    nz = f.normal.z
    if abs(nz) <= .5:
        if base in ROADS:
            return 'gutter', None
        if base in ('TERRAIN_LOW_DENSITY', 'SERVICE_BAY_MARKINGS'):
            return role, None
        return 'kerb', None
    if base in ('PHASE03C_PLAZA', 'SIDEWALK_NETWORK') and (_median(f.calc_center_median()) or _median_face(f)):
        return 'median', None
    if base in ('TERRAIN_LOW_DENSITY', 'LAND_MAIN'):
        c = f.calc_center_median()
        if G.point_in_poly((c.x, c.y), BEACH):
            return 'beach_sand', 20.0
    ang = None
    if base in ALONG:
        lon = max(f.edges, key=lambda e: e.calc_length())
        dv = lon.verts[1].co - lon.verts[0].co
        ang = math.degrees(math.atan2(dv.y, dv.x))
    elif base in ON_GRID:
        ang = GRID_DEG
    return role, ang


# ------------------------------------------------------------------------------------------------ 3. streets

LANE = 3.25


def _lane_count(w):
    return max(1, int(round((w - 1.0) / LANE)))


def _traffic(f):
    """'two' or the travel direction (Vector) of a one-way carriageway (left-hand traffic: of a pair, the strip on the
    left of a direction carries it)."""
    left = right = 0
    reach = 45.0 if f['cls'] == 'major' else 24.0
    k = 1.5
    while k <= reach:
        for sgn in (1, -1):
            p = f['c'] + f['n'] * sgn * (f['w'] / 2 + k)
            r = road_at(p.x, p.y)
            if r is not None and r['island'] != f['island'] and abs(r['d'].dot(f['d'])) > .8:
                if sgn > 0:
                    left += 1
                else:
                    right += 1
        k += 1.5
    if left == 0 and right == 0:
        return 'two'
    if min(left, right) == 0 or abs(left - right) >= 3:
        return -f['d'] if left > right else f['d'].copy()
    return 'two'


def _junction(f, at_end1):
    """At an open end: is a crossing street there? Returns the distance back from the end edge to the mouth (where the
    crossing street's surface stops), or None."""
    o = f['d'] if at_end1 else -f['d']
    mid = (f['L1'] + f['R1']) / 2 if at_end1 else (f['L0'] + f['R0']) / 2
    hit = False
    for k in (-2.0, 1.5, 3.0, 5.0, 8.0, 11.0, 14.0):
        for s in (-.3, 0.0, .3):
            p = mid + o * k + f['n'] * (s * f['w'])
            r = road_at(p.x, p.y)
            if r is not None and r['island'] != f['island'] and abs(r['d'].dot(o)) < .6:
                hit = True
                break
        if hit:
            break
    if not hit:
        return None
    back = 0.0
    while back < 30.0:
        p = mid - o * back
        r = road_at(p.x, p.y)
        inside_other = False
        for s in (-.3, 0.0, .3):
            q = p + f['n'] * (s * f['w'])
            for rr in _all_at(q.x, q.y):
                if rr['island'] != f['island'] and abs(rr['d'].dot(o)) < .6:
                    inside_other = True
        if not inside_other:
            return back
        back += .5
    return back


CELL = 16.0


def _grid(faces):
    g = {}
    for i, f in enumerate(faces):
        xs, ys = [p.x for p in f['poly']], [p.y for p in f['poly']]
        for cx in range(math.floor(min(xs) / CELL), math.floor(max(xs) / CELL) + 1):
            for cy in range(math.floor(min(ys) / CELL), math.floor(max(ys) / CELL) + 1):
                g.setdefault((cx, cy), []).append(i)
    return g


def _all_at(x, y):
    """Every recorded road face at (x, y) (strips overlap at junctions; a BVH ray stops at the first)."""
    out = []
    p = Vector((x, y))
    for i in STATE['grid'].get((math.floor(x / CELL), math.floor(y / CELL)), ()):
        q = STATE['faces'][i]['poly']
        if intersect_point_quad_2d(p, q[0], q[1], q[2], q[3]):
            out.append(STATE['faces'][i])
    return out


class Surf:
    """Top z of the conformed road layers (ROAD_*) at (x, y)."""

    def __init__(self):
        vs, ps = [], []
        for o in bpy.data.objects:
            if o.type != 'MESH' or o.name.split('.')[0] not in ROADS:
                continue
            mw = o.matrix_world
            b = len(vs)
            vs += [mw @ v.co for v in o.data.vertices]
            ps += [[b + i for i in p.vertices] for p in o.data.polygons]
        self.t = BVHTree.FromPolygons(vs, ps) if ps else None

    def z(self, x, y):
        if self.t is None:
            return None
        h = self.t.ray_cast(Vector((x, y, 40.0)), Vector((0, 0, -1)), 80.0)
        return h[0].z if h[0] is not None else None


def _ccw(pts):
    s = sum(a.x * b.y - b.x * a.y for a, b in zip(pts, pts[1:] + pts[:1]))
    return pts if s > 0 else pts[::-1]


class Strip:
    """One recorded road face as a frame: t (0..1 along d), a (m from the left edge toward the right edge)."""

    def __init__(self, f):
        self.f = f
        self.L = f['length']

    def width(self, t):
        f = self.f
        return (f['R0'].lerp(f['R1'], t) - f['L0'].lerp(f['L1'], t)).length

    def P(self, t, a):
        f = self.f
        lt, rt = f['L0'].lerp(f['L1'], t), f['R0'].lerp(f['R1'], t)
        return lt + (rt - lt).normalized() * a

    def band(self, t0, t1, a_of):
        """Quad from t0 to t1 between the laterals a_of(width) -> (a0, a1)."""
        (a00, a01), (a10, a11) = a_of(self.width(t0)), a_of(self.width(t1))
        return [self.P(t0, a00), self.P(t1, a10), self.P(t1, a11), self.P(t0, a01)]


def streets(M, coll, empties, report):
    """Markings, L-gutters with grates, signals and tree pits on the conformed streets; returns the merged object."""
    G.set_grid(0.0, (0.0, 0.0))
    b = K.B(M)
    g = 'STREET27'
    surf = Surf()
    faces = STATE['faces']
    cnt = dict(line_pieces=0, dashes=0, crosswalk_bars=0, stop_lines=0, arrows=0, gutter_pieces=0, grates=0, signals=0,
               junction_ends=0, two_way=0, one_way=0)

    def put(role, pts, lift):
        out = []
        for p in _ccw(list(pts)):
            z = surf.z(p.x, p.y)
            if z is None:
                return False
            out.append((p.x, p.y, z + lift))
        b.a(g, role).face(out)
        return True

    def own(f, p):
        r = _all_at(p.x, p.y)
        return bool(r) and all(rr['island'] == f['island'] for rr in r)

    traffic = [_traffic(f) for f in faces]
    zones, xwalk_done = [], set()                 # crosswalk areas (the corridor medians / hatching stop at them)
    for f, tr in zip(faces, traffic):
        cnt['two_way' if isinstance(tr, str) else 'one_way'] += 1
        S = Strip(f)
        w, Lf = f['w'], S.L
        if Lf < 1.0:
            continue
        e = .5 if w >= 6.5 else .3                       # edge line (車道外側線) offset from the kerb line
        lw = .20 if f['cls'] == 'major' else .15
        dash_on, period = (8.0, 20.0) if f['cls'] == 'major' else (5.0, 10.0)
        g0 = ((f['L0'] + f['R0']) / 2).dot(f['d'])      # start of the face along d: dashes line up face to face
        junc = {}
        for at1, op in ((False, f['open0']), (True, f['open1'])):
            if op:
                mb = _junction(f, at1)
                if mb is not None:
                    junc[at1] = mb

        def near_junction(s, extra, junc=junc, Lf=Lf):
            return any(((Lf - s) if at1 else s) < mb + extra for at1, mb in junc.items())
        lines = [(lambda wl, e=e: e, True, 'edge'), (lambda wl, e=e: wl - e, True, 'edge')]
        if isinstance(tr, str):
            if w >= 5.5:
                lines.append((lambda wl: wl / 2, True, 'centre'))
        else:
            nl = _lane_count(w)
            lines += [(lambda wl, i=i, nl=nl, e=e: e + (wl - 2 * e) * i / nl, False, 'lane') for i in range(1, nl)]
        for lat, solid, kind in lines:
            extra = 5.4 if kind == 'edge' else 7.5
            spans = []
            if solid:
                n = max(1, int(math.ceil(Lf / 3.0)))
                spans = [(i * Lf / n, (i + 1) * Lf / n) for i in range(n)]
            else:
                s = 0.0
                while s < Lf - 1e-6:
                    ph = (g0 + s) % period
                    if ph < dash_on:
                        s1 = min(Lf, s + dash_on - ph)
                        spans.append((s, s1))
                        s = s1
                    else:
                        s = min(Lf, s + period - ph)
            for s0, s1 in spans:
                if s1 - s0 < .3 or near_junction((s0 + s1) / 2, extra):
                    continue
                tm = (s0 + s1) / 2 / Lf
                if not own(f, S.P(tm, lat(S.width(tm)))):
                    continue
                if put('road_paint', S.band(s0 / Lf, s1 / Lf, lambda wl, lat=lat: (lat(wl) - lw / 2, lat(wl) + lw / 2)), LIFT['paint']):
                    cnt['line_pieces' if solid else 'dashes'] += 1
        # L-gutters: 0.4 m concrete band along both kerbs (not across the junction overlaps, not on a side that opens
        # onto a corridor fill: that side has no kerb)
        def kerbside(tm, a_of):
            wl = S.width(tm)
            a = -.6 if a_of(wl)[0] < wl / 2 else wl + .6
            q = S.P(tm, a)
            return on_fill(q.x, q.y) is None
        n = max(1, int(math.ceil(Lf / 3.0)))
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            for a_of in ((lambda wl: (0.0, .4)), (lambda wl: (wl - .4, wl))):
                tm = (t0 + t1) / 2
                a0, a1 = a_of(S.width(tm))
                if not kerbside(tm, a_of):
                    cnt['gutter_on_fill_skipped'] = cnt.get('gutter_on_fill_skipped', 0) + 1
                    continue
                if own(f, S.P(tm, (a0 + a1) / 2)) and put('gutter', S.band(t0, t1, a_of), LIFT['gutter']):
                    cnt['gutter_pieces'] += 1
        # grates (集水桝) in the gutter every 20 m
        s = (20.0 - (g0 % 20.0)) % 20.0
        while s < Lf - .8:
            if not near_junction(s, 8.0):
                for a_of in ((lambda wl: (.05, .38)), (lambda wl: (wl - .38, wl - .05))):
                    tm = (s + .4) / Lf
                    a0, a1 = a_of(S.width(tm))
                    if kerbside(tm, a_of) and own(f, S.P(tm, (a0 + a1) / 2)) and put('grate', S.band(s / Lf, (s + .8) / Lf, a_of), LIFT['grate']):
                        cnt['grates'] += 1
            s += 20.0
        # junction approaches: crosswalk, stop line, lane arrows, signal
        for at1, mb in junc.items():
            cnt['junction_ends'] += 1
            o = f['d'] if at1 else -f['d']
            lft = Vector((-o.y, o.x))
            mid = (f['L1'] + f['R1']) / 2 if at1 else (f['L0'] + f['R0']) / 2
            hw = w / 2

            def at(back, q, o=o, lft=lft, mid=mid):
                return mid - o * back + lft * q

            def rect(role, b0, b1, q0, q1, at=at):
                return put(role, [at(b0, q0), at(b0, q1), at(b1, q1), at(b1, q0)], LIFT['paint'])
            if Lf + mb < 6.0:
                continue
            # 横断歩道: 0.45 m bars along the travel, 0.45 m gaps, 4 m long, 1 m back from the mouth
            q = -hw + .6
            while q + .45 <= hw - .5:
                if rect('road_paint', mb + 1.0, mb + 5.0, q, q + .45):
                    cnt['crosswalk_bars'] += 1
                q += .9
            # the crosswalk goes on across a corridor fill beside the strip (once per fill and mouth)
            zones.append([at(mb + .3, -hw - FILL_MAX), at(mb + .3, hw + FILL_MAX), at(mb + 5.7, hw + FILL_MAX),
                          at(mb + 5.7, -hw - FILL_MAX)])
            for sg in (1, -1):
                pf = at(mb + 3.0, sg * (hw + 1.0))
                fl = on_fill(pf.x, pf.y)
                if fl is None:
                    continue
                key = (id(fl), round(pf.x / 6), round(pf.y / 6))
                if key in xwalk_done:
                    continue
                xwalk_done.add(key)
                qq = hw + .45
                while qq + .45 <= hw + FILL_MAX:
                    c0, c1 = at(mb + 3.0, sg * qq), at(mb + 3.0, sg * (qq + .45))
                    if on_fill(c0.x, c0.y) is None or on_fill(c1.x, c1.y) is None:
                        if qq > hw + 1.5:
                            break
                    elif rect('road_paint', mb + 1.0, mb + 5.0, min(sg * qq, sg * (qq + .45)), max(sg * qq, sg * (qq + .45))):
                        cnt['crosswalk_bars_fill'] = cnt.get('crosswalk_bars_fill', 0) + 1
                    qq += .9
            # 警告ブロック: two rows of 0.3 m dot blocks on each walk at the crosswalk ends, 0.3 m back from the kerb
            for q0_, q1_ in ((hw + .3, hw + .9), (-hw - .9, -hw - .3)):
                cnt['tactile_blocks'] = cnt.get('tactile_blocks', 0) + tactile_pad(b, g, at, mb + 1.0, mb + 5.0, q0_, q1_)
            approach = isinstance(tr, str) or tr.dot(o) > 0
            if not approach or Lf + mb < 9.0:
                continue
            if isinstance(tr, str):
                q0, q1 = .1, hw - .3                      # the left half: keep left
                nl = max(1, int(round((hw - .5) / LANE)))
                lanes = [.1 + (hw - .6) * (i + .5) / nl for i in range(nl)]
            else:
                q0, q1 = -hw + .3, hw - .3
                nl = _lane_count(w)
                lanes = [-hw + .5 + (w - 1.0) * (i + .5) / nl for i in range(nl)]
            if rect('road_paint', mb + 7.0, mb + 7.45, q0, q1):       # 停止線
                cnt['stop_lines'] += 1
            if Lf + mb >= 20.0:                                       # lane arrows, 5 m, the head 12.5 m back
                b0 = mb + 12.5
                for i, qc in enumerate(sorted(lanes)):
                    if rect('road_paint', b0 + 1.6, b0 + 5.0, qc - .08, qc + .08):
                        cnt['arrows'] += 1
                    put('road_paint', [at(b0, qc), at(b0 + 1.6, qc + .45), at(b0 + 1.6, qc - .45)], LIFT['paint'])
                    if i == len(lanes) - 1:                           # the leftmost lane: straight + left turn
                        s0, s1 = at(b0 + 3.4, qc), at(b0 + 2.3, qc + .85)
                        dv = (s1 - s0).normalized()
                        nv = Vector((-dv.y, dv.x))
                        put('road_paint', [s0 - nv * .075, s1 - nv * .075, s1 + nv * .075, s0 + nv * .075], LIFT['paint'])
                        put('road_paint', [s1 + dv * .7, s1 + nv * .32, s1 - nv * .32], LIFT['paint'])
            if w >= 5.5 and _signal(b, g, at(mb + 7.2, hw + 1.1), o, lft, min(hw + 1.1 - (q0 + q1) / 2, 6.5)):
                cnt['signals'] += 1
    report['markings'] = cnt
    report['corridor'] = corridor_marks(b, g, put, surf, zones, empties)
    report['street_rows'] = street_rows(faces, empties)
    report['trees'] = tree_pits(b, g, empties)
    parts = [(gg, ro, a) for (gg, ro), a in b.parts.items() if a.f]
    ob = K.merged_mesh(g, parts, M, coll, None)
    ob.data.validate()
    ob['z27_group'] = 'roads'
    report['tris'] = sum(a.count_tris() for _, _, a in parts)
    return ob


MEDIAN_H = .18          # raised median kerb height above the asphalt (m)


def corridor_marks(b, g, put, surf, zones, empties):
    """On every corridor fill (_fill_corridors): a gap under FILL_KERB m gets a raised planted median (granite kerb sides,
    planted top, 0.15 m clear of each carriageway's edge line), a wider one a channelising zone (導流帯): white border
    lines 0.15 m inside its edges and 0.45 m diagonal stripes every 3 m. Both stop at crosswalks (`zones`) and 0.6 m
    before the fill's ends. Trees on a median stay, centred on it (on a hatched zone they go); lamps move to the fill's
    centre line."""
    import city_streets as CS
    rep = dict(median_m=0.0, hatch_m=0.0, stripes=0, border_pieces=0, trees_on_median=0, trees_removed=0, lamps_centred=0)

    def in_zone(p):
        """A crosswalk, or a crossing street's carriageway (the median opens, no hatching across a junction box)."""
        return road_at(p.x, p.y) is not None or any(intersect_point_quad_2d(p, *z_) for z_ in zones)
    for fl in STATE['fill']:
        a0, a1 = fl['a']
        q0, q1 = fl['b']
        L = (a1 - a0).length
        if L < 1.5:
            continue

        def P(s, m, a0=a0, a1=a1, q0=q0, q1=q1, L=L):
            """Point at s m along the fill, m metres across from its a side (negative m: from the b side)."""
            pa, pb = a0.lerp(a1, s / L), q0.lerp(q1, s / L)
            gw = (pb - pa).length
            if m < 0:
                m = gw + m
            return pa + (pb - pa).normalized() * m if gw > 1e-6 else pa

        def width(s, a0=a0, a1=a1, q0=q0, q1=q1, L=L):
            return (q0.lerp(q1, s / L) - a0.lerp(a1, s / L)).length
        n = max(1, int(math.ceil((L - 1.2) / 6.0)))
        segs = [(.6 + (L - 1.2) * i / n, .6 + (L - 1.2) * (i + 1) / n) for i in range(n)]
        if fl['kind'] == 'median':
            if fl['gap'] < .8:
                continue
            for s0, s1 in segs:
                if any(in_zone(P(s_, width(s_) / 2)) for s_ in (s0 + .3, (s0 + s1) / 2, s1 - .3)):
                    continue
                c = [P(s0, .15), P(s1, .15), P(s1, -.15), P(s0, -.15)]
                zs = [surf.z(p.x, p.y) for p in c]
                if None in zs:
                    continue
                lo = [(p.x, p.y, z) for p, z in zip(c, zs)]
                hi = [(p.x, p.y, z + MEDIAN_H) for p, z in zip(c, zs)]
                top = _ccw([Vector(p[:2]) for p in hi])
                flip = top[0] != Vector(hi[0][:2])
                b.a(g, 'median').face(hi[::-1] if flip else hi)
                for k in range(4):
                    i0, i1 = k, (k + 1) % 4
                    wall = [lo[i0], lo[i1], hi[i1], hi[i0]]
                    b.a(g, 'kerb').face(wall[::-1] if flip else wall)
                rep['median_m'] += s1 - s0
        else:
            for s0, s1 in segs:                                 # border lines
                for m0, m1 in ((.15, .30), (-.30, -.15)):
                    mid = P((s0 + s1) / 2, (m0 + m1) / 2)
                    if in_zone(mid):
                        continue
                    if put('road_paint', [P(s0, m0), P(s1, m0), P(s1, m1), P(s0, m1)], LIFT['paint']):
                        rep['border_pieces'] += 1
            s = 1.0
            while s < L - 1.0:                                  # diagonal stripes, 45 deg to the travel
                gw = width(s)
                s_far = s + gw - .6
                if s_far + .45 > L - .6:
                    break
                quad = [P(s, .3), P(s + .45, .3), P(s_far + .45, -.3), P(s_far, -.3)]
                if not any(in_zone(p) for p in quad) and put('road_paint', quad, LIFT['paint']):
                    rep['stripes'] += 1
                s += 3.0
            rep['hatch_m'] += L
    # trees and lamps standing on a fill
    for e in list(empties):
        x, y = e['loc'][0], e['loc'][1]
        if e['loc'][2] > 3.0:
            continue
        fl = on_fill(x, y)
        if fl is None:
            continue
        a0, a1 = fl['a']
        q0, q1 = fl['b']
        L = (a1 - a0).length
        s = max(0.0, min(L, (Vector((x, y)) - a0).dot(fl['d'])))
        c = a0.lerp(a1, s / L).lerp(q0.lerp(q1, s / L), .5)
        z = surf.z(c.x, c.y)
        if e['proxy'] == 'tree':
            if fl['kind'] != 'median' or fl['gap'] < 1.6 or z is None:
                CS._drop(empties, e)
                rep['trees_removed'] += 1
                continue
            rep['trees_on_median'] += 1
        elif z is None:
            continue
        else:
            rep['lamps_centred'] += 1
        if e['proxy'] == 'tree' and fl['gap'] >= 4.0:          # a wide median keeps its trees where they stand
            zt = surf.z(x, y)
            c, z = Vector((x, y)), (zt if zt is not None else z)
        e['loc'] = (c.x, c.y, z + (MEDIAN_H if fl['kind'] == 'median' else 0.0))
        if e.get('obj') is not None:
            e['obj'].location = e['loc']
    rep['median_m'], rep['hatch_m'] = round(rep['median_m']), round(rep['hatch_m'])
    return rep


def tactile_pad(b, g, at, b0, b1, q0, q1, tile=.3):
    """Dot blocks (tp27_tactile atlas, dot half) tiling the walk between along-distances b0..b1 and laterals q0..q1 of
    the frame at(); each 0.3 m tile only where it is on a walk (not a carriageway), at that walk's level + 2 cm."""
    scn = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    acc = b.a(g, 'tactile')
    n = 0
    bb = b0
    while bb < b1 - 1e-6:
        qq = q0
        while qq < q1 - 1e-6:
            c = at(bb + tile / 2, qq + tile / 2)
            qq += tile
            if road_at(c.x, c.y) is not None or on_fill(c.x, c.y) is not None:
                continue
            ok, loc, nrm, *_r = scn.ray_cast(dg, Vector((c.x, c.y, 3.0)), Vector((0, 0, -1)), distance=6.0)
            if not ok or nrm.z < .9 or not -1.0 < loc.z < 1.5:
                continue
            z = loc.z + .02
            q_ = qq - tile
            pts = [at(bb, q_), at(bb, q_ + tile), at(bb + tile, q_ + tile), at(bb + tile, q_)]
            uvs = [(0, .5), (1, .5), (1, 1), (0, 1)]
            if sum(a.x * c2.y - c2.x * a.y for a, c2 in zip(pts, pts[1:] + pts[:1])) < 0:
                pts, uvs = pts[::-1], uvs[::-1]
            acc.face([(p.x, p.y, z) for p in pts], uvs=uvs)
            n += 1
        bb += tile
    return n


ROW_STEP, ROW_OFF = 12.0, 1.3        # street-tree pitch along the kerb and distance from it (Daiba avenues: ~10-12 m)


def street_rows(faces, empties):
    """Street trees in rows along the general and major roads (the masterplan's 528 trees leave most kerbs bare; the
    real Daiba avenues are lined): one 'columnar' tree every 12 m, 1.3 m behind the kerb, only on a walk / verge at
    least 2.5 m wide, 9 m clear overhead (no deck, viaduct or canopy), 12 m clear of the strip's junction ends, 6 m from
    any tree and 4 m from any lamp already there. Placed by the street layout, never at random."""
    scn = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    have = [Vector(e['loc'][:2]) for e in empties if e['proxy'] == 'tree']
    lamps = [Vector(e['loc'][:2]) for e in empties if e['proxy'] != 'tree']
    added = skipped = 0

    def ground(p):
        ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, Vector((p.x, p.y, 3.0)), Vector((0, 0, -1)), distance=6.0)
        if not ok or nrm.z < .9 or ob.type != 'MESH' or not -1.0 < loc.z < 1.2:
            return None
        mats = ob.data.materials
        mi = ob.data.polygons[idx].material_index if idx < len(ob.data.polygons) else 0
        name = mats[mi].name if mats and mi < len(mats) and mats[mi] else ''
        return loc.z if name in ('z27_pave', 'z27_granite', 'z27_lawn') else None
    for f in faces:
        if f['cls'] not in ('major', 'road') or f['w'] < 6.0 or f['length'] < 6.0:
            continue
        S = Strip(f)
        g0 = ((f['L0'] + f['R0']) / 2).dot(f['d'])
        s = (ROW_STEP - (g0 % ROW_STEP)) % ROW_STEP
        while s <= f['length']:
            t = s / f['length']
            ends = [s if not at1 else f['length'] - s for at1, op in ((False, f['open0']), (True, f['open1'])) if op]
            s += ROW_STEP
            if any(d < 12.0 for d in ends):
                continue
            for kerb, out in ((S.P(t, 0.0), f['n']), (S.P(t, S.width(t)), -f['n'])):
                p = kerb + out * ROW_OFF
                if road_at(p.x, p.y) is not None or road_at(*(kerb + out * 2.5)) is not None:
                    skipped += 1
                    continue
                z, z2 = ground(p), ground(kerb + out * 2.5)
                if z is None or z2 is None or any((p - q).length < 6.0 for q in have) or any((p - q).length < 4.0 for q in lamps):
                    skipped += 1
                    continue
                if scn.ray_cast(dg, Vector((p.x, p.y, z + .5)), Vector((0, 0, 1)), distance=9.0)[0]:
                    skipped += 1
                    continue
                empties.append(dict(name='TREE27_columnar', loc=(p.x, p.y, z), rot=(s * 1.7) % (2 * math.pi), scale=.9,
                                    proxy='tree', src='ground pass street row'))
                have.append(p.copy())
                added += 1
    return dict(added=added, candidates_skipped=skipped)


SIG = []


def _clear_up(scn, dg, x, y, z0, h):
    return not scn.ray_cast(dg, Vector((x, y, z0)), Vector((0, 0, 1)), distance=h)[0]


def _signal(b, g, base, o, lft, reach):
    """信号機: a galvanised pole on the left kerb at the stop line, an arm over the approach lanes, a horizontal
    three-lamp head facing the approaching traffic, driver's left to right green / amber / red. Only where the foot is
    off the carriageway, on the ground (not a deck) and the column above pole and arm is clear; 12 m apart at least."""
    scn = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    if road_at(base.x, base.y) is not None or any((base - p).length < 12.0 for p in SIG):
        return False
    ok, loc, *_r = scn.ray_cast(dg, Vector((base.x, base.y, 12.0)), Vector((0, 0, -1)), distance=14.0)
    if not ok or not -1.0 < loc.z < 1.6:
        return False
    zb = loc.z
    arm_end = base - lft * reach
    if not (_clear_up(scn, dg, base.x, base.y, zb + .3, 6.5) and _clear_up(scn, dg, arm_end.x, arm_end.y, zb + 4.6, 1.5)):
        return False
    pole, body = b.a(g, 'signal_pole'), b.a(g, 'signal_body')
    G.cyl(pole, (base.x, base.y), .11, zb - .05, zb + 5.9, n=10, caps=(False, True))
    G.seg_box(pole, (base.x, base.y, zb + 5.55), (arm_end.x, arm_end.y, zb + 5.55), .12, .12)
    hc = base - lft * (reach - .6)
    zc = zb + 5.1
    G.box(body, (hc.x, hc.y, zc), (lft.x * .65, lft.y * .65, 0), (o.x * .16, o.y * .16, 0), (0, 0, .2))
    face = hc - o * .17
    for k, role in ((1, 'signal_green'), (0, 'signal_amber'), (-1, 'signal_red')):
        c = face + lft * (k * .42)
        pts = [(c.x + lft.x * .15 * math.cos(2 * math.pi * i / 10), c.y + lft.y * .15 * math.cos(2 * math.pi * i / 10),
                zc + .15 * math.sin(2 * math.pi * i / 10)) for i in range(10)]
        nrm = (Vector(pts[1]) - Vector(pts[0])).cross(Vector(pts[2]) - Vector(pts[0]))
        if nrm.x * -o.x + nrm.y * -o.y < 0:
            pts = pts[::-1]
        b.a(g, role).face(pts)
    SIG.append(base.copy())
    return True


def tree_pits(b, g, empties):
    """Trees standing on a carriageway go; a road lamp / bollard there moves to the nearer kerb (0.9 m out). Every
    other tree gets a 1.4 m pit: a cast-iron grate in paving, a soil ring in lawn."""
    import city_streets as CS
    scn = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    rep = dict(trees_on_carriageway_removed=0, lamps_moved_to_kerb=0, pits_grate=0, pits_soil=0)
    for e in list(empties):
        x, y = e['loc'][0], e['loc'][1]
        if e['loc'][2] > 3.0:                  # on a deck: not the street's business
            continue
        r = road_at(x, y)
        if r is not None:
            if e['proxy'] == 'tree':
                rep['trees_on_carriageway_removed'] += 1
                CS._drop(empties, e)
                continue
            v = Vector((x, y)) - r['c']
            side = 1 if v.dot(r['n']) > 0 else -1
            off = r['w'] / 2 + .9 - side * v.dot(r['n'])
            nx, ny = x + r['n'].x * side * off, y + r['n'].y * side * off
            if road_at(nx, ny) is None:
                e['loc'] = (nx, ny, e['loc'][2])
                if e.get('obj') is not None:
                    e['obj'].location = e['loc']
                rep['lamps_moved_to_kerb'] += 1
            continue
        if e['proxy'] != 'tree':
            continue
        ok, loc, nrm, idx, ob, _mw = scn.ray_cast(dg, Vector((x, y, e['loc'][2] + 2.0)), Vector((0, 0, -1)), distance=5.0)
        if not ok or nrm.z < .8 or ob.type != 'MESH':
            continue
        mats = ob.data.materials
        mi = ob.data.polygons[idx].material_index if idx < len(ob.data.polygons) else 0
        mname = mats[mi].name if mats and mi < len(mats) and mats[mi] else ''
        z = loc.z + LIFT['pit']
        if any(k in mname for k in ('pave', 'granite', 'deck', 'slabs', 'stone')):
            G.box(b.a(g, 'grate'), (x, y, z), (.7, 0, 0), (0, .7, 0), (0, 0, .004), faces={'+z'})
            rep['pits_grate'] += 1
        elif 'lawn' in mname or 'hedge' in mname:
            b.a(g, 'soil').face([(x + .75 * math.cos(2 * math.pi * i / 10), y + .75 * math.sin(2 * math.pi * i / 10), z) for i in range(10)])
            rep['pits_soil'] += 1
    return rep

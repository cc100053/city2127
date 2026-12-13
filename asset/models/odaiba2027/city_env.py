"""Environment pass 2 (2026-12-14): land use, parking, parks, street furniture, traffic and the shore of the 2027 city.

Why: after the ground pass the island still read as an unfinished model: grey service polygons with nothing on them,
lawns from road to road, bare streets without one car or sign, white saw teeth along the coast. The GSI orthophoto
(地理院タイル seamlessphoto z18, laid on the model plan in ~/city2127-evidence/odaiba2027-env/r0) gives each open area
its real use; this module fills it accordingly, in the generator, by the street layout and land use (seeded, never
free-random placement):

  settle_land()   the LAND_MAIN coast fringe (white saw teeth) settles to the terrain height; city_surface makes it lawn
  place()         after city_surface.streets:
    trees on asphalt   park / masterplan trees standing on service asphalt or roads go
    parking            every PHASE03C_SERVICE_AREA island (the orthophoto shows each one as a car park: Teleport, Aomi,
                       the south lots) outside the 2127 lot rings: 2.5 x 5 m stalls on 16 m double rows along the lot's
                       long side, white stall lines, aisle arrows, accessible bays (blue) by the entrance, wheel stops,
                       lamps, ~65 % of stalls taken, entrance gate + pay booth + P sign toward the nearest road, hedges
                       and trees round the edge where it meets lawn
    parks              the orthophoto's parks as polygons: 台場公園 / 潮風公園 woods (west), お台場海浜公園 (north shore),
                       the central promenade park with its round plaza (south), the east promenade park; natural tree
                       scatter (dart throwing, density noise, species mix per park, scale and turn per tree), shrub and
                       ground-cover clusters, loop paths with benches; the round plaza with tree rings and flower beds
    open lawn          what is left: scattered trees and shrub groups, 6 m off the roads
    streets            left-hand traffic furniture: guard pipes along the major roads' walks, pedestrian signals and
                       bollards at the crosswalks, speed-limit signs, street-name plates, overhead direction boards on
                       the major approaches, curve mirrors at access-road mouths, manholes, bus stops (pole + shelter,
                       sometimes a bus), vending machines and bike racks by the stations
    traffic            cars, kei cars, taxis, vans, trucks and buses in their lanes (keep left), queues at stop lines
    shore              a steel railing along the seawall top
Placement tests everywhere: on the right ground (material under a down ray), open sky above (no building, deck,
viaduct), off every road strip, outside the 2127 lot rings (+ margin), clear of what is already there (spatial hash).
"""
import math
import random
import zlib

import bmesh
import bpy
from mathutils import Vector, kdtree
from mathutils.bvhtree import BVHTree
from mathutils.geometry import intersect_point_quad_2d

import city_surface as CSF
import z27_geom as G
import z27_kit as K
from city_lib import LOTS

DOWN, UP = Vector((0, 0, -1)), Vector((0, 0, 1))
LAWN = ('z27_lawn',)
PAVE = ('z27_pave', 'z27_granite', 'z27_deck', 'tp27_paving')
ASPH = ('z27_road', 'z27_asphalt')

# orthophoto parks (model metres; GSI z18 block in odaiba2027-env/gsi, read on the 100 m grid overlay)
PARKS = {
    'west_woods': dict(poly=[(-569, -101), (-396, -101), (-346, -159), (-346, -514), (-561, -514)], spacing=7.0, density=.8,
                       mix={'grove': 30, 'round': 22, 'waterfront': 25, 'broadleaf': 13, 'compact': 10}),
    'south_west': dict(poly=[(-346, -240), (-232, -240), (-232, -650), (-346, -650)], spacing=8.0, density=.6,
                       mix={'round': 30, 'broadleaf': 25, 'grove': 20, 'compact': 15, 'cherry': 10}),
    'north_shore': dict(poly=[(-50, 560), (700, 560), (700, 385), (-50, 385)], spacing=9.0, density=.5,
                        mix={'waterfront': 40, 'round': 20, 'grove': 20, 'compact': 10, 'cherry': 10}),
    'south_promenade': dict(poly=[(-232, -240), (330, -240), (330, -650), (-232, -650)], spacing=9.0, density=.45,
                            mix={'broadleaf': 30, 'round': 25, 'cherry': 20, 'compact': 15, 'grove': 10}),
    'east_promenade': dict(poly=[(397, -35), (640, -35), (640, -330), (397, -330)], spacing=8.0, density=.6,
                           mix={'round': 30, 'broadleaf': 25, 'compact': 20, 'cherry': 15, 'grove': 10}),
}
# Pass 3 (2026-12-12): every vehicle (traffic, parked, buses, taxis, trucks) is off until the road network is signed
# off. The models stay in odaiba2027_props.glb (city_life.VEHICLES); set True to place them again.
PLACE_VEHICLES = False
VEHICLE_KINDS = frozenset(('sedan_white', 'sedan_silver', 'sedan_black', 'sedan_blue', 'kei_white', 'kei_beige', 'taxi',
                           'van_white', 'truck', 'bus'))
ROUND_PLAZA = ((42.0, -365.0), 75.0)       # the central promenade park's circle (orthophoto)
# pass 7: what parking() places carries this src, so a later pass that rebuilds a lot can find the old lot's kit
LOT_SRC = 'environment pass 2 parking'
STATIONS = {'daiba': (-232.0, -30.0), 'teleport': (430.0, 150.0)}
SPACE = {'tree': 2.6, 'shrub': .9, 'prop': .6}


def _hex(h):
    return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))


def materials(M):
    M.role('paint_blue', 'z27_paint', _hex('#3C6AB0'))
    M.role('rail_steel', 'z27_paint', _hex('#B4B9BC'))
    M.role('manhole', 'z27_paint', _hex('#4A4C4D'))


# ------------------------------------------------------------------------------------------------ helpers

class Ground:
    def __init__(self):
        self.scn = bpy.context.scene
        self.dg = bpy.context.evaluated_depsgraph_get()

    def at(self, x, y, z0=3.0):
        o = Vector((x, y, z0))
        for _ in range(4):        # see through the street layer (tree-pit grates, paint) to the ground it lies on
            ok, loc, nrm, idx, ob, _m = self.scn.ray_cast(self.dg, o, DOWN, distance=z0 + 4.0)
            if ok and ob.name.startswith(('STREET27', 'ENV27')):
                o = loc + DOWN * .001
                continue
            break
        if not ok or ob.type != 'MESH' or nrm.z < .85 or not -1.2 < loc.z < 2.0:
            return None
        me = ob.data
        mi = me.polygons[idx].material_index if idx < len(me.polygons) else 0
        mats = me.materials
        return loc.z, (mats[mi].name if mats and mi < len(mats) and mats[mi] else '')

    def open_sky(self, x, y, z, h):
        return not self.scn.ray_cast(self.dg, Vector((x, y, z + .3)), UP, distance=h)[0]


class Occ:
    """Spatial hash of placed discs (x, y, r)."""

    def __init__(self, cell=8.0):
        self.c, self.g = cell, {}

    def add(self, x, y, r, tree=False):
        self.g.setdefault((math.floor(x / self.c), math.floor(y / self.c)), []).append((x, y, r, tree))

    def free(self, x, y, r, prop=False):
        """prop=True: a pole / sign / car only has to clear a tree's trunk (0.6 m), not its crown spacing (r2: the crown
        radius kept every signal, bus stop and mirror out of the tree-lined kerbs)."""
        i, j = math.floor(x / self.c), math.floor(y / self.c)
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                for (px, py, pr, tr) in self.g.get((i + di, j + dj), ()):
                    rr = .6 if (prop and tr) else pr
                    if (px - x) ** 2 + (py - y) ** 2 < (rr + r) ** 2:
                        return False
        return True


def in_lot(x, y, pad=8.0):
    return any((x - lx) ** 2 + (y - ly) ** 2 < (d / 2 + pad) ** 2 for lx, ly, d in LOTS.values())


def in_poly(x, y, poly):
    return G.point_in_poly((x, y), poly)


def off_road(x, y, r=0.0):
    if CSF.road_at(x, y) is not None:
        return False
    if r > 0:
        for a in range(0, 360, 60):
            if CSF.road_at(x + r * math.cos(math.radians(a)), y + r * math.sin(math.radians(a))) is not None:
                return False
    return True


def pick(rnd, mix):
    t = rnd.uniform(0, sum(mix.values()))
    for k, w in mix.items():
        t -= w
        if t <= 0:
            return k
    return k


def settle_land(report):
    """LAND_MAIN's leftover coast faces (z 0) settle to the terrain beside them (z ~ -0.35): no white step, no wedge."""
    obj = bpy.data.objects
    land, ter = obj.get('LAND_MAIN'), obj.get('TERRAIN_LOW_DENSITY')
    if land is None or ter is None or not land.data.vertices:
        return
    kd = kdtree.KDTree(len(ter.data.vertices))
    for i, v in enumerate(ter.data.vertices):
        w = ter.matrix_world @ v.co
        kd.insert(Vector((w.x, w.y, 0.0)), i)
    kd.balance()
    mi = land.matrix_world.inverted()
    drop = []
    for v in land.data.vertices:
        w = land.matrix_world @ v.co
        near = kd.find_n(Vector((w.x, w.y, 0.0)), 3)
        z = sum((ter.matrix_world @ ter.data.vertices[i].co).z for _c, i, _d in near) / len(near) - .02
        drop.append(w.z - z)
        v.co = mi @ Vector((w.x, w.y, z))
    land.data.update()
    report['land_main_settled'] = dict(verts=len(drop), max_drop_m=round(max(drop), 2))


# ------------------------------------------------------------------------------------------------ placing

class Env:
    def __init__(self, M, empties):
        self.M = M
        self.b = K.B(M)
        self.g = 'ENV27'
        self.gr = Ground()
        self.occ = Occ()
        self.E = empties
        self.rnd = random.Random(2027)
        self.cnt = {}

    def seed_occ(self):
        for e in self.E:
            r = SPACE['tree'] if e['proxy'] == 'tree' else .8
            self.occ.add(e['loc'][0], e['loc'][1], r, tree=e['proxy'] == 'tree')

    def emp(self, kind, x, y, z, yaw, scale=1.0, proxy='prop', r=None, src=None):
        prefix = {'prop': 'PROP27_', 'tree': 'TREE27_', 'lamp': 'LAMP27_'}[proxy]
        if kind in VEHICLE_KINDS and not PLACE_VEHICLES:
            # pass 3: vehicles off; the slot stays reserved so the rest of the layout does not reshuffle
            self.occ.add(x, y, r if r is not None else SPACE['prop'])
            self.cnt['vehicles_suppressed'] = self.cnt.get('vehicles_suppressed', 0) + 1
            return
        self.E.append(dict(name=prefix + kind, loc=(x, y, z), rot=yaw % (2 * math.pi), scale=scale, proxy=proxy,
                           species=kind if proxy != 'lamp' else 'road', src=src or 'environment pass 2'))
        self.occ.add(x, y, r if r is not None else (SPACE['tree'] if proxy == 'tree' and kind not in ('shrub', 'grass', 'groundcover', 'hedge', 'flowerbed') else SPACE['shrub'] if proxy == 'tree' else SPACE['prop']), tree=proxy == 'tree' and kind not in ('shrub', 'grass', 'groundcover', 'hedge', 'flowerbed'))
        self.cnt[kind] = self.cnt.get(kind, 0) + 1

    def flat(self, role, pts, z):
        pts = [Vector((p[0], p[1])) for p in pts]
        if sum(a.x * b.y - b.x * a.y for a, b in zip(pts, pts[1:] + pts[:1])) < 0:
            pts = pts[::-1]
        self.b.a(self.g, role).face([(p.x, p.y, z) for p in pts])

    # -------------------------------------------------------------------------------------------- trees on asphalt
    def drop_bad_trees(self):
        n, gone = 0, []
        for e in list(self.E):
            if e['proxy'] != 'tree' or e['loc'][2] > 3.0:
                continue
            h = self.gr.at(e['loc'][0], e['loc'][1], e['loc'][2] + 2.0)
            if h is not None and h[1] in ASPH:
                self.E.remove(e)
                if e.get('obj') is not None:
                    bpy.data.objects.remove(e['obj'], do_unlink=True)
                gone.append(Vector(e['loc'][:2]))
                n += 1
        # their pits (city_surface.tree_pits: 1.4 m grate / soil ring) go with them
        st = bpy.data.objects.get('STREET27')
        if gone and st is not None:
            kd = kdtree.KDTree(len(gone))
            for i, p in enumerate(gone):
                kd.insert(Vector((p.x, p.y, 0.0)), i)
            kd.balance()
            bm = bmesh.new()
            bm.from_mesh(st.data)
            kill = [f for f in bm.faces if all(kd.find(Vector((v.co.x, v.co.y, 0.0)))[2] < 1.05 for v in f.verts)]
            bmesh.ops.delete(bm, geom=kill, context='FACES')
            bm.to_mesh(st.data)
            bm.free()
        return n

    # -------------------------------------------------------------------------------------------- parking
    def parking(self):
        o = bpy.data.objects.get('PHASE03C_SERVICE_AREA')
        rep = dict(lots=0, stalls=0, cars=0, accessible=0, skipped_in_lot_rings=0, skipped_small=0)
        if o is None:
            return rep
        mw = o.matrix_world
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.faces.ensure_lookup_table()
        up = [f for f in bm.faces if f.normal.z > .9]
        seen, islands = set(), []
        for f in up:
            if f.index in seen:
                continue
            stack, isl = [f], []
            seen.add(f.index)
            while stack:
                c = stack.pop()
                isl.append(c)
                for e in c.edges:
                    for nb in e.link_faces:
                        if nb.index not in seen and nb.normal.z > .9:
                            seen.add(nb.index)
                            stack.append(nb)
            islands.append(isl)
        for isl in islands:
            area = sum(f.calc_area() for f in isl)
            cen = sum((mw @ f.calc_center_median() for f in isl), Vector()) / len(isl)
            if area < 350:
                rep['skipped_small'] += 1
                continue
            if in_lot(cen.x, cen.y, 4.0):
                rep['skipped_in_lot_rings'] += 1
                continue
            vs, ps, vi = [], [], {}
            for f in isl:
                ids = []
                for v in f.verts:
                    if v.index not in vi:
                        vi[v.index] = len(vs)
                        w = mw @ v.co
                        vs.append(Vector((w.x, w.y, 0.0)))
                    ids.append(vi[v.index])
                ps.append(ids)
            t2 = BVHTree.FromPolygons(vs, ps)
            bnd = [e for f in isl for e in f.edges if sum(1 for nb in e.link_faces if nb in isl) == 1]
            self._lot(isl, t2, bnd, mw, area, rep)
        bm.free()
        return rep

    def _lot(self, isl, t2, bnd, mw, area, rep):
        gr, rnd = self.gr, self.rnd

        def inside(x, y):
            return t2.ray_cast(Vector((x, y, 1.0)), DOWN, 2.0)[0] is not None
        # long side: the boundary direction with most length (mod 180)
        hist = {}
        for e in bnd:
            a, b = (mw @ e.verts[0].co).xy, (mw @ e.verts[1].co).xy
            d = b - a
            if d.length < .5:
                continue
            k = round(math.degrees(math.atan2(d.y, d.x)) % 180.0 / 5.0) % 36
            hist[k] = hist.get(k, 0) + d.length
        if not hist:
            return
        th = math.radians(max(hist, key=hist.get) * 5.0)
        u, v = Vector((math.cos(th), math.sin(th))), Vector((-math.sin(th), math.cos(th)))
        pts = [(mw @ vv.co).xy for f in isl for vv in f.verts]
        us, vs_ = [p.dot(u) for p in pts], [p.dot(v) for p in pts]
        u0, u1, v0, v1 = min(us), max(us), min(vs_), max(vs_)
        rep['lots'] += 1
        # entrance: boundary point closest to a road
        ent, ent_d = None, 1e9
        for e in bnd:
            m = ((mw @ e.verts[0].co).xy + (mw @ e.verts[1].co).xy) / 2
            for r_ in (2.0, 4.0, 6.0, 8.0):
                for a in range(0, 360, 30):
                    q = m + Vector((math.cos(math.radians(a)), math.sin(math.radians(a)))) * r_
                    if CSF.road_at(q.x, q.y) is not None and r_ < ent_d:
                        ent, ent_d = (m, q), r_
                        break
                if ent is not None and ent_d <= r_:
                    break
        stalls, lines = [], set()
        row = 0
        vv = v0 + 1.0
        while vv + 5.0 <= v1 - .5:
            for side in (0, 1):                     # two stall rows back to back across one 6 m aisle
                vr = vv + side * 11.0
                if vr + 5.0 > v1 - .5:
                    break
                uu = u0 + 1.0
                while uu + 2.5 <= u1 - 1.0:
                    c = u * (uu + 1.25) + v * (vr + 2.5)
                    corners = [u * a + v * b for a in (uu + .1, uu + 2.4) for b in (vr + .1, vr + 4.9)]
                    if all(inside(p.x, p.y) for p in corners + [c]) and off_road(c.x, c.y, 2.6) and self.occ.free(c.x, c.y, 1.2, prop=True):
                        h = gr.at(c.x, c.y)
                        if h is not None and h[1] in ASPH and gr.open_sky(c.x, c.y, h[0], 3.0):
                            stalls.append((uu, vr, side, c, h[0]))
                    uu += 2.5
            # aisle arrows (one-way circulation, alternating per aisle)
            va = vv + 5.0 + 3.0
            uu = u0 + 8.0
            sgn = 1 if row % 2 == 0 else -1
            while uu < u1 - 8.0:
                c = u * uu + v * va
                if inside(c.x, c.y) and off_road(c.x, c.y):
                    h = gr.at(c.x, c.y)
                    if h is not None and h[1] in ASPH:
                        self._arrow(c, u * sgn, v, h[0] + CSF.LIFT['paint'])
                uu += 24.0
            vv += 16.0
            row += 1
        if not stalls:
            return
        if ent is not None:
            stalls.sort(key=lambda s: (s[3] - ent[0]).length)
        # round 2: occupancy per lot (35-70 %), fuller near the entrance (r1: a uniform 65 % read as a sea of cars)
        occ_lot = .25 + .35 * ((hash((round(u0), round(v0))) & 0xFF) / 255.0)
        for i, (uu, vr, side, c, z) in enumerate(stalls):
            zp = z + CSF.LIFT['paint']
            for ul in (uu, uu + 2.5):
                key = (round(ul, 2), round(vr, 2))
                if key not in lines:
                    lines.add(key)
                    a0, a1 = u * (ul - .06) + v * vr, u * (ul + .06) + v * vr
                    self.flat('road_paint', [a0, a1, a1 + v * 5.0, a0 + v * 5.0], zp)
            back = vr if side == 1 else vr + 5.0          # the stall's back line (away from the aisle)
            self.flat('road_paint', [u * uu + v * (back - .06), u * (uu + 2.5) + v * (back - .06),
                                     u * (uu + 2.5) + v * (back + .06), u * uu + v * (back + .06)], zp)
            out = v if side == 0 else -v                  # stall -> aisle
            if i < 2 and ent is not None:                 # accessible bays by the entrance
                p0 = u * (uu + .15) + v * (vr + .15)
                self.flat('paint_blue', [p0, p0 + u * 2.2, p0 + u * 2.2 + v * 4.7, p0 + v * 4.7], zp + .002)
                cc = c + out * .4
                self.flat('road_paint', [cc + u * -.45 + v * -.45, cc + u * .45 + v * -.45, cc + u * .45 + v * .45,
                                         cc + u * -.45 + v * .45], zp + .004)
                rep['accessible'] += 1
            ws = c - out * 1.75
            self.emp('wheelstop', ws.x, ws.y, z, math.atan2(out.y, out.x), src=LOT_SRC)
            h = (hash((round(c.x), round(c.y))) & 0xFFFF) / 65535.0
            fill = occ_lot * (1.25 - .5 * i / max(1, len(stalls) - 1))
            if h < fill and not (i < 2 and ent is not None):
                kind = pick(random.Random(int(h * 1e6)), {'sedan_white': 26, 'sedan_silver': 18, 'sedan_black': 12,
                                                           'sedan_blue': 6, 'kei_white': 16, 'kei_beige': 8,
                                                           'van_white': 8, 'truck': 2})
                p = c + out * .15                          # reversed in: nose to the aisle (Japanese habit)
                self.emp(kind, p.x, p.y, z, math.atan2(out.y, out.x) + (h - .3) * .08)
                rep['cars'] += 1
            rep['stalls'] += 1
        # lamps along the stall rows every ~30 m
        for (uu, vr, side, c, z) in stalls:
            if side == 0 and int(round((uu - u0) / 2.5)) % 12 == 6:
                p = c - v * 2.7
                if self.occ.free(p.x, p.y, 1.0, prop=True):
                    self.emp('road', p.x, p.y, z, math.atan2(v.y, v.x), proxy='lamp', r=1.0, src=LOT_SRC)
        # entrance: gate + booth inside, P sign at the mouth
        if ent is not None:
            m, q = ent
            d = (q - m).normalized()
            lft = Vector((-d.y, d.x))
            h = gr.at(m.x, m.y)
            if h is not None:
                g_ = m - d * 3.0 + lft * 1.8
                self.emp('gate', g_.x, g_.y, h[0], math.atan2(-lft.y, -lft.x) + math.pi / 2, src=LOT_SRC)
                bo = m - d * 4.0 + lft * 3.2
                self.emp('booth', bo.x, bo.y, h[0], math.atan2(d.y, d.x), src=LOT_SRC)
                ps = m - d * .6 - lft * 3.0
                self.emp('psign', ps.x, ps.y, h[0], math.atan2(d.y, d.x), src=LOT_SRC)
        # edge planting where the lot meets lawn
        for e in bnd:
            a, b = (mw @ e.verts[0].co).xy, (mw @ e.verts[1].co).xy
            d = b - a
            L = d.length
            if L < 2.4:
                continue
            dn = d / L
            nrm = Vector((-dn.y, dn.x))
            mid = (a + b) / 2
            if inside(mid.x + nrm.x * .6, mid.y + nrm.y * .6):
                nrm = -nrm
            k = 1.2
            while k < L - 1.2:
                p = a + dn * k + nrm * 1.1
                h = gr.at(p.x, p.y)
                if h is not None and h[1] in LAWN and off_road(p.x, p.y, 1.5) and self.occ.free(p.x, p.y, .9) and gr.open_sky(p.x, p.y, h[0], 2.0):
                    self.emp('hedge', p.x, p.y, h[0], math.atan2(dn.y, dn.x), proxy='tree', r=1.1, src=LOT_SRC)
                    if int(k / 2.4) % 5 == 2:
                        t = a + dn * k + nrm * 3.6
                        ht = gr.at(t.x, t.y)
                        if ht is not None and ht[1] in LAWN and off_road(t.x, t.y, 2.5) and self.occ.free(t.x, t.y, 2.6) and gr.open_sky(t.x, t.y, ht[0], 8.0):
                            self.emp(('round', 'compact', 'cherry')[int(k) % 3], t.x, t.y, ht[0], rnd.uniform(0, 6.28),
                                     rnd.uniform(.85, 1.1), proxy='tree', src=LOT_SRC)
                k += 2.4

    def _arrow(self, c, d, v, z):
        n = Vector((-d.y, d.x))
        self.flat('road_paint', [c - d * 1.6 - n * .08, c + d * .4 - n * .08, c + d * .4 + n * .08, c - d * 1.6 + n * .08], z)
        self.flat('road_paint', [c + d * 1.3, c + d * .4 + n * .4, c + d * .4 - n * .4], z)

    # -------------------------------------------------------------------------------------------- parks
    def plant_ok(self, x, y, r, sky=8.0, lawn_only=True, prop=False):
        if in_lot(x, y) or not off_road(x, y, max(r, 2.0)) or not self.occ.free(x, y, r, prop=prop):
            return None
        h = self.gr.at(x, y)
        if h is None or (h[1] not in LAWN if lawn_only else h[1] not in LAWN + PAVE):
            return None
        if not self.gr.open_sky(x, y, h[0], sky):
            return None
        return h[0]

    def path(self, pts, w, role='promenade', benches=True):
        """A park path along pts (closed or open polyline, 2.5 m samples): quads only where every corner is on lawn."""
        n, last_bench = 0, -99
        for i in range(len(pts) - 1):
            a, b = Vector(pts[i]), Vector(pts[i + 1])
            d = b - a
            if d.length < .2:
                continue
            dn = d.normalized()
            nrm = Vector((-dn.y, dn.x))
            quad = [a - nrm * w / 2, b - nrm * w / 2, b + nrm * w / 2, a + nrm * w / 2]
            hs = [self.gr.at(p.x, p.y) for p in quad]
            if any(h is None or h[1] not in LAWN for h in hs) or not all(off_road(p.x, p.y) for p in quad) or in_lot(a.x, a.y, 4.0):
                continue
            if not self.gr.open_sky(a.x, a.y, hs[0][0], 3.0):
                continue
            vs = [(p.x, p.y, h[0] + .04) for p, h in zip(quad, hs)]
            if (quad[1] - quad[0]).cross(quad[2] - quad[0]) < 0:
                vs = vs[::-1]
            self.b.a(self.g, role).face(vs)
            for p in (a, (a + b) / 2):
                self.occ.add(p.x, p.y, w / 2 + .3)
            n += 1
            if benches and i - last_bench >= 16:
                q = (a + b) / 2 + nrm * (w / 2 + .9)
                z = self.plant_ok(q.x, q.y, .6, sky=3.0, prop=True)
                if z is not None:
                    self.emp('bench', q.x, q.y, z, math.atan2(dn.y, dn.x))
                    last_bench = i
        return n

    def loop(self, cx, cy, rx, ry, rot, seed, step=2.5):
        rnd = random.Random(seed)
        ph = [rnd.uniform(0, 6.28) for _ in range(3)]
        L = 2 * math.pi * max(rx, ry)
        n = max(12, int(L / step))
        out = []
        for i in range(n + 1):
            t = 2 * math.pi * i / n
            k = 1 + .12 * math.sin(2 * t + ph[0]) + .07 * math.sin(3 * t + ph[1]) + .05 * math.sin(5 * t + ph[2])
            x, y = rx * k * math.cos(t), ry * k * math.sin(t)
            out.append((cx + x * math.cos(rot) - y * math.sin(rot), cy + x * math.sin(rot) + y * math.cos(rot)))
        return out

    def round_plaza(self):
        (cx, cy), R = ROUND_PLAZA
        rep = dict(paths=0, trees=0, beds=0)
        # inner paved plaza (r 16) and the ring walk (r 55), six radial walks
        z0 = self.gr.at(cx, cy)
        if z0 is None:
            return rep
        ring = [(cx + 55 * math.cos(2 * math.pi * i / 140), cy + 55 * math.sin(2 * math.pi * i / 140)) for i in range(141)]
        rep['paths'] += self.path(ring, 4.0, 'plaza_stone')
        for k in range(6):
            a = math.radians(30 + 60 * k)
            rad = [(cx + r * math.cos(a), cy + r * math.sin(a)) for r in [17 + 2.5 * i for i in range(24)]]
            rep['paths'] += self.path(rad, 3.0, 'plaza_stone', benches=False)
        disc = [(cx + 16 * math.cos(2 * math.pi * i / 32), cy + 16 * math.sin(2 * math.pi * i / 32)) for i in range(32)]
        hs = [self.gr.at(x, y) for x, y in disc]
        if all(h is not None and h[1] in LAWN for h in hs):
            zc = sum(h[0] for h in hs) / len(hs) + .05
            for i in range(32):
                j = (i + 1) % 32
                self.b.a(self.g, 'plaza_stone').face([(cx, cy, zc), (disc[i][0], disc[i][1], hs[i][0] + .05), (disc[j][0], disc[j][1], hs[j][0] + .05)])
            self.occ.add(cx, cy, 17.0)
        for r_, sp in ((63.0, 'broadleaf'), (47.0, 'cherry')):
            n = int(2 * math.pi * r_ / 10.0)
            for i in range(n):
                a = 2 * math.pi * (i + .5) / n
                x, y = cx + r_ * math.cos(a), cy + r_ * math.sin(a)
                z = self.plant_ok(x, y, 2.4)
                if z is not None:
                    self.emp(sp, x, y, z, a * 3.1, .95 + .1 * math.sin(i), proxy='tree')
                    rep['trees'] += 1
        for k in range(8):
            a = math.radians(45 * k)
            x, y = cx + 22 * math.cos(a), cy + 22 * math.sin(a)
            z = self.plant_ok(x, y, 1.3, sky=3.0)
            if z is not None:
                self.emp('flowerbed', x, y, z, a + math.pi / 2, proxy='tree', r=1.4)
                rep['beds'] += 1
        return rep

    def park(self, name, P):
        rnd = random.Random(zlib.crc32(name.encode()))       # str hash() is salted per run: crc32 keeps builds repeatable
        poly = P['poly']
        xs, ys = [p[0] for p in poly], [p[1] for p in poly]
        cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
        rep = dict(trees=0, shrubs=0, paths=0)
        # paths first: a loop (and a second smaller one in the big parks)
        rx, ry = (max(xs) - min(xs)) * .36, (max(ys) - min(ys)) * .36
        rep['paths'] += self.path(self.loop(cx, cy, rx, ry, 0.0, rnd.randint(0, 999)), 3.0)
        if rx * ry > 9000:
            rep['paths'] += self.path(self.loop(cx + rx * .35, cy - ry * .3, rx * .45, ry * .4, .6, rnd.randint(0, 999)), 2.5)
        area = abs(G.poly_area(poly))
        sp = P['spacing']
        for _ in range(int(area / (sp * sp) * 2.2)):
            x, y = rnd.uniform(min(xs), max(xs)), rnd.uniform(min(ys), max(ys))
            if not in_poly(x, y, poly):
                continue
            dens = P['density'] * (.55 + .45 * CSF.vnoise(x, y, 60.0, 11)) * (.8 + .2 * CSF.vnoise(x, y, 17.0, 12))
            if rnd.random() > dens:
                continue
            z = self.plant_ok(x, y, sp * .45, sky=9.0)
            if z is None:
                continue
            kind = pick(rnd, P['mix'])
            self.emp(kind, x, y, z, rnd.uniform(0, 6.283), rnd.uniform(.78, 1.25), proxy='tree', r=sp * .45)
            rep['trees'] += 1
            if rnd.random() < .35:                       # understorey: shrubs / ground cover round the tree
                for _k in range(rnd.randint(2, 5)):
                    a, r_ = rnd.uniform(0, 6.283), rnd.uniform(2.8, 5.5)
                    sx, sy = x + r_ * math.cos(a), y + r_ * math.sin(a)
                    zs = self.plant_ok(sx, sy, .9, sky=2.0)
                    if zs is not None:
                        self.emp('shrub' if rnd.random() < .7 else 'groundcover', sx, sy, zs, rnd.uniform(0, 6.283),
                                 rnd.uniform(.8, 1.3), proxy='tree')
                        rep['shrubs'] += 1
        return rep

    def open_lawn(self):
        """Scattered trees and shrub groups on the lawns no park polygon claims (6 m off the roads)."""
        rnd = random.Random(55)
        rep = dict(trees=0, shrubs=0)
        for gx in range(-640, 760, 20):
            for gy in range(-700, 600, 20):
                x, y = gx + rnd.uniform(-7, 7), gy + rnd.uniform(-7, 7)
                if any(in_poly(x, y, P['poly']) for P in PARKS.values()):
                    continue
                if CSF.vnoise(x, y, 70.0, 21) < -.1 or not off_road(x, y, 6.0):
                    continue
                z = self.plant_ok(x, y, 3.0, sky=9.0)
                if z is None:
                    continue
                self.emp(pick(rnd, {'round': 35, 'compact': 25, 'cherry': 15, 'broadleaf': 15, 'grove': 10}), x, y, z,
                         rnd.uniform(0, 6.283), rnd.uniform(.8, 1.2), proxy='tree')
                rep['trees'] += 1
                for _k in range(rnd.randint(0, 3)):
                    a, r_ = rnd.uniform(0, 6.283), rnd.uniform(3, 6)
                    sx, sy = x + r_ * math.cos(a), y + r_ * math.sin(a)
                    zs = self.plant_ok(sx, sy, .9, sky=2.0)
                    if zs is not None:
                        self.emp('shrub', sx, sy, zs, rnd.uniform(0, 6.283), rnd.uniform(.8, 1.2), proxy='tree')
                        rep['shrubs'] += 1
        return rep

    # -------------------------------------------------------------------------------------------- streets
    def streets(self):
        rep = dict(guard=0, ped_signal=0, bollard=0, speed=0, sign_name=0, sign_dir=0, mirror=0, manholes=0, bus_stops=0,
                   buses_at_stops=0, vending=0, bikerack=0, cars=0, queued=0)
        surf = CSF.Surf()
        gr = self.gr
        rnd = random.Random(911)
        dir_boards = []
        for fi, f in enumerate(CSF.STATE['faces']):
            S = CSF.Strip(f)
            w, Lf = f['w'], S.L
            if Lf < 4.0:
                continue
            tr = CSF._traffic(f)
            junc = {}
            for at1, op in ((False, f['open0']), (True, f['open1'])):
                if op:
                    mb = CSF._junction(f, at1)
                    if mb is not None:
                        junc[at1] = mb

            def near_j(s, extra, junc=junc, Lf=Lf):
                return any(((Lf - s) if at1 else s) < mb + extra for at1, mb in junc.items()) or s < 2.0 or s > Lf - 2.0

            def own(p, f=f):
                r = CSF._all_at(p.x, p.y)
                return bool(r) and all(rr['island'] == f['island'] for rr in r)
            sides = ((0.0, f['n']), (None, -f['n']))      # (lateral of the kerb, outward normal)
            # guard pipes along the walks of the major roads
            if f['cls'] == 'major' and Lf > 14:
                for a_k, out in sides:
                    s = 6.0
                    while s + 4.0 < Lf - 6.0:
                        if near_j(s, 7.0) or near_j(s + 4.0, 7.0):
                            s += 4.0
                            continue
                        t = s / Lf
                        kerb = S.P(t, 0.0 if a_k is not None else S.width(t))
                        p = kerb + out * .35
                        p2 = S.P((s + 4.0) / Lf, 0.0 if a_k is not None else S.width((s + 4.0) / Lf)) + out * .35
                        h, h2, hb = gr.at(p.x, p.y), gr.at(p2.x, p2.y), gr.at(*(kerb + out * 1.6))
                        if all(x is not None and x[1] in PAVE for x in (h, h2, hb)) and off_road(p.x, p.y) and off_road(p2.x, p2.y) \
                                and self.occ.free((p.x + p2.x) / 2, (p.y + p2.y) / 2, .3, prop=True):
                            d = p2 - p
                            self.emp('guard', p.x, p.y, h[0], math.atan2(d.y, d.x), r=.2)
                            rep['guard'] += 1
                        s += 4.0
            # round 2: wheel tracks (darker, polished) along each lane and repair patches (lighter, newer asphalt)
            if f['cls'] in ('major', 'road') and Lf > 8:
                if isinstance(tr, str):
                    nl_ = max(1, int(round((w / 2 - .5) / CSF.LANE)))
                    lane_a = [.5 + (w / 2 - .6) * (i + .5) / nl_ for i in range(nl_)] + [w - (.5 + (w / 2 - .6) * (i + .5) / nl_) for i in range(nl_)]
                else:
                    nl_ = CSF._lane_count(w)
                    lane_a = [.5 + (w - 1.0) * (i + .5) / nl_ for i in range(nl_)]
                for a_ in lane_a:
                    for off in (-.85, .85):
                        s = 1.0
                        while s < Lf - 1.0:
                            s1 = min(Lf - 1.0, s + 15.0)   # a road face is planar: one quad per 15 m, not per 6 m
                            if not (near_j(s, 1.0) or near_j(s1, 1.0)):
                                t0, t1 = s / Lf, s1 / Lf
                                cm = S.P((t0 + t1) / 2, a_ + off)
                                z = surf.z(cm.x, cm.y)
                                if z is not None and own(cm):
                                    q = [S.P(t0, a_ + off - .27), S.P(t1, a_ + off - .27), S.P(t1, a_ + off + .27), S.P(t0, a_ + off + .27)]
                                    self.flat('asphalt_wear', q, z + .018)
                                    rep['wear'] = rep.get('wear', 0) + 1
                            s = s1
                s = 25.0 + (fi * 13.7) % 50.0
                while s < Lf - 8.0:
                    if not near_j(s, 4.0) and lane_a:
                        a_ = lane_a[int(s) % len(lane_a)]
                        ln = 3.0 + (int(s * 7) % 4)
                        t0, t1 = s / Lf, min(1.0, (s + ln) / Lf)
                        cm = S.P((t0 + t1) / 2, a_)
                        z = surf.z(cm.x, cm.y)
                        if z is not None and own(cm):
                            q = [S.P(t0, a_ - 1.3), S.P(t1, a_ - 1.3), S.P(t1, a_ + 1.3), S.P(t0, a_ + 1.3)]
                            self.flat('asphalt_patch', q, z + .014)
                            rep['patches'] = rep.get('patches', 0) + 1
                    s += 70.0
            # manholes in the lanes every ~45 m
            s = 20.0 + (fi * 7.3) % 25.0
            while s < Lf - 6.0:
                if not near_j(s, 10.0):
                    t = s / Lf
                    a_ = S.width(t) * (.3 if fi % 2 else .7)
                    c = S.P(t, a_)
                    z = surf.z(c.x, c.y)
                    if z is not None and own(c):
                        ring = [(c.x + .32 * math.cos(2 * math.pi * i / 10), c.y + .32 * math.sin(2 * math.pi * i / 10)) for i in range(10)]
                        self.b.a(self.g, 'manhole').face([(x, y, z + CSF.LIFT['grate']) for x, y in ring])
                        rep['manholes'] += 1
                s += 45.0
            # junction ends: pedestrian signals + bollards at the crosswalks, mirrors, name plates, direction boards
            for at1, mb in junc.items():
                o = f['d'] if at1 else -f['d']
                lft = Vector((-o.y, o.x))
                mid = (f['L1'] + f['R1']) / 2 if at1 else (f['L0'] + f['R0']) / 2
                hw = w / 2

                def at(back, q, o=o, lft=lft, mid=mid):
                    return mid - o * back + lft * q
                if Lf + mb < 6.0:
                    continue
                for sg in (1, -1):
                    if w >= 5.5:
                        p = at(mb + 5.9, sg * (hw + .7))
                        h = gr.at(p.x, p.y)
                        if h is not None and h[1] in PAVE and off_road(p.x, p.y) and self.occ.free(p.x, p.y, .4, prop=True):
                            face = -lft * sg
                            self.emp('ped_signal', p.x, p.y, h[0], math.atan2(face.y, face.x))
                            rep['ped_signal'] += 1
                        for back in (mb + .6, mb + 5.4):
                            q = at(back, sg * (hw + .45))
                            h = gr.at(q.x, q.y)
                            if h is not None and h[1] in PAVE and off_road(q.x, q.y) and self.occ.free(q.x, q.y, .3, prop=True):
                                self.emp('bollard', q.x, q.y, h[0], 0.0, r=.25)
                                rep['bollard'] += 1
                approach = isinstance(tr, str) or tr.dot(o) > 0
                # round 2: vehicle signals (instanced) where city_surface could not build one (its 16 need a clear
                # column for a cast arm); on the driver's left at the stop line, the arm over the approach lanes
                if approach and w >= 5.5 and f['cls'] != 'access' and Lf + mb >= 9.0:
                    p = at(mb + 7.2, hw + 1.1)
                    h = gr.at(p.x, p.y)
                    why = ('ground' if h is None or h[1] not in PAVE + LAWN else 'road' if not off_road(p.x, p.y)
                           else 'near_signal' if not all((p - q).length > 12.0 for q in CSF.SIG)
                           else 'occupied' if not self.occ.free(p.x, p.y, .5, prop=True)
                           else 'covered' if not gr.open_sky(p.x, p.y, h[0], 6.2) else None)
                    if why:
                        rep.setdefault('signal_skipped', {})[why] = rep.setdefault('signal_skipped', {}).get(why, 0) + 1
                    if why is None:
                        self.emp('signal', p.x, p.y, h[0], math.atan2(-o.y, -o.x))
                        CSF.SIG.append(p.copy())
                        rep['signal'] = rep.get('signal', 0) + 1
                if f['cls'] in ('access', 'road') and w < 7.5 and approach:
                    p = at(mb + 1.6, hw + 1.25)
                    h = gr.at(p.x, p.y)
                    if h is not None and h[1] in PAVE + LAWN and off_road(p.x, p.y) and self.occ.free(p.x, p.y, .5, prop=True):
                        self.emp('mirror', p.x, p.y, h[0], math.atan2(-o.y, -o.x) + .5)
                        rep['mirror'] += 1
                if f['cls'] in ('road', 'major') and approach and (fi + int(at1)) % 2 == 0:
                    p = at(mb + 2.8, -(hw + 1.3))
                    h = gr.at(p.x, p.y)
                    if h is not None and h[1] in PAVE and off_road(p.x, p.y) and self.occ.free(p.x, p.y, .5, prop=True):
                        self.emp('sign_name', p.x, p.y, h[0], math.atan2(-o.y, -o.x))
                        rep['sign_name'] += 1
                if f['cls'] == 'major' and approach and w >= 6.5 and Lf + mb > 40 and len(dir_boards) < 14:
                    p = at(mb + min(55.0, Lf - 6.0), hw + .9)
                    h = gr.at(p.x, p.y)
                    if h is not None and h[1] in PAVE + LAWN and off_road(p.x, p.y) and all((p - q).length > 120 for q in dir_boards) \
                            and gr.open_sky(p.x, p.y, h[0], 8.5) and self.occ.free(p.x, p.y, .6, prop=True):
                        tip = p - lft * 7.2
                        if gr.open_sky(tip.x, tip.y, h[0] + 4.5, 4.0):
                            self.emp('sign_dir', p.x, p.y, h[0], math.atan2(-o.y, -o.x))
                            dir_boards.append(p.copy())
                            rep['sign_dir'] += 1
            # speed limits (one per strip and travel direction, 12 m in from the entry end, on the driver's left)
            if f['cls'] in ('major', 'road') and Lf > 40:
                dirs = [f['d'], -f['d']] if isinstance(tr, str) else [tr]
                for dv in dirs:
                    s = 12.0 if dv.dot(f['d']) > 0 else Lf - 12.0
                    t = s / Lf
                    left_kerb = S.P(t, 0.0) if dv.dot(f['d']) > 0 else S.P(t, S.width(t))
                    lout = f['n'] if dv.dot(f['d']) > 0 else -f['n']
                    p = left_kerb + lout * .6
                    h = gr.at(p.x, p.y)
                    if h is not None and h[1] in PAVE + LAWN and off_road(p.x, p.y) and self.occ.free(p.x, p.y, .5, prop=True) and not near_j(s, 4.0):
                        self.emp('speed50' if f['cls'] == 'major' else 'speed40', p.x, p.y, h[0], math.atan2(-dv.y, -dv.x))
                        rep['speed'] += 1
            # bus stops on the driver's left of each travel direction, ~ every 300 m of strip
            if f['cls'] in ('major', 'road') and Lf > 50 and w >= 6.0 and (fi % 3 == 0):
                dirs = [f['d'], -f['d']] if isinstance(tr, str) else [tr]
                for dv in dirs:
                    fwd = dv.dot(f['d']) > 0
                    s = Lf * (.4 if fwd else .6)
                    if near_j(s, 15.0):
                        continue
                    t = s / Lf
                    kerb = S.P(t, 0.0) if fwd else S.P(t, S.width(t))
                    out = f['n'] if fwd else -f['n']
                    # round 2: Daiba walks are ~1-3 m; the shelter may stand on the verge behind the walk
                    sh, po = kerb + out * 2.3, kerb + out * .55 + dv * 6.0
                    hs, hp = gr.at(sh.x, sh.y), gr.at(po.x, po.y)
                    if hs is not None and hp is not None and hp[1] in PAVE and hs[1] in PAVE + LAWN and off_road(sh.x, sh.y, 1.5) and off_road(po.x, po.y) \
                            and self.occ.free(sh.x, sh.y, 2.0, prop=True) and gr.open_sky(sh.x, sh.y, hs[0], 3.0):
                        self.emp('bus_shelter', sh.x, sh.y, hs[0], math.atan2(-out.y, -out.x), r=2.0)
                        self.emp('bus_pole', po.x, po.y, hp[0], math.atan2(-out.y, -out.x))
                        rep['bus_stops'] += 1
                        vm = kerb + out * 2.6 - dv * 4.5
                        hv = gr.at(vm.x, vm.y)
                        if hv is not None and hv[1] in PAVE and self.occ.free(vm.x, vm.y, 1.0, prop=True) and off_road(vm.x, vm.y):
                            self.emp('vending', vm.x, vm.y, hv[0], math.atan2(-out.y, -out.x) + math.pi, r=1.0)
                            rep['vending'] += 1
                        if rnd.random() < .45:
                            bp = S.P(t, 1.75 if fwd else S.width(t) - 1.75) + dv * 2.0
                            z = surf.z(bp.x, bp.y)
                            if z is not None and own(bp):
                                self.emp('bus', bp.x, bp.y, z, math.atan2(dv.y, dv.x), r=2.5)
                                rep['buses_at_stops'] += 1
            # traffic in the lanes (keep left), queues at the stop lines
            rep['cars'] += self._traffic(f, S, tr, junc, surf, own, near_j, rep)
        # stations: vending machines and bike racks on the free paving round the entrances
        for nm, (sx, sy) in STATIONS.items():
            placed = dict(vending=0, bikerack=0)
            for r_ in (14.0, 20.0, 26.0, 32.0, 40.0):
                for k in range(16):
                    a = 2 * math.pi * k / 16
                    x, y = sx + r_ * math.cos(a), sy + r_ * math.sin(a)
                    kind = 'bikerack' if placed['bikerack'] < 3 else 'vending' if placed['vending'] < 3 else None
                    if kind is None:
                        break
                    z = self.plant_ok(x, y, 2.2 if kind == 'bikerack' else 1.1, sky=3.0, lawn_only=False, prop=True)
                    h = gr.at(x, y)
                    if z is not None and h is not None and h[1] in PAVE:
                        self.emp(kind, x, y, z, a + math.pi, r=2.2 if kind == 'bikerack' else 1.1)
                        placed[kind] += 1
                        rep[kind] += 1
        return rep

    def _traffic(self, f, S, tr, junc, surf, own, near_j, rep):
        rnd = random.Random(int(abs(f['c'].x) * 7 + abs(f['c'].y) * 13))
        w, Lf = f['w'], S.L
        lane = CSF.LANE
        if isinstance(tr, str):
            nl = max(1, int(round((w / 2 - .5) / lane)))
            lanes = [(f['d'], .5 + (w / 2 - .6) * (i + .5) / nl) for i in range(nl)]
            lanes += [(-f['d'], w - (.5 + (w / 2 - .6) * (i + .5) / nl)) for i in range(nl)]
        else:
            nl = CSF._lane_count(w)
            lanes = [(tr, .5 + (w - 1.0) * (i + .5) / nl) for i in range(nl)]
        mix = {'sedan_white': 24, 'sedan_silver': 16, 'sedan_black': 12, 'sedan_blue': 5, 'kei_white': 12, 'kei_beige': 5,
               'taxi': 12 if f['cls'] != 'access' else 4, 'van_white': 8, 'truck': 5, 'bus': 3 if f['cls'] == 'major' else 0}
        gap = {'major': (10.0, 38.0), 'road': (16.0, 60.0), 'access': (30.0, 120.0)}[f['cls']]
        n = 0
        for dv, a_ in lanes:
            fwd = dv.dot(f['d']) > 0
            mouth_end = fwd                                    # the end the lane drives toward (True = end 1)
            occupied = []
            # queue at the stop line
            if mouth_end in junc and rnd.random() < (.5 if f['cls'] != 'access' else .2):
                mb = junc[mouth_end]
                back = mb + 7.0 + 3.0
                for _k in range(rnd.randint(1, 4)):
                    s = (Lf - back) if fwd else back
                    if 4.0 < s < Lf - 4.0:
                        occupied.append(s)
                        back += rnd.uniform(6.2, 7.5)
                rep['queued'] += len(occupied)
            s = rnd.uniform(4.0, gap[1])
            while s < Lf - 4.0:
                occupied.append(s)
                s += rnd.uniform(*gap)
            for s in occupied:
                t = s / Lf
                if t <= 0 or t >= 1:
                    continue
                p = S.P(t, a_)
                kind = pick(rnd, mix)
                hx = 5.4 if kind == 'bus' else 2.5
                # behind the stop line (mouth + 7 m) at both junction ends; 4 m off a dead end
                if any(((Lf - s) if at1 else s) < mb + 7.3 + hx for at1, mb in junc.items()) or s < hx + 1.5 or s > Lf - hx - 1.5:
                    continue
                z = surf.z(p.x, p.y)
                if z is None or not own(p) or not self.occ.free(p.x, p.y, 1.0 if kind != 'bus' else 2.0, prop=True):
                    continue
                self.emp(kind, p.x, p.y, z, math.atan2(dv.y, dv.x) + rnd.uniform(-.01, .01), r=1.0 if kind != 'bus' else 2.0)
                n += 1
        return n

    # -------------------------------------------------------------------------------------------- shore
    def shore_rail(self):
        wall = next((o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('COAST_SEAWALL')), None)
        rep = dict(rail_m=0.0, posts=0)
        if wall is None:
            return rep
        mw = wall.matrix_world
        acc = self.b.a(self.g, 'rail_steel')
        for p in wall.data.polygons:
            if abs(p.normal.z) > .3:
                continue
            ws = sorted((mw @ wall.data.vertices[i].co for i in p.vertices), key=lambda v: -v.z)
            a, b = ws[0], ws[1]
            if (a - b).length < .3 or abs(a.z - b.z) > .3:
                continue
            nrm = (mw.to_3x3() @ p.normal)
            inn = -Vector((nrm.x, nrm.y)).normalized()
            a2, b2 = a.xy + inn * .4, b.xy + inn * .4
            ha, hb = self.gr.at(a2.x, a2.y), self.gr.at(b2.x, b2.y)
            if ha is None or hb is None or in_lot(a2.x, a2.y, 0.0):
                continue
            za, zb = ha[0], hb[0]
            # size budget (r3): only the faces a 1.1 m railing shows: rail top and sides, mid rail and post fronts/backs
            G.seg_box(acc, (a2.x, a2.y, za + 1.1), (b2.x, b2.y, zb + 1.1), .06, .05, faces={'+y', '-y', '+z'})
            G.seg_box(acc, (a2.x, a2.y, za + .55), (b2.x, b2.y, zb + .55), .03, .03, faces={'+y', '-y'})
            L = (b2 - a2).length
            t3 = ((b2 - a2) / L).to_3d() * .03
            n3 = inn.to_3d() * .03
            k = 0.0
            while k < L:
                q = a2.lerp(b2, k / L)
                z = za + (zb - za) * k / L
                G.box(acc, (q.x, q.y, z + .55), tuple(t3), tuple(n3), (0, 0, .57), faces={'+y', '-y'})
                rep['posts'] += 1
                k += 4.0
            rep['rail_m'] += L
        rep['rail_m'] = round(rep['rail_m'])
        return rep


def place(M, coll, empties, report):
    env = Env(M, empties)
    report['trees_on_asphalt_removed'] = env.drop_bad_trees()
    env.seed_occ()
    report['parking'] = env.parking()
    report['round_plaza'] = env.round_plaza()
    report['parks'] = {k: env.park(k, P) for k, P in PARKS.items()}
    report['open_lawn'] = env.open_lawn()
    report['streets'] = env.streets()
    report['shore'] = env.shore_rail()
    report['placed'] = dict(sorted(env.cnt.items()))
    parts = [(gg, ro, a) for (gg, ro), a in env.b.parts.items() if a.f]
    if not parts:
        return None
    ob = K.merged_mesh('ENV27', parts, M, coll, None)
    ob.data.validate()
    ob['z27_group'] = 'roads'
    report['tris'] = sum(a.count_tris() for _, _, a in parts)
    report['tris_by_role'] = dict(sorted(((ro, a.count_tris()) for _, ro, a in parts), key=lambda r: -r[1]))
    return ob

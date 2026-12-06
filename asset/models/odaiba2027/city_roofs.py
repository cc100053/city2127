"""Roofs of the masterplan buildings (round 4): what the hero, the sea-side oblique and the fly-in see from above.

Read off the masterplan geometry: every upward face above 4 m of a building is grouped into roof islands (one
connected level); islands stacked within 1.2 m over the same footprint are one roof (slab + parapet top). Per roof:
  - the surface takes the shared membrane texture z27_roof (seams, drain lines), or the paving / deck / asphalt of its
    use (ROOF_USE below);
  - the outline gets an aluminium coping where a parapet stands (ray cast just inside the edge finds its top), or a
    1.0 m parapet with coping where the roof just stops at a drop; edges against a taller wall get nothing;
  - its use from ROOF_USE (per building, matched by level and position): a plant yard of one kind (air handlers,
    cooling towers, chillers, packaged units) on a plinth inside a louvre screen with a gate, ducted to the nearest
    stair / lift core (or a new penthouse), and a paved maintenance walk core door -> gate; a visitor terrace (paving,
    planters with seat edges, a lit entrance vestibule on the wall it backs onto, glass railing); a parking deck
    (asphalt); a boardwalk deck (boards); a window-cleaning (BMU) track on tower tops.
The yards are placed only where rays find bare roof (no core, no skylight, nothing above), searching a short list of
positions in the roof's own frame and shrinking if needed. Nothing is scattered at random.
"""
import math

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import z27_geom as G
import z27_kit as K

SKIP_PREFIX = ('ENTRY27_', 'FACADE27_', 'WALK27_', 'ROOF27_', 'WIN27_', 'LINK27')
MIN_AREA = 150.0

# per building: list of uses; each matches the roof whose level lies in z and (optionally) whose box contains xy
#   plant: kind ahu | cooling | chiller | rtu; at = candidate centres in the roof's frame (fractions 0..1) tried in order;
#          size = (fu, fv) yard size as fractions of the roof's extent, capped by max_m
#   terrace: paving + planters + entrance on the wall it backs onto; deck: boards; parking: asphalt; bmu: tower track
ROOF_USE = {
    'decks': [dict(z=(40.8, 41.8), use='plant', kind='ahu', at=[(.5, .62), (.5, .4)], size=(.55, .32), max_m=(48, 18)),
              dict(z=(29.8, 30.8), xy=(183, 300), use='plant', kind='cooling', at=[(.5, .5)], size=(.55, .45), max_m=(26, 16)),
              dict(z=(9.8, 10.8), use='deck')],
    'aquacity': [dict(z=(39.6, 40.6), xy=(-134, 91), use='parking'),
                 dict(z=(29.6, 30.6), xy=(-8, 164), use='parking'),
                 dict(z=(32.0, 33.0), use='plant', kind='cooling', at=[(.3, .55), (.5, .5)], size=(.32, .4), max_m=(26, 24)),
                 dict(z=(32.0, 33.0), use='plant', kind='ahu', at=[(.75, .5), (.7, .3)], size=(.3, .45), max_m=(24, 26), second=True),
                 dict(z=(21.6, 22.4), use='terrace'),
                 dict(z=(24.4, 25.2), use='terrace')],
    'hilton': [dict(z=(49.6, 50.6), use='plant', kind='rtu', at=[(.5, .5)], size=(.5, .5), max_m=(16, 14)),
               dict(z=(42.9, 43.9), use='plant', kind='rtu', at=[(.5, .5)], size=(.5, .45), max_m=(16, 12)),
               dict(z=(32.9, 33.9), use='plant', kind='chiller', at=[(.5, .5)], size=(.55, .4), max_m=(22, 12)),
               dict(z=(14.9, 15.9), use='terrace', lawn=True),
               dict(z=(7.5, 8.8), xy=(-330, -20), use='plant', kind='chiller', at=[(.75, .5), (.5, .5)], size=(.25, .5), max_m=(26, 14))],
    'nikko': [dict(z=(119.5, 121.0), use='bmu'),
              dict(z=(119.5, 121.0), use='plant', kind='cooling', at=[(.5, .5)], size=(.4, .4), max_m=(22, 22), second=True)],
    'divercity': [dict(z=(28.6, 29.4), use='plant', kind='ahu', at=[(.3, .5), (.4, .4)], size=(.25, .3), max_m=(40, 18)),
                  dict(z=(28.6, 29.4), use='plant', kind='cooling', at=[(.7, .5), (.6, .6)], size=(.2, .3), max_m=(26, 18), second=True),
                  dict(z=(28.0, 28.8), xy=(127, -129), use='parking')],
    'divercity_office': [dict(z=(100.0, 101.0), use='bmu')],
}
CORNER_GROUPS = ('hilton',)    # guest wings get corner trims down their full height
BLOCK_PLANT_A = 1500.0         # context blocks: one simplified packaged-unit yard on roofs at least this big
OPENINGS = []                  # round 5: (x, y, z, half width) where a walking link enters a roof / deck edge (city_links)


# ------------------------------------------------------------------------------------------------ geometry helpers

class Frame:
    def __init__(self, o, a):
        self.O = Vector((o[0], o[1], 0))
        self.U = Vector((math.cos(a), math.sin(a), 0))
        self.V = Vector((-math.sin(a), math.cos(a), 0))

    def p(self, u, v, z=0.0):
        q = self.O + self.U * u + self.V * v
        return (q.x, q.y, z)

    def uv(self, x, y):
        d = Vector((x, y, 0)) - self.O
        return d.dot(self.U), d.dot(self.V)

    def box(self, acc, u, v, z, du, dv, dz, faces='all'):
        c = self.p(u, v, z + dz / 2)
        G.box(acc, c, tuple(self.U * (du / 2)), tuple(self.V * (dv / 2)), (0, 0, dz / 2), faces)


def poly_area(pts):
    return sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts))) / 2


def dominant_angle(pts):
    hist = {}
    for i in range(len(pts)):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % len(pts)]
        L = math.hypot(x1 - x0, y1 - y0)
        if L < .5:
            continue
        a = math.degrees(math.atan2(y1 - y0, x1 - x0)) % 90.0
        k = int(round(a)) % 90
        hist[k] = hist.get(k, 0) + L
    k = max(hist, key=hist.get) if hist else 0
    return math.radians(k)


def simplify(pts, eps=.05):
    """Drop repeated points and points on a straight run (within eps of the line through their neighbours)."""
    out = []
    for p in pts:
        if not out or math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) > eps:
            out.append(p)
    if len(out) > 1 and math.hypot(out[0][0] - out[-1][0], out[0][1] - out[-1][1]) <= eps:
        out.pop()
    changed = True
    while changed and len(out) > 3:
        changed = False
        for i in range(len(out)):
            a, b, c = out[i - 1], out[i], out[(i + 1) % len(out)]
            L = math.hypot(c[0] - a[0], c[1] - a[1])
            if L < 1e-6:
                continue
            d = abs((c[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (c[1] - a[1])) / L
            if d < eps:
                out.pop(i)
                changed = True
                break
    return out


def islands(o, zmin):
    """Upward-facing islands of one object: (face indices, area, mean z, outline [(x, y)] CCW, bbox)."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.faces.ensure_lookup_table()
    up = {f for f in bm.faces if f.normal.z > .9 and f.calc_center_median().z > zmin}
    seen, out = set(), []
    for f0 in up:
        if f0 in seen:
            continue
        seen.add(f0)
        stack, comp = [f0], []
        while stack:
            a = stack.pop()
            comp.append(a)
            za = a.calc_center_median().z
            for e in a.edges:
                for b in e.link_faces:
                    if b in up and b not in seen and abs(b.calc_center_median().z - za) < .3:
                        seen.add(b)
                        stack.append(b)
        area = sum(f.calc_area() for f in comp)
        if area < MIN_AREA:
            continue
        cs = set(comp)
        bnd = [e for f in comp for e in f.edges if sum(1 for lf in e.link_faces if lf in cs) == 1]
        adj = {}
        for e in bnd:
            for v in e.verts:
                adj.setdefault(v.index, []).append(e)
        used, loops = set(), []
        for e0 in bnd:
            if e0.index in used:
                continue
            used.add(e0.index)
            loop = [e0.verts[0], e0.verts[1]]
            while True:
                nxt = next((e for e in adj.get(loop[-1].index, []) if e.index not in used), None)
                if nxt is None:
                    break
                used.add(nxt.index)
                v = nxt.other_vert(loop[-1])
                if v == loop[0]:
                    break
                loop.append(v)
            if len(loop) >= 3:
                loops.append([(v.co.x, v.co.y) for v in loop])
        if not loops:
            continue
        outline = simplify(max(loops, key=lambda L: abs(poly_area(L))))
        if len(outline) < 3:
            continue
        if poly_area(outline) < 0:
            outline = outline[::-1]
        vs = [v.co for f in comp for v in f.verts]
        out.append(dict(obj=o, faces=[f.index for f in comp], area=area, z=sum(v.z for v in vs) / len(vs), outline=outline,
                        bbox=(min(v.x for v in vs), max(v.x for v in vs), min(v.y for v in vs), max(v.y for v in vs))))
    bm.free()
    return out


def iou(a, b):
    x0, x1 = max(a[0], b[0]), min(a[1], b[1])
    y0, y1 = max(a[2], b[2]), min(a[3], b[3])
    if x1 <= x0 or y1 <= y0:
        return 0.0
    i = (x1 - x0) * (y1 - y0)
    return i / ((a[1] - a[0]) * (a[3] - a[2]) + (b[1] - b[0]) * (b[3] - b[2]) - i)


def roofs_of(objs, zmin=4.0):
    """Roofs = clusters of islands stacked over the same footprint (slab, membrane, parapet top)."""
    isl = [i for o in objs for i in islands(o, zmin)]
    isl.sort(key=lambda i: -i['area'])
    roofs = []
    for i in isl:
        r = next((r for r in roofs if abs(r['z_lo'] - i['z']) < 1.2 and iou(r['bbox'], i['bbox']) > .55), None)
        if r is None:
            roofs.append(dict(members=[i], bbox=i['bbox'], outline=i['outline'], area=i['area'], z_lo=i['z']))
        else:
            r['members'].append(i)
    for r in roofs:
        big = [m for m in r['members'] if m['area'] >= .5 * r['area']]
        r['z'] = max(m['z'] for m in big)               # the walking surface (a parapet ring is not)
    return roofs


class Rays:
    def __init__(self, objs):
        vs, fs = [], []
        for o in objs:
            base = len(vs)
            vs.extend(v.co.copy() for v in o.data.vertices)
            fs.extend([base + i for i in p.vertices] for p in o.data.polygons)
        self.t = BVHTree.FromPolygons(vs, fs)

    def down(self, x, y, z):
        loc, nrm, i, d = self.t.ray_cast(Vector((x, y, z)), Vector((0, 0, -1)), 400.0)
        return loc.z if loc is not None else None

    def side(self, p, d, dist=60.0):
        loc, nrm, i, dd = self.t.ray_cast(Vector(p), Vector(d).normalized(), dist)
        return (loc, nrm, dd) if loc is not None else None


def inside(pt, poly):
    return G.point_in_poly(pt, poly)


# ------------------------------------------------------------------------------------------------ the builder

class Roofs:
    def __init__(self, M, group, objs, rays, frame_deg=None):
        self.M, self.g, self.objs, self.rays = M, group, objs, rays
        self.b = K.B(M)
        self.gn = f'ROOF27_{group}'
        self.retex = {}               # obj -> {face index: role}
        self.log = []
        self.tris0 = 0
        self.frame_deg = frame_deg

    def a(self, role):
        return self.b.a(self.gn, role)

    def clear(self, x, y, z, up=15.0, tol=.35):
        h = self.rays.down(x, y, z + up)
        return h is not None and abs(h - z) < tol

    # --- outline: coping on parapets, new parapets at drops
    def edge(self, r, use):
        z = r['z']
        pts = r['outline']
        n = len(pts)
        cop, par = self.a('alu_shell'), self.a('panel_warm')
        rail = use in ('terrace', 'deck')
        got = dict(coping_m=0.0, parapet_m=0.0)
        for i in range(n):
            a, b = Vector((*pts[i], 0)), Vector((*pts[(i + 1) % n], 0))
            L = (b - a).length
            if L < .4:
                continue
            t = (b - a) / L
            inn = Vector((-t.y, t.x, 0))
            k = max(1, int(math.ceil(L / 6.0)))
            segs = []
            for j in range(k):
                s0, s1 = L * j / k, L * (j + 1) / k
                m = a + t * ((s0 + s1) / 2)
                hs = [self.rays.down((m + inn * d).x, (m + inn * d).y, z + 20) for d in (.12, .3)]
                h = max((x for x in hs if x is not None), default=z) - z
                ho = self.rays.down((m - inn * .6).x, (m - inn * .6).y, z + 20)
                drop = ho is None or ho < z - 1.5
                if .2 < h < 1.8:
                    segs.append(('cop', s0, s1, z + h))
                elif h <= .2 and drop:
                    segs.append(('par', s0, s1, z))
                else:
                    segs.append((None, s0, s1, 0))
            # corner trim (hotel guest wings): a 0.54 m square pier standing 6 cm proud of both faces at every convex
            # outer corner, from the podium / ground below up to the coping
            if self.g in CORNER_GROUPS and z > 20:
                pv = Vector((*pts[i - 1], 0))
                tp = (a - pv).normalized() if (a - pv).length > 1e-6 else t
                if tp.x * t.y - tp.y * t.x > .3:
                    bis = (-Vector((-tp.y, tp.x, 0)) - inn).normalized()
                    zg = self.rays.down(*(a + bis * .8).to_tuple()[:2], z + 2)
                    if zg is not None and zg < z - 6:
                        c = a + t * .21 + inn * .21
                        G.box(self.a('panel_white'), (c.x, c.y, (zg + z + 1.0) / 2), tuple(t * .27), tuple(inn * .27), (0, 0, (z + 1.0 - zg) / 2),
                              faces={'+x', '-x', '+y', '-y'})
                        got['corners'] = got.get('corners', 0) + 1
            # round 5: openings for the walking links (city_links.py registers each bridge / stair mouth): no coping,
            # parapet or railing across them; the segments are cut finer there so the gap is just the opening
            if OPENINGS:
                fine = []
                for s in segs:
                    m_ = max(1, int(math.ceil((s[2] - s[1]) / .5)))
                    for jj in range(m_):
                        fine.append((s[0], s[1] + (s[2] - s[1]) * jj / m_, s[1] + (s[2] - s[1]) * (jj + 1) / m_, s[3]))
                segs = []
                for s in fine:
                    pm = a + t * ((s[1] + s[2]) / 2)
                    hit_ = any(abs(z - oz) < 1.5 and math.hypot(pm.x - ox, pm.y - oy) < ohw for ox, oy, oz, ohw in OPENINGS)
                    segs.append((None, s[1], s[2], 0) if hit_ else s)
                    if hit_:
                        got['opening_m'] = got.get('opening_m', 0.0) + (s[2] - s[1])
            runs = []
            for s in segs:
                if runs and runs[-1][0] == s[0] and abs(runs[-1][3] - s[3]) < .06:
                    runs[-1] = (s[0], runs[-1][1], s[2], runs[-1][3])
                else:
                    runs.append(s)
            for kind, s0, s1, zz in runs:
                if not kind:
                    continue
                ln = s1 - s0
                mid = a + t * ((s0 + s1) / 2)
                if kind == 'par':
                    G.box(par, (mid + inn * .15).to_tuple()[:2] + (zz + .5,), tuple(t * (ln / 2)), tuple(inn * .15), (0, 0, .5),
                          faces={'+y', '-y', '+z'})
                    ztop = zz + 1.0
                    got['parapet_m'] += ln
                else:
                    ztop = zz
                G.box(cop, (mid + inn * .16).to_tuple()[:2] + (ztop + .06,), tuple(t * (ln / 2 + .04)), tuple(inn * .26), (0, 0, .06),
                      faces={'+y', '-y', '+z'})
                got['coping_m'] += ln
                if rail and ln > 1.0:
                    K.railing(self.a('alu_frame'), self.a('alu_frame'), self.a('glass'),
                              [(mid + inn * .2 - t * (ln / 2 - .2)).to_tuple()[:2], (mid + inn * .2 + t * (ln / 2 - .2)).to_tuple()[:2]],
                              ztop + .12, h=1.0, spacing=2.4)
        return got

    # --- roof surface
    def surface(self, r, role):
        for m in r['members']:
            d = self.retex.setdefault(m['obj'].name, {})
            for i in m['faces']:
                d[i] = role

    # --- frame and free placement
    def frame(self, r):
        a = math.radians(self.frame_deg) if self.frame_deg is not None else dominant_angle(r['outline'])
        cx = sum(p[0] for p in r['outline']) / len(r['outline'])
        cy = sum(p[1] for p in r['outline']) / len(r['outline'])
        F = Frame((cx, cy), a)
        us = [F.uv(*p) for p in r['outline']]
        return F, (min(u for u, _ in us), max(u for u, _ in us), min(v for _, v in us), max(v for _, v in us))

    def place(self, r, F, ext, at, size, max_m, avoid=()):
        u0, u1, v0, v1 = ext
        z = r['z']
        # the preferred centres first, then a search grid ordered by distance from the first preference
        grid = [(i / 10, j / 10) for i in range(1, 10) for j in range(2, 9)]
        grid.sort(key=lambda q: (q[0] - at[0][0]) ** 2 + (q[1] - at[0][1]) ** 2)
        at = list(at) + [q for q in grid if q not in at]
        for sc in (1.0, .8, .65, .5):
            w = min(max_m[0], (u1 - u0) * size[0]) * sc
            d = min(max_m[1], (v1 - v0) * size[1]) * sc
            if w < 6 or d < 5:
                continue
            for fu, fv in at:
                cu, cv = u0 + (u1 - u0) * fu, v0 + (v1 - v0) * fv
                ok = True
                nu, nv = max(3, int(w / 2.5)), max(3, int(d / 2.5))
                for i in range(nu + 1):
                    for j in range(nv + 1):
                        uu = cu - w / 2 - 1.5 + (w + 3) * i / nu
                        vv = cv - d / 2 - 1.5 + (d + 3) * j / nv
                        x, y, _ = F.p(uu, vv)
                        if not inside((x, y), r['outline']) or not self.clear(x, y, z):
                            ok = False
                            break
                    if not ok:
                        break
                if ok and any(abs(cu - au) < (w + aw) / 2 + 2 and abs(cv - av) < (d + ad) / 2 + 2 for au, av, aw, ad in avoid):
                    ok = False
                if ok:
                    return cu, cv, w, d
        return None

    def cores(self, r):
        """Stair / lift cores standing on this roof: islands of the building 1.5 .. 8 m above it, inside its outline."""
        out = []
        for o in self.objs:
            for i in islands(o, r['z'] + 1.5):
                if i['z'] > r['z'] + 8 or i['area'] > 900:
                    continue
                cx, cy = (i['bbox'][0] + i['bbox'][1]) / 2, (i['bbox'][2] + i['bbox'][3]) / 2
                if inside((cx, cy), r['outline']):
                    out.append(i)
        return out

    # --- plant yard
    def plant(self, r, F, ext, spec, avoid):
        pl = self.place(r, F, ext, spec['at'], spec['size'], spec['max_m'], avoid)
        if pl is None:
            u0, u1, v0, v1 = ext
            probe = []
            for fu, fv in spec['at']:
                x, y, _ = F.p(u0 + (u1 - u0) * fu, v0 + (v1 - v0) * fv)
                h = self.rays.down(x, y, r['z'] + 15)
                probe.append((round(x, 1), round(y, 1), inside((x, y), r['outline']), None if h is None else round(h - r['z'], 2)))
            self.log.append(dict(z=round(r['z'], 1), use='plant', kind=spec['kind'], placed=False, ext=[round(e, 1) for e in ext],
                                 n_outline=len(r['outline']), probe=probe, z_members=[round(m['z'], 2) for m in r['members']]))
            return None
        cu, cv, w, d = pl
        z = r['z']
        kind = spec['kind']
        Y = Frame(F.p(cu, cv)[:2], math.atan2(F.U.y, F.U.x))
        Y.box(self.a('concrete_dark'), 0, 0, z, w, d, .3, faces={'+x', '-x', '+y', '-y', '+z'})
        zb = z + .3
        # equipment by kind
        n_units = 0
        if kind == 'ahu':                                   # air handlers: long casings in rows, fan discs on top
            rows = max(1, int((d - 2.5) // 4.2))
            L = w - 3.0
            for k in range(rows):
                vv = -d / 2 + 1.25 + 2.1 + 4.2 * k
                if vv + 1.3 > d / 2 - 1.0:
                    break
                Y.box(self.a('panel_white'), 0, vv, zb, L, 2.6, 2.3, faces={'+x', '-x', '+y', '-y', '+z'})
                Y.box(self.a('alu_dark'), 0, vv, zb, L + .1, 2.7, .25, faces={'+x', '-x', '+y', '-y'})
                uu = -L / 2 + 1.6
                while uu < L / 2 - 1.0:
                    G.cyl(self.a('alu_dark'), Y.p(uu, vv)[:2], .75, zb + 2.3, zb + 2.55, n=12, caps=(False, True))
                    uu += 3.2
                n_units += 1
        elif kind == 'cooling':                             # cooling towers: square cells with a fan stack each
            nu, nv = max(1, int((w - 2) // 5.6)), max(1, int((d - 2) // 5.6))
            for i in range(nu):
                for j in range(nv):
                    uu = -w / 2 + 1 + (w - 2) * (i + .5) / nu
                    vv = -d / 2 + 1 + (d - 2) * (j + .5) / nv
                    Y.box(self.a('panel_grey'), uu, vv, zb, 4.6, 4.6, 3.0, faces={'+x', '-x', '+y', '-y', '+z'})
                    Y.box(self.a('louver'), uu, vv, zb + .3, 4.66, 4.66, 1.2, faces={'+x', '-x', '+y', '-y'})
                    G.cyl(self.a('alu_dark'), Y.p(uu, vv)[:2], 1.75, zb + 3.0, zb + 3.8, n=16, caps=(False, True))
                    n_units += 1
        elif kind == 'chiller':                             # air-cooled chillers: low casings, two lines of small fans
            rows = max(1, int((d - 2) // 3.4))
            L = w - 2.4
            for k in range(rows):
                vv = -d / 2 + 1 + 1.7 + 3.4 * k
                if vv + 1.1 > d / 2 - .6:
                    break
                Y.box(self.a('panel_grey'), 0, vv, zb, L, 2.2, 1.9, faces={'+x', '-x', '+y', '-y', '+z'})
                uu = -L / 2 + .8
                while uu < L / 2 - .6:
                    for dv in (-.55, .55):
                        G.cyl(self.a('charcoal'), Y.p(uu, vv + dv)[:2], .45, zb + 1.9, zb + 2.05, n=10, caps=(False, True))
                    uu += 1.25
                n_units += 1
        else:                                               # packaged rooftop units, a tidy grid
            nu, nv = max(1, int((w - 2) // 4.6)), max(1, int((d - 2) // 3.4))
            for i in range(nu):
                for j in range(nv):
                    uu = -w / 2 + 1 + (w - 2) * (i + .5) / nu
                    vv = -d / 2 + 1 + (d - 2) * (j + .5) / nv
                    Y.box(self.a('panel_white'), uu, vv, zb, 3.4, 2.2, 1.5, faces={'+x', '-x', '+y', '-y', '+z'})
                    G.cyl(self.a('alu_dark'), Y.p(uu + .8, vv)[:2], .5, zb + 1.5, zb + 1.7, n=10, caps=(False, True))
                    n_units += 1
        # louvre screen round the yard, a 2 m gate on the side nearest the core
        cores = self.cores(r)
        ycx, ycy, _ = Y.p(0, 0)
        core = min(cores, key=lambda c: math.hypot((c['bbox'][0] + c['bbox'][1]) / 2 - ycx, (c['bbox'][2] + c['bbox'][3]) / 2 - ycy)) if cores else None
        if core is not None:
            ccx, ccy = (core['bbox'][0] + core['bbox'][1]) / 2, (core['bbox'][2] + core['bbox'][3]) / 2
        else:                                               # no core on this roof: a stair penthouse beside the yard
            pu, pv = self.penthouse_spot(r, F, cu, cv, w, d)
            ccx, ccy, _ = F.p(pu, pv)
            P = Frame((ccx, ccy), math.atan2(F.U.y, F.U.x))
            P.box(self.a('concrete_light'), 0, 0, z, 4.4, 3.6, 3.3, faces={'+x', '-x', '+y', '-y', '+z'})
            P.box(self.a('alu_shell'), 0, 0, z + 3.3, 4.6, 3.8, .12)
        gu, gv = Y.uv(ccx, ccy)
        side = ('+x' if gu > 0 else '-x') if abs(gu) / w > abs(gv) / d else ('+y' if gv > 0 else '-y')
        hs = 3.0 if kind != 'chiller' else 2.6
        lou = self.a('louver')
        for sd in ('+x', '-x', '+y', '-y'):
            along_u = sd in ('+y', '-y')
            Ln = w if along_u else d
            off = (d / 2 - .1) if along_u else (w / 2 - .1)
            sg = 1 if sd[0] == '+' else -1
            parts = [(-Ln / 2, -1.0), (1.0, Ln / 2)] if sd == side else [(-Ln / 2, Ln / 2)]
            for s0, s1 in parts:
                mid, ln = (s0 + s1) / 2, s1 - s0
                if along_u:
                    Y.box(lou, mid, sg * off, zb, ln, .2, hs, faces={'+y', '-y', '+z', '+x', '-x'})
                else:
                    Y.box(lou, sg * off, mid, zb, .2, ln, hs, faces={'+x', '-x', '+z', '+y', '-y'})
        # gate point and the walk from the core door to it; a duct run along the walk for air handlers
        gate = {'+x': (w / 2 + .6, 0), '-x': (-w / 2 - .6, 0), '+y': (0, d / 2 + .6), '-y': (0, -d / 2 - .6)}[side]
        gx, gy, _ = Y.p(*gate)
        walk_m = self.walk(r, F, (gx, gy), (ccx, ccy), core)
        if kind in ('ahu', 'cooling'):
            self.duct(r, Y, side, w, d, (ccx, ccy), core)
        self.log.append(dict(z=round(r['z'], 1), use='plant', kind=kind, placed=True, yard_m=(round(w, 1), round(d, 1)), units=n_units,
                             centre=[round(v, 1) for v in Y.p(0, 0)[:2]], core='masterplan' if core else 'new penthouse',
                             walk_m=round(walk_m, 1)))
        return (cu, cv, w, d)

    def penthouse_spot(self, r, F, cu, cv, w, d):
        for du, dv in ((0, -(d / 2 + 6)), (0, d / 2 + 6), (-(w / 2 + 6), 0), (w / 2 + 6, 0)):
            ok = True
            for i in (-1, 0, 1):
                for j in (-1, 0, 1):
                    x, y, _ = F.p(cu + du + 2.6 * i, cv + dv + 2.2 * j)
                    if not inside((x, y), r['outline']) or not self.clear(x, y, r['z']):
                        ok = False
            if ok:
                return cu + du, cv + dv
        return cu, cv - d / 2 - 4

    def core_door(self, core, toward):
        """Point just outside the core's box on the side facing `toward`."""
        x0, x1, y0, y1 = core['bbox']
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        dx, dy = toward[0] - cx, toward[1] - cy
        if abs(dx) / max(x1 - x0, .1) > abs(dy) / max(y1 - y0, .1):
            return (x1 + .8 if dx > 0 else x0 - .8, cy)
        return (cx, y1 + .8 if dy > 0 else y0 - .8)

    def walk(self, r, F, gate, target, core):
        """Paved maintenance walk, 1.2 m, two legs in the roof frame: gate -> corner -> core door (or penthouse)."""
        door = self.core_door(core, gate) if core else target
        z = r['z']
        (gu, gv), (du, dv) = F.uv(*gate), F.uv(*door)
        corner = (du, gv)
        if not self.clear(*F.p(*corner)[:2], z):
            corner = (gu, dv)
        acc = self.a('slabs')
        total = 0.0
        for (au, av), (bu, bv) in (((gu, gv), corner), (corner, (du, dv))):
            L = math.hypot(bu - au, bv - av)
            if L < .3:
                continue
            n = max(1, int(L // 3))
            for k in range(n):
                s0, s1 = k / n, (k + 1) / n
                pu0, pv0 = au + (bu - au) * s0, av + (bv - av) * s0
                pu1, pv1 = au + (bu - au) * s1, av + (bv - av) * s1
                x0, y0, _ = F.p(pu0, pv0)
                x1, y1, _ = F.p(pu1, pv1)
                if not (self.clear((x0 + x1) / 2, (y0 + y1) / 2, z, tol=.5)):
                    continue
                G.seg_box(acc, (x0, y0, z + .02), (x1, y1, z + .02), 1.2, .04, faces={'+z', '+y', '-y'})
                total += L / n
        return total

    def duct(self, r, Y, side, w, d, target, core):
        """Duct from the yard's gate side toward the core, 1.0 x 0.8, on supports every 3 m, stopping 1.5 m short."""
        z = r['z'] + .3
        gate = {'+x': (w / 2, .0), '-x': (-w / 2, 0), '+y': (0, d / 2), '-y': (0, -d / 2)}[side]
        off = {'+x': (0, 2.0), '-x': (0, 2.0), '+y': (2.0, 0), '-y': (2.0, 0)}[side]
        a = Vector(Y.p(gate[0] + off[0], gate[1] + off[1], z + 1.3))
        door = self.core_door(core, (a.x, a.y)) if core else target
        b = Vector((door[0], door[1], z + 1.3))
        L = (b - a).length
        if L < 3 or L > 60:
            return
        b = a + (b - a) * ((L - 1.5) / L)
        G.seg_box(self.a('alu_shell'), a.to_tuple(), b.to_tuple(), 1.0, .8)
        n = int((L - 1.5) // 3.0)
        for k in range(1, n + 1):
            p = a + (b - a) * (k / (n + 1))
            G.box(self.a('alu_dark'), (p.x, p.y, r['z'] + .45), (.12, 0, 0), (0, .5, 0), (0, 0, .45), faces={'+x', '-x', '+y', '-y'})

    # --- terrace
    def terrace(self, r, F, ext, spec):
        z = r['z']
        self.surface(r, 'slabs_warm')
        # entrance: the nearest building wall from the terrace's centre, at walking height
        u0, u1, v0, v1 = ext
        c = Vector(F.p((u0 + u1) / 2, (v0 + v1) / 2, z + 1.6))
        best = None
        for dvec in (F.U, -F.U, F.V, -F.V):
            hit = self.rays.side(c, dvec, 80.0)
            if hit and hit[2] > 2.0 and abs(hit[1].z) < .3 and (best is None or hit[2] < best[2]):
                best = hit + (dvec,)
        out = dict(z=round(z, 1), use='terrace')
        if best is None:
            # no wall to back onto: a glass stair / lift pavilion at the terrace's inner end is the way up
            pu, pv = u0 + 5.0, (v0 + v1) / 2
            for fu in (.12, .2, .8, .88, .5):
                pu = u0 + (u1 - u0) * fu
                if all(self.clear(*F.p(pu + i * 2.5, pv + j * 2.5)[:2], z) and inside(F.p(pu + i * 2.5, pv + j * 2.5)[:2], r['outline'])
                       for i in (-1, 0, 1) for j in (-1, 0, 1)):
                    break
            back = Vector(F.p(pu - 2.0, pv, z))
            nrm = Vector(F.U)
            self.pavilion(back, nrm, z)
            best = (back + Vector((0, 0, 1.6)), nrm, (u1 - pu), -nrm)
            out['pavilion'] = [round(back.x, 1), round(back.y, 1)]
        if best is not None:
            loc, nrm, dist, dvec = best
            nrm = Vector((nrm.x, nrm.y, 0)).normalized()
            if nrm.dot(dvec) > 0:                       # face the terrace, not the wall's inside
                nrm = -nrm
            door = loc - Vector((0, 0, 1.6))
            if 'pavilion' not in out:
                self.vestibule(door, nrm, z)
            out['entrance'] = [round(door.x, 1), round(door.y, 1)]
            # walk from the door straight out 12 m (lighter paving), planters either side of it, clear 3.2 m between
            t = Vector((-nrm.y, nrm.x, 0))
            L = min(14.0, dist + 2.0)
            G.seg_box(self.a('granite'), (door + nrm * 1.6).to_tuple()[:2] + (z + .015,), (door + nrm * (1.6 + L)).to_tuple()[:2] + (z + .015,),
                      3.2, .03, faces={'+z'})
            n_pl = 0
            for k in range(3):
                for sgn in (-1, 1):
                    p = door + nrm * (4.5 + k * 4.2) + t * (sgn * 3.4)
                    if self.clear(p.x, p.y, z) and inside((p.x, p.y), r['outline']):
                        self.planter(p, t, nrm, z, spec.get('lawn', False))
                        n_pl += 1
            # planters with seat edges along the terrace's outer edge (inside the railing), every 9 m, kept 5 m off the door
            ring = G.offset_poly(r['outline'], -2.6) if len(r['outline']) <= 64 else []
            for i in range(len(ring)):
                pa, pb = Vector((*ring[i], 0)), Vector((*ring[(i + 1) % len(ring)], 0))
                Ls = (pb - pa).length
                if Ls < 5:
                    continue
                te = (pb - pa) / Ls
                ne = Vector((-te.y, te.x, 0))
                ho = self.rays.down(*(pa + (pb - pa) * .5 - ne * 3.2).to_tuple()[:2], z + 20)
                if ho is not None and ho > z - 1.5:                 # not an outer edge (a wall or more roof beyond it)
                    continue
                s = 4.5
                while s < Ls - 2.5 and n_pl < 14:
                    p = pa + te * s
                    if (p - door).length > 5.0 and self.clear(p.x, p.y, z) and inside((p.x, p.y), r['outline']):
                        self.planter(p, ne, te, z, False)
                        n_pl += 1
                    s += 9.0
            out['planters'] = n_pl
            out['walk_m'] = round(L, 1)
        if spec.get('lawn'):
            for (du, dv) in ((-6, 0), (6, 0)):
                p = Vector(F.p((u0 + u1) / 2 + du, (v0 + v1) / 2 + dv))
                if all(self.clear(*F.p((u0 + u1) / 2 + du + i * 2.5, (v0 + v1) / 2 + dv + j * 2.5)[:2], z) for i in (-1, 0, 1) for j in (-1, 0, 1)):
                    Fr = Frame((p.x, p.y), math.atan2(F.U.y, F.U.x))
                    Fr.box(self.a('granite_warm'), 0, 0, z, 8.2, 6.2, .42, faces={'+x', '-x', '+y', '-y', '+z'})
                    Fr.box(self.a('lawn'), 0, 0, z, 7.6, 5.6, .44, faces={'+z'})
        self.log.append(out)

    def planter(self, p, t, n, z, lawn):
        G.box(self.a('granite_warm'), (p.x, p.y, z + .225), tuple(t * 1.0), tuple(n * 1.8), (0, 0, .225), faces={'+x', '-x', '+y', '-y', '+z'})
        G.box(self.a('hedge'), (p.x, p.y, z + .6), tuple(t * .8), tuple(n * 1.6), (0, 0, .2), faces={'+x', '-x', '+y', '-y', '+z'})

    def vestibule(self, door, nrm, z, w=4.2, dpt=1.8, h=3.0):
        """A glass entrance box on the wall: frame, sliding doors, lit back wall and ceiling, canopy."""
        t = Vector((-nrm.y, nrm.x, 0))
        o = door + nrm * .02
        q = lambda a, b, c: tuple(o + t * a + nrm * b + Vector((0, 0, z - door.z + c)))
        self.a('downlight').quad(q(-w / 2 + .1, 0, .05), q(w / 2 - .1, 0, .05), q(w / 2 - .1, 0, h - .1), q(-w / 2 + .1, 0, h - .1))
        glass = self.a('glass')
        glass.quad(q(-w / 2, dpt, 0), q(w / 2, dpt, 0), q(w / 2, dpt, h), q(-w / 2, dpt, h))
        glass.quad(q(w / 2, dpt, 0), q(-w / 2, dpt, 0), q(-w / 2, dpt, h), q(w / 2, dpt, h))
        for s in (-1, 1):
            glass.quad(q(s * w / 2, 0, 0), q(s * w / 2, dpt, 0), q(s * w / 2, dpt, h), q(s * w / 2, 0, h))
        fr = self.a('alu_dark')
        c = lambda a, b, cz: tuple(o + t * a + nrm * b + Vector((0, 0, z - door.z + cz)))
        for a_ in (-w / 2, -1.0, 1.0, w / 2):
            G.box(fr, c(a_, dpt, h / 2), tuple(t * .06), tuple(nrm * .08), (0, 0, h / 2))
        G.box(fr, c(0, dpt, 2.3), tuple(t * (w / 2)), tuple(nrm * .08), (0, 0, .06))
        G.box(self.a('steel_white'), c(0, dpt / 2 + .6, h + .15), tuple(t * (w / 2 + .5)), tuple(nrm * (dpt / 2 + .6)), (0, 0, .15))
        G.box(self.a('cab_light'), c(0, dpt + .9, h - .005), tuple(t * (w / 2 - .3)), tuple(nrm * .1), (0, 0, .005), faces={'-z'})
        G.box(self.a('granite'), c(0, dpt / 2, .01), tuple(t * (w / 2)), tuple(nrm * (dpt / 2)), (0, 0, .01), faces={'+z'})

    def pavilion(self, back, nrm, z, w=4.6, d=4.0, h=3.2):
        """Freestanding glass stair / lift pavilion: solid back (the core), glass on three sides, roof slab, lit inside."""
        t = Vector((-nrm.y, nrm.x, 0))
        c = back + nrm * (d / 2)
        G.box(self.a('concrete_light'), (back + nrm * .4).to_tuple()[:2] + (z + h / 2,), tuple(t * (w / 2)), tuple(nrm * .4), (0, 0, h / 2),
              faces={'+x', '-x', '-y', '+y'})
        g = self.a('glass')
        q = lambda a, b, cz: tuple(back + t * a + nrm * b + Vector((0, 0, cz - back.z + z)))
        g.quad(q(-w / 2, d, 0), q(w / 2, d, 0), q(w / 2, d, h), q(-w / 2, d, h))
        for s in (-1, 1):
            g.quad(q(s * w / 2, .8, 0), q(s * w / 2, d, 0), q(s * w / 2, d, h), q(s * w / 2, .8, h))
        self.a('downlight').quad(q(-w / 2 + .1, .81, .05), q(w / 2 - .1, .81, .05), q(w / 2 - .1, .81, h - .1), q(-w / 2 + .1, .81, h - .1))
        fr = self.a('alu_dark')
        for a_ in (-w / 2, -1.0, 1.0, w / 2):
            G.box(fr, q(a_, d, h / 2), tuple(t * .06), tuple(nrm * .07), (0, 0, h / 2))
        G.box(self.a('steel_white'), c.to_tuple()[:2] + (z + h + .15,), tuple(t * (w / 2 + .4)), tuple(nrm * (d / 2 + .6)), (0, 0, .15))
        G.box(self.a('granite'), c.to_tuple()[:2] + (z + .01,), tuple(t * (w / 2)), tuple(nrm * (d / 2)), (0, 0, .01), faces={'+z'})

    # --- tower top: window-cleaning track and parked gantry
    def bmu(self, r):
        z = r['z']
        poly = r['outline']
        if len(poly) > 64:
            return
        inset = G.offset_poly(poly, -2.2)
        if not inset or len(inset) < 3:
            return
        acc = self.a('alu_dark')
        L = 0.0
        for i in range(len(inset)):
            a, b = inset[i], inset[(i + 1) % len(inset)]
            za = self.rays.down(a[0], a[1], z + 6) or z
            G.seg_box(acc, (a[0], a[1], za + .15), (b[0], b[1], za + .15), .35, .3)
            L += math.hypot(b[0] - a[0], b[1] - a[1])
        a, b = Vector((*inset[0], 0)), Vector((*inset[1], 0))
        t = (b - a).normalized()
        nrm = Vector((-t.y, t.x, 0))
        p = a + t * min(6.0, (b - a).length / 2)
        G.box(self.a('panel_white'), (p.x, p.y, z + 1.6), tuple(t * 1.8), tuple(nrm * 1.2), (0, 0, 1.3))
        G.seg_box(self.a('panel_white'), (p.x, p.y, z + 2.7), ((p - nrm * 4.5).x, (p - nrm * 4.5).y, z + 2.7), .5, .5)
        self.log.append(dict(z=round(z, 1), use='bmu', track_m=round(L, 1)))

    # --- one building
    def build(self, uses, block_plant=False):
        roofs = roofs_of([o for o in self.objs if not o.name.startswith(SKIP_PREFIX)])
        used = set()
        stats = dict(roofs=len(roofs), coping_m=0.0, parapet_m=0.0)
        yards = {}
        for spec in uses:
            cand = [r for r in roofs if spec['z'][0] <= r['z'] <= spec['z'][1]]
            if 'xy' in spec:
                cand = [r for r in cand if r['bbox'][0] - 2 <= spec['xy'][0] <= r['bbox'][1] + 2 and r['bbox'][2] - 2 <= spec['xy'][1] <= r['bbox'][3] + 2]
            if not cand:
                self.log.append(dict(spec=spec['use'], z=spec['z'], found=False))
                continue
            r = max(cand, key=lambda r: r['area'])
            r.setdefault('uses', []).append(spec['use'])
            used.add(id(r))
            F, ext = self.frame(r)
            if spec['use'] == 'plant':
                y = self.plant(r, F, ext, spec, yards.get(id(r), []))
                if y:
                    yards.setdefault(id(r), []).append(y)
            elif spec['use'] == 'terrace':
                self.terrace(r, F, ext, spec)
            elif spec['use'] == 'deck':
                self.surface(r, 'boards')
                self.log.append(dict(z=round(r['z'], 1), use='deck', area=round(r['area'])))
            elif spec['use'] == 'parking':
                self.surface(r, 'asphalt')
                self.log.append(dict(z=round(r['z'], 1), use='parking', area=round(r['area'])))
            elif spec['use'] == 'bmu':
                self.bmu(r)
        for r in roofs:
            uses_r = r.get('uses', [])
            if not any(u in ('terrace', 'deck', 'parking') for u in uses_r):
                self.surface(r, 'roof')
            got = self.edge(r, 'terrace' if 'terrace' in uses_r else ('deck' if 'deck' in uses_r else 'plain'))
            stats['coping_m'] += got['coping_m']
            stats['parapet_m'] += got['parapet_m']
            stats['corner_trims'] = stats.get('corner_trims', 0) + got.get('corners', 0)
            if block_plant and not uses_r and r['area'] >= BLOCK_PLANT_A:
                F, ext = self.frame(r)
                self.plant(r, F, ext, dict(kind='rtu', at=[(.5, .5), (.35, .5), (.65, .5)], size=(.3, .3), max_m=(14, 10)), [])
        stats['coping_m'] = round(stats['coping_m'])
        stats['parapet_m'] = round(stats['parapet_m'])
        stats['roof_levels'] = sorted({round(r['z'], 1) for r in roofs})[:40]
        return stats

    def apply_retex(self):
        n = 0
        for oname, faces in self.retex.items():
            o = bpy.data.objects[oname]
            me = o.data
            bm = bmesh.new()
            bm.from_mesh(me)
            bm.faces.ensure_lookup_table()
            uvl = bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap')
            col = bm.loops.layers.float_color.get('Col') or bm.loops.layers.float_color.new('Col')
            names = [m.name if m else None for m in me.materials]
            keep = ('z27_metal', 'z27_hedge', 'z27_glass_GLASS', 'z27_polycarb_GLASS', 'z27_glazing_WIN', 'z27_light_WIN')
            new_slots = {}
            for i, role in faces.items():
                f = bm.faces[i]
                cur = names[f.material_index] if f.material_index < len(names) else None
                if cur in keep:
                    continue
                mat, tint, s, _ = self.M.roles[role]
                if mat not in names and mat not in new_slots:
                    new_slots[mat] = len(names) + len(new_slots)
                f.material_index = names.index(mat) if mat in names else new_slots[mat]
                for lp in f.loops:
                    lp[uvl].uv = (lp.vert.co.x / s, lp.vert.co.y / s)
                    lp[col] = tint
                n += 1
            bm.to_mesh(me)
            bm.free()
            for mat, _ in sorted(new_slots.items(), key=lambda kv: kv[1]):
                me.materials.append(self.M.m[mat])
        return n

    def finish(self, coll):
        parts = [(gg, ro, a) for (gg, ro), a in self.b.parts.items() if a.f]
        if not parts:
            return None, 0
        ob = K.merged_mesh(self.gn, parts, self.M, coll, None)
        ob['z27_group'] = self.g
        return ob, sum(a.count_tris() for _, _, a in parts)


FRAME_DEG = {'decks': 33.5, 'aquacity': 33.5}


def build(M, coll, groups=('decks', 'aquacity', 'hilton', 'nikko', 'divercity', 'divercity_office', 'telecom', 'blocks')):
    rep = {}
    for g in groups:
        objs = [o for o in bpy.data.objects if o.type == 'MESH' and o.get('z27_group') == g]
        if not objs:
            continue
        R = Roofs(M, g, objs, Rays(objs), FRAME_DEG.get(g))
        st = R.build(ROOF_USE.get(g, []), block_plant=(g == 'blocks'))
        st['faces_retextured'] = R.apply_retex()
        ob, tris = R.finish(coll)
        st['tris'] = tris
        st['uses'] = R.log
        rep[g] = st
    return rep

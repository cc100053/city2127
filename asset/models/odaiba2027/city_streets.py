"""Walkable links from the existing street network to the doors (round 2).

Seaside block DECKS -> AQUA CiTY: each public entrance on the bay face gets a wind-break porch (風除室: glass front with
two sliding door pairs, glass sides, roof slab with a lit sign band, a rain canopy on two round columns, a lobby floor,
ceiling downlights and two columns behind the glass) and a paved approach from the edge of the existing sidewalk to the
door threshold (Japanese guide blocks down its centre). The approach is marched outward from the threshold: it stops at
the first sidewalk / plaza surface it meets; a road met first is crossed on a zebra crossing with dropped kerbs; a
height step is taken as a slope (<= 1:20), else as steps beside a 1:12 ramp with handrails.
Also: the Daiba station street stair foot is walked to the nearest sidewalk, and the TOYOTA ARENA street is joined to
the masterplan road that ends at X ~661.
"""
import math

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import z27_geom as G
import z27_kit as K

DOWN = Vector((0, 0, -1))
WALK = ('SIDEWALK_NETWORK', 'PHASE03C_PLAZA', 'WATERFRONT_PROMENADE', 'PRIMARY_PLAZA_ACCENTS')
ROADS = ('ROAD_MAJOR', 'ROAD_SECONDARY', 'ROAD_ACCESS')


def _drop(empties, e):
    empties.remove(e)
    if e.get('obj') is not None:
        bpy.data.objects.remove(e['obj'], do_unlink=True)


class Frame:
    """Building grid: u along the long face, v out of the bay face (+v = toward the sea / the hero camera)."""

    def __init__(self, cx, cy, deg):
        self.c = Vector((cx, cy, 0))
        a = math.radians(deg)
        self.U = Vector((math.cos(a), math.sin(a), 0))
        self.V = Vector((-math.sin(a), math.cos(a), 0))

    def P(self, u, v, z=0.0):
        p = self.c + self.U * u + self.V * v
        return (p.x, p.y, z)

    def uv(self, x, y):
        d = Vector((x, y, 0)) - self.c
        return d.dot(self.U), d.dot(self.V)


# bay-face entrances (u centre, width) per building; facade plane v_f and floor level from the masterplan geometry
# (Z27 decks: bay face v 45.5, floor 0.20; aquacity: v 53.5, floor 0.0; both 33.5 deg)
BUILDINGS = {
    'decks': dict(frame=(149.96, 255.17, 33.5), v_f=45.6, floor=0.20, entrances=[(-38.0, 9.0, 'DECKS 海側入口 A'), (40.0, 9.0, 'DECKS 海側入口 B')]),
    'aquacity': dict(frame=(-63.76, 114.76, 33.5), v_f=53.6, floor=0.0, entrances=[(-52.0, 11.0, 'AQUA CiTY 海側入口 A'),
                                                                                     (32.0, 11.0, 'AQUA CiTY 海側入口 B')]),
}
PORCH_D, PORCH_H, CANOPY = 4.5, 3.6, 2.6


def tree(objs):
    vs, ps = [], []
    for o in objs:
        b = len(vs)
        vs += [v.co.copy() for v in o.data.vertices]
        ps += [[b + i for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(vs, ps) if ps else None


def top(t, x, y):
    if t is None:
        return None
    h = t.ray_cast(Vector((x, y, 60.0)), DOWN, 120.0)
    return h[0].z if h[0] is not None else None


class Net:
    def __init__(self):
        ob = bpy.data.objects
        self.walk = tree([ob[n] for n in WALK if n in ob])
        self.road = tree([ob[n] for n in ROADS if n in ob])
        self.terrain = tree([ob['TERRAIN_LOW_DENSITY']])

    def surface(self, x, y):
        """('walk' | 'road' | 'ground', z) of what is on top at (x, y)."""
        w, r, g = top(self.walk, x, y), top(self.road, x, y), top(self.terrain, x, y)
        best = max([(w, 'walk'), (r, 'road'), (g, 'ground')], key=lambda t: -1e9 if t[0] is None else t[0])
        return best[1], best[0]


def slab(acc, side, poly4, z_near, z_far, terrain_z):
    """Paved strip (4 corners: near-left, near-right, far-right, far-left) sloping z_near -> z_far, kerbs to the terrain."""
    a, b, c, d = poly4
    zs = [z_near, z_near, z_far, z_far]
    pts = [(p[0], p[1], z) for p, z in zip((a, b, c, d), zs)]
    acc.quad(*pts)
    for i in (1, 3):    # long sides only: the near edge abuts the porch / steps, the far edge abuts the sidewalk
        p, q = pts[i], pts[(i + 1) % 4]
        zp, zq = terrain_z(p[0], p[1]), terrain_z(q[0], q[1])
        zp = min(p[2] - .02, (zp if zp is not None else p[2] - .3) - .05)
        zq = min(q[2] - .02, (zq if zq is not None else q[2] - .3) - .05)
        side.quad(q, p, (p[0], p[1], zp), (q[0], q[1], zq))


def porch(b, g, F, u0, w, v_f, zf, label):
    """Wind-break porch on the bay face, the threshold at zf, standing out PORCH_D from the facade."""
    d, h = PORCH_D, PORCH_H
    v0, v1 = v_f, v_f + d
    u_l, u_r = u0 - w / 2, u0 + w / 2
    U, V, Z = F.U, F.V, Vector((0, 0, 1))

    def c(u, v, z):
        return F.P(u, v, z)

    def hx(k):
        return tuple(U * k)

    def hy(k):
        return tuple(V * k)

    def hz(k):
        return (0, 0, k)
    # lobby floor (granite) and threshold plate
    G.box(b.a(g, 'granite_warm'), c(u0, (v0 + v1) / 2, zf - .1), hx(w / 2 + .15), hy(d / 2), hz(.1))
    G.box(b.a(g, 'stainless'), c(u0, v1 - .05, zf + .006), hx(w / 2 - .2), hy(.05), hz(.006), faces={'+z', '+y', '-y'})
    # back: the lit lobby behind the inner doors (warm wall), inner door line
    G.box(b.a(g, 'interior_warm'), c(u0, v0 + .06, zf + h / 2), hx(w / 2), hy(.03), hz(h / 2), faces={'+y'})
    for k in range(5):
        uu = u_l + .6 + k * (w - 1.2) / 4
        G.box(b.a(g, 'alu_dark'), c(uu, v0 + .35, zf + 1.3), hx(.04), hy(.04), hz(1.3))
    G.box(b.a(g, 'glass_dark'), c(u0, v0 + .35, zf + 1.3), hx(w / 2 - .6), hy(.01), hz(1.3), faces={'+y', '-y'})
    # two lobby columns and ceiling downlights
    for s in (-1, 1):
        G.cyl(b.a(g, 'granite'), c(u0 + s * w / 4, (v0 + v1) / 2 - .4, 0)[:2], .28, zf, zf + h, n=12, caps=(False, False))
        for k in (-1, 1):
            G.cyl(b.a(g, 'downlight'), c(u0 + s * w / 4, (v0 + v1) / 2 + k * 1.1, 0)[:2], .22, zf + h - .02, zf + h - .015, n=10, caps=(True, False))
    G.box(b.a(g, 'soffit'), c(u0, (v0 + v1) / 2, zf + h + .01), hx(w / 2), hy(d / 2), hz(.01), faces={'-z'})
    # roof slab, fascia and lit sign band, rain canopy on two columns
    G.box(b.a(g, 'concrete_light'), c(u0, (v0 + v1) / 2, zf + h + .2), hx(w / 2 + .2), hy(d / 2), hz(.18), faces={'+z', '-x', '+x'})
    G.box(b.a(g, 'alu_shell'), c(u0, v1 + .05, zf + h + .55), hx(w / 2 + .2), hy(.05), hz(.55))
    G.box(b.a(g, 'led_cool'), c(u0, v1 + .11, zf + h + .55), hx(min(w / 2 - .6, 3.5)), hy(.01), hz(.3), faces={'+y'})
    G.box(b.a(g, 'alu_frame'), c(u0, v1 + CANOPY / 2, zf + h + .05), hx(w / 2 + .6), hy(CANOPY / 2), hz(.1))
    G.box(b.a(g, 'soffit'), c(u0, v1 + CANOPY / 2, zf + h - .06), hx(w / 2 + .55), hy(CANOPY / 2 - .05), hz(.01), faces={'-z'})
    for s in (-1, 1):
        G.cyl(b.a(g, 'steel_white'), c(u0 + s * (w / 2 + .3), v1 + CANOPY - .35, 0)[:2], .11, zf, zf + h - .05, n=12, caps=(False, False))
        G.seg_box(b.a(g, 'steel_white'), c(u0 + s * (w / 2 + .3), v1 + CANOPY - .35, zf + h - .9),
                  c(u0 + s * (w / 2 + .3), v1 + .2, zf + h - .05), .08, .08)
    # glass front: posts, transom, two sliding door pairs (leaf frames), fixed lites
    glass, frame = b.a(g, 'glass'), b.a(g, 'alu_frame')
    posts = [u_l, u0 - 2.6, u0 - .05, u0 + .05, u0 + 2.6, u_r] if w >= 8 else [u_l, u0, u_r]
    for uu in posts:
        G.box(frame, c(uu, v1, zf + h / 2), hx(.05), hy(.07), hz(h / 2))
    G.box(frame, c(u0, v1, zf + 2.45), hx(w / 2), hy(.07), hz(.05))
    G.box(frame, c(u0, v1, zf + h - .04), hx(w / 2), hy(.07), hz(.04))
    for s in (-1, 1):                      # door pairs: leaf stiles and a push bar at 1.0 m
        for k in (-1.3, 0.0, 1.3):
            G.box(frame, c(u0 + s * 1.35 + k * .98, v1 + .02, zf + 1.2), hx(.03), hy(.03), hz(1.2))
        G.box(b.a(g, 'stainless'), c(u0 + s * 1.35, v1 + .06, zf + 1.0), hx(1.1), hy(.02), hz(.02))
    G.box(glass, c(u0, v1, zf + h / 2), hx(w / 2), hy(.01), hz(h / 2), faces={'+y', '-y'})
    # glass sides with a mid post
    for s in (-1, 1):
        G.box(glass, c(u0 + s * w / 2, (v0 + v1) / 2, zf + h / 2), hx(.01), hy(d / 2), hz(h / 2), faces={'+x', '-x'})
        for vv in (v0 + .05, (v0 + v1) / 2):
            G.box(frame, c(u0 + s * w / 2, vv, zf + h / 2), hx(.06), hy(.05), hz(h / 2))
    return dict(label=label, centre=tuple(round(x, 1) for x in c(u0, v1, zf)[:2]), threshold_z=round(zf, 3), width=w, depth=d)


def march(net, p0, direction, max_len=60.0, step=.25):
    """Walk out from p0 along direction: first walk / road surface met (distance, kind, z)."""
    k = step
    while k < max_len:
        x, y = p0[0] + direction.x * k, p0[1] + direction.y * k
        kind, z = net.surface(x, y)
        if kind in ('walk', 'road'):
            return k, kind, z
        k += step
    return None, None, None


def approach(b, gp, net, F, u0, w, v_start, z_start, report, empties):
    """Paved approach from the porch canopy line out to the street network (crossing a road on a zebra if needed)."""
    V = F.V
    p0 = F.P(u0, v_start)
    dist, kind, z_end = march(net, p0, V)
    if dist is None:
        report['approach'] = 'no street within 60 m'
        return
    wid = w + 1.0
    segs = []
    if kind == 'road':
        # cross: road surface until the walk on the far side
        d2, k2, z2 = march(net, F.P(u0, v_start + dist + .5), V)
        segs.append(('walk', 0.0, dist, z_start, z_end + .15))
        segs.append(('zebra', dist, dist + .5 + (d2 or 8.0), z_end, z_end))
        report['crossing'] = dict(road_width=round(.5 + (d2 or 8.0), 1))
    else:
        segs.append(('walk', 0.0, dist, z_start, z_end))
    paving, kerb = b.a(gp, 'slabs'), b.a(gp, 'concrete')

    def tz(x, y):
        return top(net.terrain, x, y)
    rows = []
    for kind_s, a, bb, za, zb in segs:
        va, vb = v_start + a, v_start + bb
        if kind_s == 'zebra':
            n = int((w + 1.0) / .9)
            for i in range(n):
                uu = u0 - (w + 1.0) / 2 + .225 + i * .9
                G.box(b.a(gp, 'marking'), F.P(uu, (va + vb) / 2, za + .07), tuple(F.U * .225), tuple(V * ((vb - va) / 2 - .5)), (0, 0, .005),
                      faces={'+z'})
            continue
        dz = zb - za
        L = vb - va
        slope = abs(dz) / max(L, .01)
        if slope <= 1 / 20 or abs(dz) <= .05:      # up to 5 cm is a bevelled threshold edge, not a step
            slab(paving, kerb, [F.P(u0 - wid / 2, va), F.P(u0 + wid / 2, va), F.P(u0 + wid / 2, vb), F.P(u0 - wid / 2, vb)], za, zb, tz)
            rows.append(dict(kind='slope', length=round(L, 2), rise=round(dz, 3), grade=f'1:{int(1 / slope) if slope > 1e-4 else "flat"}'))
        else:
            # steps on the left part, a 1:12 ramp with handrails on the right part (1.5 m clear)
            ramp_len = min(L - .3, abs(dz) * 12)
            v_ramp0 = vb - ramp_len if dz < 0 else va
            flat_z = za if dz < 0 else zb
            # level run then ramp (right) / steps (left)
            ur0, ur1 = u0 + wid / 2 - 1.8, u0 + wid / 2
            slab(paving, kerb, [F.P(ur0, va), F.P(ur1, va), F.P(ur1, vb), F.P(ur0, vb)], za, zb, tz)
            n = max(1, int(round(abs(dz) / .15)))
            rise = dz / n
            tread = min(.35, (L - .5) / n)
            for i in range(n):
                z_i = za + rise * (i + 1)
                v_i = va + tread * i
                G.box(paving, F.P((u0 - wid / 2 + ur0) / 2, (v_i + vb) / 2, (z_i + min(za, zb) - .05) / 2),
                      tuple(F.U * ((ur0 - (u0 - wid / 2)) / 2)), tuple(V * ((vb - v_i) / 2)), (0, 0, (z_i - min(za, zb) + .05) / 2),
                      faces={'+z', '-y', '+x', '-x'})
            for uu in (ur0 + .05, ur1 - .05):
                pts = [F.P(uu, va + t * L, za + dz * t + .85) for t in (0, .5, 1)]
                G.tube(b.a(gp, 'stainless'), pts, .025, n=6, caps=True)
                for t in (0, .5, 1):
                    G.cyl(b.a(gp, 'stainless'), F.P(uu, va + t * L)[:2], .025, za + dz * t, za + dz * t + .85, n=6, caps=(False, False))
            rows.append(dict(kind='steps+ramp', length=round(L, 2), rise=round(dz, 3), steps=n, ramp='1:12'))
    # guide blocks (誘導ブロック): line blocks along the centre, dot blocks at the door and at the street edge
    tac = b.a(gp, 'tactile')
    vb_all = v_start + dist
    k = 0.0
    while k < dist - .3:
        z = z_start + (z_end - z_start) * (k / max(dist, .01))
        a0, a1 = F.P(u0 - .15, v_start + k, z + .012), F.P(u0 + .15, v_start + k, z + .012)
        k2 = min(dist, k + .3)
        z2 = z_start + (z_end - z_start) * (k2 / max(dist, .01))
        b0, b1 = F.P(u0 + .15, v_start + k2, z2 + .012), F.P(u0 - .15, v_start + k2, z2 + .012)
        dots = k < .6 or k > dist - .9
        tac.face([a0, a1, b0, b1], uvs=[(0, .5 if dots else 0), (1, .5 if dots else 0), (1, 1 if dots else .5), (0, 1 if dots else .5)])
        k = k2
    report['approach'] = dict(from_threshold_m=round(dist + PORCH_D * 0, 2), ends_on=kind, z_threshold=round(z_start, 3),
                              z_street=round(z_end, 3) if z_end is not None else None, runs=rows)
    # nothing planted / lit on the approach
    x0, x1 = u0 - wid / 2 - 1, u0 + wid / 2 + 1
    removed = 0
    for e in list(empties):
        uu, vv = F.uv(e['loc'][0], e['loc'][1])
        if x0 <= uu <= x1 and v_start - PORCH_D - 1 <= vv <= vb_all + 1:
            _drop(empties, e)
            removed += 1
    report['trees_lamps_moved_off'] = removed


def clear_blockers(F, u0, w, v_f, objs):
    """Masterplan meshes standing where the porch + canopy would go (kiosks, benches): their faces in that box."""
    hits = {}
    for o in objs:
        n = 0
        for p in o.data.polygons:
            uu, vv = F.uv(p.center.x, p.center.y)
            if abs(uu - u0) < w / 2 + .8 and v_f + .3 < vv < v_f + PORCH_D + CANOPY + .5 and p.center.z < PORCH_H + 1:
                n += 1
        if n:
            hits[o.name] = n
    return hits


def entrances(M, coll, empties):
    net = Net()
    out = {}
    objs = []
    others = [o for o in bpy.data.objects if o.type == 'MESH' and o.name not in WALK + ROADS + ('TERRAIN_LOW_DENSITY', 'LAND_MAIN')
              and o.get('z27_group') not in ('decks', 'aquacity', 'ground', 'roads')]
    for bname, cfg in BUILDINGS.items():
        F = Frame(*cfg['frame'])
        b = K.B(M)
        for u0, w, label in cfg['entrances']:
            r = {}
            v_f = cfg['v_f']
            # threshold: the building floor, or the paving / ground under the porch if that stands higher (no surface
            # may poke through the lobby floor), + a 3 cm threshold plate
            under = [net.surface(*F.P(u0 + du, v_f + dv)[:2])[1] for du in (-w / 2, 0, w / 2) for dv in (.3, PORCH_D / 2, PORCH_D)]
            zf = max([cfg['floor']] + [z for z in under if z is not None]) + .03
            r['porch'] = porch(b, f'ENTRY27_{bname}', F, u0, w, v_f, zf, label)
            r['blockers_in_porch_box'] = clear_blockers(F, u0, w, v_f, others)
            approach(b, f'WALK27_{bname}', net, F, u0, w, v_f + PORCH_D, zf, r, empties)
            out[label] = r
        for grp, z27g in ((f'ENTRY27_{bname}', bname), (f'WALK27_{bname}', 'roads')):
            parts = [(g, ro, a) for (g, ro), a in b.parts.items() if a.f and g == grp]
            if parts:
                ob = K.merged_mesh(grp, parts, M, coll, None)
                ob['z27_group'] = z27g
                objs.append(ob)
    return out, objs


def station_link(M, coll, D, empties):
    """Daiba station street stair foot pad (grid u 41.8, v -44) -> the nearest sidewalk / plaza (marched in 5 directions)."""
    net = Net()
    foot = D.W(41.8, -44.6)
    dirs = {}
    for name, (du, dv) in {'-v': (0, -1), '+u': (1, 0), '-u': (-1, 0), '-v+u': (.7, -.7), '-v-u': (-.7, -.7)}.items():
        x, y = D.W(41.8 + du, -44.6 + dv)
        d = Vector((x - foot[0], y - foot[1], 0)).normalized()
        dist, kind, z = march(net, foot, d, max_len=45)
        if dist is not None:
            dirs[name] = (dist, kind, z, d)
    if not dirs:
        return dict(result='no street within 45 m'), None
    name, (dist, kind, z, d) = min(dirs.items(), key=lambda kv: kv[1][0])
    b = K.B(M)
    n = Vector((-d.y, d.x, 0))
    w = 3.0
    a0 = Vector((foot[0], foot[1], 0))
    a1 = a0 + d * dist
    # round 15: slab() takes near-left, near-right, far-right, far-left (n points left); the old order made the top face down
    poly = [tuple(a0 + n * w / 2), tuple(a0 - n * w / 2), tuple(a1 - n * w / 2), tuple(a1 + n * w / 2)]
    zs = D.G0 + .02

    def tz(x, y):
        return top(net.terrain, x, y)
    slab(b.a('WALK27_daiba', 'slabs'), b.a('WALK27_daiba', 'concrete'), poly, zs, z, tz)
    tac = b.a('WALK27_daiba', 'tactile')
    k = 0.0
    while k < dist - .3:
        p, q = a0 + d * k, a0 + d * min(dist, k + .3)
        zp, zq = zs + (z - zs) * k / dist, zs + (z - zs) * min(dist, k + .3) / dist
        tac.face([tuple(p - n * .15) + (), tuple(p + n * .15), tuple(q + n * .15), tuple(q - n * .15)])
        tac.f[-1] = tac.f[-1]
        for i in range(4):
            vx = tac.v[-4 + i]
            tac.v[-4 + i] = (vx[0], vx[1], (zp if i < 2 else zq) + .012)
        k += .3
    ob = K.merged_mesh('WALK27_daiba', [(g, ro, a) for (g, ro), a in b.parts.items() if a.f], M, coll, None)
    ob['z27_group'] = 'roads'
    removed = 0
    for e in list(empties):
        p = Vector((e['loc'][0], e['loc'][1], 0)) - a0
        if -1 < p.dot(d) < dist + 1 and abs(p.dot(n)) < w / 2 + 1:
            _drop(empties, e)
            removed += 1
    return dict(foot=tuple(round(v, 1) for v in foot), direction=name, length_m=round(dist, 2), ends_on=kind,
                z_foot=round(zs, 3), z_street=round(z, 3), grade=f'1:{int(dist / max(abs(z - zs), 1e-3))}', trees_lamps_moved_off=removed), ob


HEADROOM = 2.3


def _clear(x, y, z, dg, scn):
    """Nothing standing at (x, y) between z + 0.5 and z + HEADROOM (walls, stair flights, piers), measured both ways
    (from 0.5 m: lawn / kerb / paving layers lie a few cm over the terrain grid z)."""
    ok, loc, *_ = scn.ray_cast(dg, Vector((x, y, z + .5)), Vector((0, 0, 1)), distance=HEADROOM - .5)
    if ok:
        return False
    ok, loc, *_ = scn.ray_cast(dg, Vector((x, y, z + HEADROOM)), DOWN, distance=HEADROOM - .5)
    return not ok


def foot_links(M, coll, feet, empties):
    """Round 15: stair feet that stop on the lawn (walk test + foot_probe_r15.py), joined to the nearest street walk by a
    2.5 m paved path following the ground. feet: [dict(name, foot=(x, y), z, run_deg, extra=[[(x, y), ...], ...])]:
    candidates are straight lines every 15 deg and the extra polylines (e.g. beside the stair, back to its kerb); the
    last leg of each is marched on to the first walk / road surface. A candidate is kept only if every 0.5 m of it has
    2.3 m clear headroom; the shortest kept one is built. Returns (report, object)."""
    net = Net()
    scn = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()

    def tz(x, y):
        """The lawn / paving actually on top (scene ray, up-facing hits under 2 m): the terrain grid can stand 0.2 m
        above the lawn (Teleport stair foot), which left the path proud of the lawn and of the stair plinth."""
        p = Vector((x, y, 3.0))
        for _ in range(6):
            ok, loc, nrm, *_r = scn.ray_cast(dg, p, DOWN, distance=8.0)
            if not ok:
                return top(net.terrain, x, y)
            if nrm.z > .5 and loc.z < 2.0:
                return loc.z
            p = loc - Vector((0, 0, .01))
        return top(net.terrain, x, y)
    b = K.B(M)
    rep = {}
    for f in feet:
        fx, fy = f['foot']
        cands = [[(fx, fy), (fx + math.cos(math.radians(a)), fy + math.sin(math.radians(a)))] for a in range(0, 360, 15)]
        cands += f.get('extra', [])
        best = None
        for c in cands:
            p_last, p_prev = Vector((*c[-1], 0)), Vector((*c[-2], 0))
            d = (p_last - p_prev).normalized()
            dist, kind, zs = march(net, p_last, d, max_len=60.0)
            if dist is None:
                continue
            pts = [Vector((*p, 0)) for p in c[:-1]] + [p_last + d * (dist + .3)]
            L = sum((q - p).length for p, q in zip(pts, pts[1:]))
            if best is not None and L >= best[0]:
                continue
            ok = True
            for p, q in zip(pts, pts[1:]):
                n = max(1, int((q - p).length / .5))
                nrm = Vector((-(q - p).y, (q - p).x, 0)).normalized()
                for k in range(n + 1):
                    m = p + (q - p) * (k / n)
                    zg = tz(m.x, m.y)
                    zg = f['z'] if zg is None else max(zg, f['z'] - .3)
                    if (m - pts[0]).length < 1.5:
                        continue          # the foot itself sits on the plinth / last tread
                    if not all(_clear(m.x + nrm.x * o, m.y + nrm.y * o, zg, dg, scn) for o in (-1.25, 0.0, 1.25)):
                        ok = False
                        break
                if not ok:
                    break
            if ok:
                best = (L, pts, kind, zs)
        if best is None:
            rep[f['name']] = dict(result='no clear path within 60 m')
            continue
        L, pts, kind, zs = best
        pav, kerb = b.a('WALK27_feet', 'slabs'), b.a('WALK27_feet', 'concrete')
        w = 2.5
        z_prev = f['z']                       # flush with the stair foot / plinth top
        run = 0.0
        for p, q in zip(pts, pts[1:]):
            seg = (q - p).length
            n = max(1, int(seg / 2.0))
            d = (q - p).normalized()
            nrm = Vector((-d.y, d.x, 0))
            for k in range(n):
                a0, a1 = p + d * (seg * k / n), p + d * (seg * (k + 1) / n)
                run += seg / n
                zt = tz(a1.x, a1.y)
                z1 = zs if (q is pts[-1] and k == n - 1) else max((zt if zt is not None else z_prev) + .03, f['z'] + (zs - f['z']) * run / L)
                # legs overlap by w/2 at the corners: start each leg w/2 back
                a0b = a0 - d * (w / 2 if k == 0 and p is not pts[0] else 0)
                # slab() corners: near-left, near-right, far-right, far-left (nrm points left): top faces up
                slab(pav, kerb, [tuple(a0b + nrm * w / 2), tuple(a0b - nrm * w / 2), tuple(a1 - nrm * w / 2), tuple(a1 + nrm * w / 2)], z_prev, z1, tz)
                z_prev = z1
        removed = 0
        for e in list(empties):
            pe = Vector((e['loc'][0], e['loc'][1], 0))
            for p, q in zip(pts, pts[1:]):
                d = (q - p).normalized()
                t = (pe - p).dot(d)
                if -1 < t < (q - p).length + 1 and abs((pe - p).dot(Vector((-d.y, d.x, 0)))) < w / 2 + 1:
                    _drop(empties, e)
                    removed += 1
                    break
        rep[f['name']] = dict(foot=(round(fx, 2), round(fy, 2)), z_foot=f['z'], length_m=round(L, 2), ends_on=kind, z_street=round(zs, 3),
                              path=[(round(p.x, 2), round(p.y, 2)) for p in pts], candidates=len(cands), trees_lamps_moved_off=removed)
    parts = [(g, ro, a) for (g, ro), a in b.parts.items() if a.f]
    ob = None
    if parts:
        ob = K.merged_mesh('WALK27_feet', parts, M, coll, None)
        ob['z27_group'] = 'roads'
    return rep, ob


def _clip_half(poly, keep):
    """Sutherland-Hodgman: the part of a convex polygon (list of 3D points) where keep(p) >= 0."""
    out = []
    for i in range(len(poly)):
        p, q = poly[i], poly[(i + 1) % len(poly)]
        kp, kq = keep(p), keep(q)
        if kp >= 0:
            out.append(p)
        if (kp >= 0) != (kq >= 0):
            t = kp / (kp - kq)
            out.append(tuple(a + (b - a) * t for a, b in zip(p, q)))
    return out if len(out) >= 3 else []


def _fan(acc, pts):
    for k in range(1, len(pts) - 1):
        acc.tri(pts[0], pts[k], pts[k + 1])


# Round 12 (rex 2026-12-08): a drive from the MAIN GATE forecourt to the masterplan road. The masterplan network ends at the
# two ROAD_SECONDARY carriageways' end (X ~663, the R2 link below starts there; no masterplan junction lies east of X ~460).
# The drive leaves the R2 link on its plaza side BRANCH_S metres from the masterplan end (a T junction), runs north into
# the plaza and ends in a turning circle in front of the gate: centre GATE_LOOP_C, 18 m short of the gate glass, west of
# the gate's tactile route (x ~736-742) and 2.7 m inside the parcel's south-west edge. Carriageway 7.0 m at the site
# street's level (G0 - 0.15), 2.5 m sidewalks at G0 = the plaza, so the plaza is the sidewalk round the circle.
BRANCH_S, GATE_LOOP_C, GATE_LOOP_R = 60.0, (721.5, -95.0), 10.5
DRIVE_W, DRIVE_WALK = 7.0, 2.5
ARENA_LINE = {}            # the R2 link as built (arena_road), for the drive


def arena_road(M, coll, arena_objs, empties, branch=True):
    """Extend the masterplan ROAD_SECONDARY that ends at X ~661 north-east to the arena street's west end (round 2);
    round 12: with branch, its plaza-side sidewalk opens for the gate drive (arena_gate_drive) at BRANCH_S."""
    road = bpy.data.objects['ROAD_SECONDARY']
    dir_ = Vector((math.cos(math.radians(33.7)), math.sin(math.radians(33.7)), 0))
    cand = [p for p in road.data.polygons if p.center.x > 630 and -230 < p.center.y < -190]
    if not cand:
        return dict(result='masterplan road end not found'), None
    n = Vector((-dir_.y, dir_.x, 0))
    # the road's carriageway width: spread of its end faces across the direction (the very last face is a taper)
    cv = [road.data.vertices[i].co.copy() for p in cand for i in p.vertices]
    tip = max(cv, key=lambda v: v.dot(dir_))
    near = [v for v in cv if v.dot(dir_) > tip.dot(dir_) - 12.0]
    across = [v.dot(n) for v in near]
    width = max(6.0, min(9.0, max(across) - min(across)))
    c_end = sum(near, Vector()) / len(near)
    c_end = c_end + dir_ * (tip.dot(dir_) - c_end.dot(dir_) - 1.0)
    c_end.z = max(v.z for v in near)
    asph = [o for o in arena_objs if o.type == 'MESH' and 'asphalt' in o.name]
    if not asph:
        return dict(result='arena street not found'), None
    av = [v.co.copy() for o in asph for v in o.data.vertices]
    west = sorted(av, key=lambda v: v.dot(dir_))[:2]
    c_ar = (west[0] + west[1]) / 2
    d2 = Vector((c_ar.x - c_end.x, c_ar.y - c_end.y, 0)).normalized()
    dir_, n = d2, Vector((-d2.y, d2.x, 0))
    # meet the arena street centre line, the same width all the way
    e0, e1 = c_end - n * width / 2, c_end + n * width / 2
    f0, f1 = c_ar - n * width / 2, c_ar + n * width / 2
    net = Net()
    # round 12: the ground under the link is the masterplan terrain west of X 700 and the city's arena ground east of it
    # (R2-R11 sampled the terrain only, so east of X 700 the plaza-side sidewalk ran under the arena ground)
    gt = tree([bpy.data.objects[nm] for nm in ('TERRAIN_LOW_DENSITY', 'Z27_B_arena_ground') if nm in bpy.data.objects])
    b = K.B(M)
    asp, kerb, walk = b.a('WALK27_arena_road', 'asphalt'), b.a('WALK27_arena_road', 'concrete'), b.a('WALK27_arena_road', 'slabs')
    L = ((f0 + f1) / 2 - (e0 + e1) / 2).length
    nseg = max(2, int(L / 5))
    rows = []
    for i in range(nseg + 1):
        t = i / nseg
        l, r = e0.lerp(f0, t), e1.lerp(f1, t)
        z = e0.z + (f0.z - e0.z) * t
        tz = max(top(gt, l.x, l.y) or -9, top(gt, r.x, r.y) or -9, top(gt, (l.x + r.x) / 2, (l.y + r.y) / 2) or -9)
        sz = max(top(gt, *(l - n * 2.5).xy) or -9, top(gt, *(r + n * 2.5).xy) or -9)       # under the sidewalks' outer edges
        rows.append((l, r, max(z, tz + .06, sz - .12)))
    # round 12: the gate drive's band (its sidewalks' outer edges) through the plaza-side sidewalk: that sidewalk and its
    # kerbs are clipped to outside the band, so the drive meets the carriageway edge with nothing across its mouth
    mid0_ = (e0 + e1) / 2
    ARENA_LINE.clear()
    ARENA_LINE.update(mid0=mid0_.copy(), dir=dir_.copy(), n=n.copy(), width=width, L=L, rows=[(i * L / nseg, rw[2]) for i, rw in enumerate(rows)])
    keeps = []
    if branch:
        J = mid0_ + dir_ * BRANCH_S
        dd = Vector((GATE_LOOP_C[0] - J.x, GATE_LOOP_C[1] - J.y, 0)).normalized()
        nd = Vector((dd.y, -dd.x, 0))
        hw = DRIVE_W / 2 + DRIVE_WALK
        ARENA_LINE.update(J=J.copy(), dd=dd, nd=nd)
        keeps = [lambda p: -(p[0] - J.x) * nd.x - (p[1] - J.y) * nd.y - hw, lambda p: (p[0] - J.x) * nd.x + (p[1] - J.y) * nd.y - hw]

    def put(acc, pts, side):
        if side > 0 and keeps:
            for kp in keeps:
                pc = _clip_half(pts, kp)
                if pc:
                    _fan(acc, pc)
        else:
            acc.quad(*pts)
    for (l0, r0, z0), (l1, r1, z1) in zip(rows, rows[1:]):
        asp.quad((l0.x, l0.y, z0), (r0.x, r0.y, z0), (r1.x, r1.y, z1), (l1.x, l1.y, z1))
        # 2.5 m sidewalks at +0.15 with kerbs on both sides
        for side, a0, a1 in ((-1, l0, l1), (1, r0, r1)):
            o0, o1 = a0 + n * side * 2.5, a1 + n * side * 2.5
            pts = [(a0.x, a0.y, z0 + .15), (o0.x, o0.y, z0 + .15), (o1.x, o1.y, z1 + .15), (a1.x, a1.y, z1 + .15)]
            if side > 0:
                pts = pts[::-1]
            put(walk, pts, side)
            put(kerb, [(a1.x, a1.y, z1 + .15), (a0.x, a0.y, z0 + .15), (a0.x, a0.y, z0 - .05), (a1.x, a1.y, z1 - .05)] if side < 0 else
                [(a0.x, a0.y, z0 + .15), (a1.x, a1.y, z1 + .15), (a1.x, a1.y, z1 - .05), (a0.x, a0.y, z0 - .05)], side)
            # round 12: over open water (no ground under the edge) the kerb face goes down to -1.0, as the arena skirts do
            q0 = top(gt, o0.x, o0.y)
            q1 = top(gt, o1.x, o1.y)
            q0 = min(z0, q0 - .05) if q0 is not None else -1.0
            q1 = min(z1, q1 - .05) if q1 is not None else -1.0
            if side < 0:
                kerb.quad((o0.x, o0.y, z0 + .15), (o1.x, o1.y, z1 + .15), (o1.x, o1.y, q1), (o0.x, o0.y, q0))
            else:
                put(kerb, [(o1.x, o1.y, z1 + .15), (o0.x, o0.y, z0 + .15), (o0.x, o0.y, q0), (o1.x, o1.y, q1)], side)
    # centre line dashes (3 m on, 3 m off)
    mk = b.a('WALK27_arena_road', 'marking')
    for i in range(0, int(L / 6)):
        t0, t1 = (i * 6) / L, (i * 6 + 3) / L
        ca, cb = (e0 + e1).lerp(f0 + f1, t0) / 2, (e0 + e1).lerp(f0 + f1, t1) / 2
        za = rows[min(nseg, int(t0 * nseg))][2] + .01
        zb = rows[min(nseg, int(t1 * nseg))][2] + .01
        mk.quad((ca.x - n.x * .075, ca.y - n.y * .075, za), (ca.x + n.x * .075, ca.y + n.y * .075, za),
                (cb.x + n.x * .075, cb.y + n.y * .075, zb), (cb.x - n.x * .075, cb.y - n.y * .075, zb))
    ob = K.merged_mesh('WALK27_arena_road', [(g, ro, a) for (g, ro), a in b.parts.items() if a.f], M, coll, None)
    ob['z27_group'] = 'roads'
    mid0, mid1 = (e0 + e1) / 2, (f0 + f1) / 2
    removed = 0
    for e in list(empties):
        p = Vector((e['loc'][0], e['loc'][1], 0)) - Vector((mid0.x, mid0.y, 0))
        if -2 < p.dot(dir_) < L + 2 and abs(p.dot(n)) < max((e1 - e0).length, (f1 - f0).length) / 2 + 3.5:
            _drop(empties, e)
            removed += 1
    return dict(from_masterplan_road_end=(round(mid0.x, 1), round(mid0.y, 1), round(mid0.z, 2)),
                to_arena_street=(round(mid1.x, 1), round(mid1.y, 1), round(mid1.z, 2)), length_m=round(L, 1),
                width_start=round((e1 - e0).length, 1), width_end=round((f1 - f0).length, 1),
                grade=f'1:{int(L / max(abs(mid1.z - mid0.z), 1e-3))}', sidewalks='2.5 m both sides', trees_lamps_moved_off=removed,
                z_profile=[round(z, 2) for _s, z in ARENA_LINE['rows']],
                branch_for_gate_drive=None if 'J' not in ARENA_LINE else dict(at_s=BRANCH_S, J=(round(ARENA_LINE['J'].x, 2), round(ARENA_LINE['J'].y, 2)))), ob


def _islands(bm):
    seen, res = set(), []
    for f in bm.faces:
        if f.index in seen:
            continue
        st, isl = [f], []
        seen.add(f.index)
        while st:
            g = st.pop()
            isl.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen:
                        seen.add(h.index)
                        st.append(h)
        res.append(isl)
    return res


def cut_under(objs, polys, z_range=(-1.5, 1.0), island_max=(8.0, 4.0)):
    """Round 12: what of objs (meshes in world coordinates) lies under a new surface goes. Small islands (plan size and
    top under island_max: planters, bollards) centred in a polygon go whole; the rest is bisected at the polygon edges
    (only faces near the polygon take part) and faces centred inside with their centre z in z_range go. polys: plan
    polygons (any winding). Returns {object: faces removed}."""
    import bmesh
    out = {}
    for o in objs:
        if o.type != 'MESH' or not o.data.polygons:
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        kill = set()
        for isl in _islands(bm):
            vs = [v.co for f in isl for v in f.verts]
            xs, ys = [v.x for v in vs], [v.y for v in vs]
            if max(max(xs) - min(xs), max(ys) - min(ys)) > island_max[0] or max(v.z for v in vs) > island_max[1]:
                continue
            c = (sum(xs) / len(vs), sum(ys) / len(vs))
            # round 16 (support_r16.py): a plaza bench whose centre was just outside the drive kept standing on the
            # cut plaza, 0.30 m over the drive. A part goes when its centre or two of its plan corners are inside
            corners = [(min(xs), min(ys)), (max(xs), min(ys)), (min(xs), max(ys)), (max(xs), max(ys))]
            if any(G.point_in_poly(c, P) or sum(G.point_in_poly(q, P) for q in corners) >= 2 for P in polys):
                kill.update(isl)
        n_isl = len(kill)
        if kill:
            bmesh.ops.delete(bm, geom=list(kill), context='FACES')
        for P in polys:
            x0, x1 = min(p[0] for p in P) - .5, max(p[0] for p in P) + .5
            y0, y1 = min(p[1] for p in P) - .5, max(p[1] for p in P) + .5

            def near(f):
                vs = [v.co for v in f.verts]
                return (min(v.x for v in vs) < x1 and max(v.x for v in vs) > x0 and min(v.y for v in vs) < y1 and max(v.y for v in vs) > y0
                        and min(v.z for v in vs) < z_range[1] and max(v.z for v in vs) > z_range[0])
            for i in range(len(P)):
                a, b_ = P[i], P[(i + 1) % len(P)]
                fs = [f for f in bm.faces if near(f)]
                if not fs:
                    break
                no = Vector((b_[1] - a[1], -(b_[0] - a[0]), 0))
                if no.length < 1e-6:
                    continue
                vs = {v for f in fs for v in f.verts}
                es = {e for f in fs for e in f.edges}
                bmesh.ops.bisect_plane(bm, geom=list(vs) + list(es) + fs, plane_co=Vector((a[0], a[1], 0)), plane_no=no.normalized())
        dead = [f for f in bm.faces if z_range[0] <= f.calc_center_median().z <= z_range[1] and
                any(G.point_in_poly(tuple(f.calc_center_median().xy), P) for P in polys)]
        if dead:
            bmesh.ops.delete(bm, geom=dead, context='FACES')
        if kill or dead:
            bm.to_mesh(o.data)
            out[o.name] = dict(island_faces=n_isl, faces=len(dead))
        bm.free()
    return out


def arena_gate_drive(M, coll, site_objs, empties, g0):
    """Round 12 (rex 2026-12-08): the drive from the R2 link (T junction at BRANCH_S) to a turning circle in front of the
    MAIN GATE. g0: the arena plaza level (sidewalks); the carriageway is at g0 - 0.15 (the site street's level) except
    where it meets the link (the link's level there, then a 12 m ramp)."""
    A = ARENA_LINE
    if 'J' not in A:
        return dict(result='the link was built without the branch'), None
    J, dd, nd, dir_, n, w2 = A['J'], A['dd'], A['nd'], A['dir'], A['n'], A['width'] / 2
    rows = A['rows']

    def z_link(s):
        s = max(0.0, min(rows[-1][0], s))
        for (s0, z0), (s1, z1) in zip(rows, rows[1:]):
            if s <= s1:
                return z0 + (z1 - z0) * (s - s0) / max(1e-6, s1 - s0)
        return rows[-1][1]

    E0 = A['mid0'] + n * w2                      # the link's plaza-side carriageway edge: E0 + dir * s

    def start(k):
        """(t along the drive, s along the link) where the drive's line at lateral offset k meets that edge."""
        o = J + nd * k
        rx, ry = E0.x - o.x, E0.y - o.y
        det = dd.x * (-dir_.y) - dd.y * (-dir_.x)
        return (rx * (-dir_.y) - ry * (-dir_.x)) / det, (dd.x * ry - dd.y * rx) / det
    zc_top, zs_top = g0 - .15, g0
    hc, hw = DRIVE_W / 2, DRIVE_W / 2 + DRIVE_WALK
    C = Vector((GATE_LOOP_C[0], GATE_LOOP_C[1], 0.0))
    R = GATE_LOOP_R
    tC = (C - J).dot(dd)
    te = tC - math.sqrt(R * R - hc * hc)
    t_mid, s_mid = start(0.0)
    z_mid = z_link(s_mid)

    def zc(t):
        return z_mid + (zc_top - z_mid) * max(0.0, min(1.0, (t - t_mid) / 12.0))

    def P(t, k, z):
        p = J + dd * t + nd * k
        return (p.x, p.y, z)
    N = max(4, int(math.ceil((te - t_mid) / 3.0)))
    side_rows = {}
    for k in (-hw, -hc, hc, hw):
        t0, s0 = start(k)
        pts = []
        for i in range(N + 1):
            t = t0 + (te - t0) * i / N
            z = z_link(s0) if i == 0 else zc(t)
            pts.append(P(t, k, z))
        side_rows[k] = pts
    b = K.B(M)
    g = 'WALK27_arena_gate'
    asp, kerb, walk, mk = b.a(g, 'asphalt'), b.a(g, 'concrete'), b.a(g, 'slabs'), b.a(g, 'marking')
    # carriageway: up the west edge, round the circle (major arc), down the east edge
    # angles in the (dd, nd) frame about C: the edges meet the circle at about -160.5 / +160.5 deg (te - tC < 0); the arc
    # runs the long way, through 0 deg (the far side, toward the gate)
    fw, fe = math.atan2(-hc, te - tC), math.atan2(hc, te - tC)
    arc = []
    na = 48
    for i in range(1, na):
        f = fw + (fe - fw) * i / na
        p = C + dd * (R * math.cos(f)) + nd * (R * math.sin(f))
        arc.append((p.x, p.y, zc_top))
    outline = side_rows[-hc] + arc + side_rows[hc][::-1]
    if sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(outline, outline[1:] + outline[:1])) < 0:
        outline = outline[::-1]
    from mathutils.geometry import tessellate_polygon
    for i, j, k in tessellate_polygon([[Vector(p) for p in outline]]):
        A_, B_, C_ = outline[i], outline[j], outline[k]
        if (B_[0] - A_[0]) * (C_[1] - A_[1]) - (B_[1] - A_[1]) * (C_[0] - A_[0]) < 0:
            A_, C_ = C_, A_
        asp.tri(A_, B_, C_)
    # kerbs round the carriageway (to the sidewalks / the plaza, +0.15), except across the mouth at the link
    s_w, s_e = side_rows[-hc][0], side_rows[hc][0]
    mouth = {(round(s_w[0], 4), round(s_w[1], 4)), (round(s_e[0], 4), round(s_e[1], 4))}
    for a, c in zip(outline, outline[1:] + outline[:1]):
        if {(round(a[0], 4), round(a[1], 4)), (round(c[0], 4), round(c[1], 4))} == mouth:
            continue
        kerb.quad((c[0], c[1], c[2]), (a[0], a[1], a[2]), (a[0], a[1], a[2] + .15), (c[0], c[1], c[2] + .15))
    # sidewalks (west: -hw .. -hc, east: hc .. hw), outer faces down to -1.0 (they close the cut ground), returns at the link
    for k_in, k_out in ((-hc, -hw), (hc, hw)):
        ri, ro = side_rows[k_in], side_rows[k_out]
        for i in range(N):
            q = [(*ri[i][:2], ri[i][2] + .15), (*ro[i][:2], ro[i][2] + .15), (*ro[i + 1][:2], ro[i + 1][2] + .15), (*ri[i + 1][:2], ri[i + 1][2] + .15)]
            if (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0:
                q = q[::-1]
            walk.quad(*q)
            a, c = ro[i], ro[i + 1]
            out_n = nd * (1 if k_out > 0 else -1)
            f = [(a[0], a[1], a[2] + .15), (c[0], c[1], c[2] + .15), (c[0], c[1], -1.0), (a[0], a[1], -1.0)]
            if (Vector(f[1]) - Vector(f[0])).cross(Vector(f[2]) - Vector(f[1])).dot(out_n) < 0:
                f = f[::-1]
            kerb.quad(*f)
        a, c = ri[0], ro[0]
        f = [(a[0], a[1], a[2] + .15), (c[0], c[1], c[2] + .15), (c[0], c[1], c[2]), (a[0], a[1], a[2])]
        if (Vector(f[1]) - Vector(f[0])).cross(Vector(f[2]) - Vector(f[1])).dot(-dd) < 0:
            f = f[::-1]
        kerb.quad(*f)
    # centre line dashes (3 m on, 3 m off) up to 2 m short of the circle
    t = t_mid + 2.0
    while t + 3.0 < te - 2.0:
        a, c = J + dd * t, J + dd * (t + 3.0)
        za, zb = zc(t) + .01, zc(t + 3.0) + .01
        mk.quad((a.x - nd.x * .075, a.y - nd.y * .075, za), (a.x + nd.x * .075, a.y + nd.y * .075, za),
                (c.x + nd.x * .075, c.y + nd.y * .075, zb), (c.x - nd.x * .075, c.y - nd.y * .075, zb))
        t += 6.0
    # the ground and site surfaces under the drive go first (carriageway outline + the two sidewalk strips)
    strips = [[p[:2] for p in side_rows[ki]] + [p[:2] for p in side_rows[ko]][::-1] for ki, ko in ((-hc, -hw), (hc, hw))]
    # z up to 1.6: the plaza is at 0.80 and planter rims / benches stand to ~1.3 (a 1.0 limit left a planter rim's top)
    cut = cut_under(site_objs, [[p[:2] for p in outline]] + strips, z_range=(-1.5, 1.6))
    ob = K.merged_mesh(g, [(gg, ro, a) for (gg, ro), a in b.parts.items() if a.f], M, coll, None)
    ob['z27_group'] = 'roads'
    gone = []
    for e in list(empties):
        x, y = e['loc'][0], e['loc'][1]
        p = Vector((x - J.x, y - J.y, 0))
        tt, kk = p.dot(dd), p.dot(nd)
        if (t_mid - 2.0 < tt < te + 1.0 and abs(kk) < hw + 1.0) or math.hypot(x - C.x, y - C.y) < R + 1.0:
            gone.append(e['name'])
            _drop(empties, e)
    gate = (739.96, -66.06)
    return dict(junction_on_link=dict(s=round(s_mid, 2), xy=(round(P(t_mid, 0, 0)[0], 2), round(P(t_mid, 0, 0)[1], 2)), z=round(z_mid, 3)),
                heading_deg=round(math.degrees(math.atan2(dd.y, dd.x)), 1), straight_m=round(te - t_mid, 1),
                carriageway_m=DRIVE_W, sidewalks_m=DRIVE_WALK, carriageway_z=round(zc_top, 2), sidewalk_z=round(zs_top, 2),
                ramp=f'{round(z_mid, 3)} -> {round(zc_top, 2)} over 12 m', turning_circle=dict(centre=GATE_LOOP_C, r=R),
                circle_to_gate_glass_m=round(math.hypot(C.x - gate[0], C.y - gate[1]) - R, 1),
                cut_under=cut, trees_lamps_moved_off=gone), ob

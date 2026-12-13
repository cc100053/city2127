"""Pass 7 checks on the built city (odaiba2027.blend + odaiba2027_roadnet.json 'parking').

blender -b asset/models/odaiba2027/odaiba2027.blend --factory-startup --python-exit-code 1 -P city_p7_check.py -- out.json

Car parks (every stall of roadnet 'parking', the lots' OSM outlines):
  parking_bays_outside_asphalt   a stall sample point (centre, 4 corners 0.15 m in) whose top surface is not the lot
                                 surface (z27_lot asphalt or its inlaid z27_paint lines)
  parking_bays_on_grass          a stall sample whose top surface is lawn / hedge / planting
  parking_bays_overlapping       stall pairs whose rectangles overlap by > 0.01 m2
  parking_markings_outside_boundary  paint faces of the lot surfaces / marking decals whose centre is outside the
                                 outline (the driveway beyond it carries no markings)
  unreachable_parking_bays       a stall the hidden vehicle envelope (1.8 x 4.7 m, 0.3 m clearance a side) cannot reach
                                 from the kerb lane: driveway -> spine -> aisle -> the stall's entry, every 0.5 m the
                                 envelope's cross-section on lot asphalt (no lawn, kerb, stall of another row), no
                                 tree / lamp / prop within it (the entrance gates are operable barriers: open), the
                                 stall itself free of anything but its wheel stop
Ground (lot outlines + 3 m, the plaza box), sampled every 1.0 m, upward faces of all city ground-type meshes:
  duplicate_ground_surfaces      samples with two ground faces within 5 cm of each other in height (z-fighting)
  invalid_ground_intersections   samples where an old ground surface stands over a pass-7 surface by 0-30 cm (it
                                 cuts through it)
Fuji plaza: plaza faces inside the plinth (base), plaza faces over carriageway asphalt, lawn faces over the plaza.
Nothing is relaxed to pass: every count is reported as measured.
"""
import json
import math
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.stdout.reconfigure(encoding='utf-8')
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else None
HERE = bpy.path.abspath('//')
RN = json.load(open(HERE + 'odaiba2027_roadnet.json', encoding='utf-8'))
DOWN, UP = Vector((0, 0, -1)), Vector((0, 0, 1))
GROUNDISH = ('_ground', '_roads', '_islands', '_aprons', '_forecourt', '_underpass')


def inpoly(x, y, P):
    c = False
    for i in range(len(P)):
        x1, y1 = P[i]
        x2, y2 = P[(i + 1) % len(P)]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            c = not c
    return c


def bvh_of(objs, box, pred=lambda o, mn, p: True):
    vs, ps, tag = [], [], []
    for o in objs:
        mw = o.matrix_world
        bb = [mw @ Vector(c) for c in o.bound_box]
        if max(v.x for v in bb) < box[0] or min(v.x for v in bb) > box[1] or max(v.y for v in bb) < box[2] or min(v.y for v in bb) > box[3]:
            continue
        me = o.data
        mats = [m.name if m else '' for m in me.materials]
        base = len(vs)
        vs += [mw @ v.co for v in me.vertices]
        for p in me.polygons:
            c = mw @ p.center
            if not (box[0] <= c.x <= box[1] and box[2] <= c.y <= box[3]):
                if not any(box[0] <= (mw @ me.vertices[i].co).x <= box[1] and box[2] <= (mw @ me.vertices[i].co).y <= box[3] for i in p.vertices):
                    continue
            mn = mats[p.material_index] if p.material_index < len(mats) else ''
            if pred(o, mn, p):
                ps.append([base + i for i in p.vertices])
                tag.append((o.name, mn))
    return (BVHTree.FromPolygons(vs, ps) if ps else None), tag


def hits(bvh, tag, x, y, z0=30.0, zmin=-3.0):
    """all faces down a vertical line: [(z, obj, mat)] top first"""
    out = []
    o = Vector((x, y, z0))
    while bvh is not None:
        h = bvh.ray_cast(o, DOWN, o.z - zmin)
        if h[0] is None:
            break
        out.append((h[0].z, tag[h[2]][0], tag[h[2]][1], h[1].z))
        o = h[0] + DOWN * .002
    return out


rep = {}
meshes = [o for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith(('PROXY', 'PREVIEW', 'CLASH', 'REF')) and not o.hide_render]
empties = [o for o in bpy.data.objects if o.type == 'EMPTY' and o.name.startswith(('TREE27_', 'LAMP27_', 'PROP27_'))]
park = RN.get('parking') or []
rep['lots'] = len(park)
# ------------------------------------------------------------------ car parks
LOTW = ('z27_lot', 'z27_lot_stall')
GRASS = ('z27_lawn', 'z27_hedge', 'z27_grass', 'z27_planting')
tot = dict(parking_bays_outside_asphalt=0, parking_bays_on_grass=0, parking_bays_overlapping=0, parking_markings_outside_boundary=0,
           unreachable_parking_bays=0, stalls=0)
lot_detail = []
for lot in park:
    P = [tuple(p) for p in lot['outline']]
    xs = [p[0] for p in P]
    ys = [p[1] for p in P]
    box = (min(xs) - 30, max(xs) + 30, min(ys) - 30, max(ys) + 30)
    bvh, tag = bvh_of([o for o in meshes], box, lambda o, mn, p: p.normal.z > .3)
    way = str(lot['osm_way'])

    def mine(name, way=way):            # Z27_*_lot7_<way> and Z27_*_lot7_marks_<way>
        return 'lot7' in name and name.endswith(way)
    d = dict(osm_way=lot['osm_way'], stalls=len(lot['stalls']), outside=[], grass=[], overlap=0, marks_out=0, unreachable=[])
    tot['stalls'] += len(lot['stalls'])
    # 1/2 stall surfaces
    for s in lot['stalls']:
        cs = [Vector(c) for c in s['corners']]
        c = sum(cs, Vector((0, 0))) / 4
        pts = [c] + [q + (c - q).normalized() * .15 for q in cs]
        bad_a = bad_g = False
        for q in pts:
            h = hits(bvh, tag, q.x, q.y)
            top = h[0] if h else None
            if top is None or not mine(top[1]) or top[2] not in LOTW + ('z27_paint',):
                bad_a = True
            if top is not None and top[2] in GRASS:
                bad_g = True
        if bad_a:
            d['outside'].append(s['id'])
        if bad_g:
            d['grass'].append(s['id'])
    # 3 overlaps (grid hash, separating axes of the two rectangles)

    def axes(r):
        return [(r[1] - r[0]).normalized(), (r[3] - r[0]).normalized()]

    def overlap(a, b):
        for ax in axes(a) + axes(b):
            pa = [ax.dot(p) for p in a]
            pb = [ax.dot(p) for p in b]
            if min(max(pa), max(pb)) - max(min(pa), min(pb)) <= .02:
                return False
        return True
    rects = [[Vector(c) for c in s['corners']] for s in lot['stalls']]
    grid = {}
    for i, r in enumerate(rects):
        c = sum(r, Vector((0, 0))) / 4
        grid.setdefault((int(c.x // 8), int(c.y // 8)), []).append(i)
    for i, r in enumerate(rects):
        c = sum(r, Vector((0, 0))) / 4
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for j in grid.get((int(c.x // 8) + dx, int(c.y // 8) + dy), ()):
                    if j > i and overlap(r, rects[j]):
                        d['overlap'] += 1
    # 4 markings outside the outline
    for o in meshes:
        if not mine(o.name):
            continue
        mats = [m.name if m else '' for m in o.data.materials]
        for p in o.data.polygons:
            if mats[p.material_index] == 'z27_paint':
                c = o.matrix_world @ p.center
                if not inpoly(c.x, c.y, P):
                    d['marks_out'] += 1
    # 5 reachability with the hidden vehicle envelope
    HALF = .9 + .3
    blockers = [(Vector(e.location.xy), e.name) for e in empties if box[0] <= e.location.x <= box[1] and box[2] <= e.location.y <= box[3]
                and not e.name.startswith('PROP27_gate') and not e.name.startswith('PROP27_wheelstop')]
    wstops = [Vector(e.location.xy) for e in empties if e.name.startswith('PROP27_wheelstop') and box[0] <= e.location.x <= box[1]
              and box[2] <= e.location.y <= box[3]]
    bgrid = {}
    for q, n in blockers:
        bgrid.setdefault((int(q.x // 4), int(q.y // 4)), []).append((q, n))

    def near_blocker(q, r):
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for b, n in bgrid.get((int(q.x // 4) + dx, int(q.y // 4) + dy), ()):
                    if (b - q).length < r:
                        return n
        return None
    seg_ok = {}

    def drive_ok(a, b, allow_out=False):
        """envelope cross-sections every 0.5 m from a to b on lot asphalt"""
        a, b = Vector(a[:2]), Vector(b[:2])
        L_ = (b - a).length
        if L_ < 1e-3:
            return True, None
        t = (b - a) / L_
        n = Vector((-t.y, t.x))
        k = 0.0
        while k <= L_ + 1e-6:
            q = a + t * k
            for s_ in (-HALF, 0.0, HALF):
                p = q + n * s_
                h = hits(bvh, tag, p.x, p.y)
                top = h[0] if h else None
                okp = top is not None and ((mine(top[1]) and top[2] in LOTW + ('z27_paint',)) or
                                           (allow_out and top[2] in ('z27_road', 'z27_paint')))
                if not okp:
                    return False, ('surface', [round(p.x, 1), round(p.y, 1)], top[1:3] if top else None)
            nb = near_blocker(q, HALF + .3)
            if nb:
                return False, ('blocker', [round(q.x, 1), round(q.y, 1)], nb)
            k += .5
        return True, None
    dw = lot['driveway']
    ok_dw, why = drive_ok(dw['pts'][1], dw['pts'][0], allow_out=True)
    d['driveway'] = dict(ok=ok_dw, why=why, lane=dw['lane'], lane_gap_m=round((Vector(dw['lane_point'][:2]) - Vector(dw['pts'][1][:2])).length, 2))
    sp = {s_['id']: s_ for s_ in lot['spines']}
    spine_ok = {}
    for k_, s_ in sp.items():
        spine_ok[k_] = drive_ok(s_['pts'][0], s_['pts'][1])
    d['spines'] = {k_: dict(ok=v[0], why=v[1]) for k_, v in spine_ok.items()}
    ent_spine = dw['spine']
    # aisles: reachable if a joined spine is reachable (the entrance spine directly, others through a shared aisle)
    aisle_ok = {}
    reach_sp = {ent_spine} if ok_dw and spine_ok[ent_spine][0] else set()
    for _round in range(3):
        for a in lot['aisles']:
            # the envelope drives the aisle as far as the centre of its end stalls (1.25 m short of each end), not into
            # the kerb at the end
            p0, p1 = Vector(a['pts'][0][:2]), Vector(a['pts'][1][:2])
            t_ = (p1 - p0).normalized()
            q0, q1 = (p0 + t_ * 1.25).to_3d(), (p1 - t_ * 1.25).to_3d()
            if a['id'] not in aisle_ok:
                aisle_ok[a['id']] = drive_ok(q0, q1)
                if not aisle_ok[a['id']][0]:
                    aisle_ok[a['id']] = (False, ('aisle surface', aisle_ok[a['id']][1]))
                    continue
            elif not aisle_ok[a['id']][0] and isinstance(aisle_ok[a['id']][1], tuple) and aisle_ok[a['id']][1][0] == 'aisle surface':
                continue
            joins = [j['spine'] for j in a['joins']]
            ok_a = any(j in reach_sp for j in joins)
            aisle_ok[a['id']] = (ok_a, None if ok_a else 'no reachable spine')
            if ok_a:
                reach_sp |= {j for j in joins if spine_ok[j][0]}
    d['aisles'] = {k_: v[0] for k_, v in aisle_ok.items()}
    for s in lot['stalls']:
        ok_s = aisle_ok.get(s['aisle'], (False,))[0]
        why = None if ok_s else ('aisle', s['aisle'], aisle_ok.get(s['aisle'], (False, 'missing'))[1])
        if ok_s:
            cs = [Vector(c) for c in s['corners']]
            c = sum(cs, Vector((0, 0))) / 4
            # from the aisle centre line into the stall
            e = Vector(s['entry'][:2])
            inward = Vector(s['inward'])
            ok2, w2 = drive_ok((e - inward * 3.0).to_3d(), (c + inward * 1.2).to_3d())
            if not ok2 and w2 and w2[0] == 'surface':
                # the stall's own back line / the aisle edge are paint: drive_ok counts paint as lot -- a fail is real
                ok_s, why = False, w2
            elif not ok2:
                ok_s, why = False, w2
            nb = near_blocker(c, 1.0)
            if nb:
                ok_s, why = False, ('in stall', nb)
        if not ok_s:
            d['unreachable'].append((s['id'], why))
    tot['parking_bays_outside_asphalt'] += len(d['outside'])
    tot['parking_bays_on_grass'] += len(d['grass'])
    tot['parking_bays_overlapping'] += d['overlap']
    tot['parking_markings_outside_boundary'] += d['marks_out']
    tot['unreachable_parking_bays'] += len(d['unreachable'])
    d['outside'] = d['outside'][:20]
    d['grass'] = d['grass'][:20]
    d['unreachable_n'] = len(d['unreachable'])
    d['unreachable'] = d['unreachable'][:20]
    lot_detail.append(d)
rep.update(tot)
rep['lot_detail'] = lot_detail
# ------------------------------------------------------------------ ground duplicates / intersections
gobjs = [o for o in meshes if o.name.startswith(('Z27_', 'D27_', 'LOT27_')) and (o.name.endswith(GROUNDISH) or 'lot7' in o.name or 'plaza7' in o.name
                                                                                     or o.name.startswith('D27_'))]
P7 = ('lot7', 'plaza7')
areas = []
for lot in park:
    P = [tuple(p) for p in lot['outline']]
    xs = [p[0] for p in P]
    ys = [p[1] for p in P]
    areas.append(('lot %d' % lot['osm_way'], (min(xs) - 3, max(xs) + 3, min(ys) - 3, max(ys) + 3), P))
areas.append(('fuji plaza', (-125.0, 230.0, -305.0, 90.0), None))
dup = inter = 0
per = {}
for name, box, P in areas:
    bvh, tag = bvh_of(gobjs, box, lambda o, mn, p: p.normal.z > .7)
    n_dup = n_int = n = 0
    ex_d, ex_i = [], []
    pairs_d, pairs_i = {}, {}
    x = box[0] + .5
    while x < box[1]:
        y = box[2] + .5
        while y < box[3]:
            if P is not None and not inpoly(x, y, P):
                # the 3 m round the outline: only where a pass-7 face is there
                pass
            h = [t for t in hits(bvh, tag, x, y) if t[0] < 3.0]
            if any(p in t[1] for t in h for p in P7):
                n += 1
                # D27 decals (markings, tactile, bollard tops) stand 1 cm proud by design: not ground layers
                gh = [t for t in h if not t[1].startswith('D27_') and 'marks' not in t[1] and 'tactile' not in t[1]]
                for a, b in zip(gh, gh[1:]):
                    if abs(a[0] - b[0]) < .05 and a[1] != b[1]:
                        n_dup += 1
                        pairs_d['%s/%s | %s/%s' % (a[1], a[2], b[1], b[2])] = pairs_d.get('%s/%s | %s/%s' % (a[1], a[2], b[1], b[2]), 0) + 1
                        if len(ex_d) < 12:
                            ex_d.append([round(x, 1), round(y, 1), a[1], a[2], b[1], b[2], round(a[0] - b[0], 3)])
                        break
                top = gh[0] if gh else None
                if top is not None and not any(p in top[1] for p in P7):
                    below = [t for t in gh[1:] if any(p in t[1] for p in P7)]
                    if below and 0 < top[0] - below[0][0] < .30:
                        n_int += 1
                        k_ = '%s/%s over %s' % (top[1], top[2], below[0][1])
                        pairs_i[k_] = pairs_i.get(k_, 0) + 1
                        if len(ex_i) < 12:
                            ex_i.append([round(x, 1), round(y, 1), top[1], top[2], round(top[0] - below[0][0], 3)])
            y += 1.0
        x += 1.0
    per[name] = dict(samples=n, duplicate=n_dup, intersections=n_int, dup_examples=ex_d, int_examples=ex_i,
                     dup_pairs=pairs_d, int_pairs=pairs_i)
    dup += n_dup
    inter += n_int
rep['duplicate_ground_surfaces'] = dup
rep['invalid_ground_intersections'] = inter
rep['ground_detail'] = per
# ------------------------------------------------------------------ plaza vs base / roads / grass
pl = bpy.data.objects.get('Z27_A_plaza7')
pod = bpy.data.objects.get('FUJI27_podium')
res = {}
if pl and pod:
    best = max((p for p in pod.data.polygons if p.normal.z > .9), key=lambda p: p.area)
    vs = [pod.matrix_world @ pod.data.vertices[i].co for i in best.vertices]
    px0, px1, py0, py1 = min(v.x for v in vs), max(v.x for v in vs), min(v.y for v in vs), max(v.y for v in vs)
    inside = [p for p in pl.data.polygons if px0 + .05 < (pl.matrix_world @ p.center).x < px1 - .05 and py0 + .05 < (pl.matrix_world @ p.center).y < py1 - .05]
    res['plaza_faces_inside_base'] = len(inside)
    roads = [o for o in meshes if o.name.endswith('_roads')]
    rb, rt = bvh_of(roads, (-130, 235, -310, 95), lambda o, mn, p: mn == 'z27_road' and p.normal.z > .7)
    over = 0
    lawn_over = 0
    gb, gt = bvh_of([o for o in meshes if o.name.endswith('_ground')], (-130, 235, -310, 95), lambda o, mn, p: mn in GRASS and p.normal.z > .7)
    for p in pl.data.polygons:
        if p.normal.z < .7:
            continue
        c = pl.matrix_world @ p.center
        if rb is not None and rb.ray_cast(c + UP * .3, DOWN, .6)[0] is not None:
            over += 1
        if gb is not None and gb.ray_cast(c + UP * .005, UP, .3)[0] is not None:
            lawn_over += 1
    res['plaza_faces_over_carriageway'] = over
    res['lawn_faces_over_plaza'] = lawn_over
    # the building stays: podium / frame boxes as built
    res['fuji_podium_box'] = [round(v, 2) for v in (px0, px1, py0, py1)]
rep['plaza'] = res
summary = {k: rep[k] for k in ('parking_bays_outside_asphalt', 'parking_bays_on_grass', 'parking_bays_overlapping',
                               'parking_markings_outside_boundary', 'duplicate_ground_surfaces', 'invalid_ground_intersections',
                               'unreachable_parking_bays', 'stalls')}
summary.update(res)
rep['summary'] = summary
print('P7CHECK', json.dumps(summary, ensure_ascii=False))
for d in lot_detail:
    print('LOT', d['osm_way'], 'driveway', d['driveway'], 'unreachable', d['unreachable_n'], d['unreachable'][:5], 'outside', d['outside'][:5])
for k, v in per.items():
    print('GROUND', k, {kk: vv for kk, vv in v.items()})
if OUT:
    json.dump(rep, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, default=str)

"""Round 12 (rex 2026-12-08): audit of the three exported city GLBs (nothing is read from the .blend).

Blender -b --factory-startup -P asset/models/odaiba2027/glb_audit_r12.py -- <out.json>

1. containment: every triangle of each site GLB (Teleport, Daiba, Marine Park, Arena) is looked up in the city GLBs
   (closest surface point to its centroid, <= 3 cm, same facing plane); area share found, the missing area binned by
   5 m cell, and the site Empties found in the city (same proxy kind, <= 0.5 m).
2. overlap: for each site's masterplan_overlap.json, whether the objects / islands it names exist in the city GLBs (the
   web app's overlapCut.ts moves faces by object name and face index), and what city surface is left inside each cut
   polygon (by object, top z).
3. arena: surface probe every 0.5 m from the masterplan road end along the R2 link, the R12 drive and the turning circle to
   the MAIN GATE glass: object, z, step to the previous sample, anything above the walking surface across the path.
4. Q08: every city triangle and Empty within the lot ring + LAND_BUFFER, with what stands above 1.5 m; the lot surface.
"""
import json
import math
import os
import sys
from collections import defaultdict

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import city_lib as C  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:]
OUT = ARGS[0]
CITY_DIR = next((a.split('=', 1)[1] for a in ARGS if a.startswith('--city=')), HERE)     # e.g. an older round's GLBs
MODELS = os.path.dirname(HERE)
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)


def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def tris(objs):
    out = []
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        if o.type != 'MESH':
            continue
        me = o.evaluated_get(dg).to_mesh()
        me.calc_loop_triangles()
        mw = o.matrix_world
        vs = [mw @ v.co for v in me.vertices]
        for t in me.loop_triangles:
            out.append((o.name, vs[t.vertices[0]], vs[t.vertices[1]], vs[t.vertices[2]]))
        o.evaluated_get(dg).to_mesh_clear()
    return out


city = []
for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
    city += load(os.path.join(CITY_DIR, n))
CT = tris(city)
C_BVH = BVHTree.FromPolygons([v for _n, a, b, c in CT for v in (a, b, c)], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(CT))], epsilon=0.0)
C_NAME = [n for n, *_ in CT]
C_EMP = [(o.name, o.matrix_world.translation.copy()) for o in city if o.type == 'EMPTY']
REP = dict(city=dict(meshes=sum(1 for o in city if o.type == 'MESH'), tris=len(CT), empties=len(C_EMP)))
print('AUDIT city', REP['city'], flush=True)


def kind(name):
    n = name.upper()
    return 'tree' if 'TREE' in n else ('lamp' if ('LAMP' in n or 'LIGHT' in n) else ('bollard' if 'BOLLARD' in n else n.split('_')[0]))


# ------------------------------------------------------------------ 1. containment
SITES = [('teleport', 'odaiba2027-teleport-station', 'odaiba2027_core_teleport.glb'),
         ('daiba', 'odaiba2027-daiba-station', 'odaiba2027_core_daiba_station.glb'),
         ('marine', 'odaiba2027-marine-park', 'odaiba2027_core_marinepark.glb'),
         ('arena', 'odaiba2027-toyota-arena', 'odaiba2027_mid_arena.glb')]
REP['containment'] = {}
for key, folder, glb in SITES:
    objs = load(os.path.join(MODELS, folder, glb))
    st = tris(objs)
    area_all = area_in = area_near = 0.0
    miss_cells = defaultdict(float)
    miss_obj = defaultdict(float)
    far_cells, far_obj, far_z = defaultdict(float), defaultdict(float), defaultdict(lambda: (1e9, -1e9))
    for n, a, b, c in st:
        ar = (b - a).cross(c - a).length / 2
        if ar < 1e-8:
            continue
        nrm = (b - a).cross(c - a).normalized()
        area_all += ar
        ok = near = True
        for p in ((a + b + c) / 3, a * .6 + b * .2 + c * .2, a * .2 + b * .6 + c * .2, a * .2 + b * .2 + c * .6):
            hit = C_BVH.find_nearest(p, 0.03)
            if hit[0] is None:
                ok = near = False
                break
            if abs(hit[1].dot(nrm)) < .99:
                ok = False
        if near:
            area_near += ar
        else:
            cc = (a + b + c) / 3
            far_cells[(int(math.floor(cc.x / 5)) * 5, int(math.floor(cc.y / 5)) * 5)] += ar
            far_obj[n] += ar
            far_z[n] = (min(far_z[n][0], cc.z), max(far_z[n][1], cc.z))
        if ok:
            area_in += ar
        else:
            cc = (a + b + c) / 3
            miss_cells[(int(math.floor(cc.x / 5)) * 5, int(math.floor(cc.y / 5)) * 5)] += ar
            miss_obj[n] += ar
    emp = [(o.name, o.matrix_world.translation.copy()) for o in objs if o.type == 'EMPTY' and not o.children]
    found = [nm for nm, p in emp if any((q - p).length <= .5 and kind(cn) == kind(nm) for cn, q in C_EMP)]
    near_any = [nm for nm, p in emp if any((q - p).length <= .5 for cn, q in C_EMP)]
    cells = sorted(miss_cells.items(), key=lambda t: -t[1])
    REP['containment'][key] = dict(glb=glb, tris=len(st), area_m2=round(area_all, 1), found_m2=round(area_in, 1),
                                   found_share=round(area_in / max(area_all, 1e-9), 4),
                                   within_3cm_any_facing_share=round(area_near / max(area_all, 1e-9), 4),
                                   absent_m2_by_object=sorted(((k, round(v, 1), [round(z, 2) for z in far_z[k]]) for k, v in far_obj.items() if v > .5),
                                                              key=lambda t: -t[1])[:10],
                                   absent_cells_5m=[(k[0], k[1], round(v, 1)) for k, v in sorted(far_cells.items(), key=lambda t: -t[1]) if v > .5][:20],
                                   missing_m2_by_object=sorted(((k, round(v, 1)) for k, v in miss_obj.items() if v > .5), key=lambda t: -t[1])[:15],
                                   missing_cells_5m=[(k[0], k[1], round(v, 1)) for k, v in cells if v > .5][:40],
                                   missing_bbox=None if not cells else [min(k[0] for k, _ in cells), min(k[1] for k, _ in cells),
                                                                        max(k[0] for k, _ in cells) + 5, max(k[1] for k, _ in cells) + 5],
                                   empties=len(emp), empties_found_same_kind=len(found), empties_with_any_empty_within_0_5m=len(near_any),
                                   empties_not_found=[(nm, round(p.x, 1), round(p.y, 1)) for nm, p in emp if nm not in near_any][:20])
    print('AUDIT containment', key, REP['containment'][key]['found_share'], flush=True)
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)

# ------------------------------------------------------------------ 2. overlap files
names = {o.name for o in city}
REP['overlap'] = {}


def pip(p, poly):
    x, y = p
    ins = False
    for (ax, ay), (bx, by) in zip(poly, poly[1:] + poly[:1]):
        if (ay > y) != (by > y) and x < ax + (y - ay) * (bx - ax) / (by - ay):
            ins = not ins
    return ins


for key, folder, _glb in SITES:
    ov = json.load(open(os.path.join(MODELS, folder, 'masterplan_overlap.json'), encoding='utf-8'))
    polys = [(c['name'], [tuple(p) for p in c['poly']]) for c in ov.get('cuts', [])] or [('cut_world', [tuple(p) for p in ov['cut_world'][0]])]
    named = sorted({o['name'] for o in ov.get('objects', [])} | {i for c in ov.get('cuts', []) for i in (c.get('islands') or [])}
                   | {i for c in ov.get('cuts', []) for i in (c.get('objects') or [])})
    inside = {}
    for cname, P in polys:
        acc = defaultdict(lambda: [0, -1e9])
        for n, a, b, c in CT:
            cc = (a + b + c) / 3
            if pip((cc.x, cc.y), P):
                acc[n][0] += 1
                acc[n][1] = max(acc[n][1], a.z, b.z, c.z)
        inside[cname] = {k: (v[0], round(v[1], 2)) for k, v in sorted(acc.items(), key=lambda t: -t[1][0])}
    REP['overlap'][key] = dict(names_in_file=len(named), names_present_in_city_glbs=[n for n in named if n in names],
                               city_surface_inside_cut=inside)

# ------------------------------------------------------------------ 3. arena drive continuity
scn = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
cr = json.load(open(os.path.join(HERE, 'city_report.json'), encoding='utf-8'))      # the R12 drive's line (for older GLBs too)
ar, gd = cr['streets']['arena_road'], cr['streets']['arena_gate_drive_r12']
P0 = Vector(ar['from_masterplan_road_end'][:2])
Jx = Vector(gd['junction_on_link']['xy'])
Cc = Vector(gd['turning_circle']['centre'])
GATE = Vector((739.96, -66.06))
path = [P0.copy()]
for seg in ((P0, Jx), (Jx, Cc), (Cc, GATE)):
    a, b = seg
    n = max(1, int((b - a).length / .5))
    path += [a.lerp(b, i / n) for i in range(1, n + 1)]
rows, prev, worst, gaps, obst = [], None, 0.0, [], []
for i, p in enumerate(path):
    z0 = (prev if prev is not None else 0.5) + 2.5
    h = scn.ray_cast(dg, Vector((p.x, p.y, z0)), Vector((0, 0, -1)), distance=6.0)
    if not h[0]:
        gaps.append((round(p.x, 1), round(p.y, 1)))
        continue
    z = h[1].z
    if prev is not None:
        worst = max(worst, abs(z - prev))
        if z - prev > .2:
            obst.append((round(p.x, 1), round(p.y, 1), h[4].name, round(z - prev, 2)))
    rows.append((round(p.x, 1), round(p.y, 1), h[4].name, round(z, 3)))
    prev = z
    if (p - GATE).length < 1.2:
        break
steps = []
for (x0, y0, n0, z0), (x1, y1, n1, z1) in zip(rows, rows[1:]):
    if abs(z1 - z0) > .02:
        steps.append((x1, y1, n0, n1, round(z1 - z0, 3)))
REP['arena_drive_probe'] = dict(line='carriageway centre: masterplan road end -> link -> T -> drive -> circle -> MAIN GATE glass',
                                samples=len(rows), no_surface=gaps, max_step_m=round(worst, 3), steps_over_2cm=steps,
                                rises_over_20cm=obst, start=rows[0], end=rows[-1],
                                surfaces=sorted({r[2] for r in rows}))


def walk(pts, step=.5):
    path = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        n = max(1, int((b - a).length / step))
        path += [a.lerp(b, i / n) for i in range(1, n + 1)]
    rows, prev, gaps, steps = [], None, [], []
    for p in path:
        z0 = (prev if prev is not None else 0.6) + 1.5
        h = scn.ray_cast(dg, Vector((p.x, p.y, z0)), Vector((0, 0, -1)), distance=4.0)
        if not h[0]:
            gaps.append((round(p.x, 1), round(p.y, 1)))
            continue
        if prev is not None and abs(h[1].z - prev) > .02:
            steps.append((round(p.x, 1), round(p.y, 1), h[4].name, round(h[1].z - prev, 3)))
        rows.append((round(p.x, 1), round(p.y, 1), h[4].name, round(h[1].z, 3)))
        prev = h[1].z
    return dict(samples=len(rows), no_surface=gaps, steps_over_2cm=steps, z_range=(min(r[3] for r in rows), max(r[3] for r in rows)),
                start=rows[0], end=rows[-1], surfaces=sorted({r[2] for r in rows}))


# the two sidewalks of the drive (centre lines, 1.25 m in from the outer edge), from the link's carriageway edge to 12 m past
# the circle's tangent points onto the plaza; and the link's plaza-side sidewalk across the T
a_dd = math.radians(gd['heading_deg'])
dd_ = Vector((math.cos(a_dd), math.sin(a_dd)))
nd_ = Vector((dd_.y, -dd_.x))
P1 = Vector(ar['to_arena_street'][:2])
dir_ = (P1 - P0).normalized()
foot = P0 + dir_ * (Jx - P0).dot(dir_)
n_ = (Jx - foot).normalized()
k_side = gd['carriageway_m'] / 2 + gd['sidewalks_m'] / 2
REP['arena_sidewalk_probe'] = {}
for nm, k in (('drive_west_sidewalk', -k_side), ('drive_east_sidewalk', k_side)):
    t0 = 1.0 + abs((nd_ * k).dot(dir_)) / max(.2, abs(dd_.dot(n_)))     # from just inside the link's carriageway edge... onto the walk
    p0 = Jx + nd_ * k + dd_ * t0
    p1 = Jx + nd_ * k + dd_ * (gd['straight_m'] + 2.0)
    REP['arena_sidewalk_probe'][nm] = walk([p0, p1, p1 + dd_ * 12.0])
w_link = ar['width_start'] / 2 + 1.25
REP['arena_sidewalk_probe']['link_plaza_side_sidewalk'] = walk([P0 + dir_ * 20 + n_ * w_link, P0 + dir_ * (ar['length_m'] - 2) + n_ * w_link])

# ------------------------------------------------------------------ 4. Q08
x, y, d = C.LOTS['Q08']
R = d / 2 + C.LAND_BUFFER
q = defaultdict(lambda: [0, -1e9, 1e9])
for n, a, b, c in CT:
    cc = (a + b + c) / 3
    dd = min(math.hypot(v.x - x, v.y - y) for v in (a, b, c, cc))
    if dd <= R:
        e = q[n]
        e[0] += 1
        e[1] = max(e[1], a.z, b.z, c.z)
        e[2] = min(e[2], dd)
tall = defaultdict(lambda: [0, -1e9, 1e9])
for n, a, b, c in CT:
    for v in (a, b, c):
        dd = math.hypot(v.x - x, v.y - y)
        if dd <= R and v.z > 1.5:
            e = tall[n]
            e[0] += 1
            e[1] = max(e[1], v.z)
            e[2] = min(e[2], dd)
emp = sorted(((nm, round(math.hypot(p.x - x, p.y - y), 1)) for nm, p in C_EMP if math.hypot(p.x - x, p.y - y) <= R), key=lambda t: t[1])
lot = []
for rr in (0, 30, 60, 90):
    for k in range(max(1, int(rr / 10))):
        f = 2 * math.pi * k / max(1, int(rr / 10))
        h = scn.ray_cast(dg, Vector((x + rr * math.cos(f), y + rr * math.sin(f), 60)), Vector((0, 0, -1)), distance=80.0)
        lot.append((rr, h[4].name if h[0] else None, round(h[1].z, 2) if h[0] else None))
REP['q08'] = dict(centre=(x, y), ring_d=d, test_r=R,
                  objects_within={k: dict(tris=v[0], top_z=round(v[1], 2), nearest_m=round(v[2], 1)) for k, v in sorted(q.items())},
                  above_1_5m={k: dict(vertices=v[0], top_z=round(v[1], 2), nearest_m=round(v[2], 1)) for k, v in sorted(tall.items())},
                  empties_within=emp, lot_surface_samples=lot)
json.dump(REP, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, default=str)
print('AUDIT wrote', OUT, flush=True)

"""Round 16: find every stair flight in the scene by its treads and walk it: headroom over every tread, the arrival at
the top (floor at the next level, headroom, nothing across the way) and the foot.

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/stairs_r16.py -- <out.json>
    [--glb dir] [--flights flights.json] [--section out_dir] [--only id,...]

Treads: up-facing (nz > 0.97) rectangular quads 0.18-0.6 m deep and 0.6-40 m wide. A tread's successor is the tread
0.08-0.26 m higher, 0.15-0.6 m further along its depth axis, within 0.3 m laterally, same width (+-0.3 m) and
direction; chains of >= 3 treads are flights. The GLBs hold triangles only, so with --glb the flights come from a run on
the .blend (--flights); the checks themselves are rays in the scene, so they read whatever geometry is loaded.

Per flight, on the centre line and 0.4 m inside each edge (flights wider than 1.4 m):
  headroom   ray up from every tread (+3 cm): first hit < HEAD_FAIL (2.0 m) fails;
  top        0.3 / 0.9 / 1.5 m past the last tread: a floor at the last tread's level (-3 cm .. + one riser + 3 cm), and
             >= HEAD_FAIL above it; rays at 1.0 and 1.6 m along the flight from the last tread for 1.5 m: a hit is
             'blocked' unless it is glass with a floor behind it (a door);
  foot       0.3 / 0.9 m before the first tread: a floor one riser below it (+-3 cm);
  rhythm     riser height spread over the flight (> 2 cm is noted).
--section: an orthographic cut-away render per flight (camera on the flight's side, near clip on the centre plane),
with the treads, the slab over them and the floor they arrive at, captioned with the measured numbers.
Importable: find_flights(objs), check_flight(scn, dg, fl) are used by selftest_r16.py.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree

HEAD_FAIL, HEAD_WARN = 2.0, 2.1
DEPTH, WIDTH = (0.18, 0.6), (0.6, 40.0)
RISE, ALONG, LAT = (0.08, 0.26), (0.15, 0.6), 0.3


def _rect(v):
    """v: 4 corners in order. (depth, width, depth axis) if v is a rectangle, else None."""
    e0, e1 = v[1] - v[0], v[2] - v[1]
    l0, l1 = np.linalg.norm(e0), np.linalg.norm(e1)
    if l0 < 1e-6 or l1 < 1e-6 or abs(np.dot(e0, e1)) > .05 * l0 * l1 or np.linalg.norm(v[3] - v[0] - e1) > .02:
        return None
    return (l0, l1, e0) if l0 < l1 else (l1, l0, e1)


def find_treads(objs):
    """Up-facing rectangles: quads, and pairs of triangles that share an edge and make a rectangle (site blends and
    GLBs triangulate)."""
    import bmesh
    out = []
    for o in objs:
        if o.type != 'MESH' or not o.data.polygons:
            continue
        M = o.matrix_world
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.faces.ensure_lookup_table()
        used = set()
        for f in bm.faces:
            if f.index in used or len(f.verts) not in (3, 4):
                continue
            nz = (M.to_3x3() @ f.normal).normalized().z
            if abs(nz) < .97:        # down-facing treads too (kit stair() before its round-12 winding fix)
                continue
            if len(f.verts) == 4:
                vs = [M @ v.co for v in f.verts]
            else:
                # partner across the longest edge
                e = max(f.edges, key=lambda e: e.calc_length())
                g = next((h for h in e.link_faces if h is not f and len(h.verts) == 3 and h.index not in used), None)
                if g is None or (M.to_3x3() @ g.normal).normalized().z * nz < .94:
                    continue
                a_, b_ = e.verts
                c_ = next(v for v in f.verts if v not in e.verts)
                d_ = next(v for v in g.verts if v not in e.verts)
                vs = [M @ x.co for x in (a_, c_, b_, d_)]
                used.add(g.index)
            v = np.array([tuple(x) for x in vs])
            if np.ptp(v[:, 2]) > .01:
                continue
            r = _rect(v)
            if not r:
                continue
            d, wd, ud = r
            if not (DEPTH[0] <= d <= DEPTH[1] and WIDTH[0] <= wd <= WIDTH[1]):
                continue
            u = ud[:2] / max(1e-9, np.linalg.norm(ud[:2]))
            out.append(dict(c=v.mean(0), u=u, d=float(d), w=float(wd), obj=o.name, down=nz < 0))
        bm.free()
    return out


def find_flights(objs):
    tr = find_treads(objs)
    if not tr:
        return []
    # a down-facing rectangle under an up-facing one of the same size (<= 0.6 m below) is the underside of a block
    # step, not a tread
    ups = [t for t in tr if not t['down']]
    if ups:
        ku = KDTree(len(ups))
        for i, t in enumerate(ups):
            ku.insert(Vector(t['c']), i)
        ku.balance()

        def _under(t):
            for co, j, _d in ku.find_range(Vector(t['c']) + Vector((0, 0, .3)), .32):
                if 0 < co.z - t['c'][2] <= .6 and Vector((co.x - t['c'][0], co.y - t['c'][1])).length < .05:
                    return True
            return False
        tr = [t for t in tr if not (t['down'] and _under(t))]
    kd = KDTree(len(tr))
    for i, t in enumerate(tr):
        kd.insert(Vector(t['c']), i)
    kd.balance()
    succ = {}
    for i, t in enumerate(tr):
        best = None
        for _co, j, _dist in kd.find_range(Vector(t['c']), 0.75):
            if j == i:
                continue
            s = tr[j]
            dz = s['c'][2] - t['c'][2]
            if not (RISE[0] <= dz <= RISE[1]):
                continue
            if abs(float(np.dot(t['u'], s['u']))) < .98 or abs(s['w'] - t['w']) > .3:
                continue
            dp = s['c'][:2] - t['c'][:2]
            along = abs(float(np.dot(dp, t['u'])))
            lat = abs(float(dp[0] * t['u'][1] - dp[1] * t['u'][0]))
            if ALONG[0] <= along <= ALONG[1] and lat <= LAT and (best is None or dz < best[0]):
                best = (dz, j)
        if best:
            succ[i] = best[1]
    has_pred = set(succ.values())
    flights = []
    for i in range(len(tr)):
        if i in has_pred or i not in succ:
            continue
        ch = [i]
        while ch[-1] in succ and len(ch) < 400:
            ch.append(succ[ch[-1]])
        if len(ch) < 3:
            continue
        ts = [tr[k] for k in ch]
        c0, c1 = ts[0]['c'], ts[-1]['c']
        s = (c1[:2] - c0[:2])
        s = s / max(1e-9, np.linalg.norm(s))
        rises = [b['c'][2] - a['c'][2] for a, b in zip(ts, ts[1:])]
        short = ts[0]['obj'].replace('Z27_A_', '').replace('Z27_B_', '').split('.')[0]
        fid = f"{short}@{c0[0]:.0f},{c0[1]:.0f},{c0[2]:.0f}"      # stable across runs and rebuilds (bottom tread)
        while any(f['id'] == fid for f in flights):
            fid += "'"
        flights.append(dict(id=fid, obj=ts[0]['obj'], n=len(ts),
                            treads=[[round(float(x), 3) for x in t['c']] for t in ts],
                            s=[round(float(s[0]), 5), round(float(s[1]), 5)], width=round(min(t['w'] for t in ts), 3),
                            depth=round(float(np.mean([t['d'] for t in ts])), 3),
                            rise=round(float(np.mean(rises)), 4), rise_spread=round(float(max(rises) - min(rises)), 4),
                            treads_facing_down=sum(1 for t in ts if t['down'])))
    return flights


def _ray(scn, dg, o, d, dist):
    h = scn.ray_cast(dg, Vector(o), Vector(d), distance=dist)
    return h if h[0] else None


def _mat(ob, idx):
    try:
        m = ob.material_slots[idx].material if ob.type == 'MESH' else None
        if m is None and ob.data.materials:
            m = ob.data.materials[0]
        return m.name if m else ''
    except Exception:
        return ''


def check_flight(scn, dg, fl):
    s = Vector((fl['s'][0], fl['s'][1], 0.0))
    nn = Vector((-s.y, s.x, 0.0))
    W, rise = fl['width'], fl['rise']
    lanes = [0.0] + ([-(W / 2 - .4), W / 2 - .4] if W > 1.4 else [])
    T = [Vector(t) for t in fl['treads']]
    res = dict(id=fl['id'], obj=fl['obj'], n=fl['n'], width=W, rise=rise, bottom=[round(v, 2) for v in T[0]],
               top=[round(v, 2) for v in T[-1]], problems=[])
    # headroom
    head, worst = [], None
    for k, t in enumerate(T):
        for ln in lanes:
            o = t + nn * ln + Vector((0, 0, .03))
            h = _ray(scn, dg, o, (0, 0, 1), HEAD_WARN + .5)
            d = (h[1] - o).length if h else None
            if d is not None and d < HEAD_WARN:
                head.append((k, round(ln, 2), round(d, 2), h[4].name))
                if worst is None or d < worst[2]:
                    worst = (k, round(ln, 2), round(d, 2), h[4].name, [round(v, 2) for v in h[1]])
    res['headroom_min'] = None if worst is None else worst[2]
    # what covers the flight (first thing above the centre line, up to 60 m): a roof over an indoor stair is fine, a
    # floor slab a storey up is what reads as 'the stair runs into the floor'
    over = []
    for k, t in enumerate(T):
        o = t + Vector((0, 0, .03))
        h = _ray(scn, dg, o, (0, 0, 1), 60.0)
        over.append(None if not h else (round(h[1].z - t.z, 2), h[4].name))
    res['over'] = over
    res['covered_treads'] = sum(1 for x in over if x)
    if any(x for x in over):
        lo = min((x for x in over if x), key=lambda x: x[0])
        res['cover_min'] = lo
    res['headroom_low'] = head[:40]
    if worst and worst[2] < HEAD_FAIL:
        n_bad = len({k for k, _l, d, _o in head if d < HEAD_FAIL})
        res['problems'].append(f'通道被擋 headroom {worst[2]} m over tread {worst[0] + 1}/{len(T)} ({n_bad} treads < {HEAD_FAIL} m) under {worst[3]} at {worst[4]}')
    # top arrival
    last = T[-1]
    edge = last + s * (fl['depth'] / 2)
    top = []
    for dd in (.3, .9, 1.5):
        for ln in lanes:
            p = edge + s * dd + nn * ln
            h = _ray(scn, dg, (p.x, p.y, last.z + 1.2), (0, 0, -1), 2.6)
            if not h:
                top.append(dict(at=dd, lane=ln, floor=None))
                continue
            z = h[1].z
            up = _ray(scn, dg, (p.x, p.y, z + .03), (0, 0, 1), HEAD_WARN + .5)
            top.append(dict(at=dd, lane=round(ln, 2), floor=round(z - last.z, 3), on=h[4].name,
                            head=round(up[1].z - z - .03, 2) if up else None, head_obj=up[4].name if up else None))
    res['top'] = top
    for t in top:
        if t['floor'] is None:
            res['problems'].append(f"top: no floor {t['at']} m past the last tread (lane {t['lane']})")
        elif not (-.07 <= t['floor'] <= rise + .07):     # 6 cm tactile strips / markings at a stair head are fine
            res['problems'].append(f"top: floor {t['floor']:+.2f} m against the last tread {t['at']} m past it (lane {t['lane']}, {t['on']})")
        elif t['head'] is not None and t['head'] < HEAD_FAIL:
            res['problems'].append(f"top: headroom {t['head']} m {t['at']} m past the last tread under {t['head_obj']}")
    blocked = []
    for ln in lanes:
        for hh in (1.0, 1.6):
            o = last + nn * ln + Vector((0, 0, hh))
            h = _ray(scn, dg, o, s, 1.5 + fl['depth'] / 2)
            if h:
                m = _mat(h[4], h[3]) if h[4].type == 'MESH' else ''
                door = False
                if 'glass' in m.lower() or 'GLASS' in m or 'glass' in h[4].name.lower():
                    q = h[1] + s * .6
                    f = _ray(scn, dg, (q.x, q.y, last.z + 1.0), (0, 0, -1), 1.6)
                    door = bool(f) and abs(f[1].z - last.z) < rise + .05
                blocked.append(dict(lane=round(ln, 2), h=hh, dist=round((h[1] - o).length, 2), obj=h[4].name, mat=m, door=door))
    res['top_way'] = blocked
    for b in blocked:
        if not b['door']:
            res['problems'].append(f"通道被擋 top: {b['obj']} ({b['mat']}) across the way {b['dist']} m from the last tread at {b['h']} m (lane {b['lane']})")
    # foot
    first = T[0]
    fe = first - s * (fl['depth'] / 2)
    foot = []
    for dd in (.3, .9):
        p = fe - s * dd
        h = _ray(scn, dg, (p.x, p.y, first.z + .5), (0, 0, -1), 2.5)
        foot.append(dict(at=dd, floor=round(h[1].z - first.z, 3) if h else None, on=h[4].name if h else None))
    res['foot'] = foot
    if all(f['floor'] is None or not (-rise - .03 <= f['floor'] <= .03) for f in foot):
        res['problems'].append(f"foot: no floor one riser below the first tread ({[f['floor'] for f in foot]})")
    res['notes'] = []
    if fl.get('treads_facing_down'):        # the city GLB materials are double-sided, so this shows only in other tools
        res['notes'].append(f"{fl['treads_facing_down']}/{fl['n']} treads face down")
    if fl['rise_spread'] > .02:
        res['notes'].append(f"riser spread {fl['rise_spread']} m")
    res['ok'] = not res['problems']
    return res


def section(scn, fl, res, out_dir, tag):
    """Cut-away: ortho camera on the flight's left, looking at the centre plane (near clip = that plane)."""
    T = [Vector(t) for t in fl['treads']]
    s = Vector((fl['s'][0], fl['s'][1], 0.0))
    nn = Vector((-s.y, s.x, 0.0))
    mid = (T[0] + T[-1]) / 2
    L = (T[-1] - T[0]).length
    span = max(L + 10.0, 14.0)
    D = 200.0
    cd = bpy.data.cameras.new('SEC')
    cd.type, cd.ortho_scale, cd.clip_start, cd.clip_end = 'ORTHO', span, D, D + 400.0
    cam = bpy.data.objects.new('SEC', cd)
    scn.collection.objects.link(cam)
    cam.location = mid + nn * D + Vector((0, 0, 2.0))
    cam.rotation_euler = (-nn).to_track_quat('-Z', 'Y').to_euler()
    scn.camera = cam
    scn.render.resolution_x, scn.render.resolution_y = 1920, 1080
    lines = [f"{tag} {fl['id']} {fl['obj']}  {fl['n']} treads  rise {fl['rise']} m  width {fl['width']} m",
             f"headroom min {res['headroom_min']} m" + ('  OK' if res['ok'] else '  FAIL: ' + '; '.join(res['problems'])[:150])]
    cu = bpy.data.curves.new('cap', 'FONT')
    cu.body = '\n'.join(lines)
    cu.size = span * .018
    ob = bpy.data.objects.new('cap', cu)
    scn.collection.objects.link(ob)
    ob.parent = cam
    ob.location = (-span / 2 + span * .015, span * 9 / 32 - span * .035, -D - .5)
    mat = bpy.data.materials.get('sec_cap') or bpy.data.materials.new('sec_cap')
    mat.diffuse_color = (.85, .05, .05, 1)
    cu.materials.append(mat)
    # walking line (red) over the treads
    me = bpy.data.meshes.new('walkline')
    pts = [T[0] - s * 1.0] + T + [T[-1] + s * 1.5]
    vs, fs = [], []
    for p, q in zip(pts, pts[1:]):
        i = len(vs)
        a_, b_ = p + Vector((0, 0, .05)), q + Vector((0, 0, .05))
        vs += [a_ - nn * .04, b_ - nn * .04, b_ - nn * .04 + Vector((0, 0, .12)), a_ - nn * .04 + Vector((0, 0, .12))]
        fs.append((i, i + 1, i + 2, i + 3))
    me.from_pydata([tuple(v) for v in vs], [], fs)
    me.materials.append(mat)
    wl = bpy.data.objects.new('walkline', me)
    scn.collection.objects.link(wl)
    # clearance bars on each tread (centre line): green = free up to 2.0 m, red = the part of the 2.0 m a slab takes;
    # the slab's underside is marked by a red block; blue strip = the floor the flight arrives on (0.3 .. 1.5 m past)
    cols = {}
    for nm, c in (('sec_ok', (.1, .75, .2, 1)), ('sec_bad', (.95, .1, .05, 1)), ('sec_top', (.1, .35, .95, 1))):
        cols[nm] = bpy.data.materials.get(nm) or bpy.data.materials.new(nm)
        cols[nm].diffuse_color = c
    bv, bf, bm = [], [], []

    def bar(p, z0, z1, half, m, off=-.05):      # just behind the cut plane (the near clip)
        i = len(bv)
        a0, a1 = p - s * half + nn * off, p + s * half + nn * off
        bv.extend([a0 + Vector((0, 0, z0)), a1 + Vector((0, 0, z0)), a1 + Vector((0, 0, z1)), a0 + Vector((0, 0, z1))])
        bf.append((i, i + 1, i + 2, i + 3))
        bm.append(m)
    for t, ov in zip(T, res.get('over') or [None] * len(T)):
        c = HEAD_FAIL if not ov else min(ov[0], HEAD_FAIL)
        bar(t, .03, c, fl['depth'] * .3, 0)
        if ov and ov[0] < HEAD_FAIL:
            bar(t, c, HEAD_FAIL, fl['depth'] * .3, 1)
            bar(t, c - .02, c + .35, fl['depth'] * .55, 1, off=-.07)
    for tp in res.get('top') or []:
        if tp.get('floor') is not None and tp['lane'] == 0.0:
            p = T[-1] + s * (fl['depth'] / 2 + tp['at'])
            bar(p, tp['floor'] + .0, tp['floor'] + .12, .3, 2)
    me2 = bpy.data.meshes.new('clear')
    me2.from_pydata([tuple(v) for v in bv], [], bf)
    for nm in ('sec_ok', 'sec_bad', 'sec_top'):
        me2.materials.append(cols[nm])
    for poly, m in zip(me2.polygons, bm):
        poly.material_index = m
    cl = bpy.data.objects.new('clear', me2)
    scn.collection.objects.link(cl)
    path = os.path.join(out_dir, f"{tag}_section_{fl['id'].replace('@', '_').replace(',', '_')}.png")
    scn.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for o in (cam, ob, wl, cl):
        bpy.data.objects.remove(o, do_unlink=True)
    return path


def setup_workbench(scn):
    scn.render.engine = 'BLENDER_WORKBENCH'
    sh = scn.display.shading
    sh.light, sh.color_type = 'STUDIO', 'MATERIAL'
    sh.show_cavity = True
    sh.cavity_type = 'BOTH'
    sh.show_object_outline = True
    sh.show_backface_culling = False
    scn.view_settings.view_transform = 'Standard'


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    out = a[0]
    opt = lambda k: a[a.index(k) + 1] if k in a else None  # noqa: E731
    if opt('--glb'):
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
            bpy.ops.import_scene.gltf(filepath=os.path.join(opt('--glb'), n))
    scn = bpy.context.scene
    for o in scn.objects:                     # hidden reference / proxy objects are not part of the city
        if o.name.startswith(('REF', 'CITY27_PROXY', 'PREVIEW')) or o.hide_render:
            o.hide_viewport = True
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    if opt('--flights'):
        flights = json.load(open(opt('--flights'), encoding='utf-8'))['flights']
    else:
        flights = find_flights([o for o in scn.objects if o.type == 'MESH' and o.visible_get()])
    only = set(opt('--only').split(',')) if opt('--only') else None
    results = []
    for fl in flights:
        if only and fl['id'] not in only:
            continue
        results.append(check_flight(scn, dg, fl))
    rep = dict(source=bpy.data.filepath or opt('--glb'), flights=flights, results=results,
               failing=[r['id'] for r in results if not r['ok']])
    json.dump(rep, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, default=float)
    print('STAIRS flights', len(flights), 'checked', len(results), 'failing', len(rep['failing']), flush=True)
    for r in results:
        if not r['ok']:
            print('STAIRS FAIL', r['id'], r['obj'], r['bottom'], r['top'], ' | '.join(r['problems'])[:400], flush=True)
    if opt('--section'):
        setup_workbench(scn)
        os.makedirs(opt('--section'), exist_ok=True)
        tag = a[a.index('--tag') + 1] if '--tag' in a else 'R'
        want = a[a.index('--sec_ids') + 1].split(';') if '--sec_ids' in a else rep['failing']
        for fl, r in zip([f for f in flights if not only or f['id'] in only], results):
            if any(w in fl['id'] for w in want):
                print('STAIRS section', section(scn, fl, r, opt('--section'), tag), flush=True)

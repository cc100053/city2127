"""Round 16: walk every bridge / deck link of city_report.json (links.segments with pts + z) from both ends, and the
Fuji 24F bridge, and say what is under the feet, over the head and ahead, and what lies past the far end.

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/bridges_r16.py -- <out.json> [--glb dir]
    [--report city_report.json]

Per walk (0.5 m steps along the polyline, on the centre line and 0.8 m in from each edge):
  floor     ray down from z + 1.2: the first surface within -0.35 .. +0.35 m of the link's level (z interpolated);
  head      ray up from the floor: nothing under 2.1 m;
  ahead     rays along the walk at 1.0 / 1.6 m for 0.6 m: a hit is 'blocked' (glass with floor 0.6 m behind it at
            the same level = a door, noted);
  past end  4 m on past the far end, the same floor / ahead tests: the walk must arrive somewhere (floor within
            0.5 m of the end level, or a door with floor behind it).
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector


def ray(scn, dg, o, d, dist):
    h = scn.ray_cast(dg, Vector(o), Vector(d), distance=dist)
    return h if h[0] else None


def mat_of(ob, idx):
    try:
        return ob.material_slots[ob.data.polygons[idx].material_index].material.name
    except Exception:
        return ''


def is_glass(ob, idx):
    m = mat_of(ob, idx).lower()
    return 'glass' in m or 'glazing' in m or 'glass' in ob.name.lower()


def floor_at(scn, dg, x, y, z, tol=.35):
    # from 0.6 m up: door push bars sit 1.0 m over a threshold
    h = ray(scn, dg, (x, y, z + .6), (0, 0, -1), .6 + tol + .5)
    if not h or abs(h[1].z - z) > tol:
        return None, h
    return h, h


def walk(scn, dg, pts, zs, w, name, out_len=4.0, corner_ends=False):
    """pts: plan polyline, zs: (z_start, z_end) along its length."""
    segs = list(zip(pts, pts[1:]))
    L = sum(math.dist(a, b) for a, b in segs)
    res = dict(name=name, length=round(L, 1), problems=[], samples=0)
    lanes = [0.0] + ([-(w / 2 - .8), w / 2 - .8] if w > 2.4 else [])
    s_acc = 0.0
    last_dir = None
    for a, b in segs:
        d = Vector((b[0] - a[0], b[1] - a[1], 0))
        ln = d.length
        if ln < 1e-6:
            continue
        d.normalize()
        last_dir = d
        n = Vector((-d.y, d.x, 0))
        k = 0
        while k * .5 <= ln:
            s = s_acc + k * .5
            z = zs[0] + (zs[1] - zs[0]) * s / max(L, 1e-6)
            for lane in lanes:
                p = Vector((a[0], a[1], 0)) + d * (k * .5) + n * lane
                h, raw = floor_at(scn, dg, p.x, p.y, z)
                res['samples'] += 1
                if not h:
                    # a walk line across a deck (A3 / P1 on W1) starts and ends on the deck outline's corners, so a
                    # side lane within 5 m of an end may lie off the deck while the centre lane has floor
                    if corner_ends and lane and (s < 5.0 or L - s < 5.0) and floor_at(scn, dg, p.x - n.x * lane, p.y - n.y * lane, z)[0]:
                        res.setdefault('notes', []).append(f'side lane {lane} off the deck corner at {round(s, 1)} m')
                        continue
                    res['problems'].append(dict(at=round(s, 1), lane=lane, kind='no floor',
                                                got=None if not raw else round(raw[1].z - z, 2)))
                    continue
                fz = h[1].z
                up = ray(scn, dg, (p.x, p.y, fz + .03), (0, 0, 1), 2.1)
                if up and .3 < s < L - .3:      # at the very ends the walk stands on a threshold, under a door's push bar
                    res['problems'].append(dict(at=round(s, 1), lane=lane, kind='headroom', h=round(up[1].z - fz, 2), obj=up[4].name))
                if lane == 0.0 and s > .6 and L - s > .6:
                    for hh in (1.0, 1.6):
                        f = ray(scn, dg, (p.x, p.y, fz + hh), tuple(d), .6)
                        if f and not is_glass(f[4], f[3]):
                            res['problems'].append(dict(at=round(s, 1), kind='blocked', h=hh, obj=f[4].name, mat=mat_of(f[4], f[3])))
            k += 1
        s_acc += ln
    # past the far end
    end = Vector((pts[-1][0], pts[-1][1], 0))
    ze = zs[1]
    arrive = dict(floor=[], door=None, blocked=None)
    if last_dir is not None:
        for dd in (.5, 1.5, 2.5, 4.0):
            p = end + last_dir * dd
            h, raw = floor_at(scn, dg, p.x, p.y, ze, tol=.5)
            arrive['floor'].append(None if not h else round(h[1].z - ze, 2))
        nl = Vector((-last_dir.y, last_dir.x, 0))
        # centre and 0.8 m each side: a double door's middle mullion stops the centre ray only
        for hh, off in ((1.0, 0.0), (1.6, 0.0), (1.0, -.8), (1.0, .8)):
            st = end + nl * off
            f = ray(scn, dg, (st.x, st.y, ze + hh), tuple(last_dir), out_len)
            if f:
                if is_glass(f[4], f[3]):
                    q = f[1] + last_dir * .6
                    fl, _ = floor_at(scn, dg, q.x, q.y, ze, tol=.5)
                    if arrive['door'] is None or arrive['door']['floor_behind'] is None:
                        arrive['door'] = dict(dist=round((f[1] - Vector((st.x, st.y, ze + hh))).length, 2), obj=f[4].name,
                                              floor_behind=None if not fl else round(fl[1].z - ze, 2), lane=off)
                elif arrive['blocked'] is None:
                    arrive['blocked'] = dict(dist=round((f[1] - Vector((st.x, st.y, ze + hh))).length, 2), obj=f[4].name,
                                             mat=mat_of(f[4], f[3]), h=hh, lane=off)
            elif off != 0.0:
                arrive.setdefault('open_lanes', []).append(off)
    res['arrive'] = arrive
    fl = arrive['floor']
    if not fl or fl[0] is None:
        res['problems'].append(dict(kind='end: no floor 0.5 m past the end', floor=fl))
    elif arrive['door'] and arrive['door']['floor_behind'] is None and arrive['door']['dist'] < 1.0 and None in fl:
        res['problems'].append(dict(kind='end: glass door with no floor behind it', door=arrive['door']))
    elif arrive['blocked'] and arrive['blocked']['dist'] < 1.0 and not (arrive['door'] and arrive['door']['floor_behind'] is not None) \
            and not arrive.get('open_lanes'):
        res['problems'].append(dict(kind='end: wall right at the end', blocked=arrive['blocked']))
    res['ok'] = not res['problems']
    # compress repeated problems
    res['n_problems'] = len(res['problems'])
    res['problems'] = res['problems'][:25]
    return res


def main():
    a = sys.argv[sys.argv.index('--') + 1:]
    out = a[0]
    rp = a[a.index('--report') + 1] if '--report' in a else os.path.join(os.path.dirname(bpy.data.filepath or '.'), 'city_report.json')
    rep = json.load(open(rp, encoding='utf-8'))
    if '--glb' in a:
        d = a[a.index('--glb') + 1]
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
            bpy.ops.import_scene.gltf(filepath=os.path.join(d, n))
    scn = bpy.context.scene
    for o in scn.objects:
        if o.name.startswith(('REF', 'CITY27_PROXY', 'PREVIEW')) or o.hide_render:
            o.hide_viewport = True
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    walks = []
    for key, sg in rep['links']['segments'].items():
        if not isinstance(sg, dict) or 'pts' not in sg or 'z' not in sg or len(sg['pts']) < 2 or sg.get('kind') == 'stairs':
            continue
        pts = [tuple(p[:2]) for p in sg['pts']]
        z0, z1 = sg['z']
        w = sg.get('w', 3.0)
        ce = sg.get('kind') == 'deck'
        walks.append(walk(scn, dg, pts, (z0, z1), w, f"{key} {sg.get('a', '')} -> {sg.get('b', '')}", corner_ends=ce))
        walks.append(walk(scn, dg, pts[::-1], (z1, z0), w, f"{key} {sg.get('b', '')} -> {sg.get('a', '')}", corner_ends=ce))
    fb = rep.get('fuji_bridge_r13') or {}
    if fb.get('x_local'):
        # Fuji local frame (TURN_DEG 0): world = (-63 + (x + 75) 1.35, -(22 + (z + 12) 1.35), y 1.35); the bridge runs
        # along local x from the tower lobby door (x_local[0]) to the ball's door (x_local[1]), centred on tower_door z
        zl = sum(fb['tower_door']['z']) / 2
        wv = (fb['tower_door']['z'][1] - fb['tower_door']['z'][0]) * 1.35

        def civ(x):
            return (-63 + (x + 75) * 1.35, -(22 + (zl + 12) * 1.35))
        pts = [civ(fb['x_local'][0]), civ(fb['x_local'][1])]
        z = fb['deck_m']
        walks.append(walk(scn, dg, pts, (z, z), wv, 'Fuji 24F bridge: tower lobby -> sphere'))
        walks.append(walk(scn, dg, pts[::-1], (z, z), wv, 'Fuji 24F bridge: sphere -> tower lobby'))
    json.dump(dict(source=bpy.data.filepath or a[a.index('--glb') + 1], walks=walks), open(out, 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)
    bad = [w_ for w_ in walks if not w_['ok']]
    print('BRIDGES walks', len(walks), 'with problems', len(bad), flush=True)
    for w_ in bad:
        print('BRIDGES', w_['name'].encode('ascii', 'replace').decode(), w_['n_problems'], json.dumps(w_['problems'][:3], ensure_ascii=True)[:300], flush=True)


main()

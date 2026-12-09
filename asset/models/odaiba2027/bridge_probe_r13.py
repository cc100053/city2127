"""Round 13: measure the sphere -> east tower visitors' bridge in the built city (or a re-imported GLB scene).

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/bridge_probe_r13.py -- <out_dir> <tag> [--glb dir]
Works in the civic-local frame of fuji27 (x east along the bridge, y up, z towards the rear), turned like the 2027
building. Prints and writes <tag>_bridge.json:
  ends     at three heights x three widths: the bridge deck / box end, the ball skin and the tower wall along the
           bridge axis (horizontal rays), i.e. the horizontal gap at each end (local and world metres)
  levels   deck top at both ends, the floor behind the ball door and behind the tower door (vertical rays), height steps
  wall     what a walker meets 1.0 m above the deck at both ends (the first hit beyond the bridge end)
  objects  object / material of every hit, so the white member can be named
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'odaiba2027-kit'))
import fuji27 as F  # noqa: E402
from city_lib import civic  # noqa: E402

a = sys.argv[sys.argv.index('--') + 1:]
out, tag = a[0], a[1]
os.makedirs(out, exist_ok=True)
if '--glb' in a:
    d = a[a.index('--glb') + 1]
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
        bpy.ops.import_scene.gltf(filepath=os.path.join(d, n))
scn = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
K = 1.35


def W(x, y, z):
    p = civic(x, y, z)
    return Vector((*F.turn_xy(p[0], p[1]), p[2]))


def Wd(dx, dy, dz):
    o, p = W(0, 0, 0), W(dx, dy, dz)
    return (p - o).normalized()


def mat_of(ob, idx):
    if ob.type == 'MESH' and idx < len(ob.data.polygons):
        mi = ob.data.polygons[idx].material_index
        if mi < len(ob.data.materials) and ob.data.materials[mi]:
            return ob.data.materials[mi].name
    return ''


def ray(p, d, dist=60.0):
    ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, p, d, distance=dist)
    if not ok:
        return None
    return dict(dist_m=round((loc - p).length, 3), dist_local=round((loc - p).length / K, 3), ob=ob.name, mat=mat_of(ob, idx),
                z_world=round(loc.z, 3))


def hits_down(x, y, z, depth=30.0):
    """All hits straight down from local (x, y, z), world z values."""
    res, o = [], W(x, y, z)
    for _ in range(12):
        ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, o, Vector((0, 0, -1)), distance=depth)
        if not ok:
            break
        res.append(dict(ob=ob.name, mat=mat_of(ob, idx), z=round(loc.z, 3), y_local=round(loc.z / K, 3), nz=round(nrm.z, 2)))
        o = loc - Vector((0, 0, .002))
    return res


B = F.BRIDGE
(bx0, bx1), (by0, by1), (bz0, bz1) = B['x'], B['y'], B['z']
sx, sy, sz = F.SPHERE27_C
R = F.SPHERE27_R
rep = dict(bridge_local=dict(x=(round(bx0, 3), bx1), y=B['y'], z=B['z']), sphere_local=dict(c=F.SPHERE27_C, r=R),
           east_tower_x=F.EAST[0], floor_pitch=F.FP)
deck = by0 + .5
ends = []
for yy in (deck + .05, deck + 1.0, by1 - .55):
    for zz in (bz0 + .7, (bz0 + bz1) / 2, bz1 - .7):
        q = (yy - sy) ** 2 + (zz - sz) ** 2
        xs = sx + math.sqrt(R * R - q) if q < R * R else None
        row = dict(y=round(yy, 2), z=round(zz, 2),
                   ball_skin_x=None if xs is None else round(xs, 3),
                   ball_gap_local=None if xs is None else round(bx0 - xs, 3))
        row['ball_gap_m'] = None if xs is None else round((bx0 - xs) * K, 3)
        # from 0.3 m inside the bridge end, looking back at the ball and on at the tower
        row['ray_to_ball'] = ray(W(bx0 + .3, yy, zz), Wd(-1, 0, 0), 30.0)
        row['ray_to_tower'] = ray(W(bx1 - 3.0, yy, zz), Wd(1, 0, 0), 30.0)
        ends.append(row)
rep['ends'] = ends
# levels: deck at both ends, what lies under a walker 1 m past each end
rep['levels'] = dict(
    deck_top_local=deck, deck_top_world=round(deck * K, 3),
    under_ball_side=hits_down(bx0 - 1.0, by1 - .6, (bz0 + bz1) / 2),
    under_tower_side=hits_down(bx1 + 1.0, by1 - .6, (bz0 + bz1) / 2),
    on_deck_mid=hits_down((bx0 + bx1) / 2, by1 - .6, (bz0 + bz1) / 2),
)
# round 13 walk line: from inside the ball (x = ball centre + 6.5) to 5 m into the tower, every 0.1 local, on three
# lines across the passage: the walking surface (highest up-facing hit within 1.2 local under the eye) and its steps
dk = getattr(F, 'BR_DECK', deck)
eye = dk + 1.5 / K
walk = {}
for zz in (sz - 2.0, sz, sz + 2.0):
    xs_, prev, rows, gaps, maxstep = [], None, [], [], 0.0
    x = sx + 6.5
    while x <= F.EAST[0] + 5.0 + 1e-6:
        o = W(x, eye, zz)
        ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, o, Vector((0, 0, -1)), distance=(1.5 / K + 1.2) * K)
        if not ok or nrm.z < .5:
            gaps.append(round(x, 2))
            prev = None
        else:
            yl = loc.z / K
            if prev is not None:
                maxstep = max(maxstep, abs(yl - prev))
            rows.append((round(x, 2), round(yl, 3), ob.name, mat_of(ob, idx)))
            prev = yl
        x += .1
    seg = {}
    for r in rows:
        seg.setdefault((r[2], r[3], r[1]), [r[0], r[0]])[1] = r[0]
    walk[f'z{zz:+.1f}'] = dict(samples=len(rows), no_floor_x=gaps[:40], no_floor_count=len(gaps), max_step_local=round(maxstep, 3),
                               max_step_m=round(maxstep * K, 3),
                               surfaces=[dict(ob=k[0], mat=k[1], y_local=k[2], x_from=v[0], x_to=v[1]) for k, v in seg.items()])
rep['walk'] = walk
# what a walker meets straight ahead (both directions) at the toes, waist and head, on the centre line
ahead = {}
for h in (.1, 1.0 / K, 2.0 / K):
    ahead[f'{h * K:.1f}m_east'] = ray(W(sx + 6.6, dk + h, sz), Wd(1, 0, 0), 60.0)
    ahead[f'{h * K:.1f}m_west'] = ray(W(F.EAST[0] + 5.0, dk + h, sz), Wd(-1, 0, 0), 60.0)
rep['ahead'] = ahead
# tower floors near the deck (frame bands at k * FP)
rep['tower_floor_bands_local'] = [round(k * F.FP, 2) for k in range(19, 24)]
print('BRIDGE', json.dumps(rep, ensure_ascii=False, indent=1))
json.dump(rep, open(os.path.join(out, tag + '_bridge.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

"""Round 15: eye-level walks (1.6 m) along routes, with a surface / step / obstacle log every 0.25 m.

Blender -b <odaiba2027.blend> --factory-startup -P asset/models/odaiba2027/walk_r15.py -- <routes.json> <out_dir> <tag>
    [--glb dir] [--only id,...] [--noframes] [--res WxH]
routes.json: [{"id": "...", "pts": [[x, y], ...], "z0": start height (m, the surface searched below z0 + 1.0),
               "frames": n (default 4), "lens": mm (default 22)}]
At each 0.25 m: ray down from (z_prev + 1.0) finds the walking surface (any face with normal z > 0.5); a step is the
change of surface height; a 'gap' is no surface within 2.5 m under z_prev; obstacles: rays from the previous point to
the next at 0.3, 1.0 and 1.6 m above the surface that hit something (glass included).
Frames: eye 1.6 m, looking along the route at a point 8 m ahead (its surface height + 1.0), same sun / sky as the other
r15 views. Writes <tag>_walk.json and <tag>_<id>_fNN.png.
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
routes = json.load(open(a[0], encoding='utf-8'))
out, tag = a[1], a[2]
opt = {a[i]: (a[i + 1] if i + 1 < len(a) else '') for i in range(3, len(a)) if a[i].startswith('--')}
os.makedirs(out, exist_ok=True)
if '--glb' in opt:
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
        bpy.ops.import_scene.gltf(filepath=os.path.join(opt['--glb'], n))
only = set(opt['--only'].split(',')) if opt.get('--only') else None
scn = bpy.context.scene
for o in [o for o in scn.objects if o.type in ('LIGHT', 'CAMERA')]:
    bpy.data.objects.remove(o, do_unlink=True)
w = bpy.data.worlds.new('neutral')
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .7, .8, 1)
scn.world = w
sd = bpy.data.lights.new('SUN', 'SUN')
sd.energy, sd.color, sd.angle = 4.0, (1.0, .98, .95), math.radians(1.0)
sun = bpy.data.objects.new('SUN', sd)
sun.rotation_euler = (math.radians(45), 0, math.radians(150))
scn.collection.objects.link(sun)
cd = bpy.data.cameras.new('X')
cd.clip_start, cd.clip_end = .05, 5000
cam = bpy.data.objects.new('X', cd)
scn.collection.objects.link(cam)
scn.camera = cam
eng = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
scn.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in eng else 'BLENDER_EEVEE'
rw, rh = (int(v) for v in opt.get('--res', '960x640').split('x'))
scn.render.resolution_x, scn.render.resolution_y = rw, rh
dg = bpy.context.evaluated_depsgraph_get()


def base(n):
    return n.split('.')[0]


def mat_of(ob, idx):
    try:
        mi = ob.data.polygons[idx].material_index
        return ob.data.materials[mi].name
    except Exception:
        return ''


def surface(x, y, ztop, reach):
    p = Vector((x, y, ztop))
    for _ in range(6):
        ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, p, Vector((0, 0, -1)), distance=reach)
        if not ok:
            return None
        if nrm.z > .5:
            return loc.z, base(ob.name), mat_of(ob, idx)
        reach -= (p.z - loc.z) + .01
        p = loc - Vector((0, 0, .01))
        if reach <= 0:
            return None
    return None


def polyline(pts, step):
    out_ = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        L = math.hypot(x1 - x0, y1 - y0)
        n = max(1, int(L / step))
        for k in range(n):
            t = k / n
            out_.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t))
    out_.append(tuple(pts[-1]))
    return out_


def door_route(r):
    """door mode: {"door": [x, y, z], "approach": m}: the wall is the nearest hit of 72 horizontal rays at z + 1.2 (or
    "inward": deg given); the walk comes in from `approach` m outside and ends 1.5 m past the hit (through the door)."""
    x, y, z = r['door']
    if 'inward' in r:
        t = math.radians(r['inward'])
        d = Vector((math.cos(t), math.sin(t), 0))
        dist = 3.0
    else:
        best = None
        for k in range(72):
            t = math.radians(k * 5)
            d_ = Vector((math.cos(t), math.sin(t), 0))
            ok, loc, *_ = scn.ray_cast(dg, Vector((x, y, z + 1.2)), d_, distance=15.0)
            if ok and (best is None or (loc - Vector((x, y, z + 1.2))).length < best[0]):
                best = ((loc - Vector((x, y, z + 1.2))).length, d_)
        dist, d = best if best else (3.0, Vector((1, 0, 0)))
    A = r.get('approach', 25.0)
    r['pts'] = [[x - d.x * A, y - d.y * A], [x + d.x * (dist + 1.5), y + d.y * (dist + 1.5)]]
    r['inward_deg'] = round(math.degrees(math.atan2(d.y, d.x)), 1)
    r['wall_m'] = round(dist, 2)
    r.setdefault('z0', z + .5)


res = {}
for r in routes:
    if only and r['id'] not in only:
        continue
    if 'door' in r:
        door_route(r)
    S = polyline(r['pts'], .25)
    z = r.get('z0', 2.0)
    log, gaps, steps, obst, runs = [], [], [], [], []
    prev = None
    for i, (x, y) in enumerate(S):
        s = surface(x, y, z + 1.0, 3.5)
        if s is None:
            gaps.append((round(x, 2), round(y, 2), round(z, 2)))
            log.append(None)
            continue
        zs, ob, mt = s
        if prev is not None:
            d = zs - prev[2]
            if abs(d) > .02:
                steps.append((round(x, 2), round(y, 2), round(prev[2], 3), round(zs, 3), round(d, 3), ob))
            for hz in (.3, 1.0, 1.6):
                p0 = Vector((prev[0], prev[1], prev[2] + hz))
                p1 = Vector((x, y, zs + hz))
                dv = p1 - p0
                if dv.length < 1e-6:
                    continue
                ok, loc, _n, idx, hob, _m = scn.ray_cast(dg, p0, dv.normalized(), distance=dv.length)
                if ok:
                    obst.append((round(x, 2), round(y, 2), round(zs, 2), hz, base(hob.name), mat_of(hob, idx)))
                    break
        if not runs or runs[-1][0] != ob or abs(runs[-1][3] - zs) > .3:
            runs.append([ob, mt, (round(x, 1), round(y, 1)), round(zs, 2)])
        else:
            runs[-1][3] = round(zs, 2)
        prev = (x, y, zs)
        z = zs
        log.append(round(zs, 3))
    big = [s_ for s_ in steps if abs(s_[4]) > .2]
    res[r['id']] = dict(samples=len(S), gaps=len(gaps), gap_pts=gaps[:30], steps_over_2cm=len(steps),
                        steps_over_20cm=big[:30], max_step=max([abs(s_[4]) for s_ in steps] or [0]),
                        obstacles=obst[:30], n_obstacles=len(obst),
                        surfaces=[dict(ob=r_[0], mat=r_[1], from_xy=r_[2], z_end=r_[3]) for r_ in runs][:40],
                        z_start=log[0], z_end=next((v for v in reversed(log) if v is not None), None),
                        pts=r['pts'], inward_deg=r.get('inward_deg'), wall_m=r.get('wall_m'))
    print('WALK', r['id'], 'gaps', len(gaps), 'steps>20cm', len(big), 'max', round(res[r['id']]['max_step'], 2),
          'obst', len(obst), flush=True)
    if '--noframes' in opt:
        continue
    nf = r.get('frames', 4)
    cd.lens = r.get('lens', 22)
    for k in range(nf):
        i = int(round(k * (len(S) - 1) / max(1, nf - 1) * .92))
        x, y = S[i]
        zs = log[i] if log[i] is not None else z
        j = min(len(S) - 1, i + 32)
        xa, ya = S[j]
        if j == i:
            continue
        za = log[j] if log[j] is not None else zs
        eye = Vector((x, y, zs + 1.6))
        look = Vector((xa, ya, za + 1.0))
        cam.location = eye
        cam.rotation_euler = (look - eye).to_track_quat('-Z', 'Y').to_euler()
        scn.render.filepath = os.path.join(out, f'{tag}_{r["id"]}_f{k:02d}.png')
        bpy.ops.render.render(write_still=True)
json.dump(res, open(os.path.join(out, tag + '_walk.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('WALK done')

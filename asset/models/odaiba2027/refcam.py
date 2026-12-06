"""Round 7 reference cameras: one Blender camera per reference photo, solved from fixed points, not eyeballed.

A camera (ref_cams.json, by name): photo size w x h, the photo's GPS (lat, lon) when it has one, loc (world m), yaw
(compass degrees, 0 = +Y north, 90 = +X east), pitch (degrees, up +), roll (degrees), f (focal length in photo pixels),
pts = [[u, v, X, Y, Z, label], ...]: photo pixel (from the top-left) <-> world point read off the model.

Blender -b asset/models/odaiba2027/odaiba2027.blend --factory-startup -P asset/models/odaiba2027/refcam.py -- <cmd> ...
  render <name> <out.png> [scale]       the camera's view of the open blend (quick EEVEE), photo size x scale
  pick   <name> <u,v> <u,v> ...         ray cast photo pixels through the current camera -> world point and object
  proj   <name> <x,y,z> ...             photo pixel of world points under the current camera (no Blender needed)
  solve  <name>                         fit loc / yaw / pitch / roll / f to pts (Levenberg-Marquardt, GPS as a soft
                                        prior on x, y: 25 m ~ 10 px), write the result back, print each point's residual
city_compare.py --set=r7 renders the same cameras from the exported GLBs (one light for before and after).
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CAMS = os.path.join(HERE, 'ref_cams.json')
GPS_SIGMA_M, GPS_SIGMA_PX = 25.0, 10.0


def load():
    return json.load(open(CAMS, encoding='utf-8-sig'))


def save(d):
    with open(CAMS, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)


def basis(yaw, pitch, roll):
    """Camera right, up, forward (world) for compass yaw, pitch up, roll (all degrees).
    A perspective-corrected photo (verticals parallel) is pitch 0 with the principal point (cx, cy) shifted."""
    y, p, r = (math.radians(a) for a in (yaw, pitch, roll))
    fwd = (math.sin(y) * math.cos(p), math.cos(y) * math.cos(p), math.sin(p))
    rt = (math.cos(y), -math.sin(y), 0.0)
    up = (rt[1] * fwd[2] - rt[2] * fwd[1], rt[2] * fwd[0] - rt[0] * fwd[2], rt[0] * fwd[1] - rt[1] * fwd[0])
    cr, sr = math.cos(r), math.sin(r)
    rt2 = tuple(cr * a + sr * b for a, b in zip(rt, up))
    up2 = tuple(-sr * a + cr * b for a, b in zip(rt, up))
    return rt2, up2, fwd


def project(c, P):
    rt, up, fw = basis(c['yaw'], c['pitch'], c['roll'])
    d = [P[i] - c['loc'][i] for i in range(3)]
    z = sum(a * b for a, b in zip(d, fw))
    if z <= .1:
        return None
    x = sum(a * b for a, b in zip(d, rt))
    yy = sum(a * b for a, b in zip(d, up))
    return (c.get('cx', c['w'] / 2) + c['f'] * x / z, c.get('cy', c['h'] / 2) - c['f'] * yy / z)


def gps_xy(c):
    if not c.get('gps'):
        return None
    # z27_kit.lonlat_xy (the masterplan's scaled Web Mercator), repeated here so solve runs without Blender
    R, lon0, lat0 = 6378137.0, 139.774251, 35.6267596
    k = math.cos(math.radians(lat0))
    lat, lon = c['gps']
    return ((R * math.radians(lon) - R * math.radians(lon0)) * k,
            (R * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) - R * math.log(math.tan(math.pi / 4 + math.radians(lat0) / 2))) * k)


def solve(c, iters=200):
    keys = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'f', 'cx', 'cy']
    c = dict(c, cx=c.get('cx', c['w'] / 2), cy=c.get('cy', c['h'] / 2))
    free = [k for k in keys if k not in c.get('fixed', ['cx', 'cy'])]
    g = gps_xy(c)

    def unpack(v):
        cc = dict(c)
        cur = dict(x=c['loc'][0], y=c['loc'][1], z=c['loc'][2], yaw=c['yaw'], pitch=c['pitch'], roll=c['roll'], f=c['f'], cx=c['cx'], cy=c['cy'])
        cur.update(dict(zip(free, v)))
        cc['loc'] = [cur['x'], cur['y'], cur['z']]
        cc.update(yaw=cur['yaw'], pitch=cur['pitch'], roll=cur['roll'], f=cur['f'], cx=cur['cx'], cy=cur['cy'])
        return cc

    def resid(v):
        cc = unpack(v)
        out = []
        for p in c['pts']:
            q = project(cc, p[2:5])
            out += [1e3, 1e3] if q is None else [q[0] - p[0], q[1] - p[1]]
        if g:
            out += [(cc['loc'][0] - g[0]) * GPS_SIGMA_PX / GPS_SIGMA_M, (cc['loc'][1] - g[1]) * GPS_SIGMA_PX / GPS_SIGMA_M]
        return out
    cur = dict(x=c['loc'][0], y=c['loc'][1], z=c['loc'][2], yaw=c['yaw'], pitch=c['pitch'], roll=c['roll'], f=c['f'], cx=c['cx'], cy=c['cy'])
    v = [cur[k] for k in free]
    lam = 1e-2
    r = resid(v)
    cost = sum(a * a for a in r)
    for _ in range(iters):
        J = []
        for i in range(len(v)):
            h = 1e-4 * max(1.0, abs(v[i]))
            v2 = list(v)
            v2[i] += h
            J.append([(a - b) / h for a, b in zip(resid(v2), r)])
        n = len(v)
        A = [[sum(J[i][k] * J[j][k] for k in range(len(r))) for j in range(n)] for i in range(n)]
        bvec = [-sum(J[i][k] * r[k] for k in range(len(r))) for i in range(n)]
        for i in range(n):
            A[i][i] *= 1 + lam
        dv = gauss(A, bvec)
        v2 = [a + b for a, b in zip(v, dv)]
        r2 = resid(v2)
        c2 = sum(a * a for a in r2)
        if c2 < cost:
            v, r, cost, lam = v2, r2, c2, lam * .3
            if max(abs(x) for x in dv) < 1e-6:
                break
        else:
            lam *= 10
            if lam > 1e8:
                break
    cc = unpack(v)
    for k in ('yaw', 'pitch', 'roll', 'f', 'cx', 'cy'):
        cc[k] = round(cc[k], 4)
    cc['loc'] = [round(a, 3) for a in cc['loc']]
    res = []
    for p in c['pts']:
        q = project(cc, p[2:5])
        res.append(round(math.hypot(q[0] - p[0], q[1] - p[1]), 1) if q else None)
    cc['residual_px'] = res
    cc['gps_offset_m'] = round(math.hypot(cc['loc'][0] - g[0], cc['loc'][1] - g[1]), 1) if g else None
    cc['hfov_deg'] = round(math.degrees(2 * math.atan(c['w'] / 2 / cc['f'])), 2)
    return cc


def gauss(A, b):
    n = len(b)
    M = [row[:] + [b[i]] for i, row in enumerate(A)]
    for i in range(n):
        p = max(range(i, n), key=lambda k: abs(M[k][i]))
        M[i], M[p] = M[p], M[i]
        if abs(M[i][i]) < 1e-12:
            continue
        for k in range(i + 1, n):
            f = M[k][i] / M[i][i]
            for j in range(i, n + 1):
                M[k][j] -= f * M[i][j]
    x = [0.0] * n
    for i in range(n - 1, -1, -1):
        if abs(M[i][i]) < 1e-12:
            continue
        x[i] = (M[i][n] - sum(M[i][j] * x[j] for j in range(i + 1, n))) / M[i][i]
    return x


def camera(c, coll, scale=1.0):
    """A Blender camera object for c (horizontal sensor fit, 36 mm), render size set on the scene."""
    import bpy
    from mathutils import Matrix
    d = bpy.data.cameras.new('REF_' + c.get('name', 'cam'))
    d.sensor_fit, d.sensor_width = 'HORIZONTAL', 36.0
    d.lens = c['f'] * 36.0 / c['w']
    d.shift_x = (c['w'] / 2 - c.get('cx', c['w'] / 2)) / max(c['w'], c['h'])    # principal point right of centre = frame moved left
    d.shift_y = (c.get('cy', c['h'] / 2) - c['h'] / 2) / max(c['w'], c['h'])    # principal point low = frame moved up
    d.clip_start, d.clip_end = .3, 8000.0
    o = bpy.data.objects.new(d.name, d)
    coll.objects.link(o)
    rt, up, fw = basis(c['yaw'], c['pitch'], c['roll'])
    m = Matrix(((rt[0], up[0], -fw[0], c['loc'][0]), (rt[1], up[1], -fw[1], c['loc'][1]),
                (rt[2], up[2], -fw[2], c['loc'][2]), (0, 0, 0, 1)))
    o.matrix_world = m
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = round(c['w'] * scale), round(c['h'] * scale)
    s.render.resolution_percentage = 100
    return o


def main():
    argv = sys.argv[sys.argv.index('--') + 1:]
    cmd, name = argv[0], argv[1]
    d = load()
    c = dict(d[name], name=name)
    if cmd == 'proj':                       # proj <name> x,y,z ...: photo pixel of world points under the camera
        for a in argv[2:]:
            P = [float(t) for t in a.split(',')]
            q = project(c, P)
            print('PROJ', a, [round(t, 1) for t in q] if q else None, flush=True)
        return
    if cmd == 'solve':
        cc = solve(c)
        cc.pop('name', None)
        d[name] = cc
        save(d)
        print('SOLVED', name, json.dumps({k: cc[k] for k in ('loc', 'yaw', 'pitch', 'roll', 'f', 'hfov_deg', 'gps_offset_m', 'residual_px')}),
              flush=True)
        for p, e in zip(c['pts'], cc['residual_px']):
            print('  ', p[5] if len(p) > 5 else '', e, flush=True)
        return
    import bpy
    from mathutils import Vector
    scn = bpy.context.scene
    coll = bpy.data.collections.new('REFCAM')
    scn.collection.children.link(coll)
    cam = camera(c, coll, float(argv[3]) if cmd == 'render' and len(argv) > 3 else 1.0)
    scn.camera = cam
    if cmd == 'render':
        scn.render.engine = 'BLENDER_EEVEE'
        if hasattr(scn.eevee, 'taa_render_samples'):
            scn.eevee.taa_render_samples = 8
        for mt in bpy.data.materials:
            if mt.name.split('.')[0].endswith('_WIN') and mt.use_nodes and mt.node_tree.nodes.get('Principled BSDF'):
                mt.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value *= .12
        scn.render.filepath = argv[2]
        bpy.ops.render.render(write_still=True)
        print('REFCAM rendered', argv[2], flush=True)
    elif cmd == 'pick':
        dg = bpy.context.evaluated_depsgraph_get()
        rt, up, fw = basis(c['yaw'], c['pitch'], c['roll'])
        for a in argv[2:]:
            u, v = (float(t) for t in a.split(','))
            x, y = (u - c.get('cx', c['w'] / 2)) / c['f'], (c.get('cy', c['h'] / 2) - v) / c['f']
            ray = Vector(fw) + Vector(rt) * x + Vector(up) * y
            hit, loc, nrm, _, ob, _ = scn.ray_cast(dg, Vector(c['loc']), ray.normalized())
            print('PICK', a, [round(t, 2) for t in loc] if hit else None, ob.name if hit else '-', flush=True)


if __name__ == '__main__' and '--' in sys.argv:
    main()

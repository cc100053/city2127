"""Review renders and GLB check for the Q06-A tensegrity floors (EEVEE, one sun, fixed cameras, building only).

  Blender -b --factory-startup --python-exit-code 1 -P review_tensegrity_floors.py -- <out_dir> [--cams main,...]
      renders main / closeA / closeB / top (car at L2, cables dark), top_outline (each floor's outline drawn over the
      plan in its own colour) and the four states on the main camera: state_ground
      (car at 0), state_rising (car at 10, t1 pulse), state_l2 (car at 16, t2 pulse), state_l4 (car at 32, no pulse), plus
      the 2 x 2 states.png.
  Blender -b --factory-startup --python-exit-code 1 -P review_tensegrity_floors.py -- --check
      imports the GLB into an empty scene and measures what the city will get: bounds and plan, materials, runtime nodes,
      separate cable materials, car origin, double-sided glass, the shortest gap between any two struts (surface to
      surface, axes rebuilt from the strut and ball geometry) and anything inside the lift clearance column.

Staging is a plain world colour and the sun only: no ground plane, sky, sea or skyline (owner 2026-11-30).
In a live Blender (MCP) session: stage(), then set_state(name) and use_cam(name).
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
BLEND = os.path.join(HERE, 'q06a-tensegrity-floors-2127.blend')
GLB = os.path.join(HERE, 'q06a-tensegrity-floors-2127.glb')
CAMERAS = {   # Blender coordinates: (location, look-at, lens mm; 0 = orthographic)
    'main': ((6, -78, 36), (2, 0, 19), 33),
    'closeA': ((17.5, -25.5, 1.6), (21, -12, 7.5), 18),       # under L1 by the +X / -Y foot
    'closeB': ((47, -15, 20), (23, 0, 20), 24),              # portrait: landing disc to the lift head
    'top': ((0, 0, 150), (0, 0, 0), 0),
}
RES = {'main': (1448, 1086), 'closeA': (1448, 1086), 'closeB': (1086, 1448), 'top': (1400, 1000)}
STATES = {   # car floor Z, glowing cable tier or None
    'ground': (0.0, None), 'rising': (10.0, 'cables_t1'), 'l2': (16.0, 'cables_t2'), 'l4': (32.0, None),
}
LIFT_COLUMN = (22.6, 25.4, -1.4, 1.4, 0.0, 35.8)


def _world(sc):
    world = bpy.data.worlds.new('q06a_review_world')
    sc.world = world
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (.62, .68, .74, 1)
    bg.inputs['Strength'].default_value = .45


def _glare(sc):
    try:
        ng = bpy.data.node_groups.get('q06a_review_comp') or bpy.data.node_groups.new('q06a_review_comp', 'CompositorNodeTree')
        ng.nodes.clear()
        if not ng.interface.items_tree:
            ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
        rl, go = ng.nodes.new('CompositorNodeRLayers'), ng.nodes.new('NodeGroupOutput')
        gl = ng.nodes.new('CompositorNodeGlare')
        gl.inputs['Type'].default_value = 'Bloom'
        gl.inputs['Highlights Threshold'].default_value = 3.0
        gl.inputs['Strength'].default_value = .8
        gl.inputs['Size'].default_value = .5
        ng.links.new(rl.outputs['Image'], gl.inputs['Image'])
        ng.links.new(gl.outputs['Image'], go.inputs[0])
        sc.compositing_node_group = ng
    except Exception as e:
        print('glare skipped:', e)


def stage():
    sc = bpy.context.scene
    for ob in list(bpy.data.objects):
        if ob.name.startswith('review_'):
            bpy.data.objects.remove(ob, do_unlink=True)
    try:
        sc.render.engine = 'BLENDER_EEVEE'
    except TypeError:
        sc.render.engine = 'BLENDER_EEVEE_NEXT'
    sc.view_settings.view_transform = 'AgX'
    looks = [i.identifier for i in sc.view_settings.bl_rna.properties['look'].enum_items]
    sc.view_settings.look = next((k for k in looks if 'Medium High' in k), 'None')
    _world(sc)
    _glare(sc)
    sun = bpy.data.objects.new('review_sun', bpy.data.lights.new('review_sun', 'SUN'))
    sun.data.energy = 5.0
    sun.data.angle = math.radians(1.5)
    sun.rotation_euler = Vector((.35, .8, -.6)).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('review_cam', bpy.data.cameras.new('review_cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    use_cam('main')
    set_state('l2', glow=False)


def use_cam(name):
    sc = bpy.context.scene
    cam = sc.camera
    pos, tgt, lens = CAMERAS[name]
    cam.location = pos
    cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.clip_end = 2000
    if lens:
        cam.data.type, cam.data.lens = 'PERSP', lens
    else:
        cam.data.type, cam.data.ortho_scale = 'ORTHO', 62
    sc.render.resolution_x, sc.render.resolution_y = RES[name]


def set_state(name, glow=True):
    z, tier = STATES[name]
    car = bpy.data.objects.get('q06a_lift_car')
    if car:
        car.location.z = z
    for t in ('cables_t0', 'cables_t1', 'cables_t2', 'cables_t3'):
        m = bpy.data.materials.get('q06a_' + t)
        if m:
            b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
            b.inputs['Emission Strength'].default_value = 8.0 if (glow and t == tier) else 0.0


def panel(paths, out):
    import numpy as np
    ims = []
    for p in paths:
        im = bpy.data.images.load(p)
        w, h = im.size
        ims.append(np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4))
        bpy.data.images.remove(im)
    h, w = ims[0].shape[:2]
    pad = 8
    sheet = np.ones((2 * h + pad, 2 * w + pad, 4), dtype=np.float32)
    for i, a in enumerate(ims):
        r, c = 1 - i // 2, i % 2
        sheet[r * (h + pad):r * (h + pad) + h, c * (w + pad):c * (w + pad) + w] = a
    img = bpy.data.images.new('q06a_states', 2 * w + pad, 2 * h + pad, alpha=True)
    img.pixels[:] = sheet.ravel()
    img.filepath_raw = out
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)
    return out


OUTLINE_COLOURS = [(1, .25, .2, 1), (1, .62, .1, 1), (.25, .85, .3, 1), (.25, .55, 1, 1), (1, 1, 1, 1)]   # L1..L4, R


def outlines(on=True):
    """Review-only plan overlay: each floor's top outline drawn at Z 45 in its own colour (L1 red, L2 orange, L3 green,
    L4 blue, R white), so the top view shows every floor's turn even where R covers it."""
    for ob in list(bpy.data.objects):
        if ob.name.startswith('review_outline'):
            bpy.data.objects.remove(ob, do_unlink=True)
    if not on:
        return
    src = bpy.data.objects.get('q06a_terrace')
    caps = sorted((p for p in src.data.polygons if len(p.vertices) == 6), key=lambda p: p.center.z)
    for i, poly in enumerate(caps):
        cu = bpy.data.curves.new(f'review_outline_{i}', 'CURVE')
        cu.dimensions, cu.bevel_depth = '3D', .22
        sp = cu.splines.new('POLY')
        sp.points.add(len(poly.vertices) - 1)
        for k, vi in enumerate(poly.vertices):
            co = src.matrix_world @ src.data.vertices[vi].co
            sp.points[k].co = (co.x, co.y, 45.0 + i * .1, 1)
        sp.use_cyclic_u = True
        m = bpy.data.materials.new(f'review_outline_{i}')
        b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value = OUTLINE_COLOURS[i]
        b.inputs['Emission Color'].default_value = OUTLINE_COLOURS[i]
        b.inputs['Emission Strength'].default_value = 2.0
        cu.materials.append(m)
        ob = bpy.data.objects.new(f'review_outline_{i}', cu)
        bpy.context.scene.collection.objects.link(ob)


def render(out, name, cam, state, glow=True):
    sc = bpy.context.scene
    use_cam(cam)
    set_state(state, glow)
    sc.render.filepath = os.path.join(out, name + '.png')
    bpy.ops.render.render(write_still=True)
    return sc.render.filepath


# ---------------------------------------------------------------- measurements on the reimported GLB

def islands(ob):
    """World-space vertex lists of each connected piece of a mesh object."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    seen, out = set(), []
    mw = ob.matrix_world
    for v in bm.verts:
        if v.index in seen:
            continue
        stack, part = [v], []
        seen.add(v.index)
        while stack:
            u = stack.pop()
            part.append(mw @ u.co)
            for e in u.link_edges:
                w = e.other_vert(u)
                if w.index not in seen:
                    seen.add(w.index)
                    stack.append(w)
        out.append(part)
    bm.free()
    return out


def axis(part):
    """Principal axis segment and mean radius of a long thin piece."""
    import numpy as np
    pts = np.array([tuple(p) for p in part])
    c = pts.mean(axis=0)
    _, _, vt = np.linalg.svd(pts - c)
    d = vt[0]
    proj = (pts - c) @ d
    p0, p1 = c + d * proj.min(), c + d * proj.max()
    radial = np.linalg.norm((pts - c) - np.outer(proj, d), axis=1)
    return Vector(p0), Vector(p1), float(radial.mean())


def seg_dist(p, q, r, s):
    d1, d2, w = q - p, s - r, p - r
    a, e, b, c, f = d1.dot(d1), d2.dot(d2), d1.dot(d2), d1.dot(w), d2.dot(w)
    den = a * e - b * b
    sc = 0.0 if den < 1e-9 else max(0.0, min(1.0, (b * f - c * e) / den))
    tc = (b * sc + f) / e if e > 1e-9 else 0.0
    if tc < 0:
        tc, sc = 0.0, max(0.0, min(1.0, -c / a))
    elif tc > 1:
        tc, sc = 1.0, max(0.0, min(1.0, (b - c) / a))
    return ((p + d1 * sc) - (r + d2 * tc)).length


def seg_box(p, q, box):
    """Does segment pq pass through the axis-aligned box (x0, x1, y0, y1, z0, z1)?"""
    t0, t1 = 0.0, 1.0
    for k in range(3):
        lo, hi = box[2 * k], box[2 * k + 1]
        d = q[k] - p[k]
        if abs(d) < 1e-9:
            if p[k] < lo or p[k] > hi:
                return False
            continue
        a, b = (lo - p[k]) / d, (hi - p[k]) / d
        t0, t1 = max(t0, min(a, b)), min(t1, max(a, b))
        if t0 > t1:
            return False
    return True


def inside(p, box, eps=1e-4):
    return all(box[2 * k] + eps < p[k] < box[2 * k + 1] - eps for k in range(3))


def tri_list(names):
    """World triangles (with bounding boxes) of the named mesh objects."""
    out = []
    for n in names:
        o = bpy.data.objects.get(n)
        if not o:
            continue
        o.data.calc_loop_triangles()
        mw = o.matrix_world
        for t in o.data.loop_triangles:
            vs = [mw @ o.data.vertices[i].co for i in t.vertices]
            lo = Vector(map(min, *vs))
            hi = Vector(map(max, *vs))
            out.append((vs, lo, hi))
    return out


def strut_clearance(struts, tris):
    """Smallest surface gap between any strut and the triangles (negative = the strut passes through), and hit count."""
    from mathutils.geometry import closest_point_on_tri
    worst, hits = 1e9, 0
    for a, b, r in struts:
        lo = Vector(map(min, a, b)) - Vector((r + 1,) * 3)
        hi = Vector(map(max, a, b)) + Vector((r + 1,) * 3)
        near = [t for t in tris if all(t[1][k] <= hi[k] and t[2][k] >= lo[k] for k in range(3))]
        n = max(2, int((b - a).length / .1))
        best = 1e9
        for k in range(n + 1):
            p = a.lerp(b, k / n)
            for vs, tlo, thi in near:
                if any(p[i] < tlo[i] - r - 1 or p[i] > thi[i] + r + 1 for i in range(3)):
                    continue
                best = min(best, (closest_point_on_tri(p, *vs) - p).length - r)
        worst = min(worst, best)
        hits += best < 0
    return round(worst, 3), hits


def check():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    obs = [o for o in bpy.data.objects if o.type == 'MESH']
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    tris = 0
    for o in obs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo, hi = Vector(map(min, lo, w)), Vector(map(max, hi, w))
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
    size = hi - lo
    # Struts: middle sections from q06a_strut, extended to the nearest ball centres in q06a_node.
    balls = []
    node = bpy.data.objects.get('q06a_node')
    for part in islands(node) if node else []:
        xs = [p.x for p in part]
        ys = [p.y for p in part]
        zs = [p.z for p in part]
        ext = (max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs))
        if max(ext) < .6 and min(ext) > .4:
            balls.append(Vector((sum(xs) / len(xs), sum(ys) / len(ys), sum(zs) / len(zs))))
    struts = []
    for part in islands(bpy.data.objects['q06a_strut']):
        p0, p1, r = axis(part)
        d = (p1 - p0).normalized()
        a = min(balls, key=lambda b: ((b - p0) - d * (b - p0).dot(d)).length + max(0, (b - p0).dot(d)) * 10)
        b = min(balls, key=lambda b: ((b - p1) - d * (b - p1).dot(d)).length + max(0, -(b - p1).dot(d)) * 10)
        struts.append((a, b, r))
    worst = (1e9, None)
    for i in range(len(struts)):
        for j in range(i + 1, len(struts)):
            g = seg_dist(struts[i][0], struts[i][1], struts[j][0], struts[j][1]) - struts[i][2] - struts[j][2]
            if g < worst[0]:
                worst = (g, (i, j))
    # Lift clearance column: line-like pieces by their axis, everything else by triangle samples.
    hits = {}
    skip = ('q06a_lift_car', 'q06a_landing', 'q06a_groove')
    for o in obs:
        if o.name in skip:
            continue
        linear = o.name.startswith(('q06a_cables_t', 'q06a_guide', 'q06a_strut'))
        if linear:
            for part in islands(o):
                p0, p1, _ = axis(part)
                if seg_box(p0, p1, LIFT_COLUMN):
                    hits[o.name] = hits.get(o.name, 0) + 1
            continue
        mw = o.matrix_world
        for t in o.data.loop_triangles:
            vs = [mw @ o.data.vertices[i].co for i in t.vertices]
            samples = vs + [(vs[0] + vs[1]) / 2, (vs[1] + vs[2]) / 2, (vs[2] + vs[0]) / 2, (vs[0] + vs[1] + vs[2]) / 3]
            if any(inside(s, LIFT_COLUMN) for s in samples):
                hits[o.name] = hits.get(o.name, 0) + 1
    rooms = strut_clearance(struts, tri_list(['q06a_glass']))
    roofs = strut_clearance(struts, tri_list(['q06a_room_roof']))
    trees = strut_clearance(struts, tri_list(['q06a_tree', 'q06a_tree_l', 'q06a_bark']))
    tips = []
    for part in islands(bpy.data.objects['q06a_terrace']):
        far = max(((u, v) for u in part for v in part), key=lambda uv: (uv[0] - uv[1]).length)
        e, w = sorted(far, key=lambda v: -v.x)
        tips.append((round(part[0].z, 1), (round(e.x, 2), round(e.y, 2)), (round(w.x, 2), round(w.y, 2))))
    tips.sort()
    tip_shift = [(f'{a[0]}-{b[0]}', round(abs(b[1][1] - a[1][1]), 2), round(abs(b[2][1] - a[2][1]), 2))
                 for a, b in zip(tips, tips[1:])]
    bo = bpy.data.objects['q06a_bridge']
    decks = {}
    for v in bo.data.vertices:                                                 # deck top corners grouped by level
        w = bo.matrix_world @ v.co
        decks.setdefault(round(w.z, 1), []).append(w)
    bridges = []
    for z, tip_e, _ in tips:
        top = decks.get(z)
        if not top:
            continue
        end_x = max(w.x for w in top)
        bridges.append((z, round(math.hypot(end_x - tip_e[0], tip_e[1]), 2), round(end_x, 2)))
    car = bpy.data.objects.get('q06a_lift_car')
    car_min_z = min(v.co.z for v in car.data.vertices) if car else None
    cable_mats = {}
    for t in range(4):
        o = bpy.data.objects.get(f'q06a_cables_t{t}')
        cable_mats[o.name if o else t] = o.data.materials[0].name if o and o.data.materials else None
    glass = {m.name: (not m.use_backface_culling) for m in bpy.data.materials if 'glass' in m.name}
    print('@@CHECK@@', {
        'glb_bytes': os.path.getsize(GLB), 'meshes': len(obs), 'materials': len(bpy.data.materials), 'tris': tris,
        'bounds_blender': [tuple(round(v, 2) for v in lo), tuple(round(v, 2) for v in hi)],
        'size_xyz': tuple(round(v, 2) for v in size), 'plan_within_56x38': size.x <= 56 and size.y <= 38,
        'runtime_nodes': {n: n in bpy.data.objects for n in ('q06a_lift_car', 'q06a_cables_t0', 'q06a_cables_t1',
                                                              'q06a_cables_t2', 'q06a_cables_t3')},
        'cable_materials': cable_mats, 'cable_materials_distinct': len(set(cable_mats.values())) == 4,
        'cables_per_tier': {f't{t}': len(islands(bpy.data.objects[f'q06a_cables_t{t}'])) for t in range(4)},
        'car_location': tuple(round(v, 2) for v in car.location) if car else None,
        'car_mesh_min_z_local': round(car_min_z, 3) if car else None,
        'glass_double_sided': glass,
        'struts_measured': len(struts), 'balls_found': len(balls),
        'min_strut_surface_gap_m': round(worst[0], 3), 'min_pair': worst[1],
        'lift_column_intrusions': hits,
        'strut_vs_room_glass_min_gap_hits': rooms, 'strut_vs_room_roof_min_gap_hits': roofs,
        'strut_vs_terrace_trees_min_gap_hits': trees,
        'bridges_level_tip_to_car_end_m_end_x': bridges,
        'tips_by_top_z_plusX_minusX': tips, 'tip_y_shift_between_floors_plusX_minusX': tip_shift,
        'roots': [o.name for o in bpy.data.objects if o.parent is None],
    })


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if '--check' in argv:
        check()
        return
    out = argv[0] if argv else os.path.join(HERE, 'review')
    cams = argv[argv.index('--cams') + 1].split(',') if '--cams' in argv else ['main', 'closeA', 'closeB', 'top']
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    stage()
    os.makedirs(out, exist_ok=True)
    for cam in cams:
        render(out, cam, cam, 'l2', glow=False)
    if 'top' in cams:
        outlines(True)
        render(out, 'top_outline', 'top', 'l2', glow=False)
        outlines(False)
    if '--no-states' not in argv:
        paths = [render(out, 'state_' + s, 'main', s) for s in STATES]
        paths.append(panel(paths, os.path.join(out, 'states.png')))
        print('@@STATES@@', paths)


if __name__ == '__main__':
    main()

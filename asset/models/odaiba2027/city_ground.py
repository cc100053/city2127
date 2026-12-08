"""One ground surface for the 2027 city (replaces the old whole-layer 2 cm lifts).

Cause of the white / green triangle speckle: the masterplan has two full-island ground layers. TERRAIN_LOW_DENSITY
(9,126 green triangles, z -0.35 .. 1.0) is the designed surface: every road, walk, plaza and lawn sits 6-20 cm above it.
LAND_MAIN (470 white triangles) is a flat slab at z 0 over the same 1.84 km^2, so the two surfaces cross each other all
over the island (terrain above 0 shows green, below shows white), and the slab hides the major roads at z -0.29.
Cause of the dark strip along the shore: the land is a zero-thickness sheet with no wall; seen from the sea, its edge
floats 0.8 m over the water and casts a band of shadow, and the terrain grid sticks out past the coastline in steps.

Here: TERRAIN is clipped to the LAND_MAIN coastline (bisected along each coast edge) and becomes the only ground;
LAND_MAIN keeps only the few faces the terrain does not cover; every surface layer is lifted per face (not per object)
to clear the terrain by a fixed gap and gets a kerb down to the terrain on its open edges; the coastline gets a
revetment wall to below the water line.
"""
import math

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

DOWN = Vector((0, 0, -1))
# surface layers above the terrain and the clearance each keeps (m); 6 cm resolves in the hero view (depth step at 700 m
# with a 1 m near plane is ~3 cm), walks and plazas stand as kerbs
LAYERS = {'BUILDING_PADS': .06, 'PHASE03C_LANDSCAPE': .10, 'PHASE03C_SERVICE_AREA': .08, 'PHASE03C_PLAZA': .12,
          'WATERFRONT_PROMENADE': .10, 'COAST_REVETMENT': .14, 'SIDEWALK_NETWORK': .15, 'ROAD_ACCESS': .06,
          'ROAD_SECONDARY': .06, 'ROAD_MAJOR': .06}
WALL_BOTTOM = -1.5


def tree_of(obs):
    vs, ps = [], []
    for o in obs:
        b = len(vs)
        vs += [v.co.copy() for v in o.data.vertices]
        ps += [[b + i for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(vs, ps) if ps else None


def z_at(tree, x, y):
    h = tree.ray_cast(Vector((x, y, 300.0)), DOWN, 600.0)
    return h[0].z if h[0] is not None else None


def outline(o):
    """Open (coast) edges of a mesh as 2D segments."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    segs = [((e.verts[0].co.x, e.verts[0].co.y), (e.verts[1].co.x, e.verts[1].co.y)) for e in bm.edges if len(e.link_faces) == 1]
    bm.free()
    return segs


def seg_dist(p, a, b):
    ax, ay = a
    dx, dy = b[0] - ax, b[1] - ay
    L = dx * dx + dy * dy
    t = 0.0 if L == 0 else max(0.0, min(1.0, ((p[0] - ax) * dx + (p[1] - ay) * dy) / L))
    return math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy)


def clip_terrain(terrain, land_tree, coast):
    bm = bmesh.new()
    bm.from_mesh(terrain.data)
    for a, b in coast:
        d = Vector((b[0] - a[0], b[1] - a[1], 0))
        if d.length < 1e-4:
            continue
        x0, x1 = min(a[0], b[0]) - 1, max(a[0], b[0]) + 1
        y0, y1 = min(a[1], b[1]) - 1, max(a[1], b[1]) + 1
        faces = [f for f in bm.faces if f.is_valid and not (max(v.co.x for v in f.verts) < x0 or min(v.co.x for v in f.verts) > x1
                                                            or max(v.co.y for v in f.verts) < y0 or min(v.co.y for v in f.verts) > y1)]
        if not faces:
            continue
        geom = list({v for f in faces for v in f.verts}) + list({e for f in faces for e in f.edges}) + faces
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-4, plane_co=Vector((a[0], a[1], 0)), plane_no=Vector((-d.y, d.x, 0)).normalized())
    outside = []
    for f in bm.faces:
        c = f.calc_center_median()
        if land_tree.ray_cast(Vector((c.x, c.y, 300.0)), DOWN, 600.0)[0] is None:
            outside.append(f)
    n_out = len(outside)
    bmesh.ops.delete(bm, geom=outside, context='FACES')
    bm.to_mesh(terrain.data)
    bm.free()
    return n_out


def prune_land(land, terrain_tree):
    """LAND_MAIN keeps only the faces the terrain does not cover (tested at the centre and three inner points)."""
    me = land.data
    bm = bmesh.new()
    bm.from_mesh(me)
    covered = []
    for f in bm.faces:
        vs = [v.co for v in f.verts]
        c = sum(vs, Vector()) / len(vs)
        pts = [c] + [c.lerp(v, .8) for v in vs]
        if all(terrain_tree.ray_cast(Vector((p.x, p.y, 300.0)), DOWN, 600.0)[0] is not None for p in pts):
            covered.append(f)
    kept = len(bm.faces) - len(covered)
    area_kept = sum(f.calc_area() for f in bm.faces if f not in covered)
    bmesh.ops.delete(bm, geom=covered, context='FACES')
    # what is left lies where the terrain has no faces: keep it 2 cm under the lowest terrain edge it meets
    bm.to_mesh(me)
    bm.free()
    return dict(faces_removed=len(covered), faces_kept=kept, area_kept_m2=round(area_kept))


CARVE = ('BUILDING_PADS', 'PHASE03C_SERVICE_AREA')
CARVE_MARGIN = 3.0


def carve(terrain, pads, gap=.08):
    """Press the terrain down under building pads / service yards (and 3 m round them) to pad z - gap, so the pads keep
    their design height (doors at ~0) instead of being lifted onto bumps of the low-density terrain grid."""
    pt = tree_of(pads)
    offs = [(0, 0)] + [(CARVE_MARGIN * math.cos(a), CARVE_MARGIN * math.sin(a)) for a in [k * math.pi / 4 for k in range(8)]]
    n, worst = 0, 0.0
    for v in terrain.data.vertices:
        zs = [z_at(pt, v.co.x + dx, v.co.y + dy) for dx, dy in offs]
        zs = [z for z in zs if z is not None]
        if not zs:
            continue
        cap = min(zs) - gap
        if v.co.z > cap:
            worst = max(worst, v.co.z - cap)
            v.co.z = cap
            n += 1
    terrain.data.update()
    return dict(verts_lowered=n, max_lowered=round(worst, 3))


def conform(o, terrain_tree, gap):
    """Lift faces (shared vertices take the larger lift) so every sample of the face clears the terrain by gap."""
    me = o.data
    lift = [0.0] * len(me.vertices)
    worst = 0.0
    for p in me.polygons:
        ids = list(p.vertices)
        cos = [me.vertices[i].co for i in ids]
        samples = [(c.x, c.y, c.z) for c in cos]
        cz = sum(c.z for c in cos) / len(cos)
        samples.append((p.center.x, p.center.y, cz))
        for k in range(len(cos)):
            a, b = cos[k], cos[(k + 1) % len(cos)]
            samples.append(((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2))
        need = 0.0
        for x, y, z in samples:
            tz = z_at(terrain_tree, x, y)
            if tz is not None:
                need = max(need, tz + gap - z)
        if need > 0:
            worst = max(worst, need)
            for i in ids:
                lift[i] = max(lift[i], need)
    n = 0
    for v, l in zip(me.vertices, lift):
        if l > 0:
            v.co.z += l
            n += 1
    me.update()
    return dict(verts_lifted=n, max_lift=round(worst, 3))


def kerbs(o, terrain_tree):
    """Side faces from each open edge of a surface layer down to 5 cm under the terrain (a kerb, no slit to see under)."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    edges = [e for e in bm.edges if len(e.link_faces) == 1]
    n = 0
    for e in edges:
        f = e.link_faces[0]
        a, b = e.verts
        # wind so the side faces outwards: follow the face's loop order
        lp = next(l for l in f.loops if l.edge is e)
        if lp.vert is not a:
            a, b = b, a
        za = z_at(terrain_tree, a.co.x, a.co.y)
        zb = z_at(terrain_tree, b.co.x, b.co.y)
        za = (za if za is not None else a.co.z - .3) - .05
        zb = (zb if zb is not None else b.co.z - .3) - .05
        if a.co.z - za < .02 and b.co.z - zb < .02:
            continue
        va = bm.verts.new((a.co.x, a.co.y, min(za, a.co.z - .02)))
        vb = bm.verts.new((b.co.x, b.co.y, min(zb, b.co.z - .02)))
        nf = bm.faces.new((b, a, va, vb))
        nf.material_index = f.material_index
        n += 1
    bm.to_mesh(o.data)
    bm.free()
    return n


def seawall(objs, coast, name, material):
    """Revetment wall under every open ground edge that lies on the coastline."""
    vs, fs = [], []
    for o in objs:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        for e in bm.edges:
            if len(e.link_faces) != 1:
                continue
            a, b = e.verts
            mid = ((a.co.x + b.co.x) / 2, (a.co.y + b.co.y) / 2)
            if min(seg_dist(mid, s0, s1) for s0, s1 in coast) > .15:
                continue
            f = e.link_faces[0]
            lp = next(l for l in f.loops if l.edge is e)
            if lp.vert is not a:
                a, b = b, a
            k = len(vs)
            vs += [tuple(b.co), tuple(a.co), (a.co.x, a.co.y, WALL_BOTTOM), (b.co.x, b.co.y, WALL_BOTTOM)]
            fs.append((k, k + 1, k + 2, k + 3))
        bm.free()
    me = bpy.data.meshes.new(name)
    me.from_pydata(vs, [], fs)
    me.materials.append(material)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    length = sum((Vector(vs[f[0]][:2]) - Vector(vs[f[1]][:2])).length for f in fs)
    return ob, dict(faces=len(fs), length_m=round(length))


def stacked(objs, box, step=4.0, within=.04):
    """Share of sample points where two ground surfaces lie within `within` m of each other (z-fighting)."""
    t = tree_of(objs)
    x0, x1, y0, y1 = box
    n = bad = 0
    x = x0
    while x < x1:
        y = y0
        while y < y1:
            o = Vector((x, y, 50.0))
            h = t.ray_cast(o, DOWN, 100.0)
            if h[0] is not None:
                n += 1
                h2 = t.ray_cast(h[0] + Vector((0, 0, -.001)), DOWN, 1.0)
                if h2[0] is not None and h[0].z - h2[0].z < within:
                    bad += 1
            y += step
        x += step
    return dict(samples=n, stacked=bad, share=round(bad / max(n, 1), 4))


def build(report):
    obj = bpy.data.objects
    terrain, land = obj['TERRAIN_LOW_DENSITY'], obj['LAND_MAIN']
    ground_names = ['TERRAIN_LOW_DENSITY', 'LAND_MAIN'] + [n for n in LAYERS if n in obj]
    boxes = {'decks_front': (40, 260, 300, 420), 'aqua_front': (-200, 60, 180, 300), 'east_shore': (260, 560, 300, 480)}
    report['stacked_before'] = {k: stacked([obj[n] for n in ground_names], b) for k, b in boxes.items()}
    coast = outline(land)
    land_tree = tree_of([land])
    report['coast_edges'] = len(coast)
    report['terrain_faces_outside_coast'] = clip_terrain(terrain, land_tree, coast)
    report['terrain_carved_under_pads'] = carve(terrain, [obj[n] for n in CARVE if n in obj])
    t_tree = tree_of([terrain])
    report['land_main'] = prune_land(land, t_tree)
    report['layers'] = {}
    for n, gap in LAYERS.items():
        if n in obj:
            r = conform(obj[n], t_tree, gap)
            r['kerb_faces'] = kerbs(obj[n], t_tree)
            report['layers'][n] = r
    wall, report['seawall'] = seawall([terrain, land], coast, 'COAST_SEAWALL', bpy.data.materials['service_area'])
    report['stacked_after'] = {k: stacked([obj[n] for n in ground_names], b) for k, b in boxes.items()}
    return wall


def triangulate_ngons(o):
    """Concave n-gons left by the cuts: ear-clip them here so every exporter / viewer gets the same triangles."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    ng = [f for f in bm.faces if len(f.verts) > 4]
    if ng:
        bmesh.ops.triangulate(bm, faces=ng, quad_method='BEAUTY', ngon_method='EAR_CLIP')
        bm.to_mesh(o.data)
    bm.free()
    return len(ng)

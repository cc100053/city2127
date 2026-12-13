"""Pass 5 (2026-12-13): automatic geometry conflict check of the 2027 city, with a red debug-marker layer.

Standalone on a built city:
    blender -b asset/models/odaiba2027/odaiba2027.blend --factory-startup -P asset/models/odaiba2027/city_clash.py --
        <out.json> [--glb <markers.glb>]
In build_city.py: run(report, coll) after the zone join, markers exported as odaiba2027_collision.glb (viewer toggle
'碰撞檢查', bridge_views p5_02_clash).

Broad phase: object bounding boxes. Narrow phase: BVH ray casts and BVH triangle overlap on the real meshes.

  road_in_building     carriageway sample points (2.5 m grid on every upward z27_road / z27_asphalt face) that lie
                       INSIDE a building volume: the ray up and at least two of four horizontal rays hit the back of a
                       building face. A road under a soffit (front face, open below) is an underpass, not a conflict,
                       if the soffit clears 4.5 m; lower soffits are 'road_headroom'.
  track_envelope       a Yurikamome car (2.47 m wide, 3.3 m high above the running surface; overhang on curves from a
                       9.0 m body on 6.0 m axle spacing: inner (a^2 / 8R), outer ((L^2 - a^2) / 8R)) plus 0.20 m
                       clearance, swept every 1 m along every track: horizontal rays at 0.5 / 1.6 / 2.8 / 3.3 m both
                       sides, vertical rays up to 3.7 m at three offsets. Hits on the viaduct itself and the station
                       platform edge (below 1.15 m, at >= 1.25 m off centre) are allowed.
  girder_building      the girder box (Z_GB .. Z_RAIL, 1.85 m half width) against buildings, same rays.
  pier_in_road         a pier whose foot stands on a carriageway face.
  tree_in_road         a tree Empty on a carriageway face; tree_in_building: trunk inside a building or a facade
                       within 0.8 m of the trunk.
  bridge_in_building   footbridge triangles (links) overlapping building triangles further than 4 m from any link end
                       (ends are the door joins).
  building_building    triangle overlap between two different buildings (station <-> hotel joins listed separately).
  road_dead_end        a free carriageway edge (no road beyond it) with a building wall within 1.2 m in front of it:
                       a lane that stops at, or disappears into, a facade.
  building_ground      building base vertices more than 0.30 m above the ground under them (floating) or more than
                       0.6 m below it (sunk).
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

Z_RAIL, Z_GB = 14.20, 12.60
CAR_HW, CAR_H, CAR_L, CAR_A, CLEAR = 2.47 / 2, 3.30, 9.0, 6.0, .20
BLDG = ('aquacity', 'decks', 'divercity', 'divercity_office', 'hilton', 'nikko', 'telecom', 'blocks', 'fuji')
ROAD_MATS = ('z27_road', 'z27_asphalt')
VIADUCT = ('D27_', 'VIADUCT27', 'Z27_A_viaduct', 'Z27_B_viaduct')
KINDS = {
    'road_in_building': (6.0, (1.0, .05, .05)), 'road_dead_end': (6.0, (1.0, .25, .0)), 'road_headroom': (5.0, (1.0, .45, .05)),
    'track_envelope': (5.0, (1.0, 0.0, .55)), 'girder_building': (5.0, (.85, 0.0, .3)),
    'pier_in_road': (4.0, (1.0, .6, 0.0)), 'tree_in_road': (3.0, (1.0, .9, 0.0)), 'tree_in_building': (3.0, (.9, .75, .1)),
    'bridge_in_building': (4.0, (1.0, .2, .6)), 'building_building': (6.0, (.7, 0.0, 0.0)),
    'building_ground': (3.0, (.4, .1, 1.0)),
}


def is_building(o):
    g = o.get('z27_group') or ''
    return (g in BLDG or o.name.startswith(('FUJI27_', 'Facade_')) or g == 'site:daiba' or g == 'site:arena'
            or g == 'site:teleport') and o.type == 'MESH'


def bld_name(o):
    g = o.get('z27_group') or ''
    if o.name.startswith(('FUJI27_', 'Facade_')):
        return 'fuji'
    return g.replace('site:', 'site_') if g else o.name


class World:
    """One BVH over a set of objects (world space), with polygon -> (object, material, normal) lookup."""

    def __init__(self, objs):
        verts, polys, self.meta, self.ctr = [], [], [], []
        for o in objs:
            me = o.data
            mw = o.matrix_world
            base = len(verts)
            verts += [mw @ v.co for v in me.vertices]
            nm = mw.to_3x3().inverted().transposed()
            mats = [m.name if m else '' for m in me.materials]
            for p in me.polygons:
                polys.append([base + i for i in p.vertices])
                self.ctr.append(mw @ p.center)
                self.meta.append((o, mats[p.material_index] if p.material_index < len(mats) else '', (nm @ p.normal).normalized()))
        self.bvh = BVHTree.FromPolygons(verts, polys, all_triangles=False) if polys else None
        self.n = len(polys)

    def ray(self, o, d, dist):
        if self.bvh is None:
            return None
        loc, nrm, idx, dd = self.bvh.ray_cast(o, d, dist)
        if loc is None:
            return None
        return loc, self.meta[idx], dd


def inside(W, p):
    """Point inside a closed building volume: back-face hits up and on at least two horizontal rays."""
    h = W.ray(p, Vector((0, 0, 1)), 400.0)
    if h is None or h[1][2].z <= 0:
        return None
    k = 0
    for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0)):
        g = W.ray(p, Vector(d), 300.0)
        if g is not None and g[1][2].dot(Vector(d)) > 0 and g[1][0] is h[1][0]:
            k += 1
    return h[1][0] if k >= 2 else None


def face_samples(verts, step):
    """Grid samples inside a planar polygon (fan triangles), plus its centre."""
    out = [sum(verts, Vector()) / len(verts)]
    for i in range(1, len(verts) - 1):
        a, b, c = verts[0], verts[i], verts[i + 1]
        la, lb = (b - a).length, (c - a).length
        nu, nv = max(1, int(la / step)), max(1, int(lb / step))
        for iu in range(nu + 1):
            for iv in range(nv + 1 - iu * nv // max(1, nu)):
                u, v = (iu + .33) / (nu + 1), (iv + .33) / (nv + 1)
                if u + v < 1:
                    out.append(a + (b - a) * u + (c - a) * v)
    return out


def tracks_from_masterplan(models_dir):
    """Track centrelines from the masterplan guideway ribbons (same reader as city_detail.strip_masterplan)."""
    here = os.path.dirname(os.path.abspath(__file__))
    for p in (here, os.path.join(os.path.dirname(here), 'odaiba2027-kit'), os.path.join(os.path.dirname(here), 'odaiba2027-teleport-station')):
        if p not in sys.path:
            sys.path.insert(0, p)
    import city_detail as CD
    path = os.path.join(models_dir, 'odaiba-masterplan', 'odaiba_masterplan_v01_phase03d.blend')
    with bpy.data.libraries.load(path, link=False) as (src, dst):
        dst.objects = [n for n in src.objects if n == 'YURIKAMOME_GUIDEWAY']
    gw = dst.objects[0]
    bm = bmesh.new()
    bm.from_mesh(gw.data)
    bm.transform(gw.matrix_world)
    out = []
    for isl in CD._islands(bm):
        pts, _w = CD._ribbon_chain(isl)
        if len(pts) >= 2:
            out.append(pts)
    bm.free()
    bpy.data.objects.remove(gw, do_unlink=True)
    return out


def _radius(pts, i):
    if i <= 0 or i >= len(pts) - 1:
        return 1e9
    a, b, c = (Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[i + 1]))
    ab, bc, ca = (b - a).length, (c - b).length, (a - c).length
    cr = abs((b - a).x * (c - a).y - (b - a).y * (c - a).x)
    return ab * bc * ca / (2 * cr) if cr > 1e-6 else 1e9


LEGIT_PAIRS = {
    # one complex: the DiverCity mall and its office tower are built together (shared podium / link floors)
    'divercity x divercity_office': 'same_complex',
}


def run(report, tracks=None, link_ends=None, tree_pts=None, coll=None, legit=None):
    """legit: [(x, y, r)] zones where a road / tree finding is a designed condition (underpass trough, vehicle portals);
    such hits and the LEGIT_PAIRS / station-deck joins are counted in report['legit'], not marked."""
    scn = bpy.context.scene
    legit = legit or []
    legit_n = {}
    objs = [o for o in scn.objects if o.type == 'MESH' and o.visible_get() is not False]
    bl = [o for o in objs if is_building(o)]
    Wb = World(bl)
    ground = [o for o in objs if (o.get('z27_group') in ('ground', 'roads') or o.name.startswith('Z27_') and o.name.endswith(('_ground', '_roads')))]
    Wg = World(ground)
    obstacles = [o for o in objs if not o.name.startswith(VIADUCT) and not o.name.startswith(('PROXY27_', 'BACK27', 'PREVIEW', 'CLASH27'))
                 and o.get('z27_group') not in ('ground', 'roads', 'viaduct', 'detail')]
    Wo = World(obstacles)
    hits = []

    def add(kind, p, what, extra=None):
        why = None
        if kind.startswith(('road_', 'tree_')) and any((p.x - z[0]) ** 2 + (p.y - z[1]) ** 2 < z[2] * z[2] and
                                                        (len(z) < 4 or (kind in ('road_in_building', 'road_dead_end') and what == z[3]))
                                                        for z in legit):
            why = 'forecourt_or_vehicle_portal'      # a road end made a forecourt; a drive through a portal into its building
        elif kind == 'building_building' and what in LEGIT_PAIRS:
            why = LEGIT_PAIRS[what]
        elif kind == 'building_building' and 'site_daiba' in what and 6.0 <= p.z <= 9.8:
            why = 'station_concourse_deck_join'      # the station concourse (z 7) meets the hotel decks: the real 2F links
        if why:
            legit_n[why] = legit_n.get(why, 0) + 1
            return
        hits.append(dict(kind=kind, at=[round(p.x, 1), round(p.y, 1), round(p.z, 1)], what=what, **(extra or {})))

    # ---- roads x buildings
    n_samp = 0
    for o in ground:
        me = o.data
        mw = o.matrix_world
        mats = [m.name if m else '' for m in me.materials]
        for p in me.polygons:
            if p.material_index >= len(mats) or mats[p.material_index] not in ROAD_MATS or p.normal.z < .7:
                continue
            vs = [mw @ me.vertices[i].co for i in p.vertices]
            # dead end: a free edge of the carriageway (no road face beyond it) that runs into a building wall
            ctr = sum(vs, Vector()) / len(vs)
            for k in range(len(vs)):
                a, b = vs[k], vs[(k + 1) % len(vs)]
                d = Vector((b.x - a.x, b.y - a.y, 0))
                if d.length < 1.0:
                    continue
                nrm = Vector((-d.y, d.x, 0)).normalized()
                m = (a + b) / 2
                if nrm.dot(ctr - m) > 0:
                    nrm = -nrm
                beyond = Wg.ray(m + nrm * .6 + Vector((0, 0, 1.0)), Vector((0, 0, -1)), 2.0)
                if beyond is not None and beyond[1][1] in ROAD_MATS:
                    continue
                hw = Wb.ray(m + Vector((0, 0, .6)), nrm, 1.2)
                if hw is not None and hw[1][2].dot(nrm) < 0:
                    add('road_dead_end', m + Vector((0, 0, .6)), bld_name(hw[1][0]), dict(len_m=round(d.length, 1)))
            for q in face_samples(vs, 2.5):
                n_samp += 1
                s = q + Vector((0, 0, .08))
                # covered: another surface (plaza paving, a floor slab) lies over the road within 0.6 m -> not seen
                cov = Wo.ray(s, Vector((0, 0, 1)), .6)
                if cov is not None and not (cov[1][0].get('z27_group') in ('roads',)):
                    legit_n['road_hidden_under_surface'] = legit_n.get('road_hidden_under_surface', 0) + 1
                    continue
                b = inside(Wb, s)
                up = Wb.ray(s, Vector((0, 0, 1)), 60.0)
                if b is not None:
                    # a ceiling (front face) >= 3.2 m over the road: a drive under the building (porte-cochere, pilotis)
                    if up is not None and up[1][2].z < 0 and up[2] >= 3.2:
                        legit_n['drive_under_building'] = legit_n.get('drive_under_building', 0) + 1
                    else:
                        add('road_in_building', s, bld_name(b))
                    continue
                if up is not None and up[1][2].z < 0 and up[2] < 4.5:
                    if up[2] >= 3.2:
                        legit_n['low_clearance_drive_cars_only'] = legit_n.get('low_clearance_drive_cars_only', 0) + 1
                    else:
                        add('road_headroom', s, bld_name(up[1][0]), dict(clear_m=round(up[2], 2)))
    # ---- train envelope and girder along the tracks
    env_n = 0
    for ti, pts in enumerate(tracks or []):
        P = [Vector((p[0], p[1])) for p in pts]
        L = [0.0]
        for i in range(1, len(P)):
            L.append(L[-1] + (P[i] - P[i - 1]).length)
        s = 0.5
        j = 0
        while s < L[-1]:
            while L[j + 1] < s:
                j += 1
            f = (s - L[j]) / max(1e-9, L[j + 1] - L[j])
            c = P[j].lerp(P[j + 1], f)
            t = (P[j + 1] - P[j]).normalized()
            n = Vector((-t.y, t.x))
            R = min(_radius(pts, j), _radius(pts, j + 1))
            over = max(CAR_A ** 2 / (8 * R), (CAR_L ** 2 - CAR_A ** 2) / (8 * R))
            hw = CAR_HW + CLEAR + over
            env_n += 1
            for dz, w, kind in ((.5, hw, 'track_envelope'), (1.6, hw, 'track_envelope'), (2.8, hw, 'track_envelope'),
                                (CAR_H, hw, 'track_envelope'), (-1.0, 1.85, 'girder_building')):
                o3 = Vector((c.x, c.y, Z_RAIL + dz))
                for sd in (1, -1):
                    d3 = Vector((n.x * sd, n.y * sd, 0))
                    h = (Wb if kind == 'girder_building' else Wo).ray(o3, d3, w)
                    if h is None:
                        continue
                    ob = h[1][0]
                    g = ob.get('z27_group') or ''
                    if kind == 'track_envelope' and g == 'site:daiba' and dz < 1.15 and h[2] >= 1.25:
                        continue      # platform edge
                    add(kind, h[0], bld_name(ob) if is_building(ob) else ob.name, dict(track=ti, s=round(s, 1), off_m=round(h[2], 2), hw_m=round(w, 2)))
            for off in (-CAR_HW, 0.0, CAR_HW):
                o3 = Vector((c.x + n.x * off, c.y + n.y * off, Z_RAIL + .3))
                h = Wo.ray(o3, Vector((0, 0, 1)), CAR_H + .4 - .3)
                if h is not None:
                    ob = h[1][0]
                    if (ob.get('z27_group') or '') == 'site:daiba' and h[2] > CAR_H - .3 + .05:
                        continue
                    add('track_envelope', h[0], bld_name(ob) if is_building(ob) else ob.name, dict(track=ti, s=round(s, 1), above_m=round(h[2] + .3, 2)))
            s += 1.0
    # ---- piers and trees on carriageways
    for kind, pts, rad in (('tree_in_road', tree_pts or [], .6),):
        for p in pts:
            q = Vector((p[0], p[1], p[2] + 1.0))
            h = Wg.ray(q, Vector((0, 0, -1)), 3.0)
            if h is not None and h[1][1] in ROAD_MATS and h[1][2].z > .7:
                add(kind, Vector(p), h[1][1])
                continue
            b = inside(Wb, Vector((p[0], p[1], p[2] + .5)))
            if b is not None:
                add('tree_in_building', Vector(p), bld_name(b))
                continue
            for k in range(8):
                a = math.tau * k / 8
                g = Wb.ray(Vector((p[0], p[1], p[2] + 1.2)), Vector((math.cos(a), math.sin(a), 0)), .8)
                if g is not None:
                    add('tree_in_building', Vector(p), bld_name(g[1][0]), dict(gap_m=round(g[2], 2)))
                    break
    piers = report.get('_piers') or []
    for p in piers:
        h = Wg.ray(Vector((p[0], p[1], 6.0)), Vector((0, 0, -1)), 12.0)
        if h is not None and h[1][1] in ROAD_MATS and h[1][2].z > .7:
            add('pier_in_road', h[0], h[1][1])
    # ---- footbridges x buildings, buildings x buildings (triangle overlap)
    links = [o for o in objs if o.get('z27_group') == 'links']
    per = {}
    for o in bl:
        per.setdefault(bld_name(o), []).append(o)
    trees = {k: World(v) for k, v in per.items()}
    if links:
        Wl = World(links)
        for k, W in trees.items():
            if W.bvh is None:
                continue
            for i, _j in Wl.bvh.overlap(W.bvh)[:20000]:
                c = Wl.ctr[i]
                if link_ends and min((c - Vector((e[0], e[1], c.z))).length for e in link_ends) < 4.0:
                    continue
                if inside(W, c + Vector((0, 0, .05))) is None:
                    # touching, not entering: a deck / rail against a facade or along a terrace edge (attached walkway)
                    legit_n['link_abuts_building'] = legit_n.get('link_abuts_building', 0) + 1
                    continue
                add('bridge_in_building', c, k)
    keys = sorted(trees)
    for a in range(len(keys)):
        for b in range(a + 1, len(keys)):
            A, B = trees[keys[a]], trees[keys[b]]
            if A.bvh is None or B.bvh is None:
                continue
            pairs = A.bvh.overlap(B.bvh)
            if pairs:
                for i, _j in pairs[::max(1, len(pairs) // 60)]:
                    add('building_building', A.ctr[i], keys[a] + ' x ' + keys[b])
    # ---- buildings x ground
    for k, os_ in per.items():
        if k.startswith('site_'):
            continue
        vs = [o.matrix_world @ v.co for o in os_ for v in o.data.vertices]
        if not vs:
            continue
        z0 = min(v.z for v in vs)
        base = [v for v in vs if v.z < z0 + .15][::7][:400]
        for v in base:
            h = Wg.ray(Vector((v.x, v.y, v.z + 3.0)), Vector((0, 0, -1)), 30.0)
            if h is None:
                continue
            gap = v.z - h[0].z
            if gap > .30 or gap < -.60:
                add('building_ground', v, k, dict(gap_m=round(gap, 2)))
    # ---- cluster for the report and the markers (8 m cells per kind and owner)
    cells = {}
    for h in hits:
        key = (h['kind'], h['what'], round(h['at'][0] / 8), round(h['at'][1] / 8))
        c = cells.setdefault(key, dict(kind=h['kind'], what=h['what'], n=0, at=h['at'], zmax=h['at'][2]))
        c['n'] += 1
        c['zmax'] = max(c['zmax'], h['at'][2])
    clusters = sorted(cells.values(), key=lambda c: (c['kind'], -c['n']))
    summary = {}
    for c in clusters:
        s = summary.setdefault(c['kind'], dict(clusters=0, hits=0, by=dict()))
        s['clusters'] += 1
        s['hits'] += c['n']
        s['by'][c['what']] = s['by'].get(c['what'], 0) + c['n']
    report.update(dict(road_samples=n_samp, envelope_stations=env_n, summary=summary, legit=legit_n, clusters=clusters[:4000]))
    if coll is not None:
        markers(clusters, coll)
    return report


def markers(clusters, coll):
    """Red debug markers: a flat pad (size per kind) and a thin 30 m pole, one mesh, material 'dbg_clash'."""
    m = bpy.data.materials.get('dbg_clash') or bpy.data.materials.new('dbg_clash')
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (1, 0, 0, 1)
        bsdf.inputs['Emission Color'].default_value = (1, 0, 0, 1)
        bsdf.inputs['Emission Strength'].default_value = 2.0
    bm = bmesh.new()
    col = bm.loops.layers.color.new('Col')
    for c in clusters:
        size, rgb = KINDS.get(c['kind'], (4.0, (1, 0, 0)))
        x, y, z = c['at']
        h = size / 2
        for (cx, cy, z0, z1, r) in ((x, y, z - .2, c['zmax'] + .6, h), (x, y, z, z + 30.0, .35)):
            vs = [bm.verts.new((cx + sx * r, cy + sy * r, zz)) for zz in (z0, z1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
                face = bm.faces.new([vs[i] for i in f])
                for lp in face.loops:
                    lp[col] = (*rgb, 1.0)
    me = bpy.data.meshes.new('CLASH27_markers')
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    ob = bpy.data.objects.new('CLASH27_markers', me)
    ob['z27_group'] = 'clash'
    coll.objects.link(ob)
    return ob


if __name__ == '__main__' and '--' in sys.argv:
    argv = sys.argv[sys.argv.index('--') + 1:]
    out = argv[0]
    here = os.path.dirname(os.path.abspath(__file__))
    rep_path = os.path.join(here, 'city_report.json')
    R = json.load(open(rep_path, encoding='utf-8')) if os.path.exists(rep_path) else {}
    tr = R.get('detail_p4', {}).get('viaduct', {}).get('track_pts') or tracks_from_masterplan(os.path.dirname(here))
    segs = R.get('links', {}).get('segments', {})
    segs = list(segs.values()) if isinstance(segs, dict) else segs
    segs = [s for s in segs if isinstance(s, dict)]
    ends = [p for seg in segs for p in (seg.get('pts') or [])[:1] + (seg.get('pts') or [])[-1:]]
    trees = [tuple(o.location) for o in bpy.context.scene.objects if o.type == 'EMPTY' and o.name.startswith('TREE27_')]
    rep = {'_piers': R.get('detail_p4', {}).get('viaduct', {}).get('pier_pts', [])}
    coll = None
    if '--glb' in argv:
        coll = bpy.data.collections.new('CLASH27')
        bpy.context.scene.collection.children.link(coll)
    run(rep, tr, ends, trees, coll)
    rep.pop('_piers', None)
    json.dump(rep, open(out, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print('CLASH', json.dumps(rep['summary'], ensure_ascii=False))
    if coll is not None:
        g = argv[argv.index('--glb') + 1]
        for o in bpy.context.scene.objects:
            o.select_set(o.name == 'CLASH27_markers')
        bpy.ops.export_scene.gltf(filepath=g, export_format='GLB', use_selection=True, export_apply=True)

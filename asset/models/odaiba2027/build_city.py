"""Odaiba 2027 whole-city scene: odaiba-masterplan phase03d + the four finished 2027 sites + Fuji TV over the 2127
civic frame, cut, retextured, split into the spec's three GLBs.

Blender -b asset/models/odaiba-masterplan/odaiba_masterplan_v01_phase03d.blend --factory-startup --python-exit-code 1 \
    -P asset/models/odaiba2027/build_city.py

Writes odaiba2027.blend, odaiba2027_{fuji,core,mid}.glb and city_report.json next to this file. Steps:
 1. masterplan objects to world vertices; named buildings recognised by their PLACEMENT parent (checked against
    src/odaiba-layout.json); trees / streetlights / tree groups / public lights become TREE27_ / LAMP27_ Empties.
 2. the sites' masterplan cuts (each site's CUTS / Teleport's cut_world) and the Fuji footprint cut; the masterplan
    Fuji goes. The Daiba Hilton chapel is trimmed only where it truly enters the guideway (seam check 3).
 3. masterplan colours become vertex tints on the shared z27_ materials (glass -> z27_glazing_WIN, block walls ->
    z27_block_WIN, so windows glow at night); road markings lifted to 6 cm; ground layers separated.
 4. land lots: what stands in each ring goes into LOT27_<lot> (the ground stays in Z27_, so hiding a lot never opens a
    hole); blocks over 30 m are replaced by low shops; empty lots get today's things on free ground (city_props).
 5. the four sites appended from their .blend (checked against their .glb), the Arena ground east of X 700.
 6. Fuji TV (fuji27.py), then the zone split (A: X -650..700, Y -600..550) and one object per zone and group.
"""
import json
import math
import os
import struct
import sys
import tempfile
import time

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'odaiba2027-kit'))
import city_lib as C  # noqa: E402
import city_ground as CG  # noqa: E402
import city_facade as CF  # noqa: E402
import city_roofs as CR
import city_links as CL  # noqa: E402
import city_landmarks as LM  # noqa: E402
import city_windows as CW  # noqa: E402
import city_streets as CS  # noqa: E402
import city_mats as CM  # noqa: E402
import city_surface as CSF  # noqa: E402
import city_trees as CT  # noqa: E402
import city_env as CE  # noqa: E402
import city_life as CLF  # noqa: E402
import city_backdrop as CB  # noqa: E402
import city_detail as CD  # noqa: E402
import city_clash as CX  # noqa: E402
import city_resolve as CRS  # noqa: E402
import city_fujiedge as CFE  # noqa: E402
import city_hotels as CH  # noqa: E402
import city_props as CP  # noqa: E402
import city_lots as LOTS  # noqa: E402
import city_roadnet as RN  # noqa: E402
import city_plaza7 as P7PLAZA  # noqa: E402
import city_lot7 as P7LOT  # noqa: E402
import fuji27 as F  # noqa: E402
import z27_geom as G  # noqa: E402
import z27_kit as K  # noqa: E402
import z27_site as ZS  # noqa: E402

T0 = time.time()
REPORT = {'source': {}, 'steps': {}}


def log(*a):
    print(f'CITY {time.time() - T0:7.1f}s', *a, flush=True)


assert os.path.basename(bpy.data.filepath) == os.path.basename(C.MASTER), 'open the masterplan .blend first'
REPORT['source']['masterplan'] = os.path.relpath(C.MASTER, C.REPO)
scn = bpy.context.scene
LAYOUT = {b['id']: b for b in json.load(open(os.path.join(C.REPO, 'src', 'odaiba-layout.json'), encoding='utf-8'))['buildings']}


# ------------------------------------------------------------------------------------------------ helpers

def islands_of(bm):
    seen, res = set(), []
    for f in bm.faces:
        if f.index in seen:
            continue
        stack, isl = [f], []
        seen.add(f.index)
        while stack:
            g = stack.pop()
            isl.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen:
                        seen.add(h.index)
                        stack.append(h)
        res.append(isl)
    return res


def bbox(o):
    vs = [v.co for v in o.data.vertices] if o.type == 'MESH' else [o.location]
    return [min(v.x for v in vs), max(v.x for v in vs), min(v.y for v in vs), max(v.y for v in vs), min(v.z for v in vs), max(v.z for v in vs)]


def tris_of(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def join(obs, name):
    obs = [o for o in obs if o is not None and o.type == 'MESH' and len(o.data.polygons)]
    if not obs:
        return None
    if len(obs) > 1:
        with bpy.context.temp_override(active_object=obs[0], object=obs[0], selected_objects=obs, selected_editable_objects=obs):
            bpy.ops.object.join()
    o = obs[0]
    o.name = name
    o.data.name = name
    return o


def delete_faces(o, pred):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    kill = [f for f in bm.faces if pred(f)]
    n = len(kill)
    if kill:
        bmesh.ops.delete(bm, geom=kill, context='FACES')
        bm.to_mesh(o.data)
    bm.free()
    return n


def split_faces(o, pred, name):
    """Moves the faces where pred(face) into a new object (same materials); returns it or None."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    sel = [f for f in bm.faces if pred(f)]
    if not sel:
        bm.free()
        return None
    me2 = o.data.copy()
    bm2 = bm.copy()
    sel_idx = {f.index for f in sel}
    bmesh.ops.delete(bm2, geom=[f for f in bm2.faces if f.index not in sel_idx], context='FACES')
    bm2.to_mesh(me2)
    bm2.free()
    bmesh.ops.delete(bm, geom=sel, context='FACES')
    bm.to_mesh(o.data)
    bm.free()
    o2 = bpy.data.objects.new(name, me2)
    for c in o.users_collection:
        c.objects.link(o2)
    for k in o.keys():
        o2[k] = o[k]
    return o2


def bisect(o, co, no):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
    bm.to_mesh(o.data)
    bm.free()


def circle_poly(x, y, r, n=72):
    return [(x + r * math.cos(2 * math.pi * k / n), y + r * math.sin(2 * math.pi * k / n)) for k in range(n)]


def cut_mesh(o, cuts, pad_islands=0.0):
    """z27_render.cut_mesh for meshes already in world coordinates (bisect at the polygon edges, delete faces inside;
    'islands' objects lose whole islands centred inside, polygon grown by pad_islands)."""
    cuts = [c for c in cuts if c.get('objects') is None or o.name in c['objects'] or o.name in c.get('islands', [])]
    if not cuts:
        return 0
    b = bbox(o)
    cuts = [c for c in cuts if min(p[0] for p in c['poly']) < b[1] and max(p[0] for p in c['poly']) > b[0] and
            min(p[1] for p in c['poly']) < b[3] and max(p[1] for p in c['poly']) > b[2]]
    if not cuts:
        return 0
    bm = bmesh.new()
    bm.from_mesh(o.data)
    kill = set()
    for cut in cuts:
        if o.name in cut.get('islands', []):
            pad = cut.get('pad', pad_islands)
            for isl in islands_of(bm):
                pts = [v.co for g in isl for v in g.verts]
                c = (sum(p.x for p in pts) / len(pts), sum(p.y for p in pts) / len(pts), sum(p.z for p in pts) / len(pts))
                z = cut.get('z')
                inside = ZS.point_in_poly(c, cut['poly']) or (pad and min(
                    math.hypot(c[0] - p[0], c[1] - p[1]) for p in cut['poly']) < pad)
                if inside and (z is None or z[0] <= c[2] <= z[1]):
                    kill.update(isl)
            continue
        poly = cut['poly']
        # road pass 3 (2026-12-12): bisect only the faces near the cut polygon. The planes are infinite: over the whole
        # mesh they sliced every road strip they crossed, far from any site, into triangles and pentagons (846 road faces
        # the street recorder could not read: no lane marks, no corridor fill, walk stone left over them). A face whose
        # box misses the polygon's box cannot lie inside it, so the cut is the same.
        px0, px1 = min(p[0] for p in poly) - .5, max(p[0] for p in poly) + .5
        py0, py1 = min(p[1] for p in poly) - .5, max(p[1] for p in poly) + .5
        for i in range(len(poly)):
            a, bb = poly[i], poly[(i + 1) % len(poly)]
            no = Vector((bb[1] - a[1], -(bb[0] - a[0]), 0)).normalized()
            near = [f for f in bm.faces if min(v.co.x for v in f.verts) < px1 and max(v.co.x for v in f.verts) > px0
                    and min(v.co.y for v in f.verts) < py1 and max(v.co.y for v in f.verts) > py0]
            if not near:
                continue
            geom = list({v for f in near for v in f.verts}) + list({e for f in near for e in f.edges}) + near
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector((a[0], a[1], 0)), plane_no=no)
        bm.faces.ensure_lookup_table()
    for f in bm.faces:
        c = f.calc_center_median()
        if any(o.name not in cut.get('islands', []) and ZS.face_cut(cut, o.name, c) for cut in cuts):
            kill.add(f)
    n = len(kill)
    if kill:
        bmesh.ops.delete(bm, geom=list(kill), context='FACES')
    bm.to_mesh(o.data)
    bm.free()
    return n


def glb_stats(path):
    data = open(path, 'rb').read()
    jlen = struct.unpack_from('<I', data, 12)[0]
    gl = json.loads(data[20:20 + jlen])
    acc = gl['accessors']
    out = {}
    for n in gl['nodes']:
        if 'mesh' not in n:
            continue
        lo, hi, tris = [1e9] * 3, [-1e9] * 3, 0
        for p in gl['meshes'][n['mesh']]['primitives']:
            a = acc[p['attributes']['POSITION']]
            lo = [min(x, y) for x, y in zip(lo, a['min'])]
            hi = [max(x, y) for x, y in zip(hi, a['max'])]
            tris += acc[p['indices']]['count'] // 3 if 'indices' in p else a['count'] // 3
        # glTF Y-up -> Blender: (x, y, z) -> (x, -z, y)
        out[n['name']] = dict(tris=tris, bbox=[lo[0], hi[0], -hi[2], -lo[2], lo[1], hi[1]])
    return out, gl


# ------------------------------------------------------------------------------------------------ 1. masterplan

meshes = [o for o in bpy.data.objects if o.type == 'MESH']
info = {}
for o in meshes:
    p, bid = o, None
    while p is not None and bid is None:
        bid = C.PLACEMENT.get(p.name)
        p = p.parent
    info[o.name] = (o.matrix_world.copy(), bid, o.users_collection[0].name)
for o in meshes:
    if o.data.users > 1:
        o.data = o.data.copy()
for o in meshes:
    mw, bid, coll = info[o.name]
    o.parent = None
    o.data.transform(mw)
    o.matrix_world = Matrix.Identity(4)
    if bid is None and coll == 'BUILDING_REFERENCES':
        b = bbox(o)
        cx, cy = (b[0] + b[1]) / 2, (b[2] + b[3]) / 2
        for k, lid in C.LAYOUT_ID.items():
            (x0, y0, _), (x1, y1, _) = LAYOUT[lid]['boundsBlender']
            if x0 - 3 <= cx <= x1 + 3 and y0 - 3 <= cy <= y1 + 3:
                bid = k
                break
    group = bid or next((g for g, names in C.GROUPS.items() if o.name in names), None)
    if group is None and o.name.startswith('CTX_'):
        group = 'blocks'
    o['z27_group'] = group or 'misc'
for o in [o for o in bpy.data.objects if o.type != 'MESH']:
    bpy.data.objects.remove(o, do_unlink=True)
REPORT['steps']['misc_objects'] = [(o.name, tris_of(o), [round(v) for v in bbox(o)]) for o in bpy.data.objects if o['z27_group'] == 'misc']
log('ungrouped masterplan objects', REPORT['steps']['misc_objects'])

# named buildings against src/odaiba-layout.json
named = {}
for o in bpy.data.objects:
    g = o['z27_group']
    if g in C.LAYOUT_ID:
        b = bbox(o)
        e = named.setdefault(g, [1e9, -1e9, 1e9, -1e9, 1e9, -1e9])
        named[g] = [min(e[0], b[0]), max(e[1], b[1]), min(e[2], b[2]), max(e[3], b[3]), min(e[4], b[4]), max(e[5], b[5])]
REPORT['named_buildings'] = {}
for g, b in sorted(named.items()):
    lo, hi = LAYOUT[C.LAYOUT_ID[g]]['boundsBlender']
    dev = max(abs(b[0] - lo[0]), abs(b[1] - hi[0]), abs(b[2] - lo[1]), abs(b[3] - hi[1]), abs(b[5] - hi[2]))
    REPORT['named_buildings'][g] = dict(layout_id=C.LAYOUT_ID[g], position=LAYOUT[C.LAYOUT_ID[g]]['positionBlender'],
                                        bbox=[round(v, 2) for v in b], layout_bbox=[round(v, 2) for v in lo + hi], max_dev_m=round(dev, 3))
    log('named', g, 'max deviation from odaiba-layout.json bounds', round(dev, 3), 'm')
# round 7 (city_landmarks.py): AQUA CiTY, DECKS and the Hilton stand half a turn wrong in the layout (photos + OSM);
# turned in place about their footprint centre before anything is built on them
REPORT['landmarks'] = {}
REPORT['landmarks']['orientation'], LM_PIVOT = LM.orient(list(bpy.data.objects), LAYOUT, C.LAYOUT_ID)
log('landmarks turned 180 deg', REPORT['landmarks']['orientation'])
# round 8: the base map's PUBLIC_LINK_BRIDGES are bare quads (no thickness, rails or landing) at z 7. The two at Fuji
# TV were drawn for the base map's Fuji; with Fuji at 1.35 x in the civic frame they stick out of its north face 49 m
# toward AQUA CiTY and end in the air 40 m short of it (white strip between Fuji and the mall), and out of its south
# face into DiverCity. No current route uses them (Daiba station -> AQUA -> DECKS -> park: city_links), so they go.
REPORT['landmarks']['basemap_link_bridges_removed'] = LM.drop_pieces(bpy.data.objects.get('PUBLIC_LINK_BRIDGES'), LM.DANGLING_LINKS)
log('base-map link bridges removed', REPORT['landmarks']['basemap_link_bridges_removed'])

# instances -> Empties
EMPTIES = []   # dict(name, loc, rot, scale, proxy)
MP = os.path.join(C.MODELS, 'odaiba-masterplan')
for fn, prefix, kinds in (('tree_instances.json', 'TREE27_', {}), ('streetlight_instances.json', 'LAMP27_',
                                                                  {'road_pole': 'road', 'pedestrian_bollard': 'bollard'})):
    for ins in json.load(open(os.path.join(MP, fn), encoding='utf-8'))['instances']:
        kind = kinds.get(ins['type'], ins['type'])
        EMPTIES.append(dict(name=prefix + kind, loc=tuple(ins['position']), rot=math.radians(ins.get('rotationZDeg', 0.0)),
                            scale=ins.get('scale', 1.0), proxy='tree' if prefix == 'TREE27_' else ('lamp' if kind == 'road' else 'bollard'),
                            src='masterplan'))
for name, prefix, kind, mat_key in (('LANDSCAPE_TREE_GROUPS', 'TREE27_', 'grove', 'landscape'), ('PUBLIC_LIGHTING', 'LAMP27_', 'pedestrian', None)):
    o = bpy.data.objects[name]
    bm = bmesh.new()
    bm.from_mesh(o.data)
    pts = []
    for isl in islands_of(bm):
        if mat_key and not any(o.data.materials[f.material_index].name == mat_key for f in isl):
            continue
        vs = [v.co for f in isl for v in f.verts]
        c = Vector((sum(v.x for v in vs) / len(vs), sum(v.y for v in vs) / len(vs), min(v.z for v in vs)))
        ext = max(max(v.x for v in vs) - min(v.x for v in vs), max(v.y for v in vs) - min(v.y for v in vs))
        if any((c.xy - p[0].xy).length < 1.0 for p in pts):
            continue
        pts.append((c, ext))
    bm.free()
    for c, ext in pts:
        EMPTIES.append(dict(name=prefix + kind, loc=tuple(c), rot=0.0, scale=round(max(1.0, ext / 5.0), 2) if prefix == 'TREE27_' else 1.0,
                            proxy='tree' if prefix == 'TREE27_' else 'bollard', src='masterplan ' + name))
REPORT['steps']['instances'] = {k: sum(1 for e in EMPTIES if e['name'].startswith(k)) for k in ('TREE27_', 'LAMP27_')}
dropped = []
for name in C.INSTANCE_MESHES + ('WATER_MAIN',):
    dropped.append((name, tris_of(bpy.data.objects[name])))
    bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)
for o in [o for o in bpy.data.objects if o['z27_group'] == 'fuji']:
    dropped.append((o.name, tris_of(o)))
    bpy.data.objects.remove(o, do_unlink=True)
REPORT['steps']['dropped_masterplan_meshes'] = dropped
log('masterplan meshes', len(bpy.data.objects), 'empties from instances', len(EMPTIES))

# ------------------------------------------------------------------------------------------------ 2. cuts

SITE_CFG = {}
CUTS = []
for s in C.SITES:
    folder = os.path.join(C.MODELS, s['folder'])
    if s['cfg']:
        S = ZS.load(os.path.join(folder, s['cfg']))
        SITE_CFG[s['key']] = S
        for c in S.CUTS:
            if c['name'] == 'hilton_chapel_trim':
                continue          # replaced by the measured chapel trim below
            CUTS.append(dict(c, site=s['key']))
    else:
        ov = json.load(open(os.path.join(folder, 'masterplan_overlap.json'), encoding='utf-8'))
        CUTS.append(dict(name='teleport_site', poly=[tuple(p) for p in ov['cut_world'][0]], z=None, objects=None,
                         islands=['CTX_north_east_unknown'], pad=3.0, site='teleport'))

# seam 3 (Daiba): the masterplan chapel enters the north girder (crown z 13.1 .. 13.85 over girder bottom 12.60, glass from
# v 3.6) and meets the station's concourse, piers and girders (triangle intersections). Trim only the chapel parts above its
# ground floor (z > 5.75) that lie in the guideway corridor: u -45 .. 34 (the girder end at u -34 has its pier and cap
# beyond), v up to the north girder edge + 1.2 m (the concourse fascia stands at v 7.1).
D = SITE_CFG['daiba']
CHAPEL_UPPER = ['Curved_Glass_Chapel | Light railing and window frames', 'Curved_Glass_Chapel | Limited glass pavilion glazing',
                'Curved_Glass_Chapel | Pale balcony slab and crown', 'Curved_Glass_Chapel | Gray roof metal']
V_TRIM = D.V_N + 1.8 + 1.2
CHAPEL_CUT = dict(name='daiba_chapel_trim', poly=D._rect(-45.0, 34.0, -8.0, V_TRIM), z=(5.75, 30.0), objects=CHAPEL_UPPER, islands=[],
                  site='daiba')
CUTS.append(CHAPEL_CUT)

# Fuji TV footprint (plinth + 1 m): the old base-map ground features and anything standing there go, terrain stays
# round 11: turned with the building (fuji27.TURN_DEG about the HAL223 window); FX0..FY1 are its plan bounds
# round 12 (rex 2026-12-08): TURN_DEG 0, so this is the unturned civic rectangle again (X -69.75 .. 140.85, Y -148.9 ..
# -5.8) and it cuts into the DiverCity parking wing (south and east edges): fuji_caps() closes those cuts
FUJI_POLY = F.footprint()
FX0, FX1 = min(p[0] for p in FUJI_POLY), max(p[0] for p in FUJI_POLY)
FY0, FY1 = min(p[1] for p in FUJI_POLY), max(p[1] for p in FUJI_POLY)
FUJI_KEEP = ('TERRAIN_LOW_DENSITY', 'LAND_MAIN', 'YURIKAMOME_GUIDEWAY', 'YURIKAMOME_PIERS', 'YURIKAMOME_PHASE03C_REFINEMENT', 'STATIONS',
             'PUBLIC_LINK_BRIDGES')
CUTS.append(dict(name='fuji27_footprint', poly=FUJI_POLY, z=None, objects=[o.name for o in bpy.data.objects if o.name not in FUJI_KEEP],
                 islands=[], site='fuji'))

# chapel before the trim, kept for the seam-3 before / after images
chapel_before = {}
for nm in CHAPEL_UPPER + ['Curved_Glass_Chapel | Warm ivory facade']:
    o = bpy.data.objects[nm]
    chapel_before[nm] = o.data.copy()
    chapel_before[nm].name = 'SEAM3_BEFORE ' + nm
    chapel_before[nm].use_fake_user = True

cut_log = {}
for o in list(bpy.data.objects):
    n = cut_mesh(o, CUTS)
    if n:
        cut_log[o.name] = n
REPORT['steps']['cut_faces'] = cut_log
log('cut faces', sum(cut_log.values()), 'in', len(cut_log), 'objects')


def drop_floating_planting(gap_max=1.0):
    """Round 12 (owner screenshot 07_27_21): the masterplan's DiverCity 'Roof_Garden_Area' beds stand at z 31.9 .. 32.6
    over open ground (nothing under them for 31.9 m, in the masterplan .blend itself, outside the Fuji cut). Any planting
    island (vegetation / planter materials) higher than 1 m whose first non-planting surface below is more than gap_max
    away is removed; beds nested in planters or on roofs keep their support and stay."""
    keys = ('vegetation', 'planter', 'hedge', 'lawn', 'grass')
    is_veg = lambda m: m is not None and any(k in m.name.lower() for k in keys)  # noqa: E731
    veg_ob = lambda o: any(is_veg(s.material) for s in o.material_slots)  # noqa: E731
    # support = every face that is not planting, in world space (the planting itself is see-through for the test)
    verts, polys = [], []
    for o in scn.objects:
        if o.type != 'MESH':
            continue
        mw = o.matrix_world
        slots = [s.material for s in o.material_slots]
        base = len(verts)
        verts.extend(mw @ v.co for v in o.data.vertices)
        for p in o.data.polygons:
            if p.material_index < len(slots) and is_veg(slots[p.material_index]):
                continue
            polys.append([base + i for i in p.vertices])
    tree = BVHTree.FromPolygons(verts, polys)
    dropped = []
    for o in [o for o in scn.objects if o.type == 'MESH' and veg_ob(o)]:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(o.matrix_world)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.01)        # masterplan beds are loose quads: weld first
        want = {i for i, s in enumerate(o.material_slots) if is_veg(s.material)}
        kill = []
        for isl in islands_of(bm):
            if not all(f.material_index in want for f in isl):
                continue
            vs = [v.co for f in isl for v in f.verts]
            zmin = min(v.z for v in vs)
            if zmin < 1.0:
                continue
            # beds only (>= 1 m both ways, <= 1.2 m tall): narrow troughs hang on brackets on the masterplan's
            # parking facades (Parking_Facade_Screens_Planted) and stay
            def width(t):
                pr = [v.x * math.cos(t) + v.y * math.sin(t) for v in vs]
                return max(pr) - min(pr)
            if min(width(math.radians(a)) for a in range(0, 180, 5)) < 1.0 or max(v.z for v in vs) - zmin > 1.2:
                continue
            cx, cy = sum(v.x for v in vs) / len(vs), sum(v.y for v in vs) / len(vs)
            ok_any = False
            for px, py in ((cx, cy), *((v.x * .8 + cx * .2, v.y * .8 + cy * .2) for v in vs[:4])):
                loc = tree.ray_cast(Vector((px, py, zmin + .05)), Vector((0, 0, -1)), gap_max + .05)[0]
                if loc is not None:
                    ok_any = True
                    break
            if not ok_any:
                # balcony / facade planters hang on a wall or rail: anything within 1.5 m beside the island's box holds it
                xs_, ys_ = [v.x for v in vs], [v.y for v in vs]
                zm = (zmin + max(v.z for v in vs)) / 2
                for d, o_ in ((Vector((1, 0, 0)), (max(xs_), cy)), (Vector((-1, 0, 0)), (min(xs_), cy)),
                              (Vector((0, 1, 0)), (cx, max(ys_))), (Vector((0, -1, 0)), (cx, min(ys_)))):
                    for zz in (zmin + .01, zm):
                        if tree.ray_cast(Vector((o_[0] - d.x * .05, o_[1] - d.y * .05, zz)), d, 1.5)[0] is not None:
                            ok_any = True
                            break
                    if ok_any:
                        break
            if not ok_any:
                kill.extend(isl)
                dropped.append(dict(ob=o.name, xy=(round(cx, 1), round(cy, 1)), z=round(zmin, 2), faces=len(isl)))
        if kill:
            bmesh.ops.delete(bm, geom=list(set(kill)), context='FACES')
            bm.transform(o.matrix_world.inverted())
            bm.to_mesh(o.data)
        bm.free()
    for o in [o for o in scn.objects if o.type == 'MESH' and not o.data.vertices]:
        dropped.append(dict(ob=o.name, emptied_and_removed=True, faces=0))
        bpy.data.objects.remove(o, do_unlink=True)
    return dropped


_fp = drop_floating_planting()
REPORT['steps']['floating_planting_dropped'] = dict(islands=len(_fp), faces=sum(d['faces'] for d in _fp), where=_fp[:80])
log('floating planting dropped', len(_fp), 'islands')
if os.environ.get('R12_PLANT_DEBUG'):
    from collections import Counter
    log('by object', Counter(d['ob'] for d in _fp).most_common(20))
    for d in _fp[:15]:
        log('  ', d)
    raise SystemExit(0)


CAP_BIN = 1.0


def fuji_caps():
    """The 1.35x Fuji footprint cuts into the DiverCity parking wing: close the cut with a wall on each footprint edge."""
    # round 11: the footprint is turned, so the cut edges are found on its four edge lines (S, E, N, W in order) by
    # distance and kept as a span along each edge; each cap faces out of the footprint, as before
    # round 12 (rex 2026-12-08, unturned again): R10's cap was one wall per edge from 0 to the highest cut edge over the
    # whole span, so it stood as a bare concrete wall above the lower parts of the wing. Now the cut section's height is
    # taken per CAP_BIN metres along the edge (highest open edge over that bin) and the cap follows it step by step; bins
    # with no open edge get no wall. The city GLB materials are double-sided, so the cap reads from both sides.
    bins = {}
    open_edges = {}
    edges = list(zip(('S', 'E', 'N', 'W'), FUJI_POLY, FUJI_POLY[1:] + FUJI_POLY[:1]))
    for o in bpy.data.objects:
        if o['z27_group'] != 'divercity' or o.name not in cut_log:
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        for e in bm.edges:
            if not e.is_boundary:
                continue
            a, b_ = e.verts[0].co, e.verts[1].co
            for key, p, q in edges:
                d = Vector((q[0] - p[0], q[1] - p[1], 0))
                L = d.length
                d /= L
                off = lambda v: abs((v.x - p[0]) * d.y - (v.y - p[1]) * d.x)
                if off(a) < .02 and off(b_) < .02:
                    ta, tb = (a.x - p[0]) * d.x + (a.y - p[1]) * d.y, (b_.x - p[0]) * d.x + (b_.y - p[1]) * d.y
                    open_edges[key] = open_edges.get(key, 0) + 1
                    zt = max(a.z, b_.z)
                    for k in range(int(math.floor(min(ta, tb) / CAP_BIN)), int(math.floor(max(ta, tb) / CAP_BIN)) + 1):
                        bk = bins.setdefault(key, {})
                        bk[k] = max(bk.get(k, 0.0), zt)
        bm.free()
    if not bins:
        return {}
    vs, fs, rep = [], [], {}
    for key, p, q_ in edges:
        if key not in bins:
            continue
        d = Vector((q_[0] - p[0], q_[1] - p[1], 0)).normalized()
        runs, cur = [], None
        for k in sorted(bins[key]):
            z = round(bins[key][k], 2)
            if cur and k == cur[1] and abs(z - cur[2]) < .05:
                cur[1] = k + 1
            else:
                if cur:
                    runs.append(cur)
                cur = [k, k + 1, z]
        runs.append(cur)
        for k0, k1, z in runs:
            A, B = (p[0] + d.x * k0 * CAP_BIN, p[1] + d.y * k0 * CAP_BIN), (p[0] + d.x * k1 * CAP_BIN, p[1] + d.y * k1 * CAP_BIN)
            fs.append(tuple(range(len(vs), len(vs) + 4)))
            vs.extend([(*A, 0.0), (*B, 0.0), (*B, z), (*A, z)])
        rep[key] = dict(span_m=(round(min(bins[key]) * CAP_BIN, 1), round((max(bins[key]) + 1) * CAP_BIN, 1)),
                        open_boundary_edges=open_edges[key], wall_runs=len(runs), max_z=max(r[2] for r in runs),
                        area_m2=round(sum((r[1] - r[0]) * CAP_BIN * r[2] for r in runs), 1))
    me = bpy.data.meshes.new('DIVERCITY_fuji_cut_cap')
    me.from_pydata(vs, [], fs)
    me.materials.append(bpy.data.materials['Parking_Concrete'])
    ob = bpy.data.objects.new('DIVERCITY_fuji_cut_cap', me)
    scn.collection.objects.link(ob)
    ob['z27_group'] = 'divercity'
    return rep


REPORT['steps']['divercity_cut_caps'] = fuji_caps()
REPORT['steps']['divercity_cut_faces'] = {k: v for k, v in cut_log.items()
                                          if bpy.data.objects.get(k) is not None and bpy.data.objects[k].get('z27_group') == 'divercity'}
log('divercity caps', REPORT['steps']['divercity_cut_caps'], 'cut faces', sum(REPORT['steps']['divercity_cut_faces'].values()))


def _hull_dist(h, x, y):
    """Plan distance from (x, y) to a convex hull (0 inside)."""
    if len(h) >= 3 and ZS.point_in_poly((x, y), h):
        return 0.0
    best = 1e9
    for (ax, ay), (bx, by) in zip(h, h[1:] + h[:1]):
        L2 = (bx - ax) ** 2 + (by - ay) ** 2 or 1e-9
        t = max(0.0, min(1.0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L2))
        best = min(best, math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)))
    return best


def _hulls_overlap(h1, h2, tol=.05):
    """Separating-axis test for two convex hulls (touching within tol counts)."""
    for h in (h1, h2):
        for (ax, ay), (bx, by) in zip(h, h[1:] + h[:1]):
            nx_, ny_ = by - ay, -(bx - ax)
            L = math.hypot(nx_, ny_) or 1e-9
            nx_, ny_ = nx_ / L, ny_ / L
            p1 = [px * nx_ + py * ny_ for px, py in h1]
            p2 = [px * nx_ + py * ny_ for px, py in h2]
            if max(p1) < min(p2) - tol or max(p2) < min(p1) - tol:
                return False
    return True


def clear_lot_buffer(lot):
    """Round 12 (rex 2026-12-08): masterplan background buildings (the CTX_ context blocks) whose footprint meets the lot
    ring + LAND_BUFFER go whole. A building = the islands whose plan hulls overlap (across objects); the test is the
    footprint (hull) against the circle, not the centre. Pieces of other ungrouped objects standing on a removed
    footprint above 2 m (roof clutter) go with it. The ground (terrain, pads, roads, sidewalks) stays."""
    x, y, d = C.LOTS[lot]
    r = d / 2 + C.LAND_BUFFER
    isl = []                                        # (object, faces, hull, zmin, zmax, centre)
    for o in bpy.data.objects:
        if o.type != 'MESH' or o['z27_group'] not in ('blocks', 'misc', 'furniture'):
            continue
        b = bbox(o)
        if b[1] < x - r - 250 or b[0] > x + r + 250 or b[3] < y - r - 250 or b[2] > y + r + 250:
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        for faces in islands_of(bm):
            vs = [v.co for f in faces for v in f.verts]
            h = C.convex_hull([(v.x, v.y) for v in vs])
            if len(h) < 3 or _hull_dist(h, x, y) > r + 250:
                continue
            isl.append(dict(ob=o.name, faces={f.index for f in faces}, hull=h, zmin=min(v.z for v in vs), zmax=max(v.z for v in vs),
                            c=(sum(v.x for v in vs) / len(vs), sum(v.y for v in vs) / len(vs)), block=o['z27_group'] == 'blocks'))
        bm.free()
    blocks = [i for i in isl if i['block']]
    parent = list(range(len(blocks)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    for i in range(len(blocks)):
        for j in range(i + 1, len(blocks)):
            if _hulls_overlap(blocks[i]['hull'], blocks[j]['hull']):
                parent[find(i)] = find(j)
    groups = {}
    for i, it in enumerate(blocks):
        groups.setdefault(find(i), []).append(it)
    gone, kept_near = [], []
    for members in groups.values():
        dmin = min(_hull_dist(m['hull'], x, y) for m in members)
        row = dict(objects=sorted({m['ob'] for m in members}), islands=len(members), faces=sum(len(m['faces']) for m in members),
                   centre=[round(sum(m['c'][0] for m in members) / len(members), 1), round(sum(m['c'][1] for m in members) / len(members), 1)],
                   footprint_to_centre_m=round(dmin, 1), centre_to_centre_m=round(math.hypot(members[0]['c'][0] - x, members[0]['c'][1] - y), 1),
                   height_m=round(max(m['zmax'] for m in members), 1))
        if dmin < r:
            gone.append((row, members))
        elif dmin < r + 40:
            kept_near.append(row)
    kill = {}
    for _row, members in gone:
        for m in members:
            kill.setdefault(m['ob'], set()).update(m['faces'])
    clutter = 0
    for it in isl:
        if it['block'] or it['zmin'] < 2.0:
            continue
        if any(_hulls_overlap(it['hull'], m['hull']) for _row, members in gone for m in members):
            kill.setdefault(it['ob'], set()).update(it['faces'])
            clutter += 1
    for nm, idx in kill.items():
        delete_faces(bpy.data.objects[nm], lambda f, d=idx: f.index in d)
    return dict(lot=lot, ring_r=d / 2, buffer=C.LAND_BUFFER, test_r=r, rule='footprint (plan hull) meets the circle; whole buildings',
                removed=[r_ for r_, _m in gone], removed_n=len(gone), roof_clutter_islands=clutter,
                kept_within_40m_beyond=kept_near)


REPORT['steps']['q08_buffer_r12'] = clear_lot_buffer('Q08')
log('Q08 buffer: removed', REPORT['steps']['q08_buffer_r12']['removed_n'], 'buildings',
    [(r_['centre'], r_['footprint_to_centre_m'], r_['height_m']) for r_ in REPORT['steps']['q08_buffer_r12']['removed']])


def in_ground_cut(p):
    for c in CUTS:
        if c['name'] in ('daiba_chapel_trim',) or (c.get('z') and c['z'][0] > 2.0):
            continue
        if c.get('objects') == [] and c.get('islands'):
            continue
        if ZS.point_in_poly(p, c['poly']):
            return c['name']
    return None


before = len(EMPTIES)
removed_inst = {}
keep = []
for e in EMPTIES:
    c = in_ground_cut(e['loc'])
    if c:
        removed_inst[c] = removed_inst.get(c, 0) + 1
    else:
        keep.append(e)
EMPTIES = keep
REPORT['steps']['instances_removed_in_cuts'] = removed_inst
log('instances removed in cuts', removed_inst)

# ------------------------------------------------------------------------------------------------ 3. materials

TEX_DIR = tempfile.mkdtemp(prefix='city27_tex_')
M = CM.city_materials(TEX_DIR)
CT.materials(M, TEX_DIR)          # ground pass (2026-12-13): tree / lamp library roles (odaiba2027_trees.glb only)
CLF.materials(M)                  # environment pass 2 (2026-12-14): vehicles / furniture roles (odaiba2027_props.glb)
CE.materials(M)
CD.materials(M, TEX_DIR)          # detail pass 4 (2026-12-13): PBR detail materials, ground normal maps (city_detail.py)
CD.begin(M)
REPORT['detail_p4'] = {}

# one ground surface (terrain clipped to the coast, layers per face above it, kerbs, revetment): city_ground.py
REPORT['steps']['ground'] = {}
# ground pass (2026-12-13): road footprints cut out of the walks / plazas laid over them (city_surface.py)
REPORT['steps']['road_cut'] = CSF.prepare()
log('road cut', REPORT['steps']['road_cut'])
_wall = CG.build(REPORT['steps']['ground'])
# road pass 3: road footprints a paved layer still covers after the ground is conformed (should be none)
REPORT['steps']['road_cut']['covered_after_ground'] = {k: len(v) for k, v in CSF._still_covered(CSF.STATE['faces'] + CSF.STATE['fill']).items()}
_wall['z27_group'] = 'ground'
CE.settle_land(REPORT['steps']['ground'])     # pass 2: the LAND_MAIN coast fringe (white saw teeth) down to the terrain
log('ground', {k: v for k, v in REPORT['steps']['ground'].items() if k != 'layers'})


def lift_markings():
    under = [bpy.data.objects[n] for n in ('ROAD_ACCESS', 'ROAD_MAJOR', 'ROAD_SECONDARY', 'SIDEWALK_NETWORK', 'LAND_MAIN', 'TERRAIN_LOW_DENSITY',
                                           'PHASE03C_PLAZA', 'PHASE03C_SERVICE_AREA', 'BUILDING_PADS', 'PHASE03C_LANDSCAPE')
             if n in bpy.data.objects]
    tree = CP.bvh_of(under)
    out = {}
    for nm in C.MARKINGS:
        o = bpy.data.objects.get(nm)
        if o is None:
            continue
        gaps = []
        for p in o.data.polygons:
            c = Vector(p.center)
            h = tree.ray_cast(c + Vector((0, 0, -.001)), Vector((0, 0, -1)), 2.0)
            gaps.append(c.z - h[0].z if h[0] is not None else 9.0)
        gaps.sort()
        g2 = gaps[max(0, int(len(gaps) * .01))]
        lift = max(0.0, .065 - g2)
        o.data.transform(Matrix.Translation((0, 0, lift)))
        out[nm] = dict(faces=len(gaps), gap_min_before=round(gaps[0], 3), gap_p1_before=round(g2, 3), lift=round(lift, 3),
                       gap_p1_after=round(g2 + lift, 3))
    return out


REPORT['steps']['markings'] = lift_markings()
log('markings', REPORT['steps']['markings'])




def retexture(o):
    me = o.data
    for a in list(me.color_attributes):
        me.color_attributes.remove(a)
    while me.uv_layers:
        me.uv_layers.remove(me.uv_layers[0])
    bm = bmesh.new()
    bm.from_mesh(me)
    uvl = bm.loops.layers.uv.new('UVMap')
    col = bm.loops.layers.float_color.new('Col')
    old = list(me.materials)
    ctx = o.name.startswith('CTX_')
    # round 4: window textures follow the building's own bay / floor grid (city_mats.GRID); single modelled panes
    # take one flat vision-glass point of their floor (no mullion or spandrel landing on a pane at random)
    su, sz, z0 = CM.grid_of(o.get('z27_group', 'misc'))
    targets, slot, cache = [], {}, {}
    n_pane = 0
    for f in bm.faces:
        m = old[f.material_index] if f.material_index < len(old) else None
        wall = ctx and abs(f.normal.z) < .5
        # ground pass (2026-12-13): one role per ground layer and use, paving laid along its street, tone variation
        gr = CSF.ground_role(o.name, f)
        ang, var_role = None, None
        br = None if gr is not None else CM.bridge_role(o.name, m.name if m else None, f.normal.z, f.calc_center_median().z)
        if gr is not None:
            var_role, ang = gr
            tname, tint, s = M.roles[var_role][:3]
            GROUND_FACES[var_role] = GROUND_FACES.get(var_role, 0) + 1
        elif br is not None:
            tname, tint, s = M.roles[br][:3]
            BRIDGE_FACES[br] = BRIDGE_FACES.get(br, 0) + 1
        else:
            key = (m.name if m else None, wall)
            if key not in cache:
                cache[key] = CM.classify(M, m, ctx_wall=wall, ctx_roof=ctx and not wall)
            tname, tint, s = cache[key]
        if tname not in slot:
            slot[tname] = len(targets)
            targets.append(tname)
        f.material_index = slot[tname]
        n = f.normal
        win = tname in ('z27_glazing_WIN', 'z27_block_WIN')
        if win and abs(n.z) < .3 and tname == 'z27_glazing_WIN' and f.calc_area() < CM.PANE_MAX_A:
            _c = f.calc_center_median()
            uvs = [CM.pane_uv(_c.z, o.get('z27_group', 'misc'), _c.x, _c.y)] * len(f.loops)
            n_pane += 1
        elif abs(n.z) > .7 and ang is not None:
            ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))
            uvs = [((lp.vert.co.x * ca + lp.vert.co.y * sa) / s, (-lp.vert.co.x * sa + lp.vert.co.y * ca) / s) for lp in f.loops]
        elif abs(n.z) > .7:
            uvs = [(lp.vert.co.x / s, lp.vert.co.y / s) for lp in f.loops]
        else:
            t = Vector((-n.y, n.x)).normalized() if n.xy.length > 1e-6 else Vector((1, 0))
            if win:
                uvs = [((lp.vert.co.x * t.x + lp.vert.co.y * t.y) / su, (lp.vert.co.z - z0) / sz) for lp in f.loops]
            else:
                uvs = [((lp.vert.co.x * t.x + lp.vert.co.y * t.y) / s, lp.vert.co.z / s) for lp in f.loops]
        for lp, uv in zip(f.loops, uvs):
            lp[uvl].uv = uv
            k = CSF.vary(var_role, lp.vert.co.x, lp.vert.co.y) if var_role else None
            lp[col] = tint if k is None else tuple(min(1.0, a * b) for a, b in zip(tint[:3], k)) + (1.0,)
    bm.to_mesh(me)
    bm.free()
    me.materials.clear()
    for t in targets:
        me.materials.append(M.m[t])
    me.color_attributes.active_color_name = 'Col'
    me.color_attributes.render_color_index = me.color_attributes.active_color_index
    PANES[o.get('z27_group', 'misc')] = PANES.get(o.get('z27_group', 'misc'), 0) + n_pane
    return targets


mat_map = {}
PANES = {}
BRIDGE_FACES = {}
GROUND_FACES = {}
for o in list(bpy.data.objects):
    old = sorted({m.name for m in o.data.materials if m})
    new = retexture(o)
    for n in old:
        mat_map.setdefault(n, set()).update(new)
REPORT['steps']['material_map'] = {k: sorted(v) for k, v in sorted(mat_map.items())}
REPORT['steps']['window_panes_flat'] = PANES
REPORT['steps']['bridge_roles_r17'] = BRIDGE_FACES
REPORT['steps']['ground_roles'] = GROUND_FACES
log('ground roles (faces)', GROUND_FACES)
log('bridge roles (masterplan viaduct / rails / link quads)', BRIDGE_FACES)
log('window panes on one flat glass point', PANES)
log('retextured', len(bpy.data.objects), 'masterplan objects;', len(mat_map), 'masterplan materials ->',
    sorted({t for v in mat_map.values() for t in v}))

# ------------------------------------------------------------------------------------------------ 4. land lots

SITE_COLL = bpy.data.collections.new('ODAIBA2027_CITY')
scn.collection.children.link(SITE_COLL)
for o in list(bpy.data.objects):
    for c in list(o.users_collection):
        c.objects.unlink(o)
    SITE_COLL.objects.link(o)
for c in list(bpy.data.collections):
    if c is not SITE_COLL:
        bpy.data.collections.remove(c)

# detail pass 4 (2026-12-13): the masterplan Yurikamome sheet / boxes out, a real AGT viaduct in (LOD1 in the city
# files as Z27_*_viaduct, LOD0 in odaiba2027_detail.glb); built now so later placement sees the new piers
REPORT['detail_p4']['viaduct_strip'] = CD.strip_masterplan()
REPORT['detail_p4']['viaduct'] = {}
CD.viaduct(REPORT['detail_p4']['viaduct'])
CD.finish_lod1(SITE_COLL)
log('detail p4 viaduct', REPORT['detail_p4']['viaduct_strip'].get('deleted'),
    {k: v for k, v in REPORT['detail_p4']['viaduct'].items() if k not in ('track_pts', 'pier_pts')})

LOT_PARTS = {k: [] for k in C.LAND_LOTS}
lot_report = {k: dict(moved=[], replaced_tall=[], props=None) for k in C.LAND_LOTS}
pb = K.B(M)
G.set_grid(0.0, (0.0, 0.0))
for o in [o for o in bpy.data.objects if o['z27_group'] in ('blocks', 'furniture')]:
    bm = bmesh.new()
    bm.from_mesh(o.data)
    sel = {}
    for isl in islands_of(bm):
        vs = [v.co for f in isl for v in f.verts]
        c = (sum(v.x for v in vs) / len(vs), sum(v.y for v in vs) / len(vs))
        k = C.lot_at(*c, kinds=C.LAND_LOTS)
        if k:
            zmin, zmax = min(v.z for v in vs), max(v.z for v in vs)
            sel.setdefault(k, []).append(([f.index for f in isl], zmin, zmax, [(v.x, v.y) for v in vs], c))
    bm.free()
    for k, isls in sel.items():
        tall = [i for i in isls if i[2] > C.LOT_MAX_H]
        for idx, zmin, zmax, pts, c in tall:
            CP.low_shop(pb, k, pts, zmin)
            lot_report[k]['replaced_tall'].append(dict(object=o.name, centre=[round(v, 1) for v in c], height=round(zmax, 1), now=9.0))
        drop = {i for t in tall for i in t[0]}
        if drop:
            delete_faces(o, lambda f, d=drop: f.index in d)
        # re-run the island scan on the remaining mesh for the ones to move
    bm = bmesh.new()
    bm.from_mesh(o.data)
    move = {}
    for isl in islands_of(bm):
        vs = [v.co for f in isl for v in f.verts]
        c = (sum(v.x for v in vs) / len(vs), sum(v.y for v in vs) / len(vs))
        k = C.lot_at(*c, kinds=C.LAND_LOTS)
        if k:
            move.setdefault(k, set()).update(f.index for f in isl)
            lot_report[k]['moved'].append(dict(object=o.name, centre=[round(v, 1) for v in c], height=round(max(v.z for v in vs), 1)))
    bm.free()
    for k, idx in move.items():
        o2 = split_faces(o, lambda f, d=idx: f.index in d, f'LOT27_{k}_part')
        if o2:
            LOT_PARTS[k].append(o2)

# Q01: the revetment and its guardrail inside the ring (spec rule 3: an ordinary revetment and promenade)
qx, qy, qd = C.LOTS['Q01']
ring = circle_poly(qx, qy, qd / 2)
for nm in ('COAST_REVETMENT', 'PHASE03D_GUARDRAILS', 'WATERFRONT_PROMENADE'):
    o = bpy.data.objects.get(nm)
    if o is None:
        continue
    b = bbox(o)
    if b[1] < qx - qd / 2 or b[0] > qx + qd / 2 or b[3] < qy - qd / 2 or b[2] > qy + qd / 2:
        continue
    if not any(math.hypot(v.co.x - qx, v.co.y - qy) < qd / 2 + 5 for v in o.data.vertices):
        continue
    for i in range(len(ring)):
        a, bb = ring[i], ring[(i + 1) % len(ring)]
        bisect(o, Vector((a[0], a[1], 0)), Vector((bb[1] - a[1], -(bb[0] - a[0]), 0)).normalized())
    o2 = split_faces(o, lambda f: math.hypot(f.calc_center_median().x - qx, f.calc_center_median().y - qy) < qd / 2 and
                     (nm != 'PHASE03D_GUARDRAILS' or f.calc_center_median().z < 3.0), 'LOT27_Q01_part')
    if o2:
        LOT_PARTS['Q01'].append(o2)
        lot_report['Q01']['moved'].append(dict(object=nm, faces=len(o2.data.polygons)))

log('lots: moved', {k: len(v['moved']) for k, v in lot_report.items()}, 'tall replaced', {k: len(v['replaced_tall']) for k, v in lot_report.items() if v['replaced_tall']})

# ------------------------------------------------------------------------------------------------ 5. the four sites

SITE_OBJS = {}
REPORT['sites'] = {}
for s in C.SITES:
    folder = os.path.join(C.MODELS, s['folder'])
    path = os.path.join(folder, s['blend'])
    with bpy.data.libraries.load(path, link=False) as (src, dst):
        dst.objects = [n for n in src.objects if n.startswith(('Z27_', 'LOT27_', 'TREE27_', 'LAMP27_'))]
    obs = [o for o in dst.objects if o is not None]
    for o in obs:
        SITE_COLL.objects.link(o)
    bpy.context.view_layer.update()
    for o in obs:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
        if o.type == 'EMPTY':
            o.instance_type = 'NONE'
            o.instance_collection = None
    roots = [o for o in obs if o.type == 'EMPTY' and not o.name.startswith(('TREE27_', 'LAMP27_'))]
    for o in obs:
        if o.type == 'MESH' and o.matrix_world != Matrix.Identity(4):
            o.data.transform(o.matrix_world)
            o.matrix_world = Matrix.Identity(4)
    obs = [o for o in obs if o not in roots]
    for r in roots:
        bpy.data.objects.remove(r, do_unlink=True)
    for o in obs:
        o['z27_group'] = 'site:' + s['key']
        if o.type == 'MESH':
            for i, m in enumerate(o.data.materials):
                if m is None:
                    continue
                base = m.name.split('.')[0]
                if base in M.m and m is not M.m[base]:
                    o.data.materials[i] = M.m[base]
    # check against the site's GLB
    stats, gl = glb_stats(os.path.join(folder, s['glb']))
    rows, bad = [], []
    for o in obs:
        if o.type != 'MESH':
            continue
        g = stats.get(o.name)
        b = bbox(o)
        t = tris_of(o)
        if g is None:
            bad.append(f'{o.name} not in GLB')
            continue
        dev = max(abs(x - y) for x, y in zip(b, g['bbox']))
        if g['tris'] != t or dev > .02:
            bad.append(f'{o.name}: blend {t} tris / glb {g["tris"]}, bbox dev {dev:.3f}')
        rows.append((o.name, t, round(dev, 4)))
    glb_names = set(stats)
    missing = sorted(glb_names - {o.name for o in obs})
    n_empty = sum(1 for o in obs if o.type == 'EMPTY')
    n_empty_glb = sum(1 for n in gl['nodes'] if 'mesh' not in n and n['name'].startswith(('TREE27_', 'LAMP27_')))
    if n_empty != n_empty_glb:
        bad.append(f'empties: blend {n_empty} / glb {n_empty_glb}')
    REPORT['sites'][s['key']] = dict(name=s['name'], blend=os.path.relpath(path, C.REPO), glb=s['glb'], meshes=len(rows),
                                     tris=sum(r[1] for r in rows), empties=n_empty, glb_empties=n_empty_glb, missing_in_blend=missing,
                                     blend_vs_glb='OK' if not bad and not missing else bad + missing)
    log('site', s['key'], 'meshes', len(rows), 'tris', sum(r[1] for r in rows), 'empties', n_empty, 'blend vs glb:',
        'OK' if not bad and not missing else bad + missing)
    SITE_OBJS[s['key']] = obs
    for o in obs:
        if o.type == 'MESH' and o.name.startswith('LOT27_'):
            k = o.name[len('LOT27_'):].split('.')[0]
            LOT_PARTS[k].append(o)
            lot_report[k]['moved'].append(dict(object=f'{s["key"]} site {o.name}', height=round(bbox(o)[5], 1)))
        if o.type == 'EMPTY':
            EMPTIES.append(dict(name=o.name.split('.')[0], loc=tuple(o.location), rot=o.rotation_euler.z, scale=o.scale.x,
                                proxy='tree' if o.name.startswith('TREE27_') else 'bollard', src=s['key'], obj=o))

# the sites' preview proxies (tree / lamp collections the Empties instanced) came along as dependencies: drop them
for o in [o for o in bpy.data.objects if SITE_COLL not in o.users_collection]:
    bpy.data.objects.remove(o, do_unlink=True)
for c in [c for c in bpy.data.collections if c is not SITE_COLL]:
    bpy.data.collections.remove(c)

# seam 3 after the trim: the chapel against the station
daiba_meshes = [o for o in SITE_OBJS['daiba'] if o.type == 'MESH']


def bvh_obj(o):
    return BVHTree.FromPolygons([v.co for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons])


def chapel_pairs(meshes_by_name, where=None):
    out = {}
    for nm, me in meshes_by_name.items():
        if not me.polygons:
            continue
        t = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices[:] for p in me.polygons])
        for s in daiba_meshes:
            pairs = t.overlap(bvh_obj(s))
            if pairs:
                out[f'{nm} x {s.name}'] = len(pairs)
                if where is not None:
                    for a, b_ in pairs[:6]:
                        c = me.polygons[a].center
                        u, v = D.UV(c.x, c.y)
                        where.append(dict(chapel=nm, station=s.name, u=round(u, 2), v=round(v, 2), z=round(c.z, 2)))
    return out


after_where = []
seam3 = dict(before=chapel_pairs(chapel_before),
             after=chapel_pairs({nm: bpy.data.objects[nm].data for nm in chapel_before if nm in bpy.data.objects}, after_where),
             after_where=after_where,
             trim_faces={nm: cut_log.get(nm, 0) for nm in CHAPEL_UPPER}, trim=dict(u=(-45, 34), v_max=round(V_TRIM, 2), z_min=5.75),
             girder_bottom=D.Z_GIRDER_BOT, north_girder_v=(round(D.V_N - 1.8, 2), round(D.V_N + 1.8, 2)))
REPORT['seam_daiba'] = seam3
log('seam3 chapel x station triangle pairs: before', sum(seam3['before'].values()), 'after', sum(seam3['after'].values()))


# Arena ground (seam 1): the masterplan land stops at X 700; ground for the arena's parcel, gates and street, from the
# X 700 edge to the parcel's far side, at the masterplan edge height; skirt down to the sea on the open edges.
def arena_ground():
    A = SITE_CFG['arena']
    arena = [o for o in SITE_OBJS['arena'] if o.type == 'MESH']
    pts = [v.co for o in arena for v in o.data.vertices]
    ext = dict(x=(min(p.x for p in pts), max(p.x for p in pts)), y=(min(p.y for p in pts), max(p.y for p in pts)))
    beyond = [p for p in pts if p.x > 700.0]
    land = [o for o in bpy.data.objects if o.name in ('LAND_MAIN', 'TERRAIN_LOW_DENSITY')]
    edge = [v.co for o in land for v in o.data.vertices if v.co.x > 688.0]
    ez = sorted(v.z for v in edge)
    edge_y = (min(v.y for v in edge), max(v.y for v in edge)) if edge else None
    poly_uv = [(-14.0, 14.0), (192.0, 14.0), (192.0, -177.0), (-14.0, -177.0)]
    poly = [A.W(u, v) for u, v in poly_uv]
    hull = C.convex_hull(poly + [(700.0, min(p[1] for p in poly)), (700.0, max(p[1] for p in poly))])
    ground = G.clip_rect(hull, 700.0, -1e4, 1e4, 1e4)
    # round 12: G0 - 0.12 (0.68) lay 3 cm OVER the site's street asphalt (G0 - 0.15, it covers the whole street strip),
    # so the arena street was hidden under this ground; now under it. The site's own skirt (stone, to -1.0) closes the
    # step to the plaza (0.80) all round
    z = A.G0 - .30
    b = K.B(M)
    acc = b.a('Z27_B_arena_ground', 'concrete')
    G.prism(acc, ground, -1.0, z, top=True, sides=False)
    sk = b.a('Z27_B_arena_ground', 'revetment')
    n = len(ground)
    for i in range(n):
        (x0, y0), (x1, y1) = ground[i], ground[(i + 1) % n]
        if abs(x0 - 700.0) < .01 and abs(x1 - 700.0) < .01:
            continue
        sk.quad((x0, y0, -1.0), (x1, y1, -1.0), (x1, y1, z), (x0, y0, z))
    # the X 700 joint: a ramp face from the masterplan edge height up to the arena ground
    ys = sorted({round(p[1], 3) for p in ground if abs(p[0] - 700.0) < .01})
    if len(ys) == 2:
        zs = ez[len(ez) // 2] if ez else 0.0
        b.a('Z27_B_arena_ground', 'concrete').quad((690.0, ys[0], zs), (700.0, ys[0], z), (700.0, ys[1], z), (690.0, ys[1], zs))
    parts = [(g, r, a) for (g, r), a in b.parts.items() if a.f]
    ob = K.merged_mesh('Z27_B_arena_ground', parts, M, SITE_COLL, None)
    ob['z27_group'] = 'site:arena'
    area = abs(G.poly_area(ground))
    return dict(arena_bbox=dict(x=[round(v, 1) for v in ext['x']], y=[round(v, 1) for v in ext['y']]),
                arena_vertices_beyond_x700=f'{len(beyond)} of {len(pts)} ({100 * len(beyond) / len(pts):.0f} %)',
                masterplan_edge=dict(x_from=688.0, y=[round(v, 1) for v in edge_y] if edge_y else None,
                                     z_median=round(ez[len(ez) // 2], 2) if ez else None),
                ground_poly=[(round(x, 1), round(y, 1)) for x, y in ground], ground_area_m2=round(area), ground_top=round(z, 2))


REPORT['seam_arena'] = arena_ground()


# Seam 2: the marine site cut the base ground under its statue pedestal, so hiding LOT27_Q05 (the swap) opened a hole to
# the sea. Fill the pedestal's footprint at the surrounding paving height, 3 cm under it, as part of the park (not the lot).
def q05_fill():
    lot = [o for o in LOT_PARTS['Q05']]
    pts = [(v.co.x, v.co.y) for o in lot for v in o.data.vertices]
    hull = C.convex_hull(pts)
    cx = sum(p[0] for p in hull) / len(hull)
    cy = sum(p[1] for p in hull) / len(hull)
    near = [v.co.z for n in ('LAND_MAIN', 'TERRAIN_LOW_DENSITY', 'PHASE03C_PLAZA', 'SIDEWALK_NETWORK') if n in bpy.data.objects
            for v in bpy.data.objects[n].data.vertices if 18.0 < math.hypot(v.co.x - cx, v.co.y - cy) < 45.0]
    z = (sorted(near)[len(near) // 2] if near else 0.8) - .03
    b = K.B(M)
    G.prism(b.a('Z27_A_marine_groundfill', 'concrete_light'), hull, -1.0, z, top=True, sides=True)
    ob = K.merged_mesh('Z27_A_marine_groundfill', [(g, r, a) for (g, r), a in b.parts.items() if a.f], M, SITE_COLL, None)
    ob['z27_group'] = 'site:marine'
    return dict(hull_points=len(hull), centre=(round(cx, 1), round(cy, 1)), top=round(z, 2), area_m2=round(abs(G.poly_area(hull))))


REPORT['seam_q05'] = q05_fill()
log('seam2 Q05 ground fill', REPORT['seam_q05'])
log('seam1 arena ground', REPORT['seam_arena']['ground_area_m2'], 'm2, arena beyond X 700:', REPORT['seam_arena']['arena_vertices_beyond_x700'])

# ------------------------------------------------------------------------------------------------ props on the land lots

ground_obs = [bpy.data.objects[n] for n in ('TERRAIN_LOW_DENSITY', 'LAND_MAIN', 'PHASE03C_PLAZA', 'PHASE03C_SERVICE_AREA', 'PHASE03C_LANDSCAPE',
                                            'BUILDING_PADS') if n in bpy.data.objects]
blockers = [o for o in bpy.data.objects if o.type == 'MESH' and o not in ground_obs and not o.name.startswith('FUJI27_')]
tree_xy = [(e['loc'][0], e['loc'][1]) for e in EMPTIES]
# Q07 is one paved forecourt (SIDEWALK_NETWORK polygon): a fenced vacant lot on the paving itself
PAVED = ('SIDEWALK_NETWORK', 'PRIMARY_PLAZA_ACCENTS', 'SERVICE_BAY_MARKINGS')
# round 12: Q03 paved_ok, the park footpath (SIDEWALK over ROAD_SECONDARY) halved the lot
PROPS = {'Q03': ('parking', None, True), 'Q07': ('vacant', None, True), 'Q08': ('parking', 40.0, False), 'Q02C': ('parking', 45.0, False),
         'Q09': ('park', None, False)}
for k, (kind, rmax, paved_ok) in PROPS.items():
    gr = ground_obs + ([o for o in blockers if o.name in PAVED] if paved_ok else [])
    bl = [o for o in blockers if not (paved_ok and o.name in PAVED)]
    # round 12: base-map trees no longer punch holes in a car park (R11 'broken asphalt'); the ones on the pad go
    cells = CP.free_cells(k, gr, bl, [] if kind == 'parking' else tree_xy, r_max=rmax)
    n = {'parking': CP.parking, 'park': CP.park, 'vacant': CP.vacant}[kind](pb, k, cells)
    lot_report[k]['props'] = dict(kind=kind, free_cells=len(cells), used_cells=n, cell_m=CP.CELL)
    if kind == 'parking' and k in CP.PARKING:
        lot_report[k]['props']['parking'] = CP.PARKING[k]
        # round 12: nothing may stand in the driveway (trees / lamps of the base map on the verge it crosses)
        dr = CP.PARKING[k]['driveway']
        pad_poly = CP.PARKING[k]['pad']

        def _on_pad(e, pad_poly=pad_poly):
            ex, ey = e['loc'][0], e['loc'][1]
            n_ = len(pad_poly)
            sgn = [(pad_poly[(i + 1) % n_][0] - pad_poly[i][0]) * (ey - pad_poly[i][1]) -
                   (pad_poly[(i + 1) % n_][1] - pad_poly[i][1]) * (ex - pad_poly[i][0]) for i in range(n_)]
            return all(s_ >= -1.5 * math.dist(pad_poly[i], pad_poly[(i + 1) % n_]) for i, s_ in enumerate(sgn)) or \
                all(s_ <= 1.5 * math.dist(pad_poly[i], pad_poly[(i + 1) % n_]) for i, s_ in enumerate(sgn))
        gone_pad = [e['name'] for e in EMPTIES if _on_pad(e)]
        EMPTIES[:] = [e for e in EMPTIES if not _on_pad(e)]
        lot_report[k]['props']['parking']['empties_off_pad'] = gone_pad
        if dr:
            (ax, ay), (bx, by) = dr
            L2 = (bx - ax) ** 2 + (by - ay) ** 2 or 1.0

            def _on_drive(e):
                ex, ey = e['loc'][0], e['loc'][1]
                t = max(0.0, min(1.0, ((ex - ax) * (bx - ax) + (ey - ay) * (by - ay)) / L2))
                return math.hypot(ex - ax - t * (bx - ax), ey - ay - t * (by - ay)) < 4.0
            gone = [e['name'] for e in EMPTIES if _on_drive(e)]
            EMPTIES[:] = [e for e in EMPTIES if not _on_drive(e)]
            lot_report[k]['props']['parking']['empties_moved_off_driveway'] = gone
log('props', {k: v['props'] for k, v in lot_report.items() if v['props']})
groups = {}
for (g, role), acc in pb.parts.items():
    if acc.f:
        groups.setdefault(g, []).append((g, role, acc))
for g, parts in groups.items():
    ob = K.merged_mesh(g + '_props', parts, M, SITE_COLL, None)
    LOT_PARTS[g[len('LOT27_'):]].append(ob)

LOT_OBJS = {}
for k, parts in LOT_PARTS.items():
    ob = join(parts, f'LOT27_{k}')
    if ob:
        ob['lot'] = k
        ob['z27_group'] = 'lot'
        LOT_OBJS[k] = ob
REPORT['lots_land'] = lot_report

# ------------------------------------------------------------------------------------------------ 5b. streets to the doors, bay-face detail
# (city_streets.py / city_facade.py, round 2): porches + approaches DECKS -> AQUA CiTY, Daiba stair foot, arena road
REPORT['streets'] = {}
# round 7: the bay face of the turned malls is their former land face; its plane is measured again (same frame, +V bay)
REPORT['landmarks']['bay_face_v'] = {}
for _bn, _cfg in CS.BUILDINGS.items():
    _F = CS.Frame(*_cfg['frame'])
    _objs = [o for o in bpy.data.objects if o.type == 'MESH' and o.get('z27_group') == _bn]
    _v = LM.bay_face_v(_objs, _F, 20.0)
    REPORT['landmarks']['bay_face_v'][_bn] = dict(r6=_cfg['v_f'], r7=None if _v is None else round(_v + .1, 2))
    if _v is not None:
        _cfg['v_f'] = round(_v + .1, 2)
log('bay faces after the turn', REPORT['landmarks']['bay_face_v'])
REPORT['streets']['entrances'], _ = CS.entrances(M, SITE_COLL, EMPTIES)
REPORT['streets']['daiba_station_exit'], _ = CS.station_link(M, SITE_COLL, SITE_CFG['daiba'], EMPTIES)
REPORT['streets']['arena_road'], _ = CS.arena_road(M, SITE_COLL, SITE_OBJS['arena'], EMPTIES)
# round 12 (rex 2026-12-08): drive + sidewalks from that link (T junction) to a turning circle in front of the MAIN GATE
REPORT['streets']['arena_gate_drive_r12'], _ = CS.arena_gate_drive(
    M, SITE_COLL, [o for o in SITE_OBJS['arena'] if o.type == 'MESH'] + [bpy.data.objects['Z27_B_arena_ground']], EMPTIES, SITE_CFG['arena'].G0)
log('streets', json.dumps(REPORT['streets'], ensure_ascii=False)[:3000])
REPORT['facade'] = {}
for _bn, _cfg in CS.BUILDINGS.items():
    _F = CS.Frame(*_cfg['frame'])
    _objs = [o for o in bpy.data.objects if o.type == 'MESH' and o.get('z27_group') == _bn and not o.name.startswith(('ENTRY27_', 'FACADE27_'))]
    _, REPORT['facade'][_bn] = CF.building(M, SITE_COLL, _bn, _objs, _F, _cfg['v_f'], _cfg['floor'], [(u, w) for u, w, _l in _cfg['entrances']])
log('facade', REPORT['facade'])
# shop fronts now stand 1.2 m out: trees / lamps of the masterplan in front of them (to the canopy edge) move off
_drop_shop = []
for _bn, _cfg in CS.BUILDINGS.items():
    _F = CS.Frame(*_cfg['frame'])
    for _s0, _s1 in REPORT['facade'][_bn]['shopfront_spans']:
        for _e in list(EMPTIES):
            _u, _v = _F.uv(*_e['loc'][:2])
            if _s0 - .5 <= _u <= _s1 + .5 and _cfg['v_f'] <= _v <= _cfg['v_f'] + CF.SHOP_D + CF.CANOPY_D + .6:
                CS._drop(EMPTIES, _e)
                _drop_shop.append(_e['name'])
REPORT['facade']['trees_lamps_moved_off'] = _drop_shop
log('shop-front zone cleared of', _drop_shop)

# ------------------------------------------------------------------------------------------------ 5c. windows and roofs (round 4)
# city_windows.py: hotel guest-pane reveals and sills, lobby mullions; city_roofs.py: membrane, copings / parapets, plant
# yards with screens, walks and ducts, terraces, parking and deck surfaces, tower-top BMU tracks
_, REPORT['windows'] = CW.build(M, SITE_COLL)
log('windows', REPORT['windows'])
# round 5 (city_links.py): the elevated links Daiba station -> AQUA CiTY 3F -> DECKS 3F -> seaside park, DECKS deck doors;
# before the roofs, so the roof edges leave the links' openings
CL.DECKS_PIVOT = LM_PIVOT.get('decks')
_, REPORT['links'] = CL.build(M, SITE_COLL, EMPTIES)
log('links', json.dumps(REPORT['links'], ensure_ascii=False)[:4000])
# round 10: no tree or lamp under any elevated walk (links, site decks / slabs / boards between 5 and 12 m): the eye-level
# walk found crowns and poles coming up through the West Promenade edge, the arena deck and the Daiba station deck
_dg = bpy.context.evaluated_depsgraph_get()
_under = []
for _e in list(EMPTIES):
    _n = _e['name'].upper()
    if not ('TREE' in _n or 'LAMP' in _n) or _e['loc'][2] > 3.0:
        continue
    _x, _y = _e['loc'][0], _e['loc'][1]
    for _dx, _dy in ((0, 0), (1.2, 0), (-1.2, 0), (0, 1.2), (0, -1.2)):
        _o = Vector((_x + _dx, _y + _dy, 14.0))
        _hit = None
        for _k in range(6):
            _h, _loc, _nrm, _i, _ob, _m = bpy.context.scene.ray_cast(_dg, _o, Vector((0, 0, -1)), distance=14.0)
            if not _h:
                break
            if 5.0 < _loc.z < 12.0 and _nrm.z > .9 and any(k in _ob.name for k in ('links', 'slabs', 'boards', 'LINK27')):
                _hit = _ob.name
                break
            _o = _loc - Vector((0, 0, .02))
        if _hit:
            _under.append((_e['name'], _hit))
            CS._drop(EMPTIES, _e)
            break
REPORT['empties_under_decks_removed'] = _under
log('empties under elevated walks removed', _under)


# round 15 (whole-city walk, walk_r15.py + foot_probe_r15.py): two stairs end on the lawn, nothing paved ahead within 60 m:
#  * DECKS seaside stair C3 (city_links: 'down to the seaside park walk'): foot 19.0 m from the nearest sidewalk;
#  * Teleport Bridge north stair (site v2: 'lands by a stair on the north kerb of Route 357'): the masterplan sidewalk
#    band ends at grid v 170 under the deck end, the stair runs on 26 m past it; foot 25.5 m from any walk.
# Each foot gets a paved path to the nearest street walk with 2.3 m headroom all the way (CS.foot_links); the
# teleport candidates also include a path beside the stair back to its kerb (grid u 23.4 +- 6, clear of the u +-4 piers).
def _stair_feet():
    feet = []
    c3 = REPORT['links']['segments'].get('C3', {})
    if c3.get('pts'):
        (ax, ay), (bx, by) = c3['pts'][0], c3['pts'][-1]
        feet.append(dict(name='DECKS stair C3', foot=(bx, by), z=c3['z'][1], run_deg=math.degrees(math.atan2(by - ay, bx - ax))))
    import importlib.util

    def _load(nm, fn):        # by path: other site folders may have their own site_frame module
        spec = importlib.util.spec_from_file_location(nm, os.path.join(C.MODELS, 'odaiba2027-teleport-station', fn))
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod
    TS = _load('tp_site_frame_r15', 'site_frame.py')
    TG = _load('tp_geom_r15', 'tp_geom.py')
    ow = TS.ORIGIN_WORLD

    def tw(u, v):
        p = TG.P(u, v)
        return (ow[0] + p[0], ow[1] + p[1])
    dg = bpy.context.evaluated_depsgraph_get()
    # walk the stair axis outward: the plinth is the stair's last stone cell under 0 m (top -0.22); the path starts
    # 0.25 m back on it, flush with its top, so there is no lawn strip or kerb between plinth and path
    v_foot, z_foot = None, None
    v = TS.V_BRIDGE_END + 10.0
    while v < TS.V_BRIDGE_END + 45.0:
        x, y = tw(TS.BRIDGE_U, v)
        h, loc, _n, _i, hob, _m = bpy.context.scene.ray_cast(dg, Vector((x, y, 8.0)), Vector((0, 0, -1)), distance=12.0)
        if h and loc.z < 0.0 and 'teleport' in hob.name:
            v_foot, z_foot = v - .25, loc.z
        elif v_foot is not None:
            break
        v += .25
    if v_foot is not None:
        extra = []
        for sgn in (1, -1):
            uu = TS.BRIDGE_U + sgn * 6.0
            extra.append([tw(TS.BRIDGE_U, v_foot), tw(uu, v_foot), tw(uu, v_foot - 1.0)])
        a0, a1 = tw(TS.BRIDGE_U, 0.0), tw(TS.BRIDGE_U, 1.0)
        feet.append(dict(name='Teleport Bridge north stair', foot=tw(TS.BRIDGE_U, v_foot), z=round(z_foot, 3),
                         run_deg=math.degrees(math.atan2(a1[1] - a0[1], a1[0] - a0[0])), extra=extra, grid_v_foot=v_foot))
    return feet


REPORT['stair_feet_r15'], _ = CS.foot_links(M, SITE_COLL, _stair_feet(), EMPTIES)
log('stair feet', json.dumps(REPORT['stair_feet_r15'], ensure_ascii=False))
# round 7: the roofs of the turned malls / hotel moved with them; their position matches (R4 world xy) turn too
for _g, (_px, _py) in LM_PIVOT.items():
    for _u in CR.ROOF_USE.get(_g, []):
        if 'xy' in _u:
            _u['xy'] = (2 * _px - _u['xy'][0], 2 * _py - _u['xy'][1])
REPORT['roofs'] = CR.build(M, SITE_COLL)
log('roofs', json.dumps({k: {kk: vv for kk, vv in v.items() if kk != 'roof_levels'} for k, v in REPORT['roofs'].items()}, ensure_ascii=False)[:6000])

# ------------------------------------------------------------------------------------------------ 6. Fuji TV

fuji_obs = F.build(M, SITE_COLL)
REPORT['fuji_garden'] = dict(F.GARDEN)
REPORT['fuji_r6'] = dict(facade_cells=dict(F.FACADE), sphere=dict(F.SPHERE))
REPORT['fuji_bridge_r13'] = dict(F.BRIDGE_REPORT)
_hal = bpy.data.objects['FUJI27_HAL223']
REPORT['fuji_r12'] = dict(turn_deg=F.TURN_DEG, turn_pivot=F.TURN_PIVOT, pane_normal_2027=list(_hal['pane_normal_2027']),
                          hal223=list(_hal.location), hal223_rot=list(_hal.rotation_euler), sphere27=dict(c=F.SPHERE27_C, r=F.SPHERE27_R),
                          note='rex 2026-12-08: unturned, square to the 2127 frame; real 33.4 deg offset accepted as artistic')
log('fuji bridge', REPORT['fuji_bridge_r13'])
log('fuji garden', REPORT['fuji_garden'])
for o in fuji_obs:
    o['z27_group'] = 'fuji'
# the escalator's footprint and the plaza in front of its lower landing stay clear of masterplan trees / lamps
_x0, _x1, _y0, _y1 = F.ESC_CLEAR
_esc_drop = [e for e in EMPTIES if _x0 <= F.turn_xy(*e['loc'][:2], back=True)[0] <= _x1 and _y0 <= F.turn_xy(*e['loc'][:2], back=True)[1] <= _y1]
for _e in _esc_drop:
    CS._drop(EMPTIES, _e)
REPORT['fuji_escalator'] = dict(trees_lamps_moved_off=[e['name'] for e in _esc_drop], comb_low_x=round(F.X_BOT, 2), comb_top_x=round(F.X_TOP, 2),
                                rise_m=round(F.Z_TER - F.Z_LOW, 2), risers=F.N_STEP, riser_m=round(F.RISER, 4), tread_m=round(F.TREAD, 4),
                                slab_opening_x=(round(F.X_TOP, 2), round(F.OPEN_X1, 2)), door_x=round(F.DOOR_X, 2))
# round 12 (TURN_DEG 0): what the city has under the lower landing and the 6 m in front of it (FUJI27 meshes hidden),
# and that no tree / lamp is left in the clear box
_dg = bpy.context.evaluated_depsgraph_get()
_hid = [o for o in fuji_obs if o.type == 'MESH']
for _o in _hid:
    _o.hide_viewport = True
bpy.context.view_layer.update()
_dg = bpy.context.evaluated_depsgraph_get()
_under = []
for _dx in (0.8, 2.0, 4.0, 6.0):
    for _dy in (-1.0, 0.0, 1.0):
        _h = scn.ray_cast(_dg, Vector((F.X_BOT + _dx, F.ESC_Y + _dy, 6.0)), Vector((0, 0, -1)), distance=12.0)
        _under.append((round(_dx, 1), _dy, _h[4].name if _h[0] else None, round(_h[1].z, 3) if _h[0] else None))
for _o in _hid:
    _o.hide_viewport = False
bpy.context.view_layer.update()
REPORT['fuji_escalator']['r12_ground_under_landing'] = _under
REPORT['fuji_escalator']['r12_landing_finish_z'] = F.Z_LOW
REPORT['fuji_escalator']['r12_empties_left_in_clear_box'] = [e['name'] for e in EMPTIES if _x0 <= e['loc'][0] <= _x1 and _y0 <= e['loc'][1] <= _y1]
log('fuji escalator', REPORT['fuji_escalator'])
fuji_meshes = [o for o in fuji_obs if o.type == 'MESH']
fuji_tris = sum(tris_of(o) for o in fuji_meshes)
# what of the city the 1.35x Fuji still meets (after the footprint cut): triangle intersections
fuji_bvh = [(o.name, bvh_obj(o)) for o in fuji_meshes]
clash = {}
for o in bpy.data.objects:
    if o.type != 'MESH' or o.name.startswith('FUJI27_'):
        continue
    b = bbox(o)
    if b[1] < FX0 - 5 or b[0] > FX1 + 5 or b[3] < FY0 - 5 or b[2] > FY1 + 5:
        continue
    t = bvh_obj(o)
    n = sum(len(fb.overlap(t)) for _, fb in fuji_bvh)
    if n:
        clash[o.name] = n
REPORT['fuji'] = dict(tris=fuji_tris, meshes=[o.name for o in fuji_meshes], footprint_world=[[round(x, 1), round(y, 1)] for x, y in FUJI_POLY],
                      footprint_cut_faces={k: v for k, v in cut_log.items()}, clash_after_cut=clash)
log('fuji tris', fuji_tris, 'clash after the footprint cut', clash)


# round 16 (support_r16.py): masterplan benches / planters (group 'furniture') keep their base-map heights; where the
# ground was re-laid under them (pads, sloped walks: R2-R15) some stood up to 0.3 m off it (e.g. the bench at X 161,
# Y -64 by Fuji's east walk, 0.22 m). A part whose every bottom vertex has a surface 0.02 - 0.6 m under it (furniture
# itself hidden) gets its bottom vertices dropped onto that surface, i.e. its plinth reaches the ground.
def seat_furniture():
    furn = [o for o in bpy.data.objects if o.type == 'MESH' and o.get('z27_group') == 'furniture']
    for o in furn:
        o.hide_viewport = True
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    scn_ = bpy.context.scene
    rep = dict(parts=0, max_drop=0.0, at=[])
    for o in furn:
        Mw, Mi = o.matrix_world, o.matrix_world.inverted()
        bm = bmesh.new()
        bm.from_mesh(o.data)
        for isl in islands_of(bm):
            vs = {v for f in isl for v in f.verts}
            wz = {v: (Mw @ v.co) for v in vs}
            zmin = min(w.z for w in wz.values())
            bots = [v for v in vs if wz[v].z < zmin + .02]
            gaps = []
            for v in bots:
                h = scn_.ray_cast(dg, wz[v] + Vector((0, 0, .005)), Vector((0, 0, -1)), distance=1.0)
                gaps.append(wz[v].z - h[1].z if h[0] else None)
            if gaps and all(g is not None and .02 <= g <= .6 for g in gaps):
                for v, g in zip(bots, gaps):
                    v.co = Mi @ (wz[v] - Vector((0, 0, g)))
                rep['parts'] += 1
                rep['max_drop'] = round(max(rep['max_drop'], max(gaps)), 3)
                if len(rep['at']) < 40:
                    c = sum((wz[v] for v in bots), Vector()) / len(bots)
                    rep['at'].append([round(c.x, 1), round(c.y, 1), round(max(gaps), 2)])
        bm.to_mesh(o.data)
        bm.free()
    for o in furn:
        o.hide_viewport = False
    return rep


REPORT['furniture_seated_r16'] = seat_furniture()
log('furniture seated (R16)', REPORT['furniture_seated_r16'])


# round 16 (support_r16.py 浮空): the base map's service-bay / road markings are flat strips at the old grade; where the
# ground was re-laid lower (Fuji east walk X 200 Y -236: 0.17 m, X 264 Y -50, X 342 Y -2, zone B X 398 / 429) they
# hung in the air as thin bars. A flat marking island whose every vertex has a surface 0.02 - 0.6 m under it
# (markings hidden) is draped onto it, 1 cm proud, vertex by vertex.
def drape_markings():
    marks = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.split('.')[0] in ('SERVICE_BAY_MARKINGS', 'MAJOR_ROAD_MARKINGS')]
    for o in marks:
        o.hide_viewport = True
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    scn_ = bpy.context.scene
    rep = dict(parts=0, max_drop=0.0, at=[])
    for o in marks:
        Mw, Mi = o.matrix_world, o.matrix_world.inverted()
        bm = bmesh.new()
        bm.from_mesh(o.data)
        for isl in islands_of(bm):
            vs = list({v for f in isl for v in f.verts})
            wz = [Mw @ v.co for v in vs]
            if max(w.z for w in wz) - min(w.z for w in wz) > .05:
                continue
            hz = []
            for w in wz:
                h = scn_.ray_cast(dg, w + Vector((0, 0, .005)), Vector((0, 0, -1)), distance=1.0)
                hz.append(h[1].z if h[0] else None)
            if all(z is not None and .02 <= w.z - z <= .6 for w, z in zip(wz, hz)):
                for v, w, z in zip(vs, wz, hz):
                    v.co = Mi @ Vector((w.x, w.y, z + .01))
                rep['parts'] += 1
                rep['max_drop'] = round(max(rep['max_drop'], max(w.z - z for w, z in zip(wz, hz))), 3)
                if len(rep['at']) < 40:
                    rep['at'].append([round(wz[0].x, 1), round(wz[0].y, 1), round(max(w.z - z for w, z in zip(wz, hz)), 2)])
        bm.to_mesh(o.data)
        bm.free()
    for o in marks:
        o.hide_viewport = False
    return rep


REPORT['markings_draped_r16'] = drape_markings()
log('markings draped (R16)', REPORT['markings_draped_r16'])


# round 16 (support_r16.py 浮空): where the base map's guardrail posts were cut (kerb / pad / bus-bay re-lays), a few rail
# beams were left with no post under them (low views: X 8 Y 341, X -213 Y 169, zone B X -52 Y -990: 0.6 - 0.7 m in
# the air). A rail island (under 0.15 m tall, off the ground) with no post within 0.25 m of its axis and nothing 0.3 m
# under it gets posts every ~2 m down to the surface below (a guardrail stands on posts); with no surface: removed.
def drop_orphan_rails():
    from mathutils import kdtree
    rep = dict(removed=0, at=[])
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    scn_ = bpy.context.scene
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.split('.')[0] == 'PHASE03D_GUARDRAILS']:
        Mw = o.matrix_world
        bm = bmesh.new()
        bm.from_mesh(o.data)
        isl = islands_of(bm)
        info = []
        for fs in isl:
            vs = {v for f in fs for v in f.verts}
            ws = [Mw @ v.co for v in vs]
            info.append((fs, ws, max(w.z for w in ws) - min(w.z for w in ws)))
        posts = [w for fs, ws, h in info if h >= .15 for w in ws]
        if not posts:
            bm.free()
            continue
        kd = kdtree.KDTree(len(posts))
        for i, w in enumerate(posts):
            kd.insert(w, i)
        kd.balance()

        def held(ws):
            # a post vertex near the beam's axis anywhere along it (the beam is a long box: its own vertices are only at
            # its ends): sample the beam's centre line every 0.25 m
            c = sum(ws, Vector()) / len(ws)
            far = max(ws, key=lambda w: (w - c).length)
            ax = (far - c)
            n = max(2, int(ax.length * 2 / .25))
            pts = [c + ax * (2 * k / n - 1) for k in range(n + 1)]
            if any(kd.find(p)[2] <= .25 for p in pts):
                return True
            # posts of another object (bollards, kerb walls, the parapet the rail tops): anything 0.3 m under the beam
            zb = min(w.z for w in ws) - .005
            for p in pts:
                h = scn_.ray_cast(dg, Vector((p.x, p.y, zb)), Vector((0, 0, -1)), distance=.3)
                if h[0]:
                    return True
            return False
        kill, new_posts = [], []
        Mi = Mw.inverted()
        for fs, ws, h in info:
            if h < .15 and min(w.z for w in ws) > .3 and not held(ws):
                c = sum(ws, Vector()) / len(ws)
                far = max(ws, key=lambda w: (w - c).length)
                ax = Vector((far.x - c.x, far.y - c.y, 0))
                zb = min(w.z for w in ws) + .01
                L = 2 * ax.length
                n = max(1, int(round((L - .2) / 2.0)))
                feet = []
                for k in range(n + 1):
                    p = c + ax * ((2 * k / n - 1) * (L - .2) / L)
                    hit = scn_.ray_cast(dg, Vector((p.x, p.y, zb - .02)), Vector((0, 0, -1)), distance=2.0)
                    feet.append((p, hit[1].z if hit[0] else None))
                if all(z is not None for _p, z in feet):
                    new_posts += [(p, z, zb, fs[0].material_index) for p, z in feet]
                    rep['posted'] = rep.get('posted', 0) + 1
                else:
                    kill += fs
                    rep['removed'] += 1
                if len(rep['at']) < 40:
                    rep['at'].append([round(c.x, 1), round(c.y, 1), round(c.z, 2)])
        if kill:
            bmesh.ops.delete(bm, geom=list(set(kill)), context='FACES')
        for p, z0, z1, mi in new_posts:        # 8 cm steel posts from the ground (5 cm in) to the beam's underside (into it)
            r_ = .04
            vs = [bm.verts.new(Mi @ Vector((p.x + dx, p.y + dy, zz))) for zz in (z0 - .05, z1)
                  for dx, dy in ((-r_, -r_), (r_, -r_), (r_, r_), (-r_, r_))]
            for q in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)):
                f = bm.faces.new([vs[i] for i in q])
                f.material_index = mi
        if kill or new_posts:
            bm.to_mesh(o.data)
        bm.free()
    return rep


REPORT['orphan_rails_r16'] = drop_orphan_rails()
log('orphan rails (R16)', REPORT['orphan_rails_r16'])

# ground pass (2026-12-13): road markings (left-hand traffic), L-gutters and grates, signals, tree pits (city_surface.py)
REPORT['streets_r17'] = {}
CSF.streets(M, SITE_COLL, EMPTIES, REPORT['streets_r17'])
log('streets r17', REPORT['streets_r17'])
# environment pass 2 (2026-12-14): parking, parks, street furniture, traffic, shore railing (city_env.py)
REPORT['env_r18'] = {}
CE.place(M, SITE_COLL, EMPTIES, REPORT['env_r18'])
log('environment r18', {k: v for k, v in REPORT['env_r18'].items() if k != 'placed'})
log('environment r18 placed', REPORT['env_r18'].get('placed'))
# detail pass 4: facade panel joints / copings / downpipes / louvres / service doors, then the detail meshes
REPORT['detail_p4']['facades'] = {}
CD.facades(REPORT['detail_p4']['facades'])
REPORT['detail_p4']['road_edges'] = {}
CD.road_edges(REPORT['detail_p4']['road_edges'])
DETAIL_COLL = bpy.data.collections.new('ODAIBA2027_DETAIL')
scn.collection.children.link(DETAIL_COLL)
DETAIL_OBJS = CD.finish_detail(DETAIL_COLL)
log('detail p4', {k: v for k, v in REPORT['detail_p4'].items() if k not in ('viaduct_strip', 'viaduct')}, CD.STATE['rep'].get('finish'))

# ------------------------------------------------------------------------------------------------ 7. zones and final objects

final = {}
for o in list(bpy.data.objects):
    if o.type != 'MESH':
        continue
    g = o.get('z27_group', 'misc')
    if g in ('lot', 'fuji', 'detail') or g.startswith('site:'):
        continue
    b = bbox(o)
    if b[2] < C.ZONE_A[2] < b[3]:
        bisect(o, Vector((0, C.ZONE_A[2], 0)), Vector((0, 1, 0)))
    if b[0] < C.ZONE_A[0] < b[1]:
        bisect(o, Vector((C.ZONE_A[0], 0, 0)), Vector((1, 0, 0)))
    if b[0] < C.ZONE_A[1] < b[1]:
        bisect(o, Vector((C.ZONE_A[1], 0, 0)), Vector((1, 0, 0)))
    ob_b = split_faces(o, lambda f: C.zone_of(*f.calc_center_median().xy) == 'B', o.name + '_B')
    if len(o.data.polygons):
        final.setdefault(('A', g), []).append(o)
    else:
        bpy.data.objects.remove(o, do_unlink=True)
    if ob_b:
        final.setdefault(('B', g), []).append(ob_b)
names = {}
for (z, g), obs in sorted(final.items()):
    ob = join(obs, f'Z27_{z}_{g}')
    if g in ('ground', 'roads'):
        REPORT['steps'].setdefault('ngons_ear_clipped', {})[ob.name] = CG.triangulate_ngons(ob)
        ob.data.validate()      # ground pass: duplicate faces left by the cuts / ear clipping (glTF export warned)
    names[ob.name] = len(ob.data.polygons)
log('base objects', names)

# pass 5 (2026-12-13): conflicts fixed at the source on the joined city (city_resolve.py, city_fujiedge.py; why in each)
REPORT['resolve_p5'] = {}
_obj = bpy.data.objects
_roads = [o for o in _obj if o.type == 'MESH' and o.name.startswith('Z27_') and o.name.endswith('_roads')]
_rbvh = CRS.road_bvh(_roads)
if _obj.get('Z27_A_hilton'):
    CRS.hilton_deck(_obj['Z27_A_hilton'], _rbvh, REPORT['resolve_p5'])
    CRS.lift_soffits(_obj['Z27_A_hilton'], _rbvh, REPORT['resolve_p5'], key='hilton_w_soffit')
    if _obj.get('Z27_A_transit'):   # pass 6: the station walkway deck reaches the hotel instead of stopping mid-air
        CRS.hilton_walk_deck(_obj['Z27_A_transit'], _obj['Z27_A_hilton'], _rbvh, REPORT['resolve_p5'])
CRS.blocks_off_roads([o for o in _obj if o.type == 'MESH' and o.name.startswith('Z27_') and o.name.endswith('_blocks')], _rbvh, REPORT['resolve_p5'])
_W = CX.World([o for o in _obj if o.type == 'MESH' and CX.is_building(o)])
CRS.hidden_roads(_roads, _W, CX.inside, CX.face_samples, REPORT['resolve_p5'])
CRS.orphan_roads(_roads, _W, CX.inside, CX.face_samples, REPORT['resolve_p5'])
CRS.trim_links([o for o in _obj if o.type == 'MESH' and o.get('z27_group') == 'links'], _W, CX.inside, CX.bld_name, REPORT['resolve_p5'])
CRS.trees_off_buildings(EMPTIES, _W, CX.inside, REPORT['resolve_p5'])
_vp_objs, _vp_legit = CRS.garage_portals(_roads, _W, CX.inside, CX.bld_name, SITE_COLL, REPORT['resolve_p5'])
_gv, _gf = [], []
for _o in _obj:
    if _o.type == 'MESH' and _o.name.startswith('Z27_') and _o.name.endswith(('_ground', '_roads')):
        _b = len(_gv)
        _gv += [_o.matrix_world @ v.co for v in _o.data.vertices]
        _gf += [[_b + i for i in p.vertices] for p in _o.data.polygons if p.normal.z > .7]
CRS.seat_blocks([o for o in _obj if o.type == 'MESH' and o.name.startswith('Z27_') and o.name.endswith('_blocks')],
                BVHTree.FromPolygons(_gv, _gf), REPORT['resolve_p5'])
# car-park asphalt is in the _ground meshes (material z27_road), the streets in _roads: aprons cut both
_lots = _roads + [o for o in _obj if o.type == 'MESH' and o.name.startswith('Z27_') and o.name.endswith('_ground')]
_ap_objs = CRS.building_aprons([o for o in _obj if o.type == 'MESH' and o.name.startswith('Z27_') and
                                (o.name.endswith('_blocks') or (o.get('z27_group') == 'site:teleport' and CX.is_building(o)))],
                               _lots, CRS.road_bvh(_lots), EMPTIES, SITE_COLL, SITE_COLL, REPORT['resolve_p5'])
CRS.pier_islands(REPORT['detail_p4']['viaduct'].get('pier_pts', []), CRS.road_bvh(_roads), SITE_COLL, REPORT['resolve_p5'])
# the last road ends against walls (L-block inner corners, the AQUA CiTY corner): kerbed pavement strips
_ws_objs = CRS.wall_strips(_lots, CX.World([o for o in _lots]), _W, CX.bld_name, CX.ROAD_MATS, _lots, SITE_COLL, REPORT['resolve_p5'], portals=_vp_legit)
# a cut can leave the next edge along the same wall facing it: one more sweep over the cut surfaces
_ws2 = {}
_ws_objs += CRS.wall_strips(_lots, CX.World([o for o in _lots]), _W, CX.bld_name, CX.ROAD_MATS, _lots, SITE_COLL, _ws2, name='Z27_A_wall_strips_2', portals=_vp_legit)
REPORT['resolve_p5']['wall_strips_pass2'] = _ws2.get('wall_strips')
REPORT['fuji_edge_p5'] = {}
_cut_objs = [o for o in _obj if o.type == 'MESH' and o.name.startswith('Z27_') and o.name.endswith(('_roads', '_ground', '_furniture'))]
FE_OBJS, _fe_det, CLASH_LEGIT = CFE.run(REPORT['fuji_edge_p5'], _roads, _cut_objs, DETAIL_OBJS, EMPTIES, SITE_COLL, DETAIL_COLL)
DETAIL_OBJS += _fe_det
CLASH_LEGIT += _vp_legit
# pass 5: the hotel quarter -- Hilton arrival court, Grand Nikko west door, station plaza (city_hotels.py)
REPORT['hotels_p5'] = {}
_h_city, _h_det = CH.run(M, SITE_COLL, DETAIL_COLL, EMPTIES, REPORT['hotels_p5'])
DETAIL_OBJS += _h_det
log('hotels p5', REPORT['hotels_p5'])
# trees placed since the first sweep (hotel court, plaza) and any the deck / soffit changes brought near a wall
_t2 = {}
CRS.trees_off_buildings(EMPTIES, _W, CX.inside, _t2)
REPORT['resolve_p5']['trees_in_buildings_removed_2'] = _t2.get('trees_in_buildings_removed')
# pass 6 (2026-12-13): the road network as data from OSM (lanes on the drawn asphalt) and the 台場アンダーパス under the
# Fuji TV building (city_roadnet.py) -> odaiba2027_roadnet.json; the corridor surface inside the trough is cut
# pass 6: surface car parks on their OSM outlines (city_lots.py): lot asphalt outside them back to lawn, OSM lot area
# the masterplan left as lawn becomes lot asphalt, trees standing there go
_lots_rep = {}
LOTS.run(_lots_rep, EMPTIES)
REPORT['lots_p6'] = _lots_rep.get('lots_p6')
log('lots p6', REPORT['lots_p6'])
REPORT['roadnet_p6'] = {}
_rn_cut = [o for o in _obj if o.type == 'MESH' and o.name.startswith('Z27_') and
           (o.name.endswith(('_roads', '_ground', '_aprons', '_forecourt', '_furniture', '_islands')) or 'wall_strips' in o.name)]
_rn_cut += [o for o in DETAIL_OBJS if o.type == 'MESH' and o.name in bpy.data.objects]
_rn = RN.run(F.footprint(), REPORT['roadnet_p6'], SITE_COLL, DETAIL_COLL, EMPTIES, _rn_cut,
             hotel_drive=REPORT.get('hotels_p5', {}).get('hilton_drive_geo'))
DETAIL_OBJS += [o for o in _rn[4] if o.name.startswith('D27_')]
RN_SEA = REPORT['roadnet_p6'].pop('_sea_mask', [])
log('roadnet p6', {k: v for k, v in REPORT['roadnet_p6'].items() if k not in ('removed_junctions', 'underpass')}, REPORT['roadnet_p6']['underpass'])
# pass 7 (2026-12-13): the Fuji TV plaza re-zoned round the locked building (city_plaza7.py), and the two DiverCity-side
# surface car parks rebuilt from their OSM outlines as the only source (city_lot7.py; writes roadnet 'parking')
REPORT['plaza_p7'] = {}
_p7_city, _p7_det = P7PLAZA.run(F.footprint(), REPORT['plaza_p7'], EMPTIES, SITE_COLL, DETAIL_COLL)
DETAIL_OBJS += _p7_det
log('plaza p7', {k: v for k, v in REPORT['plaza_p7'].items() if k != 'tints'})
REPORT['lots_p7'] = {}
P7LOT.run(REPORT['lots_p7'], EMPTIES, SITE_COLL, TEX_DIR, RN.OUT_PATH, LOTS.OSM)
log('lots p7', {k: {kk: vv for kk, vv in v.items() if kk not in ('rows_dbg', 'spines_dbg')} for k, v in REPORT['lots_p7'].get('lots', {}).items()},
    REPORT['lots_p7'].get('roadnet'))
# pass 8 (2026-12-14): what the earlier passes left on ground passes 6 / 7 re-zoned (city_fix8.py): site props off the
# underpass, stacked road layers, marks / car-park kit on lawn or over the trough, lone kerbs, lot-surface normals, and
# the 19:08 lawn / asphalt grade round the DiverCity car parks (was applied to the files only)
import city_fix8 as FIX8  # noqa: E402
REPORT['fix_p8'] = {}
FIX8.run(REPORT['fix_p8'], EMPTIES, RN.LAST_TG, _lots_rep.pop('_p8_polys', []), RN.OUT_PATH)
log('fix p8', REPORT['fix_p8'])


def _tint_fill():
    """Pass-5 meshes come after retexture(): give them a white 'Col' tint (the z27 materials multiply it), and turn
    zero-alpha corners of faces added to retextured meshes (Hilton deck columns) white -- otherwise they render black."""
    out = {}
    for o in bpy.data.objects:
        if o.type != 'MESH' or not o.name.startswith(('Z27_', 'D27_', 'FUJI27_')):
            continue
        me = o.data
        ca = me.color_attributes.get('Col')
        n = len(me.loops)
        if ca is None:
            ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
            buf = [1.0] * (4 * n)
            for p in me.polygons:                     # the street meshes' own mean tint for asphalt / paving / kerbs
                m = me.materials[p.material_index] if p.material_index < len(me.materials) else None
                t = CH.TINT.get(m.name) if m else None
                if t:
                    for li in p.loop_indices:
                        buf[4 * li:4 * li + 3] = t
            ca.data.foreach_set('color', buf)
            me.color_attributes.active_color_name = 'Col'
            me.color_attributes.render_color_index = me.color_attributes.active_color_index
            out[o.name] = n
            continue
        if ca.domain != 'CORNER' or ca.data_type != 'FLOAT_COLOR':
            continue
        buf = [0.0] * (4 * n)
        ca.data.foreach_get('color', buf)
        k = 0
        for i in range(3, 4 * n, 4):
            if buf[i] == 0.0:
                buf[i - 3:i + 1] = [1.0, 1.0, 1.0, 1.0]
                k += 1
        if k:
            ca.data.foreach_set('color', buf)
            out[o.name] = k
    return out


REPORT['tint_fill_p5'] = _tint_fill()
log('tint fill p5', REPORT['tint_fill_p5'])
log('resolve p5', REPORT['resolve_p5'])
log('fuji edge p5', REPORT['fuji_edge_p5'])

# empties
EMP_COLL = SITE_COLL
for e in EMPTIES:
    o = e.get('obj')
    if o is None:
        o = bpy.data.objects.new(e['name'], None)
        o.empty_display_type = 'PLAIN_AXES'
        o.empty_display_size = 1.5
        o.location = e['loc']
        o.rotation_euler = (0, 0, e['rot'])
        o.scale = (e['scale'],) * 3
        EMP_COLL.objects.link(o)
    o['proxy'] = e['proxy']
    o['species'] = e.get('species') or CT.species_of(e['name'], e['proxy'])     # the library model to instance

# pass 5 (2026-12-13): geometry conflict check (city_clash.py) on the finished city; red markers in their own collection
# -> odaiba2027_collision.glb (viewer toggle), every cluster -> clash_report.json, the summary -> city_report.json
CLASH_COLL = bpy.data.collections.new('ODAIBA2027_CLASH')
scn.collection.children.link(CLASH_COLL)
_segs = REPORT.get('links', {}).get('segments', {})
_segs = [s for s in (_segs.values() if isinstance(_segs, dict) else _segs) if isinstance(s, dict)]
_ends = [p for s in _segs for p in (s.get('pts') or [])[:1] + (s.get('pts') or [])[-1:]]
_vrep = REPORT['detail_p4']['viaduct']
CLASH = {'_piers': _vrep.get('pier_pts', [])}
CX.run(CLASH, _vrep.get('track_pts'), _ends, [tuple(e['loc']) for e in EMPTIES if e['name'].startswith('TREE27_')], CLASH_COLL, legit=CLASH_LEGIT)
CLASH.pop('_piers')
with open(os.path.join(HERE, 'clash_report.json'), 'w', encoding='utf-8') as fh:
    json.dump(CLASH, fh, indent=1, ensure_ascii=False)
REPORT['clash'] = {k: v for k, v in CLASH.items() if k != 'clusters'}
CLASH_OBJS = [o for o in CLASH_COLL.objects]
log('clash', REPORT['clash']['summary'])

# drop unused materials / images
for m in list(bpy.data.materials):
    if m.users == 0:
        bpy.data.materials.remove(m)
for im in list(bpy.data.images):
    if im.users == 0:
        bpy.data.images.remove(im)

# ------------------------------------------------------------------------------------------------ 8. checks

exp = [o for o in SITE_COLL.objects]
mesh_obs = [o for o in exp if o.type == 'MESH']
emp_obs = [o for o in exp if o.type == 'EMPTY']
used_mats = sorted({m.name for o in mesh_obs for m in o.data.materials if m})
used_imgs = set()
for mn in used_mats:
    m = bpy.data.materials[mn]
    for n in m.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image:
            used_imgs.add(n.image.name)
imgs = {n: tuple(bpy.data.images[n].size) for n in sorted(used_imgs)}
tris_total = sum(tris_of(o) for o in mesh_obs)
bad_names = [o.name for o in mesh_obs if not o.name.startswith(('Z27_A_', 'Z27_B_', 'LOT27_', 'FUJI27_'))]
bad_names += [o.name for o in emp_obs if not o.name.startswith(('TREE27_', 'LAMP27_', 'PROP27_', 'FUJI27_HAL223'))]
not_identity = [o.name for o in mesh_obs if o.matrix_world != Matrix.Identity(4)]

# sea lots: no face in the ring or within 15 m
sea = {}
for k in C.SEA_LOTS:
    x, y, d = C.LOTS[k]
    r = d / 2 + C.SEA_CLEAR
    hits = {}
    for o in mesh_obs:
        b = bbox(o)
        if b[1] < x - r or b[0] > x + r or b[3] < y - r or b[2] > y + r:
            continue
        n = sum(1 for p in o.data.polygons if math.hypot(p.center.x - x, p.center.y - y) < r)
        if n:
            hits[o.name] = n
    emp = [o.name for o in emp_obs if math.hypot(o.location.x - x, o.location.y - y) < r]
    sea[k] = dict(radius_checked=r, faces=hits, empties=emp, ok=not hits and not emp)
# land lots
land = {}
for k in C.LAND_LOTS:
    o = LOT_OBJS.get(k)
    x, y, d = C.LOTS[k]
    if o is None:
        land[k] = dict(object=None, ok=False)
        continue
    b = bbox(o)
    outside = sum(1 for p in o.data.polygons if math.hypot(p.center.x - x, p.center.y - y) > d / 2 + .5)
    land[k] = dict(object=o.name, tris=tris_of(o), bbox=[round(v, 1) for v in b], max_z=round(b[5], 2), faces_outside_ring=outside,
                   materials=[m.name for m in o.data.materials], ok=b[5] <= C.LOT_MAX_H + .01)
# named buildings reaching into land rings (kept: spec allows existing named buildings)
intr = {}
for o in mesh_obs:
    g = o.name[6:] if o.name.startswith(('Z27_A_', 'Z27_B_')) else None
    if g not in C.LAYOUT_ID:
        continue
    for k in C.LAND_LOTS:
        x, y, d = C.LOTS[k]
        n = sum(1 for p in o.data.polygons if math.hypot(p.center.x - x, p.center.y - y) < d / 2)
        if n:
            intr.setdefault(k, {})[o.name] = n
# fly-in corridor: 400 m west of HAL223, nothing above 120 m (corridor +- 40 m across)
hx, hy, hz = C.HAL223
fly = {}
for o in mesh_obs:
    if o.name.startswith('FUJI27_'):
        continue
    n = sum(1 for v in o.data.vertices if hx - 400 <= v.co.x <= hx - 1 and abs(v.co.y - hy) <= 40 and v.co.z > 120)
    if n:
        fly[o.name] = n
max_west = max((v.co.z for o in mesh_obs if not o.name.startswith('FUJI27_') for v in o.data.vertices
                if hx - 400 <= v.co.x <= hx - 1 and abs(v.co.y - hy) <= 40), default=0)
hal = bpy.data.objects['FUJI27_HAL223']
REPORT['checks'] = dict(
    meshes=len(mesh_obs), empties=len(emp_obs), tris=tris_total, fuji_tris=fuji_tris, materials=used_mats, materials_n=len(used_mats),
    textures=imgs, textures_n=len(imgs), tex_px_max=max((max(v) for v in imgs.values()), default=0), bad_names=bad_names,
    not_identity=not_identity, sea_lots=sea, land_lots=land, named_in_land_rings=intr, fly_corridor_over_120=fly,
    fly_corridor_max_z=round(max_west, 1), hal223=[round(v, 3) for v in hal.location], hal223_rot=[round(v, 4) for v in hal.rotation_euler],
    trees=sum(1 for o in emp_obs if o.name.startswith('TREE27_')), lamps=sum(1 for o in emp_obs if o.name.startswith('LAMP27_')))
log('checks: meshes', len(mesh_obs), 'tris', tris_total, 'fuji', fuji_tris, 'materials', len(used_mats), 'textures', len(imgs),
    'bad names', bad_names[:5], 'sea', {k: v['ok'] for k, v in sea.items()}, 'land', {k: v.get('max_z') for k, v in land.items()},
    'fly>120', fly, 'west max z', round(max_west, 1))

# ------------------------------------------------------------------------------------------------ 9. preview rig, save, export

PREV = bpy.data.collections.new('ODAIBA2027_PREVIEW')
scn.collection.children.link(PREV)
K.world(scn, 'CITY27')
K.preview_rig(PREV, 'CITY27')
# ground pass (2026-12-13): one model per species (city_trees.py) instead of the kit's preview cones; the same models
# go to odaiba2027_trees.glb for the program to instance at the Empties
proxies, LIB_OBJS = CT.build(M, PREV, 'CITY27')
# environment pass 2: vehicles / furniture library (odaiba2027_props.glb) and the far view (odaiba2027_backdrop.glb)
_pp, PROP_OBJS = CLF.build(M, PREV, 'CITY27')
proxies.update(_pp)
BACK_OBJ, REPORT['backdrop'] = CB.build(M, PREV)
log('backdrop', REPORT['backdrop'])
for lc in bpy.context.view_layer.layer_collection.children[PREV.name].children:
    if '_PROXY_' in lc.name:
        lc.exclude = True
for o in emp_obs:
    if o.get('species') in proxies:
        o.instance_type = 'COLLECTION'
        o.instance_collection = proxies[o['species']]
_lib_tris = CT.tris_per_species(LIB_OBJS)
_lib_tris.update(CT.tris_per_species(PROP_OBJS))
_lib_n = {}
for o in emp_obs:
    if o.get('species') in proxies:
        _lib_n[o['species']] = _lib_n.get(o['species'], 0) + 1
REPORT['tree_library'] = dict(instances=_lib_n, tris_per_model=_lib_tris, instanced_tris=sum(_lib_n[k] * _lib_tris[k] for k in _lib_n),
                              models=len(LIB_OBJS) + len(PROP_OBJS), instances_total=sum(_lib_n.values()),
                              props=sum(v for k, v in _lib_n.items() if k in PROP_OBJS))
log('tree / lamp library', REPORT['tree_library'])
# preview sea (not exported: the program supplies the sea)
bm = bmesh.new()
vs = [bm.verts.new(p) for p in ((-3000, -3000, -.8), (3000, -3000, -.8), (3000, 3000, -.8), (-3000, 3000, -.8))]
bm.faces.new(vs)
# pass 6: the sea plane must not show inside the underpass's open ramps (odaiba2027_roadnet.json underpass.sea_mask;
# the app's sea needs the same mask)
for _q in RN_SEA:
    _x0, _x1 = min(p[0] for p in _q) - .5, max(p[0] for p in _q) + .5
    _y0, _y1 = min(p[1] for p in _q) - .5, max(p[1] for p in _q) + .5
    for _i in range(4):
        _a, _b = Vector(_q[_i]), Vector(_q[(_i + 1) % 4])
        _near = [f for f in bm.faces if CRS._bb_hit(f, _x0, _x1, _y0, _y1)]
        _e = _b - _a
        bmesh.ops.bisect_plane(bm, geom=list({e for f in _near for e in f.edges}) + list({v for f in _near for v in f.verts}) + _near,
                               plane_co=(_a.x, _a.y, 0), plane_no=(_e.y, -_e.x, 0))
_holes = [f for f in bm.faces if any(CRS._inpoly(tuple(f.calc_center_median().xy), [tuple(p) for p in _q]) for _q in RN_SEA)]
bmesh.ops.delete(bm, geom=_holes, context='FACES')
me = bpy.data.meshes.new('PREVIEW_sea')
bm.to_mesh(me)
bm.free()
sm = bpy.data.materials.new('preview_sea')
sm.use_nodes = True
bs = sm.node_tree.nodes['Principled BSDF']
bs.inputs['Base Color'].default_value = (.045, .10, .13, 1)     # pass 2: Tokyo Bay, a greener grey-blue
bs.inputs['Roughness'].default_value = .1
# pass 2: wind ripples (two noise scales into a bump) so the bay reflects the sky in broken streaks, not a flat mirror
_nt = sm.node_tree
_tc = _nt.nodes.new('ShaderNodeTexCoord')
_bump = _nt.nodes.new('ShaderNodeBump')
_bump.inputs['Strength'].default_value = .22
_mix = _nt.nodes.new('ShaderNodeMath')
_mix.operation = 'ADD'
for _sc, _inp in ((.11, 0), (.6, 1)):
    _nz = _nt.nodes.new('ShaderNodeTexNoise')
    _nz.inputs['Scale'].default_value = _sc
    _nz.inputs['Detail'].default_value = 4.0
    _nt.links.new(_tc.outputs['Object'], _nz.inputs['Vector'])
    _nt.links.new(_nz.outputs['Fac'], _mix.inputs[_inp])
_nt.links.new(_mix.outputs[0], _bump.inputs['Height'])
_nt.links.new(_bump.outputs['Normal'], bs.inputs['Normal'])
me.materials.append(sm)
PREV.objects.link(bpy.data.objects.new('PREVIEW_sea', me))
# 2127 civic frame reference (spec: fuji-civic-facade.glb at scale 1.35, location (38.25, -38.2, 0)); hidden, not exported
REF = bpy.data.collections.new('REF_2127_FUJI_FACADE')
scn.collection.children.link(REF)
before_objs = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=os.path.join(C.MODELS, 'fuji-civic-facade', 'fuji-civic-facade.glb'))
for o in set(bpy.data.objects) - before_objs:
    for c in list(o.users_collection):
        c.objects.unlink(o)
    REF.objects.link(o)
    if o.parent is None:
        o.scale = (1.35, 1.35, 1.35)
        o.location = (38.25, -38.2, 0.0)
bpy.context.view_layer.layer_collection.children[REF.name].exclude = True    # tick it on to compare; never exported
REF.hide_render = True
r = scn.render
r.engine = 'BLENDER_EEVEE'
r.resolution_x, r.resolution_y = C.HERO['res']
scn.view_settings.view_transform = 'AgX'
# ground pass (2026-12-13): metered exposure for the sun 4.2 + sky preview light (bridge_views.setup_day, r1 measure)
scn.view_settings.exposure = -1.8
scn.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 2.4
bpy.data.objects['Z27_SUN'].rotation_euler = (math.radians(45), 0, math.radians(340))   # from the SSW (compass 200), 45 deg
for me_ in chapel_before.values():
    me_.use_fake_user = True
# 3D viewports of the saved file: a 0.1 m near plane (the default 0.01 m leaves ~0.5 m depth steps at 300 m, so any two
# surfaces closer than that flicker in the viewport even when the model is clean) and a far plane past the island
for scr in bpy.data.screens:
    for area in scr.areas:
        for sp in area.spaces:
            if sp.type == 'VIEW_3D':
                sp.clip_start, sp.clip_end = 0.1, 6000.0
bpy.ops.wm.save_as_mainfile(filepath=C.OUT_BLEND, compress=True)
log('saved', C.OUT_BLEND)

for o in emp_obs:
    o.instance_type = 'NONE'


def export(key, objs):
    keep = set(objs)
    for o in bpy.context.view_layer.objects:
        o.select_set(o in keep)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=C.OUT_GLB[key], export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_lights=False, export_cameras=False, export_animations=False, export_extras=True,
                              export_image_format='AUTO', export_draco_mesh_compression_enable=False,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    compact_nodes(C.OUT_GLB[key])
    return os.path.getsize(C.OUT_GLB[key])


def compact_nodes(path):
    """Pass 7: node transforms rounded to 0.1 mm / 1e-6 and the JSON chunk written without spaces. The exporter prints
    17 digits per float; with ~6,600 instanced empties (2,300 car-park wheel stops) that was ~1 MB of the 60 MB budget.
    Accessors and the BIN chunk are untouched."""
    import struct
    b = open(path, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]
    J = json.loads(b[20:20 + jl])
    for n in J.get('nodes', []):
        for k, d in (('translation', 4), ('rotation', 6), ('scale', 5)):
            if k in n:
                n[k] = [round(v, d) for v in n[k]]
                n[k] = [int(v) if v == int(v) else v for v in n[k]]
    js = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    js += b' ' * (-len(js) % 4)
    rest = b[20 + jl:]
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + len(rest)) + struct.pack('<I', len(js)) + b'JSON' + js + rest
    open(path, 'wb').write(out)


def zone_obj(o):
    if o.name.startswith('FUJI27_'):
        return 'fuji'
    if o.type == 'EMPTY':
        return 'core' if C.zone_of(o.location.x, o.location.y) == 'A' else 'mid'
    if o.name.startswith('LOT27_'):
        return 'core' if C.zone_of(*C.LOTS[o['lot']][:2]) == 'A' else 'mid'
    return 'core' if o.name.startswith('Z27_A_') else 'mid'


files = {}
for key in ('fuji', 'core', 'mid'):
    objs = [o for o in exp if zone_obj(o) == key]
    files[key] = dict(bytes=export(key, objs), meshes=sum(1 for o in objs if o.type == 'MESH'), empties=sum(1 for o in objs if o.type == 'EMPTY'),
                      tris=sum(tris_of(o) for o in objs if o.type == 'MESH'))
    log('wrote', C.OUT_GLB[key], files[key])
# the library: PROXY27_<species> at the origin, one file (not part of the three city files' spec checks)
for lc in bpy.context.view_layer.layer_collection.children[PREV.name].children:
    if '_PROXY_' in lc.name:
        lc.exclude = False
def export_extra(key, fname, objs):
    for o in bpy.context.view_layer.objects:
        o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[0]
    path = os.path.join(HERE, fname)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_lights=False, export_cameras=False, export_animations=False, export_extras=True,
                              export_image_format='AUTO', export_draco_mesh_compression_enable=False,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    files[key] = dict(bytes=os.path.getsize(path), meshes=len(objs), empties=0, tris=sum(tris_of(o) for o in objs))
    log('wrote', path, files[key])


export_extra('trees', 'odaiba2027_trees.glb', [o for obs in LIB_OBJS.values() for o in obs])
export_extra('props', 'odaiba2027_props.glb', [o for obs in PROP_OBJS.values() for o in obs])
export_extra('backdrop', 'odaiba2027_backdrop.glb', [BACK_OBJ])
export_extra('detail', 'odaiba2027_detail.glb', DETAIL_OBJS)      # detail pass 4: LOD0 close-range layer
if CLASH_OBJS:
    export_extra('collision', 'odaiba2027_collision.glb', CLASH_OBJS)   # pass 5: debug layer (red), not part of the city
for lc in bpy.context.view_layer.layer_collection.children[PREV.name].children:
    if '_PROXY_' in lc.name:
        lc.exclude = True
for o in emp_obs:
    if o.get('species') in proxies:
        o.instance_type = 'COLLECTION'
REPORT['files'] = files
REPORT['checks']['mb_total'] = round(sum(f['bytes'] for f in files.values()) / 1e6, 2)
with open(os.path.join(HERE, 'city_report.json'), 'w', encoding='utf-8') as fh:
    json.dump(REPORT, fh, indent=1, ensure_ascii=False, default=lambda v: list(v) if isinstance(v, (set, tuple)) else str(v))
log('done; total MB', REPORT['checks']['mb_total'])

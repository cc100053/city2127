"""Pass 7 (2026-12-13): the Fuji TV ground plaza re-zoned and re-paved round the locked building.

The building (FUJI27_*: position, tilt, 1.35x, HAL223) is not touched. What changes is the ground round it.
Measured on the pass-6 city (~/city2127-evidence/odaiba2027-pass7/before/plan_fuji_surfaces.png):
  - north and south plazas were one flat granite tone (z27_granite, tinted by the old masterplan), with pave patches
    and D27 granite strips stacked 5-25 cm over it (two surfaces, z-fighting from far away), a lighter patch read as a
    white rectangle on the north plaza;
  - round the base: lawn right up to the plinth on the west and south, a lawn gap (z -0.04) between the plinth and the
    north plaza, an open seam (~0.25 m, sea visible) on the south side, pave over granite on the east;
  - no entrance paving, steps or ramp at the plinth (z 0.54), no rest areas.
Real reference (フジテレビ本社, GSI orthophoto refs/gsi_fuji.jpg, public photos): light warm-grey granite on the
plazas, darker stone bands and entrance fields, a walk round the base, planters with trees and benches at the plaza
edges, open stone in the middle for events.

Rule (as city_lot7): every ground face of the plaza area (the north and south plaza granite, followed by face
adjacency from a seed, the south one clipped to the box round the building; and the 7.5 m walk round the base) is
taken out of its object and the set becomes ONE surface (each face keeps its height); faces stacked on it (pave
patches, D27 strips) and ground under the pass-5 forecourts are deleted. That surface is cut on world-axis lines (the
building is axis-aligned: its frame) and every cell gets a zone:
  A  main plaza            warm-grey granite #C2B5A3, 0.6 m dark bands #777875 on a 12 m grid
  B  walk round the base   light beige stone #D3C8B5 (fine pave), drain channel 0.3-0.6 m off the base (#3D3F41)
  D  entrance fields       dark stone slabs #686D70 at the four doors; the north axis (6 m) out to the plaza apex
  E  escalator landing     B stone, kept free of furniture (north-east, under the deck escalator)
  F  green buffer          2 m lawn where the plaza meets a carriageway, with 6 m openings every 24 m
  G  service / vehicles    the pass-5 forecourt strips stay as they are
  tactile                  guide line along the north axis, warning blocks at its ends (tp27_tactile, 0.3 m tiles,
                           raised 1 cm: real blocks stand 5 mm proud)
Raised parts (one mesh): 3 entrance steps (rise <= 0.16 m) at each door, a 1:13 ramp with a level landing and
handrails at the north door, concrete planters (#A5A39C) with shrubs, trees and timber benches at the plaza edges (the
middle stays open), wayfinding totems; pedestrian lamps round the walk and across the plaza.
No vehicles, no people. run(fuji_poly, rep, empties, coll, dcoll) -> (city objects, detail objects).
"""
import math

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import city_p7lib as L
import z27_kit as K

RING = 7.5               # walk round the base, metres out from the footprint
BOX = (-125.0, 230.0, -305.0, 90.0)       # holds both plazas whole (a clip would leave an old-tint seam)
SEEDS = ((22.0, 40.0), (175.0, -110.0))
BAND, BANDW = 12.0, .6
N_DOOR = (10.0, 34.0)        # door fields on the plinth edges (x for N / S, y for W / E)
S_DOOR = (6.0, 22.0)
WE_DOOR = (-82.0, -72.0)
AXIS = (19.0, 25.0)
TACT_X = 21.85
ESC = (70.0, 142.0)          # escalator landing, north side
BUF, GAP, GAP_EVERY = 2.0, 6.0, 24.0
SRC = 'pass 7 fuji plaza'
COL = dict(A='#C2B5A3', band='#777875', B='#D3C8B5', D='#686D70', drain='#3D3F41', lawn='#657C4B', planter='#A5A39C',
           soil='#4F5E3A')
ZONES = ('A', 'band', 'B', 'D', 'E', 'drain', 'lawn', 'tact')


def _plinth():
    """FUJI27_podium's big up-facing face (z 0.54): its box."""
    o = bpy.data.objects['FUJI27_podium']
    best = None
    for p in o.data.polygons:
        if p.normal.z > .9 and (best is None or p.area > best.area):
            best = p
    vs = [o.matrix_world @ o.data.vertices[i].co for i in best.vertices]
    return (min(v.x for v in vs), max(v.x for v in vs), min(v.y for v in vs), max(v.y for v in vs), sum(v.z for v in vs) / len(vs))


def _rect(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def _islands(ground, seeds, box):
    """Granite faces connected (shared edges) to a seed face, per ground object: {obj: set(face index)}."""
    out = {}
    for o in ground:
        me = o.data
        mats = [m.name if m else '' for m in me.materials]
        if 'z27_granite' not in mats:
            continue
        gi = mats.index('z27_granite')
        mw = o.matrix_world
        bm = bmesh.new()
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        ok = [f for f in bm.faces if f.material_index == gi and f.normal.z > .7]
        # the ground meshes are not welded: neighbours are faces with a vertex at the same place (1 cm)
        at = {}
        for f in ok:
            for v in f.verts:
                c = mw @ v.co
                at.setdefault((round(c.x * 50), round(c.y * 50)), []).append(f)

        def nbrs(f):
            out_ = set()
            for v in f.verts:
                c = mw @ v.co
                kx, ky = round(c.x * 50), round(c.y * 50)
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        out_.update(at.get((kx + dx, ky + dy), ()))
            return out_
        sel = set()
        for sx, sy in seeds:
            best = None
            for f in ok:           # the biggest granite face under the seed point (not the nearest centre: big
                c = mw @ f.calc_center_median()      # triangles have far centres, small stacked pads near ones)
                if c.z > .7:
                    continue
                if L.inpoly(sx, sy, [tuple((mw @ v.co).xy) for v in f.verts]) and (best is None or f.calc_area() > best[0]):
                    best = (f.calc_area(), f)
            if best is None:
                continue
            todo = [best[1]]
            while todo:
                f = todo.pop()
                if f.index in sel:
                    continue
                sel.add(f.index)
                for g in nbrs(f):
                    if g.index not in sel:
                        c = mw @ g.calc_center_median()
                        if box[0] - 40 < c.x < box[1] + 40 and box[2] - 40 < c.y < box[3] + 40 and c.z < .7:
                            todo.append(g)
        bm.free()
        if sel:
            out[o.name] = sel
    return out


def run(fuji_poly, rep, empties, coll, dcoll):
    T = L.Tones()
    mats = dict(granite=T.mat('z27_granite'), pave=T.mat('z27_pave'), slabs=T.mat('z27_slabs'), paint=T.mat('z27_paint'),
                lawn=T.mat('z27_lawn'), tact=T.mat('tp27_tactile') or T.mat('z27_paint'), conc=T.mat('z27_stone'),     # not d27_concrete: its textures would be copied into the core GLB

                wood=T.mat('z27_bench_wood') or T.mat('z27_boards'), steel=T.mat('z27_frame_dark') or T.mat('z27_metal'),
                fascia=T.mat('z27_fascia_navy') or T.mat('z27_metal'), signlit=T.mat('z27_sign_lit') or T.mat('z27_paint'),
                stone=T.mat('z27_stone'))
    tint = dict(A=T.tint('z27_granite', COL['A']), band=T.tint('z27_granite', COL['band']), B=T.tint('z27_pave', COL['B']),
                E=T.tint('z27_pave', COL['B']), D=T.tint('z27_slabs', COL['D']), drain=T.tint('z27_paint', COL['drain']),
                lawn=T.tint('z27_lawn', COL['lawn']), tact=(1.0, 1.0, 1.0), planter=T.tint(mats['conc'].name, COL['planter']),
                soil=T.tint('z27_lawn', COL['soil']), step=T.tint('z27_slabs', COL['D']), white=(1.0, 1.0, 1.0))
    rep['tints'] = {k: [round(c, 3) for c in v] for k, v in tint.items()}
    px0, px1, py0, py1, pz = _plinth()
    xs = [p[0] for p in fuji_poly]
    ys = [p[1] for p in fuji_poly]
    fx0, fx1, fy0, fy1 = min(xs), max(xs), min(ys), max(ys)
    rx0, rx1, ry0, ry1 = fx0 - RING, fx1 + RING, fy0 - RING, fy1 + RING
    rep['plinth'] = [round(v, 2) for v in (px0, px1, py0, py1, pz)]
    rep['footprint'] = [round(v, 2) for v in (fx0, fx1, fy0, fy1)]
    objs = bpy.data.objects
    ground = [o for o in objs if o.type == 'MESH' and o.name.startswith('Z27_') and o.name.endswith('_ground')]
    roads = [o for o in objs if o.type == 'MESH' and o.name.startswith('Z27_') and o.name.endswith('_roads')]
    fore = [o for o in objs if o.type == 'MESH' and 'forecourt' in o.name]
    detail = [o for o in objs if o.type == 'MESH' and o.name.startswith('D27_') and o.name not in ('D27_tactile', 'D27_fuji_bollards')]
    road_bvh, _ = L.face_bvh(roads, lambda o, mn, p: p.normal.z > .7 and BOX[0] - 30 < (o.matrix_world @ p.center).x < BOX[1] + 30
                             and BOX[2] - 30 < (o.matrix_world @ p.center).y < BOX[3] + 30)
    carr_bvh, _ = L.face_bvh(roads, lambda o, mn, p: mn == 'z27_road' and p.normal.z > .7 and -1.5 < (o.matrix_world @ p.center).z < 3
                             and BOX[0] - 30 < (o.matrix_world @ p.center).x < BOX[1] + 30 and BOX[2] - 30 < (o.matrix_world @ p.center).y < BOX[3] + 30)
    fore_bvh, _ = L.face_bvh(fore, lambda o, mn, p: p.normal.z > .7)
    # ---- 1. which ground faces make the plaza
    isl = _islands(ground, SEEDS, BOX)
    rep['island_faces'] = {k: len(v) for k, v in isl.items()}
    ring_out = _rect(rx0, rx1, ry0, ry1)
    plinth_r = _rect(px0, px1, py0, py1)

    def in_box(c):
        return BOX[0] <= c.x <= BOX[1] and BOX[2] <= c.y <= BOX[3]

    def in_ring(c):
        return rx0 <= c.x <= rx1 and ry0 <= c.y <= ry1 and not (px0 <= c.x <= px1 and py0 <= c.y <= py1)

    def road_near(c):
        """a roads-mesh face (carriageway, sidewalk, kerb) right above or below: the ground there is not plaza"""
        if road_bvh is None:
            return False
        for d in (L.UP, L.DOWN):
            h = road_bvh.ray_cast(c + d * -.001, d, .6)
            if h[0] is not None:
                return True
        return False

    def under_fore(c):
        return fore_bvh is not None and fore_bvh.ray_cast(c + L.DOWN * .05, L.UP, .6)[0] is not None
    surf = L.Surf()
    sbm = surf.bm
    taken = 0.0
    dropped = {'under_forecourt_m2': 0.0, 'over_road_m2': 0.0}
    # the pass-6 underpass lid (planted top, z ~ -0.35) reaches the base on the south and west: inside the ring its top
    # is walk like any ground there (one layer; the tunnel below keeps its walls and floor)
    lid = [o for o in objs if o.type == 'MESH' and o.name.startswith('Z27_') and 'underpass' in o.name]
    for o in ground + lid:
        is_lid = o in lid
        mw = o.matrix_world
        bb = [mw @ Vector(c) for c in o.bound_box]
        if max(v.x for v in bb) < BOX[0] or min(v.x for v in bb) > BOX[1] or max(v.y for v in bb) < BOX[2] or min(v.y for v in bb) > BOX[3]:
            continue
        sel = isl.get(o.name, set())
        mats_o = [m.name if m else '' for m in o.data.materials]
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(mw)
        bm.normal_update()
        bm.faces.ensure_lookup_table()
        tag =bm.faces.layers.int.new('p7')
        for f in bm.faces:
            f[tag] = 1 if f.index in sel else 0
        # cut the island faces on the box, the ring faces on the ring and plinth edges
        for P_, pick in ((_rect(*BOX), lambda f: f[tag] == 1), (ring_out, lambda f: True), (plinth_r, lambda f: True)):
            for i in range(4):
                a, b = Vector(P_[i]), Vector(P_[(i + 1) % 4])
                e = b - a
                no = Vector((e.y, -e.x)).normalized()
                lo = min(a.x, b.x) - .5, max(a.x, b.x) + .5, min(a.y, b.y) - .5, max(a.y, b.y) + .5
                fs = [f for f in bm.faces if f.normal.z > .5 and pick(f) and max(v.co.x for v in f.verts) >= lo[0] and min(v.co.x for v in f.verts) <= lo[1]
                      and max(v.co.y for v in f.verts) >= lo[2] and min(v.co.y for v in f.verts) <= lo[3] and min(v.co.z for v in f.verts) < .8]
                if not fs:
                    continue
                g = list({x for f in fs for x in f.edges}) + list({x for f in fs for x in f.verts}) + fs
                bmesh.ops.bisect_plane(bm, geom=g, plane_co=(a.x, a.y, 0), plane_no=(no.x, no.y, 0), dist=1e-4)
        take, dead = [], []
        for f in bm.faces:
            if f.normal.z <= .5:
                continue
            c = f.calc_center_median()
            if c.z > .8 or is_lid and c.z < -.8:
                continue
            mn = mats_o[f.material_index] if f.material_index < len(mats_o) else ''
            want = (f[tag] == 1 and in_box(c)) or (in_ring(c) and mn not in ('z27_road', 'z27_water'))
            if not want:
                continue
            if under_fore(c):
                dead.append(f)
                dropped['under_forecourt_m2'] += f.calc_area()
                continue
            if f[tag] != 1 and road_near(c):
                dropped['over_road_m2'] += f.calc_area()
                continue
            take.append(f)
        for f in take:
            nf = surf.poly([tuple(v.co) for v in f.verts])
            if nf is not None:
                taken += f.calc_area()
        if take or dead:
            bmesh.ops.delete(bm, geom=take + dead, context='FACES')
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        bm.faces.layers.int.remove(tag)
        bm.transform(mw.inverted())
        bm.to_mesh(o.data)
        o.data.update()
        bm.free()
    surf.weld()
    rep['taken_m2'] = round(taken)
    rep['dropped'] = {k: round(v) for k, v in dropped.items()}
    # ---- 2. what was stacked on the plaza goes: other ground faces and D27 overlay faces 0-0.4 m over / under it
    pbvh = BVHTree.FromBMesh(sbm)
    rep['stacked_removed_m2'] = {}
    for o in ground + lid + detail:
        mw = o.matrix_world
        bb = [mw @ Vector(c) for c in o.bound_box]
        if max(v.x for v in bb) < BOX[0] or min(v.x for v in bb) > BOX[1] or max(v.y for v in bb) < BOX[2] or min(v.y for v in bb) > BOX[3]:
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(mw)
        dead = []
        for f in bm.faces:
            if f.normal.z <= .7:
                continue
            c = f.calc_center_median()
            if not in_box(c) or c.z > 1.2:
                continue
            # only faces the plaza covers whole (every corner, pulled 5 cm in) go: a face reaching past the plaza edge
            # would leave a hole (round 1 cut 25,000 m2 that way and the sky showed through). Below the plaza only
            # within 5 cm (the z-fight range): a lawn 10 cm under the stone is hidden, not doubled.
            cover = True
            for v in f.verts:
                q = v.co + (c - v.co).normalized() * .05 if (c - v.co).length > .06 else c
                h = pbvh.ray_cast(Vector((q.x, q.y, q.z + .45)), L.DOWN, .9)
                if h[0] is None or not (h[0].z < q.z + .01 or h[0].z - q.z < .05):
                    cover = False
                    break
            if cover:
                dead.append(f)
        if dead:
            rep['stacked_removed_m2'][o.name] = round(sum(f.calc_area() for f in dead), 1)
            # D27 parts standing on the plaza (kerbs, posts) take their side faces with them
            if o.name.startswith('D27_'):
                more = set()
                for f in dead:
                    for e in f.edges:
                        for g in e.link_faces:
                            if g.normal.z <= .7:
                                more.add(g)
                dead = list(set(dead) | more)
            bmesh.ops.delete(bm, geom=dead, context='FACES')
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
            bm.transform(mw.inverted())
            bm.to_mesh(o.data)
            o.data.update()
        bm.free()
    # ---- 3. seams in the walk round the base (no surface at all: the sea showed through): filled on a 0.25 m raster
    rep['seam_fill_m2'] = _fill_seams(surf, ground + roads + [o for o in objs if o.type == 'MESH' and o.name.startswith('Z27_') and
                                                            ('underpass' in o.name or 'forecourt' in o.name)],
                                      (rx0, rx1, ry0, ry1), (px0, px1, py0, py1))
    pbvh = BVHTree.FromBMesh(sbm)
    # ---- 4. zone lines (world axes) and zones
    xl, yl = set(), set()
    for k in range(int(BOX[0] // BAND) - 1, int(BOX[1] // BAND) + 2):
        xl |= {k * BAND - BANDW / 2, k * BAND + BANDW / 2}
    for k in range(int(BOX[2] // BAND) - 1, int(BOX[3] // BAND) + 2):
        yl |= {k * BAND - BANDW / 2, k * BAND + BANDW / 2}
    xl |= {fx0, fx1, fx0 - .3, fx0 - .6, fx1 + .3, fx1 + .6, N_DOOR[0], N_DOOR[1], S_DOOR[0], S_DOOR[1], AXIS[0], AXIS[1], ESC[0],
           TACT_X - .3, TACT_X, TACT_X + .3, TACT_X + .6}
    yl |= {fy0, fy1, fy0 - .3, fy0 - .6, fy1 + .3, fy1 + .6, WE_DOOR[0], WE_DOOR[1]}
    for x in sorted(xl):
        if BOX[0] < x < BOX[1]:
            surf.cut((x, 0), (1, 0))
    for y in sorted(yl):
        if BOX[2] < y < BOX[3]:
            surf.cut((0, y), (0, 1))
    # the underpass lid (lawn, Z27_*_underpass) and road verges (Z27_*_roads lawn / sidewalk) reach into the walk round
    # the base on the west and south: where the plaza lies within 5 cm of the lid, its vertex rises to 6 cm over it
    # (one visible surface, no z-fight); plaza cells a road-mesh face covers whole (0-35 cm over them) go
    ovl = [o for o in objs if o.type == 'MESH' and o.name.startswith('Z27_') and (o.name.endswith('_roads') or 'underpass' in o.name)]
    ov_bvh, ov_tag = L.face_bvh(ovl, lambda o, mn, p: p.normal.z > .7 and rx0 - 2 < (o.matrix_world @ p.center).x < rx1 + 2
                                and ry0 - 2 < (o.matrix_world @ p.center).y < ry1 + 2 and (o.matrix_world @ p.center).z > -1.5)
    lifted, covered = 0, set()
    if ov_bvh is not None:
        for vt in sbm.verts:
            h = ov_bvh.ray_cast(vt.co + L.UP * .35, L.DOWN, .40)
            if h[0] is None:
                continue
            dz = h[0].z - vt.co.z
            if 'underpass' in ov_tag[h[2]][0] and dz > -.05 and dz < .05:
                vt.co.z = h[0].z + .06
                lifted += 1
        def under_road(q):
            h = ov_bvh.ray_cast(q + L.UP * .35, L.DOWN, .40)
            return h[0] is not None and 'underpass' not in ov_tag[h[2]][0] and h[0].z - q.z >= .0

        dead = []
        for f in sbm.faces:
            c = f.calc_center_median()
            pts = [c] + [v.co + (c - v.co).normalized() * .05 for v in f.verts if (c - v.co).length > .06]
            if all(under_road(q) for q in pts):
                dead.append(f)
        bmesh.ops.delete(sbm, geom=dead, context='FACES')
        bmesh.ops.delete(sbm, geom=[v for v in sbm.verts if not v.link_faces], context='VERTS')
        rep['verge_cells_removed'] = len(dead)
    rep['lid_verts_lifted'] = lifted
    pbvh = BVHTree.FromBMesh(sbm)
    zone_ctx = dict(f=(fx0, fx1, fy0, fy1), r=(rx0, rx1, ry0, ry1), carr=carr_bvh)
    for f in sbm.faces:
        f.material_index = ZONES.index(_zone(f.calc_center_median(), zone_ctx))
    n_cells = len(sbm.faces)
    bmesh.ops.dissolve_limit(sbm, angle_limit=math.radians(1.0), use_dissolve_boundaries=False, verts=sbm.verts[:], edges=sbm.edges[:],
                             delimit={'MATERIAL'})
    zl = sbm.faces.layers.int.get('zone')
    area = {}
    for f in sbm.faces:
        f[zl] = f.material_index
        k = ZONES[f[zl]]
        area[k] = area.get(k, 0.0) + f.calc_area()
    rep['cells'] = [n_cells, len(sbm.faces)]
    rep['zone_m2'] = {k: round(v) for k, v in area.items()}
    uvs = dict(granite=L.planar_uv((0, 0), Vector((1, 0)), 4.8), pave=L.planar_uv((0, 0), Vector((1, 0)), 3.0),
               slabs=L.planar_uv((0, 0), Vector((1, 0)), 6.0), paint=L.planar_uv((0, 0), Vector((1, 0)), 4.0),
               lawn=L.planar_uv((0, 0), Vector((1, 0)), 16.0))
    ZM = dict(A=('granite', 'A'), band=('granite', 'band'), B=('pave', 'B'), E=('pave', 'E'), D=('slabs', 'D'), drain=('paint', 'drain'),
              lawn=('lawn', 'lawn'), tact=('slabs', 'D'))

    def style(f):
        mk, tk = ZM[ZONES[f[zl]]]
        return mats[mk], tint[tk], uvs[mk]
    o = L.to_object(sbm, style, 'Z27_A_plaza7', coll, 'fuji_plaza')
    out_city = L.split_by_zone(o, coll)
    # one layer: old ground / lid / verge faces partly under or over the plaza (0-30 cm: z-fight or lawn cutting through
    # the stone) are cut on the plaza outline and the covered parts go. Carriageway and water stay.
    rep['subtracted_m2'] = L.subtract_cover(ground + lid + roads, out_city, BOX,
                                            lambda ob, mn, f: mn not in ('z27_road', 'z27_water'))
    top = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()) if len(o.data.polygons) else None

    def zt(x, y):
        z = L.z_on(top, x, y, 3.0)
        if z is None:
            z = L.z_on(pbvh, x, y, 3.0)
        return z
    # ---- 5. raised parts: steps, ramp, planters, benches, totems, tactile blocks
    Sv = L.Solid()           # city: steps, ramp, planters
    Dv = L.Solid()           # detail: benches, rails, totems
    tiles = L.Surf()         # tactile tiles (own UV per tile)
    tstyle = {}
    rep['steps'] = _steps(Sv, zt, (px0, px1, py0, py1, pz))
    rep['ramp'] = _ramp(Sv, Dv, zt, (px0, px1, py0, py1, pz))
    rep['tactile_tiles'] = _tactile(tiles, tstyle, zt, (fx0, fx1, fy0, fy1), (rx0, rx1, ry0, ry1), pbvh, zone_ctx)
    rep['planters'] = _planters(Sv, Dv, empties, zt, zone_ctx, pbvh)
    rep['totems'] = _totems(Dv, zt, zone_ctx, pbvh)
    rep['lamps'] = _lamps(empties, zt, zone_ctx, pbvh)

    def sty(s):
        kind, part = s
        if kind == 'step':
            return (mats['slabs'], tint['step'], 'top' if part == 'top' else 'side', 1.2)
        if kind == 'planter':
            return (mats['conc'], tint['planter'], 'side', 1.0) if part != 'soil' else (mats['lawn'], tint['soil'], 'top', 4.0)
        if kind == 'wood':
            return (mats['wood'], tint['white'], 'side', 1.0)
        if kind == 'steel':
            return (mats['steel'], tint['white'], 'side', 1.0)
        if kind == 'fascia':
            return (mats['fascia'], tint['white'], 'side', 1.0)
        if kind == 'signlit':
            return (mats['signlit'], tint['white'], 'side', 1.0)
        return (mats['stone'], tint['white'], 'side', 1.0)
    parts = Sv.to_object('Z27_A_plaza7_parts', coll, 'fuji_plaza', sty)
    if parts is not None:
        out_city += L.split_by_zone(parts, coll)
    det = Dv.to_object('D27_plaza7', dcoll, 'fuji_plaza', sty)
    out_det = [det] if det is not None else []
    if tiles.bm.faces:
        tz = tiles.bm.faces.layers.int.get('zone')
        keys = list(tstyle)
        for i, f in enumerate(tiles.bm.faces):
            f[tz] = i
        fn = {i: tstyle[k] for i, k in enumerate(keys)}

        def tsty(f):
            return mats['tact'], tint['tact'], fn[f[tz]]
        # tstyle keyed by creation order == face order
        tob = L.to_object(tiles.bm, tsty, 'Z27_A_plaza7_tactile', coll, 'fuji_plaza')
        out_city.append(tob)
    return out_city, out_det


def _zone(c, ctx):
    x, y = c.x, c.y
    fx0, fx1, fy0, fy1 = ctx['f']
    rx0, rx1, ry0, ry1 = ctx['r']
    in_ring = rx0 <= x <= rx1 and ry0 <= y <= ry1
    if in_ring:
        # distance outside the footprint (0 inside it: between plinth edge and footprint)
        dx = max(fx0 - x, 0.0, x - fx1)
        dy = max(fy0 - y, 0.0, y - fy1)
        d = math.hypot(dx, dy)
        north, south = y > fy1, y < fy0
        west, east = x < fx0, x > fx1
        if north and N_DOOR[0] < x < N_DOOR[1] or south and S_DOOR[0] < x < S_DOOR[1] or (west or east) and WE_DOOR[0] < y < WE_DOOR[1]:
            return 'D'
        if .3 < d < .6:
            return 'drain'
        if north and ESC[0] < x:
            return 'E'
        return 'B'
    # outside the ring: the plazas
    if y > ry1 and AXIS[0] < x < AXIS[1]:
        if TACT_X < x < TACT_X + .3:
            return 'tact'
        return 'D'
    carr = ctx['carr']
    if carr is not None:
        n = carr.find_nearest(Vector((x, y, c.z)), BUF + 1.0)
        if n[0] is not None and math.hypot(n[0].x - x, n[0].y - y) < BUF:
            along_y = abs(n[0].x - x) > abs(n[0].y - y)          # road to the east / west: its edge runs along y
            s = y if along_y else x
            if (s % GAP_EVERY) > GAP:
                return 'lawn'
    if min(abs(x - round(x / BAND) * BAND), abs(y - round(y / BAND) * BAND)) < BANDW / 2:
        return 'band'
    return 'A'


def _fill_seams(surf, objs, ring, plinth):
    """Ring cells (0.25 m) with no surface under them at all (nor a road below: the underpass) get a quad at the
    neighbouring plaza height; runs merged per raster row."""
    rx0, rx1, ry0, ry1 = ring
    px0, px1, py0, py1 = plinth
    bv, _ = L.face_bvh(objs, lambda o, mn, p: p.normal.z > .3 and rx0 - 2 < (o.matrix_world @ p.center).x < rx1 + 2
                       and ry0 - 2 < (o.matrix_world @ p.center).y < ry1 + 2)
    pb = BVHTree.FromBMesh(surf.bm)
    h = .25
    filled = 0.0
    y = ry0 + h / 2
    while y < ry1:
        run = None
        x = rx0 + h / 2
        while x < rx1 + h:
            inside = x < rx1 and not (px0 <= x <= px1 and py0 <= y <= py1)
            gap = False
            if inside:
                o = Vector((x, y, 3.0))
                a = pb.ray_cast(o, L.DOWN, 30.0)[0]
                b = bv.ray_cast(o, L.DOWN, 30.0)[0] if bv else None
                gap = a is None and b is None
            if gap and run is None:
                run = x - h / 2
            if not gap and run is not None:
                xa, xb = run, x - h / 2
                zz = None
                for dd in (.5, 1.0, 2.0):
                    for qx, qy in ((xa - dd, y), (xb + dd, y), ((xa + xb) / 2, y - dd), ((xa + xb) / 2, y + dd)):
                        zz = L.z_on(pb, qx, qy, 3.0)
                        if zz is not None:
                            break
                    if zz is not None:
                        break
                if zz is not None:
                    surf.poly([(xa, y - h / 2, zz), (xb, y - h / 2, zz), (xb, y + h / 2, zz), (xa, y + h / 2, zz)])
                    filled += (xb - xa) * h
                run = None
            x += h
        y += h
    surf.weld()
    return round(filled, 1)


def _steps(S, zt, pl):
    """3 risers (the plinth edge is the top one) at the four doors, treads 0.35 m."""
    px0, px1, py0, py1, pz = pl
    out = []
    doors = [('N', N_DOOR, Vector((0, 1)), py1), ('S', S_DOOR, Vector((0, -1)), py0),
             ('W', WE_DOOR, Vector((-1, 0)), px0), ('E', WE_DOOR, Vector((1, 0)), px1)]
    for name, (a, b), n, edge in doors:
        if n.y != 0:
            pts = lambda d0, d1: _rect(a, b, edge + n.y * d0, edge + n.y * d1) if n.y > 0 else _rect(a, b, edge + n.y * d1, edge + n.y * d0)
            cz = zt((a + b) / 2, edge + n.y * 1.0)
        else:
            pts = lambda d0, d1: _rect(edge + n.x * d0, edge + n.x * d1, a, b) if n.x > 0 else _rect(edge + n.x * d1, edge + n.x * d0, a, b)
            cz = zt(edge + n.x * 1.0, (a + b) / 2)
        if cz is None:
            continue
        rise = pz - cz
        if rise < .2:
            out.append((name, 'flush', round(rise, 2)))
            continue
        k = max(2, int(math.ceil(rise / .16)))
        h = rise / k
        for i in range(1, k):
            S.prism(pts(0.0, .35 * (k - i)), cz - .05, cz + h * i, ('step', 'top'), ('step', 'side'))
        out.append((name, k, round(h, 3)))
    return out


def _ramp(S, D, zt, pl):
    """North door: level landing 1.5 x 1.5 at plinth height, then 1:13 down along +x beside the plinth edge."""
    px0, px1, py0, py1, pz = pl
    y0, y1 = py1, py1 + 1.5
    xa = N_DOOR[1] + .3
    zg = zt(xa + 9.0, y1 + .5)
    if zg is None:
        return None
    rise = pz - zg
    run = max(rise * 13.0, .5)
    xb = xa + 1.5
    xc = xb + run
    S.prism(_rect(xa, xb, y0, y1), zg - .05, pz, ('step', 'top'), ('step', 'side'))
    # sloped top + sides
    S.quad([(xb, y0, pz), (xc, y0, zg + .005), (xc, y1, zg + .005), (xb, y1, pz)], ('step', 'top'))
    S.quad([(xb, y1, zg - .05), (xb, y1, pz), (xc, y1, zg + .005), (xc, y1, zg - .05)], ('step', 'side'))
    S.quad([(xb, y1, zg - .05), (xc, y1, zg - .05), (xc, y0, zg - .05), (xb, y0, zg - .05)], ('step', 'side'))
    # handrail on the open (north) side: posts every 1.5 m, rail at 0.85 m
    x = xb + .2
    while x < xc - .1:
        t = (x - xb) / run
        z = pz + (zg - pz) * t
        D.box(Vector((x, y1 - .08)), Vector((1, 0)), .025, .025, z, z + .9, ('steel', 'p'), ('steel', 'p'))
        x += 1.5
    seg = 6
    for i in range(seg):
        xa_, xb_ = xb + run * i / seg, xb + run * (i + 1) / seg
        za, zb = pz + (zg - pz) * i / seg + .85, pz + (zg - pz) * (i + 1) / seg + .85
        D.quad([(xa_, y1 - .1, za), (xb_, y1 - .1, zb), (xb_, y1 - .1, zb + .05), (xa_, y1 - .1, za + .05)], ('steel', 'p'))
        D.quad([(xa_, y1 - .06, za + .05), (xb_, y1 - .06, zb + .05), (xb_, y1 - .06, zb), (xa_, y1 - .06, za)], ('steel', 'p'))
        D.quad([(xa_, y1 - .1, za + .05), (xb_, y1 - .1, zb + .05), (xb_, y1 - .06, zb + .05), (xa_, y1 - .06, za + .05)], ('steel', 'p'))
    return dict(x=[round(xa, 1), round(xc, 1)], rise=round(rise, 2), slope='1:%.1f' % (run / max(rise, .01)))


def _tactile(tiles, tstyle, zt, fp, ring, pbvh, ctx):
    """Guide line (0.3 m tiles) along the north axis from the walk round the base to the plaza apex, warning blocks
    (3 x 2 tiles) at both ends. Tiles stand 1 cm proud."""
    rx0, rx1, ry0, ry1 = ring
    y = ry1
    ys = []
    while True:
        z = L.z_on(pbvh, TACT_X + .15, y + .15, 3.0)
        if z is None or y > BOX[3]:
            break
        ys.append((y, z))
        y += .3
    if len(ys) < 4:
        return 0

    def tile(x, y, z, kind):
        f = tiles.poly([(x, y, z + .01), (x + .3, y, z + .01), (x + .3, y + .3, z + .01), (x, y + .3, z + .01)])
        if f is None:
            return
        v0 = 0.0 if kind == 'line' else .5

        def fn(co, x=x, y=y, v0=v0):
            return ((co.x - x) / .3, v0 + (co.y - y) / .3 * .5)
        tstyle[len(tstyle)] = fn
    n = 0
    for i, (y, z) in enumerate(ys):
        end = i < 2 or i >= len(ys) - 2
        for dx in ((-.3, 0.0, .3) if end else (0.0,)):
            tile(TACT_X + dx, y, z, 'dot' if end else 'line')
            n += 1
    return n


def _planters(S, D, empties, zt, ctx, pbvh):
    """Planters at the plaza edges on the 12 m grid: 6 x 2.4 m, 0.45 m high, shrubs + 2 trees, a timber bench on the
    side facing the open plaza. Accepted only where the planter and 2.5 m round it are plaza stone (zone A / band)
    and >= 9 m from the north axis and the doors; at most 12, the middle of each plaza left open."""
    fx0, fx1, fy0, fy1 = ctx['f']
    rx0, rx1, ry0, ry1 = ctx['r']
    cand = []
    for gx in range(int(BOX[0] // BAND), int(BOX[1] // BAND) + 1):
        for gy in range(int(BOX[2] // BAND), int(BOX[3] // BAND) + 1):
            c = Vector((gx * BAND + BAND / 2, gy * BAND + BAND / 2))
            if abs(c.x - 22.0) < 12 or (rx0 - 6 < c.x < rx1 + 6 and ry0 - 6 < c.y < ry1 + 6):
                continue
            if K.lot_at(c.x, c.y) or any(K.lot_at(c.x + dx, c.y + dy) for dx in (-12, 12) for dy in (-12, 12)):
                continue
            ok = True
            edge = 99.0
            for dx in (-5.5, -3, 0, 3, 5.5):
                for dy in (-3.7, 0, 3.7):
                    z = L.z_on(pbvh, c.x + dx, c.y + dy, 3.0)
                    if z is None or _zone(Vector((c.x + dx, c.y + dy, z)), ctx) not in ('A', 'band'):
                        ok = False
                        break
                if not ok:
                    break
            if not ok:
                continue
            # distance to the plaza edge: rays 8 directions until no plaza
            for ang in range(0, 360, 45):
                d = Vector((math.cos(math.radians(ang)), math.sin(math.radians(ang))))
                t = 0.0
                while t < 40 and L.z_on(pbvh, *(c + d * t), 3.0) is not None:
                    t += 1.0
                edge = min(edge, t)
            cand.append((edge, c))
    cand.sort(key=lambda t: t[0])           # nearest the edges first: the middle stays open
    placed = []
    for edge, c in cand:
        if len(placed) >= 12 or edge > 20:
            break
        if any((c - p).length < 20 for p in placed):
            continue
        z = zt(c.x, c.y)
        if z is None:
            continue
        placed.append(c)
        S.box(c, Vector((0, 1)), 3.0, 1.2, z - .05, z + .45, ('planter', 'top'), ('planter', 'side'))
        S.box(c, Vector((0, 1)), 2.8, 1.0, z + .45, z + .46, ('planter', 'soil'), ('planter', 'side'))
        for s in (-1, 1):
            L.emp(empties, 'TREE27_compact', c.x, c.y + s * 1.5, z + .46, (c.x * 1.7 + s) % 6.28, 'tree', 'compact', SRC)
        for k in (-2.4, -.8, .8, 2.4):
            L.emp(empties, 'TREE27_shrub', c.x + (.5 if k > 0 else -.5), c.y + k, z + .46, (c.y + k) % 6.28, 'tree', 'shrub', SRC, .8)
        # bench on the long side facing the plaza centre (east / west)
        sx = 1 if c.x < 35 else -1
        q = c + Vector((sx * 1.6, 0))
        D.box(q, Vector((0, 1)), 1.0, .22, z + .40, z + .46, ('wood', 'p'), ('wood', 'p'))
        for s in (-1, 1):
            D.box(q + Vector((0, s * .8)), Vector((0, 1)), .04, .18, z, z + .40, ('steel', 'p'), ('steel', 'p'))
    return [[round(c.x, 1), round(c.y, 1)] for c in placed]


def _totems(D, zt, ctx, pbvh):
    fx0, fx1, fy0, fy1 = ctx['f']
    rx0, rx1, ry0, ry1 = ctx['r']
    want = [(28.5, ry1 + 4.0), (AXIS[1] + 3.5, 60.0), (S_DOOR[1] + 4.0, ry0 - 4.0), (fx1 + RING + 4.0, -70.0)]
    out = []
    for x, y in want:
        z = L.z_on(pbvh, x, y, 3.0)
        if z is None or K.lot_at(x, y):
            continue
        q = Vector((x, y))
        D.box(q, Vector((1, 0)), .45, .12, z, z + 2.4, ('fascia', 'p'), ('fascia', 'p'))
        for s in (-1, 1):
            D.box(q + Vector((0, s * .13)), Vector((1, 0)), .38, .01, z + .9, z + 2.2, ('signlit', 'p'), ('signlit', 'p'))
        out.append([round(x, 1), round(y, 1)])
    return out


def _lamps(empties, zt, ctx, pbvh):
    """LAMP27_pedestrian: round the walk 1 m inside its outer edge every 18 m (not on door fields / the escalator
    landing), and on the plaza at band crossings every 24 m."""
    fx0, fx1, fy0, fy1 = ctx['f']
    rx0, rx1, ry0, ry1 = ctx['r']
    n = 0
    pts = []
    for x in range(int(rx0) + 9, int(rx1), 18):
        pts += [(float(x), ry1 - 1.0, -math.pi / 2), (float(x), ry0 + 1.0, math.pi / 2)]
    for y in range(int(ry0) + 9, int(ry1), 18):
        pts += [(rx0 + 1.0, float(y), 0.0), (rx1 - 1.0, float(y), math.pi)]
    for gx in range(int(BOX[0] // 24), int(BOX[1] // 24) + 1):
        for gy in range(int(BOX[2] // 24), int(BOX[3] // 24) + 1):
            pts.append((gx * 24.0, gy * 24.0, 0.0))
    for x, y, yaw in pts:
        z = L.z_on(pbvh, x, y, 3.0)
        if z is None:
            continue
        zn = _zone(Vector((x, y, z)), ctx)
        if zn not in ('A', 'band', 'B'):
            continue
        if rx0 - 3 < x < rx1 + 3 and ry0 - 3 < y < ry1 + 3 and zn != 'B':
            continue
        if any(K.lot_at(x + dx, y + dy) for dx in (-8, 0, 8) for dy in (-8, 0, 8)):
            continue
        L.emp(empties, 'LAMP27_pedestrian', x, y, z, yaw, 'lamp', 'pedestrian', SRC)
        n += 1
    return n

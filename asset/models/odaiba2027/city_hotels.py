"""Pass 5 (2026-12-13): the Daiba hotel quarter -- Hilton arrival court, Grand Nikko west entrance, station plaza.

What was there (measured on the pass-4 city, topmap.py): the Hilton crescent encloses a 100 x 55 m granite court at
grade (z 0.05, x -355 .. -245, y -80 .. -25), open to the east toward the north-south street at x ~ -225 -- the grey
'centre' of the owner's brief is this ground-level court, not a roof. Between the Hilton's south wing, the Yurikamome
curve and the Grand Nikko lies a bare paved triangle (z 0.3 .. 0.5, x -295 .. -240, y -185 .. -120); the station's
7 m deck reaches its north-east corner (x -240, y -112). Both hotels connect to Daiba station on that deck (hotel
sites: gotokyo.org spot 792, jalan yad311218); the deck links are kept.

Built (city file = the shapes seen from afar, LOD1; detail file = close-range parts):

Hilton arrival court   porte-cochere at the crescent's inner face (canopy 24 x 12 m, clear 5.2 m, 4 columns, fascia
                       with a lit sign panel, soffit downlights); entrance: glazed screen 16 x 4.5 m with mullions,
                       revolving door drum, threshold step + 1:12 ramp with handrails, luggage bay (bollards, marked);
                       one-way turnaround (6.5 m) round a planted island with a fountain basin, taxi bay with yellow
                       box marking, kerbs, edge lines and arrows; a 7 m two-way drive to the east street; garden beds
                       (raised 0.45 m, granite edge, lawn and hedge), paths, benches, lamps, a timber terrace with
                       planters, court trees (library instances).
Grand Nikko west door  canopy 10 x 5 m, glazed doors, sign panel, step and ramp, downlights.
Station plaza          stair + escalator pair + glass lift from the station deck (z 7.0) to the plaza; covered walk to
                       the Nikko door; taxi rank by the street under the viaduct (shelter, seats, sign, yellow bay);
                       planting beds with trees, benches, lamps, wayfinding totems (station / Hilton / Nikko / AQUA
                       CiTY / Fuji TV); paving bands; a lit path to the Hilton's south door (canopy).
No vehicles, no people (owner rule).

run(M, coll, dcoll, empties, rep) -> (city objects, detail objects).
"""
import math
import bpy
from mathutils import Vector

Z_DECK = 7.0
TINT = {}       # material name -> mean 'Col' tint of the city's own faces with it (run() fills it)


def _learn_tints(names):
    """Mean corner tint per material on the retextured street meshes, so new asphalt / kerbs match the old ones."""
    acc = {}
    for o in bpy.data.objects:
        if o.type != 'MESH' or not o.name.startswith('Z27_') or not o.name.endswith(('_roads', '_ground')):
            continue
        me = o.data
        ca = me.color_attributes.get('Col')
        if ca is None or ca.domain != 'CORNER':
            continue
        buf = [0.0] * (4 * len(me.loops))
        ca.data.foreach_get('color', buf)
        for p in me.polygons:
            m = me.materials[p.material_index] if p.material_index < len(me.materials) else None
            if m is None or m.name not in names:
                continue
            a = acc.setdefault(m.name, [0.0, 0.0, 0.0, 0])
            for li in p.loop_indices:
                a[0] += buf[4 * li]
                a[1] += buf[4 * li + 1]
                a[2] += buf[4 * li + 2]
                a[3] += 1
    for k, a in acc.items():
        if a[3]:
            TINT[k] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]


def _mat(name, rgb, rough=.7, emit=None, metal=0.0, alpha=None):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*rgb, 1)
        b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = metal
        if emit:
            b.inputs['Emission Color'].default_value = (*emit, 1)
            b.inputs['Emission Strength'].default_value = 4.0
        if alpha is not None:
            b.inputs['Alpha'].default_value = alpha
    return m


class B:
    """Mesh builder in world coordinates (welded verts)."""

    def __init__(self):
        self.v, self.f, self.m, self.mats, self.key = [], [], [], [], {}

    def mi(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def poly(self, pts, mat):
        idx = []
        for p in pts:
            k = (round(p[0], 3), round(p[1], 3), round(p[2], 3))
            i = self.key.get(k)
            if i is None:
                i = self.key[k] = len(self.v)
                self.v.append(tuple(p))
            idx.append(i)
        if len(set(idx)) >= 3:
            self.f.append(tuple(idx))
            self.m.append(self.mi(mat))

    def box(self, c, ax, ay, hx, hy, z0, z1, mat, top=True, bottom=False):
        """Oriented box: centre c (2D), unit axes ax / ay (2D), half sizes, z range."""
        def P(sx, sy, z):
            q = c + ax * (sx * hx) + ay * (sy * hy)
            return (q.x, q.y, z)
        if top:
            self.poly([P(-1, -1, z1), P(1, -1, z1), P(1, 1, z1), P(-1, 1, z1)], mat)
        if bottom:
            self.poly([P(-1, 1, z0), P(1, 1, z0), P(1, -1, z0), P(-1, -1, z0)], mat)
        for (a0, b0), (a1, b1) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
            self.poly([P(a0, b0, z0), P(a1, b1, z0), P(a1, b1, z1), P(a0, b0, z1)], mat)

    def cyl(self, c, r, z0, z1, mat, n=10, top=True):
        ring = [Vector((c.x + r * math.cos(math.tau * i / n), c.y + r * math.sin(math.tau * i / n))) for i in range(n)]
        for i in range(n):
            a, b = ring[i], ring[(i + 1) % n]
            self.poly([(a.x, a.y, z0), (b.x, b.y, z0), (b.x, b.y, z1), (a.x, a.y, z1)], mat)
        if top:
            self.poly([(p.x, p.y, z1) for p in ring], mat)

    def ring(self, c, r0, r1, z, mat, n=32, a0=0.0, a1=math.tau):
        """Flat annulus (or arc band) at z."""
        for i in range(n):
            t0 = a0 + (a1 - a0) * i / n
            t1 = a0 + (a1 - a0) * (i + 1) / n
            p = [Vector((math.cos(t), math.sin(t))) for t in (t0, t1)]
            self.poly([(c.x + p[0].x * r0, c.y + p[0].y * r0, z), (c.x + p[0].x * r1, c.y + p[0].y * r1, z),
                       (c.x + p[1].x * r1, c.y + p[1].y * r1, z), (c.x + p[1].x * r0, c.y + p[1].y * r0, z)], mat)

    def wall_ring(self, c, r, z0, z1, mat, n=32):
        for i in range(n):
            t0, t1 = math.tau * i / n, math.tau * (i + 1) / n
            a = Vector((c.x + r * math.cos(t0), c.y + r * math.sin(t0)))
            b = Vector((c.x + r * math.cos(t1), c.y + r * math.sin(t1)))
            self.poly([(a.x, a.y, z0), (b.x, b.y, z0), (b.x, b.y, z1), (a.x, a.y, z1)], mat)

    def obj(self, name, coll, group):
        if not self.f:
            return None
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        for m in self.mats:
            me.materials.append(m)
        for p, mi in zip(me.polygons, self.m):
            p.material_index = mi
        uv = me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            for li in p.loop_indices:
                co = me.vertices[me.loops[li].vertex_index].co
                uv.data[li].uv = (co.x / 4.0 + co.z / 4.0, co.y / 4.0)
        # the z27 texture materials multiply a 'Col' corner tint (build_city.retexture): white = the texture as is
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        buf = [1.0] * (4 * len(me.loops))
        for p in me.polygons:
            t = TINT.get(self.mats[p.material_index].name)
            if t:
                for li in p.loop_indices:
                    buf[4 * li:4 * li + 3] = t
        ca.data.foreach_set('color', buf)
        me.color_attributes.active_color_name = 'Col'
        me.color_attributes.render_color_index = me.color_attributes.active_color_index
        me.validate()
        me.update()
        o = bpy.data.objects.new(name, me)
        coll.objects.link(o)
        o['z27_group'] = group
        return o


def _ray(scn, dg, o, d, dist, want=None):
    """Scene ray skipping debug / preview / instance objects; want: z27_group prefix filter."""
    o = Vector(o)
    for _ in range(8):
        ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, o, Vector(d), distance=dist)
        if not ok:
            return None
        if ob.name.startswith(('CLASH', 'PREVIEW', 'REF', 'PROXY')) or (want and not str(ob.get('z27_group', '')).startswith(want)):
            o = loc + Vector(d) * .02
            continue
        return loc, nrm, ob
    return None


def _ground(scn, dg, x, y):
    h = _ray(scn, dg, (x, y, 30.0), (0, 0, -1), 60.0, want=('ground', 'roads'))
    return h[0].z if h else 0.0


def _facade(scn, dg, c, z, angles, want):
    """Nearest facing facade from c among the bearings (deg): (hit point 2D, outward normal 2D, distance)."""
    best = None
    for a in angles:
        d = Vector((math.cos(math.radians(a)), math.sin(math.radians(a)), 0))
        h = _ray(scn, dg, (c.x, c.y, z), d, 90.0, want=want)
        if h is None:
            continue
        n = Vector((h[1].x, h[1].y))
        if n.length < .5:
            continue
        n.normalize()
        face = -n.dot(d.xy)
        dist = (h[0].xy - c).length
        score = dist / max(face, .2)
        if best is None or score < best[3]:
            best = (h[0].xy.copy(), n, dist, score)
    return best


def entrance(C, D, mats, F, n, z, width, depth, clear, cols=True, sign=True, revolving=False):
    """Canopy + glazed entrance at facade point F (outward normal n): canopy roof (city), columns, fascia, sign panel,
    soffit downlights, glass screen, mullions, door drum, threshold step, side ramp with handrails (detail)."""
    a = Vector((-n.y, n.x))
    hw = width / 2
    # canopy slab .5 thick from the facade out to depth, top at z + clear + .5
    cc = F + n * (depth / 2)
    C.box(cc, a, n, hw, depth / 2, z + clear, z + clear + .5, mats['canopy'], bottom=True)
    # fascia band .9 tall round the free edges, dark navy
    for s in (-1, 1):
        C.box(F + n * (depth / 2) + a * (s * (hw + .05)), a, n, .05, depth / 2, z + clear - .2, z + clear + .7, mats['fascia'])
    C.box(F + n * (depth + .05), a, n, hw + .1, .05, z + clear - .2, z + clear + .7, mats['fascia'])
    if sign:
        D.box(F + n * (depth + .12), a, n, min(4.0, hw * .4), .03, z + clear - .05, z + clear + .55, mats['signlit'])
    if cols:
        for s in (-1, 1):
            C.cyl(F + n * (depth - .8) + a * (s * (hw - 1.0)), .35, z, z + clear, mats['canopy'], n=12)
    # soffit downlights every 3 m
    k = -hw + 1.5
    while k < hw:
        j = 1.5
        while j < depth:
            q = F + a * k + n * j
            D.poly([(q.x - .25, q.y - .25, z + clear - .01), (q.x - .25, q.y + .25, z + clear - .01),
                    (q.x + .25, q.y + .25, z + clear - .01), (q.x + .25, q.y - .25, z + clear - .01)], mats['light'])
            j += 3.0
        k += 3.0
    # glass screen 1.2 m less than the canopy each side, 4.5 m tall, .15 off the facade; mullions every 2 m
    gw = hw - 2.0
    D.box(F + n * .2, a, n, gw, .02, z + .15, z + 4.5, mats['glass'], top=False)
    k = -gw
    while k <= gw + 1e-6:
        D.box(F + n * .24 + a * k, a, n, .05, .06, z + .15, z + 4.5, mats['frame'])
        k += 2.0
    D.box(F + n * .24, a, n, gw, .06, z + 4.45, z + 4.6, mats['frame'])
    D.box(F + n * .24, a, n, gw, .06, z + 2.55, z + 2.65, mats['frame'])
    if revolving:
        D.cyl(F + n * 1.5, 1.6, z + .15, z + 2.6, mats['glass'], n=16, top=False)
        D.cyl(F + n * 1.5, 1.7, z + 2.6, z + 2.9, mats['frame'], n=16)
    # threshold platform +.15 (city: it is the drop-off kerb), ramp 1:12 at the +a end, handrails
    C.box(F + n * 2.0, a, n, gw + .5, 2.0, z - .05, z + .15, mats['kerb'])
    r0 = F + n * 2.0 + a * (gw + .5 + .9)
    C.box(r0, a, n, .9, 2.0, z - .05, z + .07, mats['kerb'])
    for s in (-1, 1):
        D.box(r0 + n * (s * 1.95), a, n, .9, .03, z + .85, z + .9, mats['frame'])
    return a


def run(M, coll, dcoll, empties, rep):
    scn = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    _learn_tints({'z27_road', 'z27_granite', 'z27_lawn', 'z27_pave', 'z27_hedge'})
    rep['tints'] = {k: [round(c, 3) for c in v] for k, v in TINT.items()}
    mats = dict(asphalt=bpy.data.materials.get('z27_road'), kerb=bpy.data.materials.get('z27_granite'),
                lawn=bpy.data.materials.get('z27_lawn'), hedge=bpy.data.materials.get('z27_hedge'),
                pave=bpy.data.materials.get('z27_pave'), boards=bpy.data.materials.get('z27_boards'),
                canopy=_mat('z27_canopy_white', (.86, .87, .88), .45), fascia=_mat('z27_fascia_navy', (.06, .09, .16), .5),
                glass=bpy.data.materials.get('z27_glass_GLASS'), frame=_mat('z27_frame_dark', (.16, .17, .18), .4, metal=.6),
                light=_mat('z27_downlight', (.95, .9, .8), .4, emit=(1.0, .9, .75)),
                signlit=_mat('z27_sign_lit', (.9, .92, .95), .4, emit=(.85, .9, 1.0)),
                white=_mat('z27_mark_white', (.82, .82, .80), .6), yellow=_mat('z27_mark_yellow', (.85, .62, .08), .6),
                water=_mat('z27_fountain_water', (.18, .35, .42), .05), steel=_mat('z27_frame_dark', (.16, .17, .18), .4, metal=.6),
                timber=bpy.data.materials.get('z27_boards') or _mat('z27_boards', (.45, .32, .2)),
                bench=_mat('z27_bench_wood', (.42, .30, .19), .6), escal=_mat('z27_escalator', (.55, .56, .58), .35, metal=.5))
    C, D = B(), B()
    trees = []
    # ================================================================ Hilton arrival court
    c0 = Vector((-312.0, -52.0))
    zc = _ground(scn, dg, c0.x, c0.y)
    fac = _facade(scn, dg, c0, zc + 2.0, range(120, 245, 5), want='hilton')
    rep['hilton_court_z'] = round(zc, 2)
    if fac:
        F, n, dist, _s = fac
        a = entrance(C, D, mats, F, n, zc, 24.0, 12.0, 5.2, revolving=True)
        rep['hilton_entrance'] = dict(at=[round(F.x, 1), round(F.y, 1)], facing_deg=round(math.degrees(math.atan2(n.y, n.x)), 1),
                                      canopy_m='24 x 12', clear_m=5.2)
        # turnaround: centre 22 m out from the facade; island r 8 (kerb), drive ring 8 .. 14.5 m
        tc = F + n * 22.0
        zt = _ground(scn, dg, tc.x, tc.y)
        C.ring(tc, 8.0, 14.5, zt + .02, mats['asphalt'], n=28)
        C.wall_ring(tc, 8.0, zt + .02, zt + .17, mats['kerb'], n=28)
        C.ring(tc, 0.0, 8.0, zt + .17, mats['lawn'], n=20)
        C.wall_ring(tc, 14.5, zt - .05, zt + .17, mats['kerb'], n=28)
        # island (detail layer, seen up close): kerb coping, hedge ring, fountain basin r 3.2 with coping, water at
        # +.45 (above the program's sea plane), jet
        D.ring(tc, 7.7, 8.0, zt + .18, mats['kerb'], n=28)
        D.wall_ring(tc, 6.8, zt + .17, zt + 1.0, mats['hedge'], n=20)
        D.wall_ring(tc, 6.2, zt + .17, zt + 1.0, mats['hedge'], n=20)
        D.ring(tc, 6.2, 6.8, zt + 1.0, mats['hedge'], n=20)
        D.wall_ring(tc, 3.2, zt + .17, zt + .65, mats['kerb'], n=20)
        D.ring(tc, 2.8, 3.2, zt + .65, mats['kerb'], n=20)
        D.ring(tc, 0.0, 2.8, zt + .45, mats['water'], n=20)
        D.cyl(tc, .25, zt + .45, zt + 2.2, mats['water'], n=8)
        # markings: edge lines, one-way arrows (counter-clockwise, left-hand traffic), taxi bay outside the ring
        D.ring(tc, 8.25, 8.4, zt + .04, mats['white'], n=36)
        D.ring(tc, 14.1, 14.25, zt + .04, mats['white'], n=36)
        for k in range(4):
            t = math.radians(45 + 90 * k)
            p = tc + Vector((math.cos(t), math.sin(t))) * 11.25
            tg = Vector((math.sin(t), -math.cos(t)))        # pass 6: clockwise -- a Japanese roundabout's sense
            nn = Vector((math.cos(t), math.sin(t)))
            tip, l, r_ = p + tg * 1.6, p - tg * 1.2 + nn * .9, p - tg * 1.2 - nn * .9
            D.poly([(r_.x, r_.y, zt + .04), (tip.x, tip.y, zt + .04), (l.x, l.y, zt + .04)], mats['white'])
        # taxi waiting bay: the outer lane of the loop (r 11.6 .. 14.2) on the side away from the door, +-30 deg, boxed
        # in yellow; a slim TAXI sign post on the outer kerb
        th = math.atan2(n.y, n.x)
        D.ring(tc, 11.6, 11.75, zt + .04, mats['yellow'], n=8, a0=th - math.radians(30), a1=th + math.radians(30))
        for t in (th - math.radians(30), th + math.radians(30)):
            u_ = Vector((math.cos(t), math.sin(t)))
            w_ = Vector((-u_.y, u_.x))
            D.box(tc + u_ * 12.9, u_, w_, 1.3, .08, zt + .02, zt + .04, mats['yellow'])
        sp = tc + n * 15.2
        D.cyl(sp, .06, zt + .17, zt + 2.7, mats['steel'], n=6)
        D.box(sp + Vector((0, 0)), a, n, .45, .04, zt + 2.1, zt + 2.7, mats['signlit'])
        # drive to the east street: from the ring toward +x, 7 m, to the first road hit
        e0 = tc + Vector((14.0, 0))
        x_end = None
        x = e0.x
        while x < e0.x + 140:
            h = _ray(scn, dg, (x, e0.y, 20.0), (0, 0, -1), 40.0, want='roads')
            if h and h[0].z < 2.0 and x > e0.x + 20:
                x_end = x
                break
            x += 1.0
        if x_end:
            L = x_end - e0.x + 1.0
            ax, ay = Vector((1, 0)), Vector((0, 1))
            # pass 6: the drive follows the court's own level in 4 m pieces (one flat box at the ring's z sank under the
            # court paving half way and read as a broken road); kerbs and lines with it
            nseg = max(1, int(math.ceil(L / 4.0)))
            for i in range(nseg):
                m_ = e0 + ax * (L * (i + .5) / nseg)
                zg = _ground(scn, dg, m_.x, m_.y)
                zg = zt if zg is None or abs(zg - zt) > 1.5 else zg
                C.box(m_, ax, ay, L / nseg / 2 + .02, 3.5, zg - .03, zg + .03, mats['asphalt'])
                for s in (-1, 1):
                    C.box(m_ + ay * (s * 3.65), ax, ay, L / nseg / 2 + .02, .15, zg - .05, zg + .18, mats['kerb'])
                    D.box(m_ + ay * (s * 3.25), ax, ay, L / nseg / 2, .07, zg + .03, zg + .05, mats['white'])
                if i % 2 == 0:
                    D.box(m_, ax, ay, 1.5, .06, zg + .03, zg + .05, mats['white'])
            rep['hilton_drive_m'] = round(L, 1)
            rep['hilton_drive_geo'] = dict(ring_c=[round(tc.x, 2), round(tc.y, 2)], ring_r=11.25, start=[round(e0.x, 2), round(e0.y, 2)],
                                           end=[round(x_end + 1.0, 2), round(e0.y, 2)], z=round(zt, 2))
        # luggage bay: marked 6 x 3 m by the door, 4 bollards
        lb = F + n * 5.0 + a * (-9.0)
        for s in (-1, 1):
            D.box(lb + a * (s * 3.0), a, n, .06, 1.5, zc + .15, zc + .17, mats['white'])
        for s in (-1, 1):
            D.box(lb + n * (s * 1.5), a, n, 3.0, .06, zc + .15, zc + .17, mats['white'])
        for k in (-2.25, -.75, .75, 2.25):
            D.cyl(lb + a * k + n * 1.9, .1, zc + .15, zc + 1.0, mats['steel'], n=8)
        # garden: raised beds left and right of the canopy along the facade, timber terrace, benches, lamps, trees
        def _local_face(p0):
            """The crescent curves: the facade point straight behind p0 (ray toward -n), else F's line."""
            h = _ray(scn, dg, (p0.x + n.x * 30, p0.y + n.y * 30, zc + 2.0), (-n.x, -n.y, 0), 60.0, want='hilton')
            return h[0].xy.copy() if h else p0
        for s in (-1, 1):
            bc = _local_face(F + a * (s * 22.0)) + n * 7.5      # 4.5 m clear walk between facade and bed
            C.box(bc, a, n, 7.0, 3.0, zc, zc + .45, mats['kerb'])
            C.box(bc, a, n, 6.8, 2.8, zc + .45, zc + .47, mats['lawn'])
            D.box(bc - n * 1.8, a, n, 6.6, .45, zc + .45, zc + 1.2, mats['hedge'])   # hedge to the facade side
            trees.append((bc + a * (-3.5) + n * .6, zc + .45, 'columnar'))
            trees.append((bc + a * 3.5 + n * .6, zc + .45, 'columnar'))
            for k in (-4.0, 0.0, 4.0):                        # benches on the court side, facing the fountain
                q = bc + n * 3.8 + a * k
                D.box(q, a, n, .9, .25, zc + .4, zc + .48, mats['bench'])
                D.box(q, a, n, .8, .2, zc, zc + .4, mats['steel'])
        terr = _local_face(F + a * (-34.0)) + n * 9.0
        C.box(terr, a, n, 6.0, 5.0, zc, zc + .3, mats['timber'])
        for k in (-4.5, -1.5, 1.5, 4.5):
            D.box(terr + n * 4.6 + a * k, a, n, .9, .3, zc + .3, zc + .9, mats['hedge'])
        for k in range(-3, 4):                                 # lamps along the ring, 4.5 m
            t = math.radians(30 * k + 180) + math.atan2(n.y, n.x)
            q = tc + Vector((math.cos(t), math.sin(t))) * 15.6
            D.cyl(q, .08, zt + .15, zt + 4.5, mats['steel'], n=6)
            D.box(q, a, n, .25, .25, zt + 4.5, zt + 4.7, mats['light'])
        rep['hilton_court'] = dict(turnaround_r=[8.0, 14.5], fountain_r=2.8, taxi_bay='outer lane, 60 deg arc', beds=2, terrace='12 x 10 m')
    # ================================================================ Grand Nikko west door + station plaza
    pc = Vector((-268.0, -150.0))
    zp = _ground(scn, dg, pc.x, pc.y)
    fn = _facade(scn, dg, pc, zp + 2.0, range(-60, 61, 5), want='nikko')
    if fn:
        F2, n2, _d, _s = fn
        z2 = _ground(scn, dg, *(F2 + n2 * 2.0))
        a2 = entrance(C, D, mats, F2, n2, z2, 10.0, 5.0, 4.0)
        rep['nikko_entrance'] = dict(at=[round(F2.x, 1), round(F2.y, 1)], facing_deg=round(math.degrees(math.atan2(n2.y, n2.x)), 1), canopy_m='10 x 5')
    # vertical circulation from the station deck end (-240, -112) down toward the plaza centre
    top = Vector((-241.0, -114.0))
    zt_ = _ray(scn, dg, (top.x, top.y, 12.0), (0, 0, -1), 8.0)
    ztop = zt_[0].z if zt_ and zt_[0].z > 5.0 else Z_DECK
    dirn = (pc - top).normalized()
    side = Vector((-dirn.y, dirn.x))
    rise = ztop - zp
    run = rise / math.tan(math.radians(30))
    C.box(top, dirn, side, 2.5, 4.5, ztop - .5, ztop, mats['pave'], bottom=True)                       # landing
    # stair (2.4 m) on the left, escalator pair (2 x 1.2 m) on the right, as sloped slabs with side walls
    for off, w, mat in ((-2.6, 1.2, mats['pave']), (1.0, .6, mats['escal']), (2.4, .6, mats['escal'])):
        s0 = top + dirn * 2.5 + side * off
        mid = s0 + dirn * (run / 2)
        hx = (dirn * (run / 2)).to_3d()
        hx.z = -rise / 2
        V3 = Vector
        # slab as an inclined box
        corners = []
        for sx, sy, sz in ((-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)):
            q = V3((mid.x, mid.y, (ztop + zp) / 2)) + hx * sx + (side * (w * sy)).to_3d() + V3((0, 0, .15 * sz))
            corners.append(tuple(q))
        C.poly(corners, mat)
        bot = []
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            q = V3((mid.x, mid.y, (ztop + zp) / 2)) + hx * sx + (side * (w * sy)).to_3d() + V3((0, 0, -.6))
            bot.append(tuple(q))
        C.poly(bot[::-1], mats['canopy'])
        for sy in (-1, 1):                                   # side balustrades 1.1 m (glass on escalators)
            p0 = V3((mid.x, mid.y, (ztop + zp) / 2)) + (side * (w * sy)).to_3d()
            pa, pb = p0 - hx, p0 + hx
            C.poly([tuple(pa + V3((0, 0, -.6))), tuple(pb + V3((0, 0, -.6))), tuple(pb + V3((0, 0, 1.1))), tuple(pa + V3((0, 0, 1.1)))],
                   mats['glass'] if mat is mats['escal'] else mats['canopy'])
        if mat is mats['pave']:                              # treads (detail)
            nst = max(1, int(rise / .16))
            for i in range(nst):
                f0 = i / nst
                q = s0 + dirn * (run * (f0 + .5 / nst))
                zz = ztop - rise * (i + 1) / nst
                D.box(q, dirn, side, run / nst / 2, w, zz, zz + .02, mats['kerb'])
    lift = top + side * 6.0
    C.box(lift, dirn, side, 1.4, 1.4, zp, ztop + 3.2, mats['glass'])
    C.box(lift, dirn, side, 1.5, 1.5, ztop + 3.2, ztop + 3.5, mats['canopy'])
    foot = top + dirn * (2.5 + run)
    rep['station_plaza_access'] = dict(deck_z=round(ztop, 2), plaza_z=round(zp, 2), stair_w=2.4, escalators=2, lift='2.8 x 2.8 glass',
                                       run_m=round(run, 1), foot=[round(foot.x, 1), round(foot.y, 1)])
    # covered walk from the stair foot to the Nikko door: canopy 3.5 m wide at 3.4 m on posts every 6 m
    if fn:
        g0 = foot + dirn * 1.5
        g1 = F2 + n2 * 5.5
        L = (g1 - g0).length
        if L > 3.0:
            ax = (g1 - g0).normalized()
            ay = Vector((-ax.y, ax.x))
            cm = (g0 + g1) / 2
            zz = _ground(scn, dg, cm.x, cm.y)
            C.box(cm, ax, ay, L / 2, 1.75, zz + 3.4, zz + 3.6, mats['canopy'], bottom=True)
            k = -L / 2 + .5
            while k <= L / 2:
                for s in (-1, 1):
                    D.cyl(cm + ax * k + ay * (s * 1.6), .09, zz, zz + 3.4, mats['steel'], n=8)
                k += 6.0
            rep['covered_walk_m'] = round(L, 1)
    # plaza: paving bands, beds with trees, benches, lamps, totems
    for k in range(-3, 4):
        q = pc + Vector((k * 6.0, 0))
        D.box(q, Vector((1, 0)), Vector((0, 1)), .3, 22.0, zp + .01, zp + .02, mats['kerb'])
    for off in (Vector((-14, 6)), Vector((-12, -12)), Vector((6, -16))):
        bc = pc + off
        zb = _ground(scn, dg, bc.x, bc.y)
        C.box(bc, Vector((1, 0)), Vector((0, 1)), 4.0, 4.0, zb, zb + .45, mats['kerb'])
        C.box(bc, Vector((1, 0)), Vector((0, 1)), 3.8, 3.8, zb + .45, zb + .47, mats['lawn'])
        trees.append((bc, zb + .45, 'cherry'))
        for s in (-1, 1):
            D.box(bc + Vector((0, s * 4.6)), Vector((1, 0)), Vector((0, 1)), 1.8, .25, zb + .4, zb + .48, mats['bench'])
            D.box(bc + Vector((0, s * 4.6)), Vector((1, 0)), Vector((0, 1)), 1.7, .2, zb, zb + .4, mats['steel'])
    for off in (Vector((-20, -4)), Vector((-4, 8)), Vector((14, 8)), Vector((-6, -24)), Vector((-24, -18))):
        q = pc + off
        zq = _ground(scn, dg, q.x, q.y)
        D.cyl(q, .08, zq, zq + 4.5, mats['steel'], n=6)
        D.box(q, Vector((1, 0)), Vector((0, 1)), .25, .25, zq + 4.5, zq + 4.7, mats['light'])
    totems = [('station', Vector((4, 14))), ('hotels', Vector((-8, 2))), ('aqua_fuji', Vector((2, -8)))]
    for _nm, off in totems:
        q = pc + off
        zq = _ground(scn, dg, q.x, q.y)
        D.box(q, Vector((1, 0)), Vector((0, 1)), .45, .12, zq, zq + 2.4, mats['fascia'])
        for s in (-1, 1):
            D.box(q + Vector((0, s * .13)), Vector((1, 0)), Vector((0, 1)), .38, .01, zq + .9, zq + 2.2, mats['signlit'])
    # taxi rank: the street under the viaduct, NW of the plaza: march to the first road, bay along it
    d_nw = Vector((-.707, .707))
    e = None
    for k in range(4, 70):
        q = pc + d_nw * k
        h = _ray(scn, dg, (q.x, q.y, 9.0), (0, 0, -1), 12.0)
        if h and h[2].get('z27_group') == 'roads' and h[2].data.materials[0] is not None:
            e = q
            break
    if e is not None:
        # the road's direction: perpendicular to the march, along the viaduct curve
        al = Vector((d_nw.y, -d_nw.x))
        ze = _ground(scn, dg, e.x, e.y)
        bay = e + d_nw * 1.6
        for s in (-1, 1):
            D.box(bay + d_nw * (s * 1.4), al, d_nw, 10.0, .08, ze + .02, ze + .04, mats['yellow'])
        sh = e - d_nw * 2.2
        zs = _ground(scn, dg, sh.x, sh.y)
        C.box(sh, al, d_nw, 6.0, 1.5, zs + 2.8, zs + 3.0, mats['canopy'], bottom=True)
        for s in (-1, 1):
            D.cyl(sh + al * (s * 5.5) - d_nw * 1.2, .08, zs, zs + 2.8, mats['steel'], n=6)
        D.box(sh - d_nw * 1.4, al, d_nw, 6.0, .03, zs + .3, zs + 2.4, mats['glass'], top=False)
        D.box(sh - d_nw * .8, al, d_nw, 4.0, .25, zs + .42, zs + .48, mats['bench'])
        D.box(sh + al * 6.6, al, d_nw, .5, .04, zs + 2.0, zs + 2.7, mats['signlit'])
        D.cyl(sh + al * 6.6, .06, zs, zs + 2.7, mats['steel'], n=6)
        rep['taxi_rank'] = dict(at=[round(e.x, 1), round(e.y, 1)], bay_m='20 x 2.8', shelter_m='12 x 3')
    # Hilton south door: lit path from the plaza and a canopy at the wing (bearing ~ north from the plaza west end)
    hs = pc + Vector((-30, 8))
    fh = _facade(scn, dg, hs, _ground(scn, dg, hs.x, hs.y) + 2.0, range(70, 135, 5), want='hilton')
    if fh:
        F3, n3, _d, _s = fh
        z3 = _ground(scn, dg, *(F3 + n3 * 2.0))
        entrance(C, D, mats, F3, n3, z3, 8.0, 4.0, 3.6, cols=False)
        rep['hilton_south_door'] = [round(F3.x, 1), round(F3.y, 1)]
    def _clear(p, z):
        for k in range(8):
            t = math.tau * k / 8
            if _ray(scn, dg, (p.x, p.y, z + 1.2), (math.cos(t), math.sin(t), 0), 1.5) is not None:
                return False
        return True
    kept = [t_ for t_ in trees if _clear(t_[0], t_[1])]
    rep['trees_dropped_near_walls'] = len(trees) - len(kept)
    trees = kept
    for p, z, sp in trees:
        empties.append(dict(name='TREE27_' + sp, loc=(p.x, p.y, z), rot=0.0, scale=1.0, proxy='tree', src='pass 5 hotels'))
    rep['trees_added'] = len(trees)
    co = C.obj('Z27_A_hotels', coll, 'hotels')
    do = D.obj('D27_hotels', dcoll, 'detail')
    rep['tris_city'] = sum(len(p.vertices) - 2 for p in co.data.polygons) if co else 0
    rep['tris_detail'] = sum(len(p.vertices) - 2 for p in do.data.polygons) if do else 0
    return [o for o in (co,) if o], [o for o in (do,) if o]

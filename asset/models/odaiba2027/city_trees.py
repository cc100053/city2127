"""Ground pass (2026-12-13): the tree and lamp library of the 2027 city.

The city GLBs keep the spec contract: trees and lamps are Empties (TREE27_* / LAMP27_*) carrying extras 'proxy'
(tree / lamp / bollard) and now 'species'; the program instances a model per species. Until now the only models were
the kit's preview cones (in the .blend) and nothing at all in the GLB consumer, so the island read treeless. This module
builds one low-poly model per species at the origin:
  trees  columnar  street trees pruned upright (ginkgo / zelkova, Daiba avenues)        ~9 m
         round     broad street / plaza trees (camphor, zelkova)                         ~8 m
         compact   small plaza trees (crape myrtle, dogwood)                             ~5 m
         waterfront  Japanese black pine of the seaside park, leaning, layered pads      ~8 m
         grove     large park camphors (LANDSCAPE_TREE_GROUPS)                            ~10 m
  lamps  road      9 m galvanised pole, single arm, flat LED head (left-hand kerb side)
         pedestrian / bollard  4.5 m post-top lantern (plazas, promenade)
         deck      7.5 m slim white pole with a small head (Daiba / Fuji decks, Commons deck photo)
Crowns: lumpy icospheres with a vertex-colour shade (darker underside and inside), species tints from the Commons park
and street photos (GROUND.md). They go to (a) collections the .blend's Empties instance (Blender previews) and (b)
odaiba2027_trees.glb, one node PROXY27_<species> per model, for the program / viewer to instance (InstancedMesh).
"""
import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import Vector

import tp_textures as T
import z27_geom as G
import z27_kit as K

SPECIES = ('columnar', 'round', 'compact', 'waterfront', 'grove', 'road', 'pedestrian', 'deck',
           # environment pass 2 (2026-12-14): park and verge planting
           'broadleaf', 'cherry', 'shrub', 'hedge', 'flowerbed', 'groundcover', 'grass')
TREES = ('columnar', 'round', 'compact', 'waterfront', 'grove', 'broadleaf', 'cherry', 'shrub', 'hedge', 'flowerbed',
         'groundcover', 'grass')
# species -> (crown colour sRGB, trunk colour sRGB)
TINT = {'columnar': ('#5E8246', '#5B5048'), 'round': ('#4F7540', '#55493F'), 'compact': ('#5C7E44', '#62564B'),
        'waterfront': ('#3F5B37', '#4D433B'), 'grove': ('#486B3C', '#4F443B'),
        # pass 2: zelkova (tall, vase), Somei-yoshino in leaf, tsutsuji / box shrubs, hedges, ground cover, ornamental grass
        'broadleaf': ('#557C41', '#5A4E44'), 'cherry': ('#668A49', '#4A3F38'), 'shrub': ('#3D6133', '#4A4038'),
        'hedge': ('#43673A', '#4A4038'), 'groundcover': ('#4A6D3A', '#4A4038'), 'grass': ('#7E9157', '#6F7A4C'),
        'flowerbed': ('#4F7540', '#4C3E33')}
FLOWERS = {'flower_pink': '#D98AA9', 'flower_yellow': '#E2C34C', 'flower_white': '#EDE9DF', 'bed_rim': '#BDB6A9'}


def _hex(h):
    return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))


def crown_texture(tex_dir):
    """Leaf clusters, 256 px, light (tinted down per species)."""
    rng = np.random.default_rng(83)
    s = 256
    a = np.ones((s, s, 3)) * np.array([.72, .82, .60])
    a += T._noise(rng, s, s, 4, .10)[..., None] * np.array([.8, 1, .6])
    a += T._noise(rng, s, s, 16, .07)[..., None]
    n = rng.random((s, s))
    a[n > .90] *= .62                      # gaps / shade between leaves
    a[n < .05] += .06                      # lit leaf edges
    img = T.save('tex_crown', a, tex_dir)
    px = np.array(img.pixels[:], dtype=np.float32).reshape(s, s, 4)[..., :3]
    return img, tuple(float(v) for v in px.reshape(-1, 3).mean(0))


def materials(M, tex_dir):
    tex, mean = crown_texture(tex_dir)
    M.new('z27_crown', tex=tex, rough=.9, spec=.25).use_fake_user = True    # unused by the city meshes: kept for the library
    for sp, (leaf, bark) in TINT.items():
        M.role(f'crown_{sp}', 'z27_crown', _hex(leaf), mean, uv_scale=2.5)
        M.role(f'trunk_{sp}', 'z27_paint', _hex(bark))
    for r, h in FLOWERS.items():
        M.role(r, 'z27_paint', _hex(h))
    M.role('lamp_pole', 'z27_paint', _hex('#8E9396'))
    M.role('lamp_head', 'z27_paint', _hex('#5F6467'))
    M.role('lamp_white', 'z27_paint', _hex('#D8D5CE'))


def _blob(acc, c, rx, rz, seed, sub=2, lump=.16, shade=(.62, 1.05)):
    """Lumpy ellipsoid crown at c (radii rx, rx, rz); faces into acc with a per-face shade factor stored for colouring."""
    rnd = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    bumps = [(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.6, 1))).normalized(), rnd.uniform(.5, 1.0)) for _ in range(7)]
    for v in bm.verts:
        d = v.co.normalized()
        k = 1.0 + sum(lump * w * max(0.0, d.dot(b)) ** 3 for b, w in bumps) - lump * .35
        k *= 1.0 + rnd.uniform(-.04, .04)
        v.co = Vector((c[0] + d.x * rx * k, c[1] + d.y * rx * k, c[2] + d.z * rz * k * (.82 if d.z < 0 else 1.0)))
    for f in bm.faces:
        pts = [tuple(v.co) for v in f.verts]
        zc = sum(p[2] for p in pts) / len(pts)
        t = max(0.0, min(1.0, (zc - (c[2] - rz)) / (2 * rz)))
        acc.face(pts)
        acc.shade.append(shade[0] + (shade[1] - shade[0]) * t)
    bm.free()


class ShadeAcc(G.Acc):
    """Acc that remembers a shade factor per face (crown underside darker): merged into the vertex tint; pass 4:
    and the crown centre of leaf cards (normals bent outward from it)."""

    def __init__(self, *a, **k):
        super().__init__(*a, **k)
        self.shade = []
        self.ctr = []


def tree(b, sp):
    leaf, bark = b.a('t', f'crown_{sp}'), b.a('t', f'trunk_{sp}')
    if sp == 'columnar':
        G.cyl(bark, (0, 0), .16, -.1, 3.4, n=7, r1=.12)
        _blob(leaf, (0, 0, 5.6), 1.65, 3.2, 11)
        _blob(leaf, (.25, -.15, 7.9), 1.05, 1.3, 12, sub=1)
    elif sp == 'round':
        G.cyl(bark, (0, 0), .2, -.1, 3.0, n=7, r1=.15)
        G.tube(bark, [(0, 0, 3.0), (.8, .3, 4.4)], .1, n=5)
        G.tube(bark, [(0, 0, 3.0), (-.7, -.4, 4.3)], .1, n=5)
        _blob(leaf, (0, 0, 5.2), 3.1, 2.4, 21)
        _blob(leaf, (1.2, .6, 6.4), 1.7, 1.4, 22, sub=1)
        _blob(leaf, (-1.1, -.7, 6.1), 1.6, 1.3, 23, sub=1)
    elif sp == 'compact':
        G.cyl(bark, (0, 0), .11, -.1, 2.0, n=6, r1=.08)
        _blob(leaf, (0, 0, 3.2), 1.7, 1.45, 31)
    elif sp == 'waterfront':
        # black pine: a leaning, kinked trunk, three flat needle pads stepping up and out
        pts = [(0, 0, -.1), (.35, .1, 2.2), (.9, .25, 4.2), (1.2, .2, 6.2)]
        G.tube(bark, pts, .2, n=7, caps=True)
        G.tube(bark, [(.9, .25, 4.2), (-.6, .5, 5.2)], .1, n=5)
        for (x, y, z), rx, rz, s in (((1.3, .2, 6.8), 2.0, .8, 41), ((-.7, .5, 5.5), 1.5, .62, 42), ((2.2, -.5, 5.0), 1.3, .55, 43),
                                     ((.9, .6, 7.7), 1.2, .5, 44)):
            _blob(leaf, (x, y, z), rx, rz, s, sub=2, lump=.22, shade=(.55, 1.05))
    elif sp == 'grove':
        G.cyl(bark, (0, 0), .3, -.1, 3.6, n=8, r1=.22)
        G.tube(bark, [(0, 0, 3.4), (1.3, .4, 5.4)], .14, n=5)
        G.tube(bark, [(0, 0, 3.4), (-1.1, -.6, 5.2)], .14, n=5)
        _blob(leaf, (0, 0, 6.6), 4.0, 2.9, 51)
        _blob(leaf, (1.8, .9, 7.8), 2.3, 1.8, 52, sub=1)
        _blob(leaf, (-1.9, -.8, 7.4), 2.2, 1.7, 53, sub=1)
    elif sp == 'broadleaf':                  # zelkova: limbs fanning up from 2.8 m, a wide vase crown ~12 m
        G.cyl(bark, (0, 0), .3, -.1, 2.8, n=8, r1=.24)
        for k in range(4):
            a = k * 1.57 + .4
            G.tube(bark, [(0, 0, 2.7), (1.9 * math.cos(a), 1.9 * math.sin(a), 6.2)], .12, n=5)
        _blob(leaf, (0, 0, 8.4), 4.4, 3.1, 61)
        _blob(leaf, (2.0, .8, 9.6), 2.4, 1.8, 62, sub=1)
        _blob(leaf, (-1.8, -1.2, 9.2), 2.3, 1.7, 63, sub=1)
    elif sp == 'cherry':                     # low, spreading, a flat wide crown
        G.cyl(bark, (0, 0), .22, -.1, 1.7, n=7, r1=.18)
        for k in range(3):
            a = k * 2.1 + .3
            G.tube(bark, [(0, 0, 1.6), (2.0 * math.cos(a), 2.0 * math.sin(a), 3.4)], .1, n=5)
        _blob(leaf, (0, 0, 4.3), 3.7, 1.7, 71)
        _blob(leaf, (1.5, -.9, 4.9), 2.0, 1.1, 72, sub=1)
    elif sp == 'shrub':                      # tsutsuji clump ~1 m
        _blob(leaf, (0, 0, .5), .95, .55, 81, sub=1, lump=.2, shade=(.7, 1.05))
        _blob(leaf, (.7, .35, .42), .62, .45, 82, sub=1, lump=.2, shade=(.7, 1.05))
        _blob(leaf, (-.55, .45, .38), .55, .4, 83, sub=1, lump=.2, shade=(.7, 1.05))
    elif sp == 'hedge':                      # 2.4 m clipped hedge segment along X, 0.9 m high
        for i, x in enumerate((-.85, 0.0, .85)):
            _blob(leaf, (x, 0, .48), .62, .48, 91 + i, sub=1, lump=.08, shade=(.72, 1.02))
    elif sp == 'groundcover':                # low patch ~3 x 2 m
        for i, (x, y, r) in enumerate(((0, 0, 1.0), (1.0, .4, .8), (-.9, .3, .85), (.2, -.7, .75))):
            _blob(leaf, (x, y, .1), r, .22, 101 + i, sub=1, lump=.15, shade=(.75, 1.0))
    elif sp == 'grass':                      # ornamental grass clump: crossed blades, both sides
        for k in range(5):
            a = k * math.pi / 5
            c, s_ = math.cos(a), math.sin(a)
            for sgn in (1, -1):
                pts = [(-.35 * c, -.35 * s_, 0), (.35 * c, .35 * s_, 0), (.12 * c, .12 * s_, 1.0)]
                leaf.face(pts if sgn > 0 else pts[::-1])
                leaf.shade.append(.85)
    elif sp == 'flowerbed':                  # 2.4 x 1.2 granite planter, flowers in three colours
        rim = b.a('t', 'bed_rim')
        G.prism(rim, [(-1.2, -.6), (1.2, -.6), (1.2, .6), (-1.2, .6)], 0, .38, top=False)
        G.prism(rim, [(-1.08, -.48), (-1.08, .48), (1.08, .48), (1.08, -.48)], .1, .38, top=False)
        G.box(bark, (0, 0, .34), (1.1, 0, 0), (0, .5, 0), (0, 0, .02), faces={'+z'})
        rnd = random.Random(7)
        for i in range(14):
            fl = b.a('t', ('flower_pink', 'flower_yellow', 'flower_white')[i % 3])
            _blob(fl, (rnd.uniform(-.9, .9), rnd.uniform(-.35, .35), .46), .2, .14, 120 + i, sub=1, lump=.1, shade=(.85, 1.0))
        _blob(leaf, (0, 0, .42), .9, .12, 140, sub=1, shade=(.8, 1.0))


# ------------------------------------------------------------------------------------------------ detail pass 4: LOD
# LOD0 (< ~45 m): tapered trunk with a root flare, limbs and twigs on bark texture, 70-260 alpha-tested leaf-spray
# cards (two crossed quads each) filling the crown envelopes, normals bent out from the crown centre; LOD1 (< ~140 m):
# the trunk and main limbs, a third of the cards at 1.6x size; LOD2: the old faceted crowns (tree() above).
# species: trunk height, base radius, limbs, limb length, limb rise, crown envelopes ((x, y, z), rx, rz), card size,
# cards (LOD0, LOD1), flat (pads: cards facing up)
CROWNS = {
    'columnar': dict(h=2.8, r=.16, limbs=6, ll=2.2, rise=.85, env=[((0, 0, 5.6), 1.6, 3.2), ((.25, -.15, 7.9), 1.05, 1.3)], card=1.05, n=(170, 56)),
    'round': dict(h=2.7, r=.2, limbs=5, ll=2.8, rise=.55, env=[((0, 0, 5.2), 3.1, 2.4), ((1.2, .6, 6.4), 1.7, 1.4), ((-1.1, -.7, 6.1), 1.6, 1.3)],
                  card=1.25, n=(200, 66)),
    'compact': dict(h=1.7, r=.11, limbs=4, ll=1.5, rise=.6, env=[((0, 0, 3.2), 1.7, 1.45)], card=.85, n=(100, 34)),
    'grove': dict(h=3.4, r=.3, limbs=6, ll=3.6, rise=.5, env=[((0, 0, 6.6), 4.0, 2.9), ((1.8, .9, 7.8), 2.3, 1.8), ((-1.9, -.8, 7.4), 2.2, 1.7)],
                  card=1.55, n=(260, 86)),
    'broadleaf': dict(h=2.8, r=.3, limbs=5, ll=4.3, rise=.75, env=[((0, 0, 8.4), 4.4, 3.1), ((2.0, .8, 9.6), 2.4, 1.8), ((-1.8, -1.2, 9.2), 2.3, 1.7)],
                      card=1.6, n=(260, 86)),
    'cherry': dict(h=1.7, r=.22, limbs=4, ll=2.9, rise=.35, env=[((0, 0, 4.3), 3.7, 1.7), ((1.5, -.9, 4.9), 2.0, 1.1)], card=1.25, n=(200, 66)),
    'waterfront': dict(h=0.0, r=.2, limbs=0, ll=0, rise=0, env=[((1.3, .2, 6.8), 2.0, .8), ((-.7, .5, 5.5), 1.5, .62), ((2.2, -.5, 5.0), 1.3, .55),
                                                               ((.9, .6, 7.7), 1.2, .5)], card=1.0, n=(150, 50), flat=True),
    'shrub': dict(h=0.0, r=0, limbs=0, ll=0, rise=0, env=[((0, 0, .5), .95, .55), ((.7, .35, .42), .62, .45), ((-.55, .45, .38), .55, .4)],
                  card=.5, n=(60, 22)),
    'hedge': dict(h=0.0, r=0, limbs=0, ll=0, rise=0, env=[((-.85, 0, .48), .62, .48), ((0, 0, .48), .62, .48), ((.85, 0, .48), .62, .48)],
                  card=.45, n=(70, 24)),
    'groundcover': dict(h=0.0, r=0, limbs=0, ll=0, rise=0, env=[((0, 0, .1), 1.0, .22), ((1.0, .4, .1), .8, .2), ((-.9, .3, .1), .85, .2),
                                                                ((.2, -.7, .1), .75, .2)], card=.42, n=(60, 20), flat=True),
}


def _taper(acc, pts, r0, r1, n=8, cap=True):
    """Tapered tube along pts with bark UVs (u around: 1 m of bark per repeat, v up the length)."""
    if len(pts) < 2:
        return
    rings, vs = [], [0.0]
    for i in range(1, len(pts)):
        vs.append(vs[-1] + (Vector(pts[i]) - Vector(pts[i - 1])).length)
    for i, p in enumerate(pts):
        if i == 0:
            t = (Vector(pts[1]) - Vector(pts[0])).normalized()
        elif i == len(pts) - 1:
            t = (Vector(pts[-1]) - Vector(pts[-2])).normalized()
        else:
            t = ((Vector(pts[i]) - Vector(pts[i - 1])).normalized() + (Vector(pts[i + 1]) - Vector(pts[i])).normalized()).normalized()
        ref = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))
        a = t.cross(ref).normalized()
        b = t.cross(a)
        r = r0 + (r1 - r0) * (vs[i] / max(1e-6, vs[-1]))
        rings.append(([Vector(p) + a * (r * math.cos(2 * math.pi * k / n)) + b * (r * math.sin(2 * math.pi * k / n)) for k in range(n)], r))
    for i in range(len(rings) - 1):
        (ra, rr0), (rb, rr1) = rings[i], rings[i + 1]
        circ = 2 * math.pi * (rr0 + rr1) / 2
        for k in range(n):
            m = (k + 1) % n
            u0, u1 = k / n * circ, (k + 1) / n * circ
            acc.face([tuple(ra[k]), tuple(ra[m]), tuple(rb[m]), tuple(rb[k])], [(u0, vs[i]), (u1, vs[i]), (u1, vs[i + 1]), (u0, vs[i + 1])])
            acc.shade.append(1.0)
            acc.ctr.append(None)
    if cap:
        acc.face([tuple(v) for v in rings[-1][0]], [(.5 + .4 * math.cos(2 * math.pi * k / n), .5 + .4 * math.sin(2 * math.pi * k / n)) for k in range(n)])
        acc.shade.append(1.0)
        acc.ctr.append(None)


def _cards(acc, env, count, size, rnd, flat=False, shade=(.58, 1.08)):
    """Leaf-spray cards filling the crown envelopes (volume-weighted), mostly on the outer shell."""
    vols = [rx * rx * rz for _c, rx, rz in env]
    tot = sum(vols)
    for (c, rx, rz), vol in zip(env, vols):
        k = max(4, int(round(count * vol / tot)))
        C = Vector(c)
        for _ in range(k):
            while True:
                d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))
                if .05 < d.length <= 1:
                    break
            d.normalize()
            rad = 1 - .45 * rnd.random() ** 2
            p = C + Vector((d.x * rx * rad, d.y * rx * rad, d.z * rz * rad * (.85 if d.z < 0 else 1)))
            nrm = Vector((d.x, d.y, d.z * (2.0 if flat else 1.0) + (1.2 if flat else .25))).normalized()
            nrm = (nrm + Vector((rnd.uniform(-.35, .35), rnd.uniform(-.35, .35), rnd.uniform(-.2, .35)))).normalized()
            ref = Vector((0, 0, 1)) if abs(nrm.z) < .9 else Vector((1, 0, 0))
            a = nrm.cross(ref).normalized()
            rot = rnd.uniform(0, math.pi)
            a = a * math.cos(rot) + nrm.cross(a) * math.sin(rot)
            b = nrm.cross(a)
            s = size * rnd.uniform(.75, 1.25) / 2
            cell = rnd.randrange(4)
            u0, v0 = .5 * (cell % 2), .5 * (cell // 2)
            uv = [(u0 + .01, v0 + .01), (u0 + .49, v0 + .01), (u0 + .49, v0 + .49), (u0 + .01, v0 + .49)]
            t = max(0.0, min(1.0, (p.z - (C.z - rz)) / (2 * rz)))
            sh = (shade[0] + (shade[1] - shade[0]) * t) * (.8 + .2 * rad)
            for ax1, ax2 in ((a, b), (a, nrm * .8 + b * .2)):
                q = [p - ax1 * s - ax2 * s, p + ax1 * s - ax2 * s, p + ax1 * s + ax2 * s, p - ax1 * s + ax2 * s]
                acc.face([tuple(v) for v in q], uv)
                acc.shade.append(sh)
                acc.ctr.append(tuple(C))


def tree_lod(b, sp, lod):
    """LOD0 / LOD1 model of a tree species (see CROWNS); shrubs and hedges: cards only."""
    cfg = CROWNS[sp]
    rnd = random.Random(sum(ord(ch) * (i + 1) for i, ch in enumerate(sp)) * 10 + lod)
    leaf, bark = b.a('t', f'leafc_{sp}'), b.a('t', f'bark_{sp}')
    n_side = 8 if lod == 0 else 6
    if sp == 'waterfront':
        pts = [(0, 0, -.1), (.35, .1, 2.2), (.9, .25, 4.2), (1.2, .2, 6.2)]
        _taper(bark, [(0, 0, -.1), (0, 0, .15)], .34, .22, n=n_side, cap=False)
        _taper(bark, pts, .22, .12, n=n_side)
        _taper(bark, [(.9, .25, 4.2), (-.2, .4, 4.8), (-.6, .5, 5.2)], .1, .05, n=6)
        _taper(bark, [(1.0, .25, 4.6), (1.8, -.2, 4.9), (2.2, -.5, 5.0)], .09, .04, n=6)
    elif cfg['h'] > 0:
        h, r = cfg['h'], cfg['r']
        # trunk with a root flare and a slight lean; a kink at the crotch
        lean = Vector((rnd.uniform(-.12, .12), rnd.uniform(-.12, .12), 0))
        trunk = [(0, 0, -.1), (0, 0, .12)] + [tuple(Vector((0, 0, h * f)) + lean * f) for f in (.35, .7, 1.0)]
        _taper(bark, trunk[:2], r * 1.75, r * 1.12, n=n_side, cap=False)
        _taper(bark, trunk[1:], r * 1.12, r * .72, n=n_side)
        top = Vector(trunk[-1])
        env = cfg['env']
        for k in range(cfg['limbs']):
            ang = 2 * math.pi * k / cfg['limbs'] + rnd.uniform(-.3, .3)
            c, rx, rz = env[k % len(env)] if k < len(env) else env[0]
            out = Vector((math.cos(ang), math.sin(ang), 0))
            tip = Vector(c) + out * (rx * .55) + Vector((0, 0, rz * .25))
            mid = top.lerp(tip, .5) + Vector((0, 0, cfg['ll'] * .12)) + out * (cfg['ll'] * .08)
            base = top - Vector((0, 0, rnd.uniform(0, h * .15)))
            _taper(bark, [tuple(base), tuple(mid), tuple(tip)], r * .48, r * .12, n=6 if lod == 0 else 5)
            if lod == 0:
                for j in range(2):
                    sa = ang + (j - .5) * 1.1 + rnd.uniform(-.2, .2)
                    so = Vector((math.cos(sa), math.sin(sa), .35)).normalized()
                    st = mid.lerp(tip, .45 + .2 * j)
                    _taper(bark, [tuple(st), tuple(st + so * (cfg['ll'] * .42))], r * .14, r * .04, n=5)
    count = cfg['n'][0 if lod == 0 else 1]
    size = cfg['card'] * (1.0 if lod == 0 else 1.6)
    _cards(leaf, cfg['env'], count, size, rnd, flat=cfg.get('flat', False))


def lamp(b, sp):
    pole, head, lens = b.a('t', 'lamp_pole'), b.a('t', 'lamp_head'), b.a('t', 'lamp')
    if sp == 'deck':
        white = b.a('t', 'lamp_white')
        G.cyl(white, (0, 0), .085, -.05, 7.4, n=8, r1=.06, caps=(False, True))
        G.box(white, (.18, 0, 7.45), (.3, 0, 0), (0, .09, 0), (0, 0, .06))
        G.box(lens, (.28, 0, 7.385), (.16, 0, 0), (0, .06, 0), (0, 0, .006), faces={'-z'})
    elif sp == 'road':
        G.cyl(pole, (0, 0), .11, -.05, 9.0, n=8, r1=.07, caps=(False, True))
        G.tube(pole, [(0, 0, 8.7), (.6, 0, 9.15), (1.9, 0, 9.3)], .05, n=6)
        G.box(head, (2.2, 0, 9.28), (.42, 0, 0), (0, .17, 0), (0, 0, .07))
        G.box(lens, (2.2, 0, 9.20), (.34, 0, 0), (0, .12, 0), (0, 0, .012), faces={'-z'})
    else:
        G.cyl(pole, (0, 0), .07, -.05, 4.0, n=8, caps=(False, True))
        G.cyl(head, (0, 0), .16, 4.0, 4.08, n=10)
        G.cyl(lens, (0, 0), .14, 4.08, 4.42, n=10, caps=(False, False))
        G.cyl(head, (0, 0), .2, 4.42, 4.5, n=10, r1=.05)


def build(M, coll, tag='CITY27'):
    """{species: collection} (excluded from the view layer: Empties instance them) and {species: [mesh objects]}."""
    cols, objs = {}, {}
    detail_roles(M)
    for sp in SPECIES:
        lods = (0, 1, 2) if sp in CROWNS else (2,)
        for lod in lods:
            b = K.B(M)
            orig_a = b.a

            def a(group, role, b=b):
                key = (group, role)
                if key not in b.parts:
                    b.parts[key] = ShadeAcc(uv_scale=M.roles[role][2], smooth=True, smooth_deg=60 if role.startswith(('crown', 'bark')) else 35)
                return b.parts[key]
            b.a = a
            if lod < 2:
                tree_lod(b, sp, lod)
            else:
                (lamp if sp in ('road', 'pedestrian', 'deck') else tree)(b, sp)
            first = lod == lods[0]
            c = bpy.data.collections.new(f'{tag}_PROXY_{sp}' if first else f'{tag}_PROXY_{sp}_lod{lod}')
            coll.children.link(c)
            parts = [(g, r, acc) for (g, r), acc in b.parts.items() if acc.f]
            name = f'PROXY27_{sp}' if first else f'PROXY27_{sp}_lod{lod}'
            ob = K.merged_mesh(name, parts, M, c, None)
            shade_vertex_colours(ob, parts, M)
            bend_leaf_normals(ob, parts)
            ob['species'] = sp
            ob['lod'] = lod if len(lods) > 1 else -1      # -1: one model at every distance
            if first:
                cols[sp] = c
            objs.setdefault(sp, []).append(ob)
            b.a = orig_a
    return cols, objs


def detail_roles(M):
    """Pass 4: leaf-card and bark roles per species on city_detail's d27_leaf / d27_bark."""
    lm = getattr(M, 'leaf_mean', (.6, .7, .5))
    bm = getattr(M, 'bark_mean', (.5, .45, .4))
    for sp, (leaf, bark) in TINT.items():
        M.role(f'leafc_{sp}', 'd27_leaf', _hex(leaf), lm, uv_scale=1.0)
        M.role(f'bark_{sp}', 'd27_bark', _hex(bark), bm, uv_scale=1.0)


def bend_leaf_normals(ob, parts):
    """Leaf cards: vertex normals 65 % away from the crown centre + 35 % the card's own (soft, volumetric crowns)."""
    ctr = []
    for _g, _r, acc in parts:
        c = getattr(acc, 'ctr', [])
        ctr += c if len(c) == len(acc.f) else [None] * len(acc.f)
    me = ob.data
    if len(ctr) != len(me.polygons) or not any(ctr):
        return
    nl = []
    cn = me.corner_normals
    for p, c in zip(me.polygons, ctr):
        fn = p.normal
        for li in p.loop_indices:
            if c is None:
                nl.append(tuple(cn[li].vector))
                continue
            v = me.vertices[me.loops[li].vertex_index].co
            d = (v - Vector(c))
            d.z *= .6
            d = d.normalized() if d.length > 1e-6 else Vector((0, 0, 1))
            if d.dot(fn) < 0:
                fn_ = -fn
            else:
                fn_ = fn
            nl.append(tuple((d * .65 + fn_ * .35).normalized()))
    try:
        me.normals_split_custom_set(nl)
    except Exception:
        pass


def shade_vertex_colours(ob, parts, M):
    """Multiply the merged mesh's vertex tint by the per-face crown shade (parts in merged order)."""
    sh = []
    for _g, _r, acc in parts:
        sh += acc.shade if acc.shade else [1.0] * len(acc.f)
    me = ob.data
    col = me.color_attributes.get('Col')
    if col is None or len(sh) != len(me.polygons):
        return
    for p, k in zip(me.polygons, sh):
        if k == 1.0:
            continue
        for li in p.loop_indices:
            c = col.data[li].color
            col.data[li].color = (min(1.0, c[0] * k), min(1.0, c[1] * k), min(1.0, c[2] * k), c[3])


def species_of(name, proxy):
    """Empty name (TREE27_<kind>[.nnn] / LAMP27_<kind>) -> library species."""
    kind = name.split('.')[0].split('_', 1)[1] if '_' in name else ''
    if proxy == 'tree':
        return kind if kind in TREES else 'round'
    if kind == 'deck':
        return 'deck'
    return 'road' if proxy == 'lamp' else 'pedestrian'


def counts(empties):
    out = {}
    for e in empties:
        sp = species_of(e['name'], e['proxy'])
        out[sp] = out.get(sp, 0) + 1
    return out


def tris_per_species(objs):
    out = {}
    for sp, obs in objs.items():
        n = 0
        for o in obs:
            o.data.calc_loop_triangles()
            n += len(o.data.loop_triangles)
        out[sp] = n
    return out

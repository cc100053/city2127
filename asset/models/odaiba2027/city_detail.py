"""Detail pass 4 (2026-12-13): close-range (5-30 m) engineering detail for the 2027 city.

Generators only; called from build_city.py. Two layers:
  * the three city GLBs (the spec files, 60 MB budget) keep the structure at LOD1: the Yurikamome viaduct rebuilt
    as a real single-track AGT box girder with side walls, piers with cap beams (object Z27_*_viaduct, kit roles,
    no new texture), plus 512 px normal maps on the city's own ground materials;
  * odaiba2027_detail.glb (an extra file like trees / props / backdrop) holds LOD0: the viaduct with textured
    concrete / painted steel, running pads, guide rails, power rails, brackets, expansion and splice joints, the
    maintenance walkway, cable troughs, drains, equipment boxes, bearings and pier footings; deck edge trims,
    decorative stone bands, expansion joints, drain channels, tactile paving, under-deck girders, railing base plates
    and glass clamps; facade panel joints, copings, downpipes, louvres, service doors and the deck entrance fit-out.
The viewer shows the LOD0 viaduct in place of Z27_*_viaduct when the detail file is loaded (bridge_views.py does the
same in Blender renders).

AGT (ゆりかもめ, side-guided rubber-tyred system): concrete running surface with two tyre paths, steel guide rails
(案内軌条) on both side walls, a three-phase power rail set (電車線) on one wall, steel box girders on T piers.
Dimensions not published per section are 暫估 (estimates): see ENVIRONMENT.md 'Detail pass 4'.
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

STATE = dict(b=None, M=None, lod1=None, tracks=[], piers=[], rep={})

Z_RAIL = 14.20            # running surface (masterplan guideway sheet, Daiba station Z_RAIL)
Z_GB = 12.60              # girder bottom (Daiba station Z_GIRDER_BOT)
WALL_IN, WALL_OUT, WALL_H = 1.50, 1.80, .75     # side walls: inner face, outer face (half widths), height (暫估)
WEB_TOP, WEB_BOT = 1.55, 1.15                   # steel box webs (half widths) under the slab
SLAB_B = Z_RAIL - .27                           # slab / cantilever underside
PIER_ALONG, PIER_ACROSS = 1.8, 2.2              # pier column (chamfered rectangle)
CAP_ACROSS, CAP_ALONG = 4.6, 2.2                # cap beam (crosshead) under the girder
Z_CAP_TOP = Z_GB - .16                          # bearings 0.16 m between cap and girder
DETAIL_GROUP = 'detail'


# ============================================================================================ materials

def _arr(img):
    w, h = img.size
    return np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., :3]


def _blur(a, k):
    out = np.zeros_like(a)
    n = 0
    for dy in range(-k, k + 1, max(1, k // 2)):
        for dx in range(-k, k + 1, max(1, k // 2)):
            out += np.roll(np.roll(a, dy, 0), dx, 1)
            n += 1
    return out / n


def _down(h, size):
    f = h.shape[0] // size
    if f <= 1:
        return h
    return h[:size * f, :size * f].reshape(size, f, size, f).mean((1, 3))


def normal_image(name, height, tex_dir, strength, size=None):
    """Tangent-space normal map (OpenGL / glTF +Y) from a height field (row 0 = bottom, as Blender pixels)."""
    h = _down(height, size) if size else height
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-gx, -gy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    img = T.save(name, n * .5 + .5, tex_dir)
    img.colorspace_settings.name = 'Non-Color'
    return img


def rough_image(name, rough, metal, tex_dir):
    """glTF metallicRoughness layout: G roughness, B metallic."""
    a = np.dstack([np.ones_like(rough), np.clip(rough, .05, 1), np.full_like(rough, metal)])
    img = T.save(name, a, tex_dir)
    img.colorspace_settings.name = 'Non-Color'
    return img


def add_normal(m, img, strength=1.0):
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tn = nt.nodes.new('ShaderNodeTexImage')
    tn.image = img
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = strength
    nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])


def add_rough(m, img):
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tn = nt.nodes.new('ShaderNodeTexImage')
    tn.image = img
    sp = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(tn.outputs['Color'], sp.inputs['Color'])
    nt.links.new(sp.outputs['Green'], b.inputs['Roughness'])
    nt.links.new(sp.outputs['Blue'], b.inputs['Metallic'])


def alpha_clip(m, img_node_name=None, threshold=.5):
    """Alpha-tested (glTF MASK): texture alpha > threshold."""
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tn = next(n for n in nt.nodes if n.type == 'TEX_IMAGE')
    gt = nt.nodes.new('ShaderNodeMath')
    gt.operation = 'GREATER_THAN'
    gt.inputs[1].default_value = threshold
    nt.links.new(tn.outputs['Alpha'], gt.inputs[0])
    nt.links.new(gt.outputs[0], b.inputs['Alpha'])
    m.surface_render_method = 'DITHERED'
    try:
        m.blend_method = 'CLIP'
        m.alpha_threshold = threshold
    except AttributeError:
        pass


def _mean(a):
    return tuple(float(v) for v in a.reshape(-1, 3).mean(0))


def _tex_concrete(tex_dir, s=1024, seed=401):
    """Cast concrete, 4 m repeat: mottled grey, fine sand grain, pores, faint formwork panel joints every 1.2 m with
    tie holes; slight rain streaks. Returns (albedo img, mean, height)."""
    rng = np.random.default_rng(seed)
    a = np.ones((s, s)) * .74
    a += T._noise(rng, s, s, 256, .05) + T._noise(rng, s, s, 48, .03) + T._noise(rng, s, s, 6, .025)
    a += rng.normal(0, .018, (s, s))
    n = rng.random((s, s))
    a[n < .004] -= .22                       # pores
    hgt = a.copy()
    px = s / 4.0                              # px per metre
    yy, xx = np.mgrid[0:s, 0:s]
    for k in range(4):                        # horizontal formwork joints (1 m) and panel edges (1.2 m -> 3 per repeat? use 4 m / 3)
        r = int(k * s / 4)
        a[r:r + 2, :] -= .06
        hgt[r:r + 2, :] -= .25
    for k in range(3):
        c = int(k * s / 3)
        a[:, c:c + 2] -= .05
        hgt[:, c:c + 2] -= .25
    for k in range(3):                        # tie holes
        for j in range(4):
            cx, cy = int((k + .5) * s / 3), int((j + .5) * s / 4)
            m = (xx - cx) ** 2 + (yy - cy) ** 2 < (px * .012) ** 2
            a[m] -= .2
            hgt[m] -= .5
    streak = np.clip(T._noise(rng, s, s, 64, 1.0), 0, 1) * np.clip(T._noise(rng, s, 1, 32, 1.0), 0, 1)
    a -= .05 * streak
    rgb = np.dstack([a * 1.0, a * 1.0, a * .985])
    img = T.save('tex_d27_concrete', rgb, tex_dir)
    return img, _mean(rgb), hgt


def _tex_steel(tex_dir, s=512, seed=411):
    """Painted steel, 2 m repeat: near white, orange-peel, faint vertical weathering streaks."""
    rng = np.random.default_rng(seed)
    a = np.ones((s, s)) * .86
    peel = T._noise(rng, s, s, 3, .02)
    a += peel + T._noise(rng, s, s, 128, .02)
    st = np.clip(T._noise(rng, 1, s, 8, 1.0), 0, 1)[0][None, :] * np.linspace(0, 1, s)[:, None]
    a -= .045 * st
    rgb = np.dstack([a, a, a])
    img = T.save('tex_d27_steel', rgb, tex_dir)
    return img, _mean(rgb), peel * 4


def _tex_grating(tex_dir, s=256):
    """Steel bar grating, 0.4 m repeat: bearing bars every 30 mm, cross bars every 100 mm; open cells transparent."""
    a = np.ones((s, s, 4))
    a[..., :3] = .55
    yy, xx = np.mgrid[0:s, 0:s] / s * .4
    bar = (np.mod(xx, .03) < .005) | (np.mod(yy, .1) < .005)
    a[..., 3] = np.where(bar, 1.0, 0.0)
    a[..., :3] *= np.where(bar, 1.0, .8)[..., None]
    return T.save('tex_d27_grating', a, tex_dir, alpha=True)


def _tex_leaf(tex_dir, s=512, seed=421):
    """Leaf-cluster atlas (2 x 2 cells), RGBA: each cell a spray of 60-90 elliptic leaves with a midrib, lit top-left,
    darker toward the cluster centre; transparent between leaves (alpha-tested cards)."""
    rng = np.random.default_rng(seed)
    a = np.zeros((s, s, 4))
    yy, xx = np.mgrid[0:s, 0:s].astype(float)
    c = s // 2
    for cell in range(4):
        ox, oy = (cell % 2) * c, (cell // 2) * c
        n_leaf = 70 + cell * 8
        order = rng.permutation(n_leaf)
        for i in order:
            r = c * .42 * math.sqrt(rng.random())
            th = rng.random() * 2 * math.pi
            px_, py_ = ox + c / 2 + r * math.cos(th), oy + c / 2 + r * math.sin(th)
            L = c * rng.uniform(.07, .12)
            W = L * rng.uniform(.38, .5)
            ang = th + rng.uniform(-.6, .6)
            ca, sa = math.cos(ang), math.sin(ang)
            x0, x1 = int(max(ox, px_ - L)), int(min(ox + c, px_ + L + 1))
            y0, y1 = int(max(oy, py_ - L)), int(min(oy + c, py_ + L + 1))
            if x1 <= x0 or y1 <= y0:
                continue
            X, Y = xx[y0:y1, x0:x1] - px_, yy[y0:y1, x0:x1] - py_
            u, v = X * ca + Y * sa, -X * sa + Y * ca
            m = (u / L) ** 2 + (v / W) ** 2 < 1.0
            lit = .78 + .35 * (r / (c * .42)) + rng.normal(0, .06)
            g = np.array([.62, .80, .48]) * lit * rng.uniform(.88, 1.1, 3)
            shade = 1 - .25 * np.clip(1 - np.abs(v) / (W * .12 + 1e-6), 0, 1) * (np.abs(u) < L * .9)   # midrib
            blk = a[y0:y1, x0:x1]
            for ch in range(3):
                blk[..., ch] = np.where(m, g[ch] * shade * (1 + .12 * (u / L)), blk[..., ch])
            blk[..., 3] = np.where(m, 1.0, blk[..., 3])
    # bleed colour into the transparent texels (mip-mapping darkens edges otherwise)
    rgb, al = a[..., :3], a[..., 3:]
    bl = _blur(rgb * al, 4) / np.maximum(_blur(al, 4), 1e-3)
    a[..., :3] = np.where(al > 0, rgb, bl)
    img = T.save('tex_d27_leaf', a, tex_dir, alpha=True)
    m = a[..., 3] > .5
    return img, tuple(float(v) for v in a[..., :3][m].mean(0))


def _tex_bark(tex_dir, s=512, seed=431):
    """Bark, 1 m around x 1 m up: vertical fissures with plates, lichen speckle."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:s, 0:s].astype(float) / s
    fis = np.zeros((s, s))
    for k in range(14):
        x0 = rng.random()
        wob = .012 * np.sin(yy * 2 * math.pi * rng.integers(2, 5) + rng.random() * 6) + .006 * np.sin(yy * 40 + k)
        d = np.abs(((xx - x0 - wob) + .5) % 1 - .5)
        fis = np.maximum(fis, np.clip(1 - d / .012, 0, 1))
    h = 1 - fis + T._noise(rng, s, s, 16, .15) + T._noise(rng, s, s, 3, .08)
    a = .55 + .25 * (h - h.mean())
    rgb = np.dstack([a * 1.02, a * .95, a * .86])
    n = rng.random((s, s))
    rgb[n > .995] = (.62, .66, .56)
    img = T.save('tex_d27_bark', rgb, tex_dir)
    return img, _mean(rgb), h


def materials(M, tex_dir):
    """Detail materials (detail / trees GLBs only) and their roles; normal maps on the city's own ground materials."""
    STATE['M'] = M
    con, cmean, chgt = _tex_concrete(tex_dir)
    m = M.new('d27_concrete', tex=con, rough=.85)
    add_normal(m, normal_image('tex_d27_concrete_n', chgt, tex_dir, 2.5, 512), 1.0)
    add_rough(m, rough_image('tex_d27_concrete_r', _down(.80 + .12 * (chgt - chgt.mean()) / (chgt.std() + 1e-6) * .3, 256), 0.0, tex_dir))
    stl, smean, shgt = _tex_steel(tex_dir)
    m = M.new('d27_steel', tex=stl, rough=.5)
    add_normal(m, normal_image('tex_d27_steel_n', shgt, tex_dir, 1.5, 256), .6)
    add_rough(m, rough_image('tex_d27_steel_r', _down(.48 + .5 * shgt, 128), 0.0, tex_dir))
    M.new('d27_metal', rough=.32, metal=.85)
    m = M.new('d27_grating', tex=_tex_grating(tex_dir), rough=.55, metal=.6)
    alpha_clip(m)
    for role, rgb, s in (('dt_concrete', (.76, .76, .74), 4.0), ('dt_wall', (.80, .82, .83), 4.0), ('dt_pier', (.74, .74, .73), 4.0),
                         ('dt_concrete_dark', (.52, .52, .51), 4.0), ('dt_running', (.60, .59, .56), 4.0),
                         ('dt_cap', (.72, .72, .71), 4.0), ('dt_footing', (.56, .56, .55), 4.0), ('dt_soffit', (.70, .70, .68), 4.0),
                         ('dt_stone_band', (.71, .68, .63), 2.0), ('dt_trim', (.72, .71, .69), 2.0)):
        M.role(role, 'd27_concrete', rgb, cmean, uv_scale=s)
    for role, rgb in (('dt_girder', (.76, .81, .85)), ('dt_steel_grey', (.48, .50, .52)), ('dt_rail', (.30, .31, .33)),
                      ('dt_power', (.62, .66, .70)), ('dt_box', (.70, .72, .72)), ('dt_rail_paint', (.24, .25, .27)),
                      ('dt_door', (.58, .60, .61)), ('dt_louver', (.55, .57, .58)), ('dt_coping', (.74, .75, .76)),
                      ('dt_pipe', (.66, .67, .68)), ('dt_frame', (.70, .72, .74)), ('dt_signbox', (.16, .17, .19))):
        M.role(role, 'd27_steel', rgb, smean, uv_scale=2.0)
    for role, rgb in (('dt_stainless', (.84, .84, .84)), ('dt_galv', (.62, .64, .65)), ('dt_joint', (.36, .37, .38))):
        M.role(role, 'd27_metal', rgb)
    M.role('dt_grating', 'd27_grating', (.62, .64, .65), (.55, .55, .55), uv_scale=.4)
    for role, rgb in (('dt_insul', (.86, .84, .78)), ('dt_rubber', (.05, .05, .055)), ('dt_gap', (.03, .03, .035)),
                      ('dt_reveal', (.18, .17, .17)), ('dt_exit', (.10, .62, .35)), ('dt_mat', (.12, .12, .13)),
                      ('dt_yellow', (.86, .70, .10))):
        M.role(role, 'z27_paint', rgb)
    leaf, lmean = _tex_leaf(tex_dir)
    m = M.new('d27_leaf', tex=leaf, rough=.75, spec=.35)
    alpha_clip(m, threshold=.5)
    m.use_fake_user = True                  # used by the tree library only (built after the unused-material sweep)
    M.leaf_mean = lmean
    bark, bmean, bh = _tex_bark(tex_dir)
    m = M.new('d27_bark', tex=bark, rough=.92)
    add_normal(m, normal_image('tex_d27_bark_n', bh, tex_dir, 4.0, 256), 1.0)
    m.use_fake_user = True
    M.bark_mean = bmean
    ground_normals(M, tex_dir)


def ground_normals(M, tex_dir):
    """512 px normal maps on the city's own ground materials (z27_road / pave / granite / deck): asphalt aggregate,
    paver joints as grooves. Small: these sit in the 60 MB city files."""
    out = {}
    for name, strength, blur, k in (('z27_road', 3.0, 3, 1.0), ('z27_pave', 4.0, 6, .9), ('z27_granite', 3.5, 6, .8),
                                    ('z27_deck', 4.0, 6, .9)):
        m = M.m.get(name)
        if m is None:
            continue
        tn = next((n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image), None)
        if tn is None:
            continue
        lum = _arr(tn.image).mean(2)
        h = lum - _blur(lum, blur)
        add_normal(m, normal_image(f'tex_{name}_n', h, tex_dir, strength, 512), k)
        out[name] = 512
    STATE['rep']['ground_normal_maps'] = out


# ============================================================================================ builders

def begin(M):
    STATE['b'] = K.B(M)
    STATE['lod1'] = K.B(M)
    STATE['M'] = M


def acc(role):
    return STATE['b'].a(DETAIL_GROUP, role)


def _lod1(role):
    return STATE['lod1'].a('viaduct', role)


def finish_lod1(coll_site):
    """LOD1 viaduct -> one object in the city collection (z27_group 'viaduct' -> Z27_*_viaduct)."""
    parts = [(g, r, a) for (g, r), a in STATE['lod1'].parts.items() if a.f]
    if not parts:
        return None
    ob = K.merged_mesh('VIADUCT27', parts, STATE['M'], coll_site, None)
    ob['z27_group'] = 'viaduct'
    STATE['rep']['lod1_tris'] = sum(a.count_tris() for _, _, a in parts)
    return ob


def finish_detail(coll_detail):
    """Detail parts -> one mesh per material in coll_detail (D27_<material>, z27_group 'detail')."""
    M = STATE['M']
    out = {}
    by_mat = {}
    for (g, r), a in STATE['b'].parts.items():
        if a.f:
            by_mat.setdefault(M.roles[r][0], []).append((g, r, a))
    objs = []
    for mname, parts in sorted(by_mat.items()):
        ob = K.merged_mesh('D27_' + mname.split('_', 1)[1], parts, M, coll_detail, None)
        ob['z27_group'] = 'detail'
        objs.append(ob)
    out['detail_tris'] = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs}
    STATE['rep']['finish'] = out
    return objs


# ============================================================================================ small geometry helpers

def quad(a_, p, q, r, s):
    a_.quad(tuple(p), tuple(q), tuple(r), tuple(s))


def obox(a_, c, t, n, hl, hw, hh, faces='all'):
    """Box centred at c (Vector), long axis t (unit, horizontal), across n; half sizes hl, hw, hh."""
    t3, n3 = Vector((t.x, t.y, 0.0)), Vector((n.x, n.y, 0.0))
    G.box(a_, tuple(c), tuple(t3 * hl), tuple(n3 * hw), (0, 0, hh), faces)


def _polyline_frames(pts):
    """Per vertex: point, mitred left normal * k, unit tangent; and cumulative arclength."""
    n = len(pts)
    P = [Vector((p[0], p[1])) for p in pts]
    out, s = [], [0.0]
    for i in range(1, n):
        s.append(s[-1] + (P[i] - P[i - 1]).length)
    for i in range(n):
        if i == 0:
            d = (P[1] - P[0]).normalized()
            nr, k = Vector((-d.y, d.x)), 1.0
        elif i == n - 1:
            d = (P[-1] - P[-2]).normalized()
            nr, k = Vector((-d.y, d.x)), 1.0
        else:
            d0, d1 = (P[i] - P[i - 1]).normalized(), (P[i + 1] - P[i]).normalized()
            n0, n1 = Vector((-d0.y, d0.x)), Vector((-d1.y, d1.x))
            nr = (n0 + n1).normalized()
            k = 1.0 / max(.35, nr.dot(n0))
            d = (d0 + d1).normalized()
        out.append((P[i], nr * k, d))
    return out, s


class Track:
    """One track's centreline at the running level with section sweeps and point / frame lookup by arclength."""

    def __init__(self, pts):
        self.pts = pts
        self.fr, self.s = _polyline_frames(pts)
        self.L = self.s[-1]
        self.open = {1: set(), -1: set()}      # pass 6: segments whose wall on that side is open (turnout throat)
        self.dz = 0.0                          # pass 6: the crossover runs 1 cm high (no z-fight with the main deck)

    def open_at(self, s, sd):
        for i in range(len(self.s) - 1):
            if self.s[i + 1] >= s:
                return i in self.open[sd]
        return (len(self.s) - 2) in self.open[sd]

    def at(self, s):
        """(point Vector2, unit tangent, unit left normal) at arclength s."""
        s = max(0.0, min(self.L, s))
        for i in range(len(self.s) - 1):
            if self.s[i + 1] >= s:
                f = (s - self.s[i]) / max(1e-9, self.s[i + 1] - self.s[i])
                p = self.fr[i][0].lerp(self.fr[i + 1][0], f)
                t = (self.fr[i + 1][0] - self.fr[i][0]).normalized()
                return p, t, Vector((-t.y, t.x))
        p, _n, t = self.fr[-1]
        return p, t, Vector((-t.y, t.x))

    def P(self, i, d, z):
        p, nk, _t = self.fr[i]
        q = p + nk * d
        return Vector((q.x, q.y, z + self.dz))

    def sweep(self, a_, prof, closed=False, out_hint=None, i0=0, i1=None, side=None, cap=False):
        """Quads along the track between consecutive profile points prof [(d, z), ...]. Outward = the right-hand
        normal of the profile direction in (d, z) (CCW profile) unless out_hint (d, z) of an inside point is given."""
        i1 = len(self.fr) - 1 if i1 is None else i1
        m = len(prof)
        edges = range(m if closed else m - 1)
        for j in edges:
            (d0, z0), (d1, z1) = prof[j], prof[(j + 1) % m]
            on = Vector((z1 - z0, -(d1 - d0)))          # outward for a CCW (d right, z up) profile
            if out_hint is not None:
                mid = Vector(((d0 + d1) / 2 - out_hint[0], (z0 + z1) / 2 - out_hint[1]))
                if on.dot(mid) < 0:
                    on = -on
            for i in range(i0, i1):
                if side is not None and i in self.open[side]:
                    continue
                a, b = self.P(i, d0, z0), self.P(i + 1, d0, z0)
                c, e = self.P(i + 1, d1, z1), self.P(i, d1, z1)
                nrm = (b - a).cross(e - a)
                _p, nk, _t = self.fr[i]
                ow = Vector((nk.normalized().x * on.x, nk.normalized().y * on.x, on.y))
                if nrm.dot(ow) < 0:
                    a_.quad(tuple(a), tuple(e), tuple(c), tuple(b))
                else:
                    a_.quad(tuple(a), tuple(b), tuple(c), tuple(e))
        if side is not None and cap and self.open[side]:
            # close the wall where it stops at a turnout opening (both windings: seen from either side)
            for i in range(max(1, i0), i1):
                if (i - 1 in self.open[side]) != (i in self.open[side]):
                    poly = [tuple(self.P(i, d, z)) for d, z in prof]
                    a_.face(poly)
                    a_.face(poly[::-1])

    def band(self, a_, s0, s1, prof, off, out_hint):
        """Short sweep of prof (offset `off` outward from out_hint) between arclengths s0 and s1 (joints, splices)."""
        p0, t0, n0 = self.at(s0)
        p1, t1, n1 = self.at(s1)
        m = len(prof)
        for j in range(m - 1):
            (d0, z0), (d1, z1) = prof[j], prof[j + 1]
            mid = Vector(((d0 + d1) / 2 - out_hint[0], (z0 + z1) / 2 - out_hint[1]))
            e = Vector((d1 - d0, z1 - z0))
            on = Vector((e.y, -e.x)).normalized() if e.length > 1e-6 else Vector((0, 1))
            if on.dot(mid) < 0:
                on = -on
            dd, dz = on.x * off, on.y * off

            def W(p, n, d, z):
                q = p + n * (d + dd)
                return Vector((q.x, q.y, z + dz + self.dz))
            a, b = W(p0, n0, d0, z0), W(p1, n1, d0, z0)
            c, f = W(p1, n1, d1, z1), W(p0, n0, d1, z1)
            nrm = (b - a).cross(f - a)
            ow = Vector((n0.x * on.x, n0.y * on.x, on.y))
            if nrm.dot(ow) < 0:
                a_.quad(tuple(a), tuple(f), tuple(c), tuple(b))
            else:
                a_.quad(tuple(a), tuple(b), tuple(c), tuple(f))


# ============================================================================================ 01 Yurikamome viaduct

def _islands(bm):
    seen, out = set(), []
    for f in bm.faces:
        if f.index in seen:
            continue
        st, comp = [f], []
        seen.add(f.index)
        while st:
            g = st.pop()
            comp.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen:
                        seen.add(h.index)
                        st.append(h)
        out.append(comp)
    return out


def _ribbon_chain(isl):
    """Centreline of a quad-strip ribbon island: rung midpoints (edges shared between strip faces, plus each end face's
    opposite edge), chained along the strip."""
    faces = set(isl)
    rungs = {}
    for f in isl:
        for e in f.edges:
            if sum(1 for h in e.link_faces if h in faces) == 2:
                rungs[e.index] = e
    for f in isl:
        sh = [e for e in f.edges if e.index in rungs]
        if len(sh) == 1 and len(f.edges) == 4:
            es = list(f.edges)
            i = es.index(sh[0])
            rungs[es[(i + 2) % 4].index] = es[(i + 2) % 4]
        elif not sh and len(f.edges) == 4:                    # lone quad: its two short edges
            es = sorted(f.edges, key=lambda e: e.calc_length())
            for e in es[:2]:
                rungs[e.index] = e
    # graph: rung - face - rung
    adj = {k: [] for k in rungs}
    for f in isl:
        rs = [e.index for e in f.edges if e.index in rungs]
        for a in rs:
            for b in rs:
                if a != b:
                    adj[a].append(b)
    ends = [k for k, v in adj.items() if len(v) == 1] or list(adj)[:1]
    if not ends:
        return [], 0.0
    order, prev, cur = [], None, ends[0]
    while cur is not None and cur not in order:
        order.append(cur)
        nxt = [k for k in adj[cur] if k != prev and k not in order]
        prev, cur = cur, (nxt[0] if nxt else None)
    pts, w = [], []
    for k in order:
        e = rungs[k]
        a, b = e.verts[0].co, e.verts[1].co
        pts.append(((a.x + b.x) / 2, (a.y + b.y) / 2))
        w.append((a - b).length)
    clean = [pts[0]]
    for p in pts[1:]:
        if math.hypot(p[0] - clean[-1][0], p[1] - clean[-1][1]) > .3:
            clean.append(p)
    return clean, (sorted(w)[len(w) // 2] if w else 2.4)


def strip_masterplan():
    """Read the masterplan viaduct (after the site cuts and retexture) and delete it: guideway ribbons -> track
    centrelines, piers -> positions; the Yurikamome girder bars / pier boxes of PHASE03C_REFINEMENT and the guideway
    side walls of PHASE03D_GUARDRAILS (z > 5) go too. Returns the report."""
    rep = dict(tracks=[], piers_found=0, deleted={})
    obs = bpy.data.objects
    gw = obs.get('YURIKAMOME_GUIDEWAY')
    tracks = []
    if gw is not None:
        bm = bmesh.new()
        bm.from_mesh(gw.data)
        bm.transform(gw.matrix_world)
        bm.faces.ensure_lookup_table()
        for isl in _islands(bm):
            pts, w = _ribbon_chain(isl)
            if len(pts) >= 2:
                tracks.append(pts)
                rep['tracks'].append(dict(points=len(pts), length_m=round(sum(math.hypot(q[0] - p[0], q[1] - p[1]) for p, q in zip(pts, pts[1:])), 1),
                                          width_m=round(w, 2), start=[round(v, 1) for v in pts[0]], end=[round(v, 1) for v in pts[-1]]))
        rep['deleted']['YURIKAMOME_GUIDEWAY'] = len(bm.faces)
        bm.free()
        gw.data.clear_geometry()
    piers = []

    def pier_islands(o, cond):
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(o.matrix_world)
        kill = []
        for isl in _islands(bm):
            vs = {v for f in isl for v in f.verts}
            zs = [v.co.z for v in vs]
            kind = cond(isl, min(zs), max(zs))
            if kind == 'pier':
                piers.append((sum(v.co.x for v in vs) / len(vs), sum(v.co.y for v in vs) / len(vs)))
            if kind:
                kill += isl
        n = len(kill)
        if kill:
            bmesh.ops.delete(bm, geom=kill, context='FACES')
            bm.transform(o.matrix_world.inverted())
            bm.to_mesh(o.data)
        bm.free()
        return n
    o = obs.get('YURIKAMOME_PIERS')
    if o is not None:
        rep['deleted']['YURIKAMOME_PIERS'] = pier_islands(o, lambda isl, z0, z1: 'pier' if z1 - z0 > 6 else 'other')
    o = obs.get('YURIKAMOME_PHASE03C_REFINEMENT')
    if o is not None:
        # pass 5: every flat girder-bar piece at 13.5 .. 15.6 goes, whatever its size. The site cuts split the 102 / 111
        # face strips into islands of 6 .. 17 faces, which the old '>= 20 faces' rule kept: they stuck 0.4 m through the
        # new running surface from the Daiba station to Teleport (the track 'clipping' of the owner's screenshot 2)
        rep['deleted']['YURIKAMOME_PHASE03C_REFINEMENT'] = pier_islands(
            o, lambda isl, z0, z1: 'pier' if (len(isl) <= 6 and z1 - z0 > 10) else ('bar' if (z0 > 13.5 and z1 < 15.6) else None))
    # pass 5: the masterplan STATIONS are two crude boxes each (12.1 .. 16.5 body, 16.5 .. 19.5 roof) standing over the
    # tracks. At Daiba the station site replaces them (their remains reached 50 m into the Hilton); elsewhere (Telecom
    # Center) station() rebuilds a real elevated station on the track there.
    o = obs.get('STATIONS')
    boxes = []
    if o is not None:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(o.matrix_world)
        for isl in _islands(bm):
            vs = [v.co for f in isl for v in f.verts]
            boxes.append([min(v.x for v in vs), max(v.x for v in vs), min(v.y for v in vs), max(v.y for v in vs)])
        rep['deleted']['STATIONS'] = len(bm.faces)
        bm.free()
        bpy.data.objects.remove(o, do_unlink=True)
    # pass 5: low context blocks (CTX_, 'blocks', top <= 12 m) standing under the guideway over >= half their footprint
    # are the base map's station stand-ins (Aomi, Fune-no-kagakukan): 10 m boxes across the street under the girders.
    # They go, and station() builds the elevated station there like Telecom Center.
    def _near_track(x, y):
        for pts in tracks:
            for p, q in zip(pts, pts[1:]):
                ax, ay = q[0] - p[0], q[1] - p[1]
                L2 = ax * ax + ay * ay or 1.0
                f = max(0.0, min(1.0, ((x - p[0]) * ax + (y - p[1]) * ay) / L2))
                if math.hypot(x - p[0] - f * ax, y - p[1] - f * ay) < 5.0:
                    return True
        return False
    rep['station_standins'] = []
    for o in [o for o in obs if o.type == 'MESH' and o.get('z27_group') == 'blocks']:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(o.matrix_world)
        kill = []
        for isl in _islands(bm):
            vs = [v.co for f in isl for v in f.verts]
            z0, z1 = min(v.z for v in vs), max(v.z for v in vs)
            if z1 > 12.0 or z1 - z0 < 3.0:
                continue
            x0, x1, y0, y1 = min(v.x for v in vs), max(v.x for v in vs), min(v.y for v in vs), max(v.y for v in vs)
            pts = [(x0 + (x1 - x0) * (i + .5) / 6, y0 + (y1 - y0) * (j + .5) / 6) for i in range(6) for j in range(6)]
            if sum(1 for p in pts if _near_track(*p)) >= 14:          # the bbox grid: a diagonal box covers ~40 % of it
                kill += isl
                boxes.append([x0, x1, y0, y1])
                rep['station_standins'].append(dict(object=o.name, bbox=[round(v, 1) for v in (x0, x1, y0, y1)], top=round(z1, 1)))
        if kill:
            bmesh.ops.delete(bm, geom=kill, context='FACES')
            bm.transform(o.matrix_world.inverted())
            bm.to_mesh(o.data)
        bm.free()
    merged = []
    for b in boxes:
        for m in merged:
            if b[0] < m[1] + 5 and m[0] < b[1] + 5 and b[2] < m[3] + 5 and m[2] < b[3] + 5:      # touching boxes: one station
                m[:] = [min(m[0], b[0]), max(m[1], b[1]), min(m[2], b[2]), max(m[3], b[3])]
                break
        else:
            merged.append(list(b))
    STATE['stations'] = [m for m in merged if math.hypot((m[0] + m[1]) / 2 - DAIBA_STATION[0], (m[2] + m[3]) / 2 - DAIBA_STATION[1]) > 120]
    rep['stations_rebuilt'] = [[round(v, 1) for v in m] for m in STATE['stations']]
    o = obs.get('PHASE03D_GUARDRAILS')
    if o is not None:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        mw = o.matrix_world
        kill = [f for f in bm.faces if (mw @ f.calc_center_median()).z > 5.0]
        rep['deleted']['PHASE03D_GUARDRAILS_z>5'] = len(kill)
        bmesh.ops.delete(bm, geom=kill, context='FACES')
        bm.to_mesh(o.data)
        bm.free()
    for nm in ('YURIKAMOME_GUIDEWAY', 'YURIKAMOME_PIERS', 'YURIKAMOME_PHASE03C_REFINEMENT', 'PHASE03D_GUARDRAILS'):
        o = obs.get(nm)
        if o is not None and not o.data.polygons:
            bpy.data.objects.remove(o, do_unlink=True)
            rep['deleted'][nm + ' (object, now empty)'] = 1
    ded = []
    for p in piers:
        if all(math.hypot(p[0] - q[0], p[1] - q[1]) > 2.0 for q in ded):
            ded.append(p)
    rep['piers_found'] = len(ded)
    tracks = _separate_tracks(tracks, rep)
    tracks = _densify_throats(tracks, rep)
    STATE['tracks'] = [Track(t) for t in tracks]
    STATE['piers'] = ded
    STATE['rep']['viaduct_strip'] = rep
    return rep


TRACK_SEP_MIN = 2 * WALL_OUT + .10        # pass 6: two girders side by side: outer wall faces 0.1 m apart


def _separate_tracks(tracks, rep, s_min=TRACK_SEP_MIN, win=20.0, step=5.0):
    """Pass 6: the masterplan's two running tracks come within 2.58 m of each other on the west curve (u 490 .. 530 m,
    (-241, -420) .. (-335, -278)) and within 3.1 .. 3.6 m on two more stretches: two 3.6 m wide girders then overlap
    and the other track's wall stands 0.8 m from this track's centre, inside the car (city_drive_check rail section,
    rail_width.json). Both long tracks are pushed apart, half each, wherever the spacing is under s_min: the raw push
    is dilated over +-win and then averaged over +-win, so the spacing is >= s_min everywhere and the offset ramps in
    over 2 * win (no kink). The Daiba station (built by its site at the masterplan positions) and the crossover
    (short track) keep their geometry; the polylines are densified to <= step only where they move."""
    long_ = [i for i, t in enumerate(tracks) if sum(math.hypot(q[0] - p[0], q[1] - p[1]) for p, q in zip(t, t[1:])) > 500]
    if len(long_) < 2:
        return tracks

    def near(p, pts):
        best = None
        for a, b in zip(pts, pts[1:]):
            A, B = Vector(a[:2]), Vector(b[:2])
            ab = B - A
            f = max(0.0, min(1.0, (p - A).dot(ab) / max(1e-9, ab.length_squared)))
            q = A + ab * f
            d = (p - q).length
            if best is None or d < best[0]:
                best = (d, q)
        return best

    def dense(pts):
        out = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            n = max(1, int(math.ceil(L / step)))
            for k in range(1, n + 1):
                out.append(tuple(a[j] + (b[j] - a[j]) * k / n for j in range(len(a))))
        return out
    out = list(tracks)
    moved = []
    for i in long_:
        others = [tracks[j] for j in long_ if j != i]
        P = dense(tracks[i])
        V = [Vector(p[:2]) for p in P]
        S = [0.0]
        for a, b in zip(V, V[1:]):
            S.append(S[-1] + (b - a).length)
        raw = []
        for v in V:
            push = Vector((0.0, 0.0))
            if (v - Vector(DAIBA_STATION)).length > 150:
                for o in others:
                    d, q = near(v, o)
                    if d < s_min and d > 1e-6:
                        push += (v - q).normalized() * ((s_min - d) / 2)
            raw.append(push)
        if all(r.length < 1e-6 for r in raw):
            continue
        # dilate (largest push within +-win, keeping its direction), then average over +-win
        dil = []
        for k in range(len(V)):
            best = Vector((0.0, 0.0))
            for m in range(len(V)):
                if abs(S[m] - S[k]) <= win and raw[m].length > best.length:
                    best = raw[m]
            dil.append(best)
        sm = []
        for k in range(len(V)):
            acc_ = [dil[m] for m in range(len(V)) if abs(S[m] - S[k]) <= win]
            sm.append(sum(acc_, Vector((0.0, 0.0))) / len(acc_))
        # keep the original vertices where nothing moves (no extra segments in the girder sweeps there)
        orig = {tuple(p) for p in tracks[i]}
        keep = [k for k in range(len(V)) if sm[k].length > 1e-4 or (k > 0 and sm[k - 1].length > 1e-4) or
                (k + 1 < len(V) and sm[k + 1].length > 1e-4) or tuple(P[k]) in orig]
        new = [tuple([V[k].x + sm[k].x, V[k].y + sm[k].y] + list(P[k][2:])) for k in keep]
        out[i] = new
        moved.append(dict(track=i, max_push_m=round(max(r.length for r in sm), 3),
                          moved_m=round(sum(S[k] - S[k - 1] for k in range(1, len(V)) if sm[k].length > 1e-4), 1),
                          points=[len(tracks[i]), len(new)]))
    # the crossover ends sit on the long tracks: snap them to the moved lines
    for j, t in enumerate(out):
        if j in long_:
            continue
        t = list(t)
        for e in (0, -1):
            v = Vector(t[e][:2])
            best = None
            for i in long_:
                d, q = near(v, tracks[i])
                if d < .05:
                    best = (i, q)
            if best is not None:
                d2, q2 = near(v, out[best[0]])
                t[e] = tuple([q2.x, q2.y] + list(t[e][2:]))
        out[j] = t
    rep['track_separation'] = dict(min_spacing_m=round(s_min, 2), moved=moved)
    return out


def _short(t):
    return sum(math.hypot(q[0] - p[0], q[1] - p[1]) for p, q in zip(t, t[1:])) < 500


def _densify_throats(tracks, rep, radius=45.0, step=2.0):
    """Pass 6: 2 m vertices within `radius` of each crossover end (the short track's ends sit on the main tracks), so a
    turnout opening (_mark_turnouts) cuts the walls in 2 m steps; the line itself does not move."""
    ends = [Vector(t[e][:2]) for t in tracks if _short(t) for e in (0, -1)]
    if not ends:
        return tracks
    out = []
    added = 0
    for t in tracks:
        new = [t[0]]
        for a, b in zip(t, t[1:]):
            A, B = Vector(a[:2]), Vector(b[:2])
            L = (B - A).length
            n = max(1, int(math.ceil(L / step)))
            for k in range(1, n + 1):
                q = A.lerp(B, k / n)
                if k == n or min((q - e).length for e in ends) < radius:
                    new.append(tuple([q.x, q.y] + list(b[2:])) if k == n else (q.x, q.y))
            added += 0
        added += len(new) - len(t)
        out.append(new)
    rep['throat_vertices_added'] = added
    return out


def _mark_turnouts(tracks, rep, reach=WALL_OUT + 1.7):
    """Pass 6: Yurikamome crossover (short track 373,318 -> 257,253 between the two main tracks). Where another track's
    centreline passes within `reach` of a segment, that segment's wall on the facing side would stand in the other
    car's path: the wall, guide / power rails and walkway open there, as at a real AGT turnout (movable guide plates
    in the shared slab). Where two centrelines meet (< 0.3 m), both sides open. The crossover runs 1 cm high."""
    n_open = 0
    for t in tracks:
        if _short(t.pts):
            t.dz = .01
        for i in range(len(t.pts) - 1):
            a, b = Vector(t.pts[i][:2]), Vector(t.pts[i + 1][:2])
            ab = b - a
            if ab.length < 1e-6:
                continue
            m = (a + b) / 2
            nl = Vector((-ab.y, ab.x)).normalized()
            for u in tracks:
                if u is t:
                    continue
                best = None
                for p, q in zip(u.pts, u.pts[1:]):
                    P, Q = Vector(p[:2]), Vector(q[:2])
                    pq = Q - P
                    f = max(0.0, min(1.0, (m - P).dot(pq) / max(1e-9, pq.length_squared)))
                    c = P + pq * f
                    d = (c - m).length
                    if best is None or d < best[0]:
                        best = (d, c)
                if best is None or best[0] >= reach:
                    continue
                if best[0] < .3:
                    sides = (1, -1)
                else:
                    sides = (1 if (best[1] - m).dot(nl) > 0 else -1,)
                for sd in sides:
                    if i not in t.open[sd]:
                        t.open[sd].add(i)
                        n_open += 1
    rep['turnout_open_segments'] = n_open
    rep['turnout_open_m'] = round(sum((Vector(t.pts[i + 1][:2]) - Vector(t.pts[i][:2])).length for t in tracks for sd in (1, -1) for i in t.open[sd]), 1)


DAIBA_STATION = (-254.669, -95.398)      # daiba_site.GRID_ORIGIN: the site builds this station itself
PL_EDGE, PL_W, PL_LEN = 1.29, 4.2, 62.0   # platform edge from track centre (car 1.235 + gap .055, 暫估), side width, length
Z_PLAT, Z_ROOF_ST = Z_RAIL + 1.0, Z_RAIL + 5.3


def station(box, rep):
    """Elevated Yurikamome station on the tracks through a masterplan station box: island platform between two tracks
    >= 7 m apart (else side platforms), platform screen doors, roof on columns, a stair and a lift to the street.
    Platforms / roof / stair go to the city file (LOD1 builder, kit roles), doors / nosings / tactile to the detail file."""
    tracks = STATE['tracks']
    cx, cy = (box[0] + box[1]) / 2, (box[2] + box[3]) / 2
    C = Vector((cx, cy))
    hits = []
    for t in tracks:
        best = None
        for j in range(len(t.pts) - 1):
            a, b = Vector(t.pts[j]), Vector(t.pts[j + 1])
            ab = b - a
            f = max(0.0, min(1.0, (C - a).dot(ab) / max(1e-9, ab.length_squared)))
            d = (a + ab * f - C).length
            if best is None or d < best[0]:
                best = (d, t.s[j] + f * ab.length)
        if best and best[0] < 25:
            hits.append((t, best[1]))
    if not hits:
        rep.setdefault('stations_skipped', []).append([round(cx, 1), round(cy, 1)])
        return
    t0, s0 = hits[0]
    p0, tg, nl = t0.at(s0)
    offs = sorted([((t.at(s)[0] - p0).dot(nl), t, s) for t, s in hits], key=lambda o: o[0])
    d_lo, d_hi = offs[0][0], offs[-1][0]
    L1 = STATE['lod1']

    def Pt(u, d, z):
        q = p0 + tg * u + nl * d
        return (q.x, q.y, z)

    def slab(role, u0, u1, d0, d1, z0, z1, a_=None):
        a_ = a_ or L1.a('viaduct', role)
        c = Pt((u0 + u1) / 2, (d0 + d1) / 2, (z0 + z1) / 2)
        G.box(a_, c, tuple(Vector((tg.x, tg.y, 0)) * ((u1 - u0) / 2)), tuple(Vector((nl.x, nl.y, 0)) * ((d1 - d0) / 2)), (0, 0, (z1 - z0) / 2))
    h = PL_LEN / 2
    if len(offs) >= 2 and d_hi - d_lo >= 7.0:
        plats = [(d_lo + PL_EDGE, d_hi - PL_EDGE, [(d_lo + PL_EDGE, 1), (d_hi - PL_EDGE, -1)])]
        kind = 'island'
        STATE['island_tracks'] |= {id(offs[0][1]), id(offs[-1][1])}
    else:
        plats = [(d_lo - PL_EDGE - PL_W, d_lo - PL_EDGE, [(d_lo - PL_EDGE, -1)]), (d_hi + PL_EDGE, d_hi + PL_EDGE + PL_W, [(d_hi + PL_EDGE, 1)])]
        kind = 'side'
    # pass 6: the platform edges follow their track's real centreline (2 m pieces), not the tangent at the station
    # centre: on the R 203 m / R 543 m curves the straight 62 m platform put its ends and screen doors up to 0.7 m
    # inside the car (city_drive_check rail section). Offset d of the straight frame -> the same offset from the
    # nearest track at u.
    def on_track(o, u):
        """(point, left normal aligned with the station frame) of track o = (d, t, s) at station coordinate u."""
        _d, t, s = o
        sg = 1.0 if t.at(s)[1].dot(tg) >= 0 else -1.0
        p, tg_t, nl_t = t.at(max(0.0, min(t.L, s + sg * u)))
        return p, nl_t * sg

    def edge_pt(o, u, off):
        p, n = on_track(o, u)
        return p + n * off

    def strip(a_, u0, u1, f_lo, f_hi, z0, z1):
        """Prism between two edge functions f(u) -> Vector (plan), u0 .. u1 in 2 m pieces."""
        n = max(1, int(math.ceil((u1 - u0) / 2.0)))
        for i in range(n):
            ua, ub = u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + 1) / n
            q = [f_lo(ua), f_lo(ub), f_hi(ub), f_hi(ua)]
            if (q[1] - q[0]).cross(q[3] - q[0]) < 0:
                q = q[::-1]
            G.prism(a_, [(v.x, v.y) for v in q], z0, z1, top=True)
    o_lo, o_hi = offs[0], offs[-1]
    if kind == 'island':
        pl_edges = [(lambda u, o=o_lo, k=0.0: edge_pt(o, u, PL_EDGE + k), lambda u, o=o_hi, k=0.0: edge_pt(o, u, -PL_EDGE - k),
                     [(o_lo, 1), (o_hi, -1)])]
    else:
        pl_edges = [(lambda u, o=o_lo: edge_pt(o, u, -PL_EDGE - PL_W), lambda u, o=o_lo: edge_pt(o, u, -PL_EDGE), [(o_lo, -1)]),
                    (lambda u, o=o_hi: edge_pt(o, u, PL_EDGE), lambda u, o=o_hi: edge_pt(o, u, PL_EDGE + PL_W), [(o_hi, 1)])]
    for f_lo, f_hi, edges in pl_edges:
        strip(L1.a('viaduct', 'slabs'), -h, h, f_lo, f_hi, Z_PLAT - .25, Z_PLAT)          # platform floor
        strip(L1.a('viaduct', 'concrete'), -h, h, f_lo, f_hi, Z_GB - .1, Z_PLAT - .25)     # body down to the girder line
        for o, into in edges:          # track edge: nosing, screen doors (posts every 2 m, a door bay every 4th), tactile
            strip(acc('dt_trim'), -h, h, lambda u: edge_pt(o, u, into * PL_EDGE), lambda u: edge_pt(o, u, into * (PL_EDGE + .06)),
                  Z_PLAT, Z_PLAT + .01)
            for k in range(int(PL_LEN / 2)):
                u = k * 2.0 - h + 1.0
                c = edge_pt(o, u, into * (PL_EDGE + .45))
                p_, n_ = on_track(o, u)
                t_ = Vector((n_.y, -n_.x))
                obox(acc('dt_frame'), Vector((c.x, c.y, Z_PLAT + .8)), t_, n_, .04, .04, .8)
                if k % 4 != 1:
                    strip(acc('glass'), u + .06, u + 1.94, lambda v: edge_pt(o, v, into * (PL_EDGE + .44)),
                          lambda v: edge_pt(o, v, into * (PL_EDGE + .46)), Z_PLAT + .15, Z_PLAT + 1.5)
            strip(acc('dt_frame'), -h, h, lambda u: edge_pt(o, u, into * (PL_EDGE + .40)), lambda u: edge_pt(o, u, into * (PL_EDGE + .50)),
                  Z_PLAT + 1.55, Z_PLAT + 1.65)
            strip(acc('tactile'), -h, h, lambda u: edge_pt(o, u, into * (PL_EDGE + .75)), lambda u: edge_pt(o, u, into * (PL_EDGE + 1.05)),
                  Z_PLAT, Z_PLAT + .012)
    for d0, d1, edges in plats:
        # roof columns down the platform middle, every 9 m (the middle of the curved platform at that u)
        mid = (d0 + d1) / 2
        for k in range(-3, 4):
            u = k * 9.0
            if kind == 'island':
                cm = (edge_pt(o_lo, u, PL_EDGE) + edge_pt(o_hi, u, -PL_EDGE)) / 2
            else:
                o = o_lo if mid < 0 else o_hi
                cm = edge_pt(o, u, (PL_EDGE + PL_W / 2) * (-1 if o is o_lo else 1))
            G.cyl(L1.a('viaduct', 'steel_white'), (cm.x, cm.y), .22, Z_PLAT, Z_ROOF_ST - .3, n=12)
        # stair (2.2 m wide, 30 deg) and lift tower from the platform to the street, platform east third
        ground = _ground_z(*Pt(h - 6.0, mid, 0)[:2], bpy.context.scene, bpy.context.evaluated_depsgraph_get())
        rise = Z_PLAT - ground
        run = rise / math.tan(math.radians(30))
        if kind == 'island':
            # down through the platform between the girders: steps as boxes
            n = max(1, int(rise / .17))
            u_top = h - 8.0
            # city file: one sloped stair slab (budget); detail file: the treads
            q0 = Pt(u_top - run / 2, mid, Z_PLAT - rise / 2 - .25)
            G.box(L1.a('viaduct', 'slabs'), q0, (tg.x * run / 2, tg.y * run / 2, rise / 2), tuple(Vector((nl.x, nl.y, 0)) * 1.1), (0, 0, .2))
            for i in range(n):
                z = Z_PLAT - (i + 1) * rise / n
                u = u_top - i * run / n
                slab('dt_trim', u - run / n, u, mid - 1.1, mid + 1.1, z - .02, z + .03, acc('dt_trim'))
            slab('steel_white', u_top - run, u_top, mid - 1.25, mid - 1.15, ground, Z_PLAT + 1.1)
            slab('steel_white', u_top - run, u_top, mid + 1.15, mid + 1.25, ground, Z_PLAT + 1.1)
        G.box(L1.a('viaduct', 'glass_tint'), Pt(-h + 5.0, mid, (ground + Z_ROOF_ST) / 2), tuple(Vector((tg.x, tg.y, 0)) * 1.3),
              tuple(Vector((nl.x, nl.y, 0)) * 1.3), (0, 0, (Z_ROOF_ST - ground) / 2))     # lift shaft
    # roof: one canopy over tracks and platforms, fascia, soffit
    r0, r1 = min(d_lo, plats[0][0]) - 2.2, max(d_hi, plats[-1][1]) + 2.2
    STATE.setdefault('station_boxes', []).append([Pt(u, d, 0)[:2] for u, d in ((-h - 2, r0), (h + 2, r0), (h + 2, r1), (-h - 2, r1))])
    slab('steel_white', -h - 2, h + 2, r0, r1, Z_ROOF_ST, Z_ROOF_ST + .35)
    slab('fascia_navy', -h - 2, h + 2, r0 - .1, r0, Z_ROOF_ST - .2, Z_ROOF_ST + .45)
    slab('fascia_navy', -h - 2, h + 2, r1, r1 + .1, Z_ROOF_ST - .2, Z_ROOF_ST + .45)
    rep.setdefault('stations', []).append(dict(at=[round(cx, 1), round(cy, 1)], kind=kind, tracks=len(offs),
                                               spacing_m=round(d_hi - d_lo, 2), platform_m=PL_LEN))


def _ground_z(x, y, scn, dg, skip=('VIADUCT27', 'D27_')):
    o = Vector((x, y, Z_CAP_TOP - 1.5))
    for _ in range(6):
        ok, loc, nrm, idx, ob, _m = scn.ray_cast(dg, o, Vector((0, 0, -1)), distance=40.0)
        if not ok:
            return 0.0
        if ob.name.startswith(skip) or ob.get('z27_group') in ('links', 'transit') or nrm.z < .5:
            o = loc + Vector((0, 0, -.02))
            continue
        return loc.z
    return 0.0


# girder section (d across, z), right half from the wall top inward / outward, mirrored for the left
def _sec_right(chamfer=True):
    c = .03 if chamfer else 0.0
    wall = [(WALL_IN, Z_RAIL), (WALL_IN, Z_RAIL + WALL_H - c), (WALL_IN + c, Z_RAIL + WALL_H), (WALL_OUT - c, Z_RAIL + WALL_H),
            (WALL_OUT, Z_RAIL + WALL_H - c), (WALL_OUT, SLAB_B + .05), (WALL_OUT - .05, SLAB_B)]
    web = [(WEB_TOP, SLAB_B), (WEB_BOT + c, Z_GB + c), (WEB_BOT - c * 2, Z_GB)]
    return wall, web


def viaduct(report):
    """Build LOD1 (city file) and LOD0 (detail file) for every track; piers at the masterplan positions."""
    scn = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    tracks = STATE['tracks']
    rep = dict(tracks=len(tracks), length_m=round(sum(t.L for t in tracks), 1), piers=0, joints=0, splices=0, brackets=0,
               walkway_m=0.0, boxes=0, drains=0)
    # piers -> (track, s)
    on = {i: [] for i in range(len(tracks))}
    for p in STATE['piers']:
        best = None
        for i, t in enumerate(tracks):
            for j in range(len(t.pts) - 1):
                a, b = Vector(t.pts[j]), Vector(t.pts[j + 1])
                ab = b - a
                f = max(0.0, min(1.0, (Vector(p) - a).dot(ab) / max(1e-9, ab.length_squared)))
                d = (a + ab * f - Vector(p)).length
                if best is None or d < best[0]:
                    best = (d, i, t.s[j] + f * ab.length)
        if best and best[0] < 4.0:
            on[best[1]].append(best[2])
    _mark_turnouts(tracks, rep)
    # pass 5: stations first; a track through an island platform keeps its maintenance walkway on the outer side
    STATE['island_tracks'] = set()
    for box in STATE.get('stations', []):
        station(box, rep)
    for i, t in enumerate(tracks):
        ss = sorted(on[i])
        # walkway side: toward the nearest other track (sampled at mid-length), else left
        p, tg, nl = t.at(t.L / 2)
        side = 1
        near = None
        for k, u in enumerate(tracks):
            if k == i:
                continue
            for q in u.pts:
                d = (Vector(q) - p).length
                if d < 20 and (near is None or d < near[0]):
                    near = (d, (Vector(q) - p).dot(nl))
        if near is not None:
            side = 1 if near[1] > 0 else -1
        if id(t) in STATE['island_tracks']:
            side = -side
        _girder(t, side, rep)
        for s in ss:
            _pier(t, s, scn, dg, rep)
        joints = ss if ss else [0.0, t.L]
        for s in joints:
            _joint(t, s, rep)
        for a, b in zip(joints, joints[1:]):
            if b - a > 12:
                _splice(t, (a + b) / 2, rep)
        _rails(t, side, rep)
        _walkway(t, side, ss, rep)
        for s in ss:
            _drain(t, s, side, scn, dg, rep)
    rep['walkway_m'] = round(rep['walkway_m'], 1)
    # pass 5: the swept centrelines and pier feet go to the report for city_clash (train envelope, piers on roads)
    report['track_pts'] = [[(round(p[0], 2), round(p[1], 2)) for p in t.pts] for t in tracks]
    report['pier_pts'] = [(round(p[0], 2), round(p[1], 2)) for p in STATE['piers']]
    report.update(rep)
    STATE['rep']['viaduct'] = rep
    return rep


def _girder(t, side, rep):
    wall_r, web_r = _sec_right()
    wall_l = [(-d, z) for d, z in wall_r]
    web_l = [(-d, z) for d, z in web_r]
    hint = (0.0, Z_RAIL - .1)          # inside the box, above the cantilever undersides
    wr, wl = ((WALL_IN + WALL_OUT) / 2, Z_RAIL + .4), (-(WALL_IN + WALL_OUT) / 2, Z_RAIL + .4)
    # LOD1 (city file): same outline, no chamfers, kit roles
    w1, b1 = _sec_right(False)
    t.sweep(_lod1('yk_girder'), w1, out_hint=wr, side=1, cap=True)
    t.sweep(_lod1('yk_girder'), [(-d, z) for d, z in w1][::-1], out_hint=wl, side=-1, cap=True)
    t.sweep(_lod1('yk_girder'), [(WALL_OUT - .05, SLAB_B), (WEB_TOP, SLAB_B)] + b1 + [(-b1[-1][0], Z_GB)] + [(-d, z) for d, z in b1][::-1]
            + [(-WEB_TOP, SLAB_B), (-WALL_OUT + .05, SLAB_B)], out_hint=hint)
    t.sweep(_lod1('yk_deck'), [(WALL_IN, Z_RAIL), (-WALL_IN, Z_RAIL)], out_hint=(0.0, Z_RAIL - 1))
    # LOD0 (detail): side walls concrete, girder painted steel, running surface with tyre paths and a drain slot
    t.sweep(acc('dt_wall'), wall_r, out_hint=wr, side=1, cap=True)
    t.sweep(acc('dt_wall'), wall_l[::-1], out_hint=wl, side=-1, cap=True)
    t.sweep(acc('dt_girder'), [(WALL_OUT - .05, SLAB_B), (WEB_TOP, SLAB_B)] + web_r + [(-web_r[-1][0], Z_GB)] + web_l[::-1]
            + [(-WEB_TOP, SLAB_B), (-WALL_OUT + .05, SLAB_B)], out_hint=hint)
    deck = [(WALL_IN, Z_RAIL), (1.0, Z_RAIL), (1.0, Z_RAIL + .012), (.42, Z_RAIL + .012), (.42, Z_RAIL), (.1, Z_RAIL), (.1, Z_RAIL - .03),
            (-.1, Z_RAIL - .03), (-.1, Z_RAIL), (-.42, Z_RAIL), (-.42, Z_RAIL + .012), (-1.0, Z_RAIL + .012), (-1.0, Z_RAIL), (-WALL_IN, Z_RAIL)]
    roles = ['dt_concrete', None, 'dt_running', None, 'dt_concrete', None, 'dt_concrete_dark', None, 'dt_concrete', None, 'dt_running', None, 'dt_concrete']
    for j, ro in enumerate(roles):
        prof = deck[j:j + 2]
        t.sweep(acc(ro or 'dt_concrete'), prof, out_hint=(0.0, Z_RAIL - 1.0))
    # ends: close the section where the ribbon stops (station sites continue with their own girders)
    for i, sgn in ((0, -1), (len(t.fr) - 1, 1)):
        poly = [(WALL_OUT, Z_RAIL + WALL_H), (WALL_OUT, SLAB_B), (WEB_BOT, Z_GB), (-WEB_BOT, Z_GB), (-WALL_OUT, SLAB_B), (-WALL_OUT, Z_RAIL + WALL_H),
                (-WALL_IN, Z_RAIL + WALL_H), (-WALL_IN, Z_RAIL), (WALL_IN, Z_RAIL), (WALL_IN, Z_RAIL + WALL_H)]
        p, nk, tg = t.fr[i]
        nl = Vector((-tg.y, tg.x))
        pts = [tuple(Vector((p.x + nl.x * d, p.y + nl.y * d, z))) for d, z in poly]
        if sgn > 0:
            pts = pts[::-1]
        for a_ in (acc('dt_girder'), _lod1('yk_girder')):
            a_.face(pts)


def _pier(t, s, scn, dg, rep):
    p, tg, nl = t.at(s)
    zg = _ground_z(p.x, p.y, scn, dg)
    # column: chamfered rectangle (0.15 m chamfers), formwork lift joints every 3 m
    hl, hw, c = PIER_ALONG / 2, PIER_ACROSS / 2, .15
    oct_ = [(hl - c, -hw), (hl, -hw + c), (hl, hw - c), (hl - c, hw), (-hl + c, hw), (-hl, hw - c), (-hl, -hw + c), (-hl + c, -hw)]
    poly = [tuple(p + tg * a + nl * b) for a, b in oct_]
    z_col = Z_CAP_TOP - 1.25
    G.prism(acc('dt_pier'), poly, zg - .3, z_col, top=False)
    G.prism(_lod1('yk_pier'), poly, zg - .3, z_col, top=False)
    z = zg + 3.0
    while z < z_col - .5:
        G.prism(acc('dt_concrete_dark'), [tuple(Vector(q) + (Vector(q) - p).normalized() * .004) for q in poly], z, z + .025, top=False)
        z += 3.0
    # cap beam: full width over 0.7 m, haunched down to the column over 0.55 m, chamfered ends
    ch, cw = CAP_ALONG / 2, CAP_ACROSS / 2
    top_z, mid_z, bot_z = Z_CAP_TOP, Z_CAP_TOP - .7, z_col
    for a_, rnd in ((acc('dt_cap'), True), (_lod1('yk_pier'), False)):
        cap = [(ch, -cw + .1), (ch, cw - .1), (ch - .1, cw), (-ch + .1, cw), (-ch, cw - .1), (-ch, -cw + .1), (-ch + .1, -cw), (ch - .1, -cw)]
        cp = [tuple(p + tg * a + nl * b) for a, b in cap]
        G.prism(a_, cp, mid_z, top_z, top=True)
        # haunch: from the cap outline at mid_z down to the column outline at bot_z
        lo = [tuple(p + tg * a + nl * b) for a, b in oct_]
        cpz = [(x, y, mid_z) for x, y in cp]
        loz = [(x, y, bot_z) for x, y in lo]
        for k in range(8):
            a, b = cpz[k], cpz[(k + 1) % 8]
            # pair cap vertex k with the nearest column vertex by angle
            la, lb = loz[k], loz[(k + 1) % 8]
            a_.quad(la, lb, b, a)
    # bearings (two per girder) and a seismic stopper block, plinth at the street
    for d in (-.75, .75):
        c0 = p + nl * d
        obox(acc('dt_steel_grey'), Vector((c0.x, c0.y, top_z + .025)), tg, nl, .35, .35, .025)
        obox(acc('dt_rubber'), Vector((c0.x, c0.y, top_z + .085)), tg, nl, .28, .28, .035)
        obox(acc('dt_steel_grey'), Vector((c0.x, c0.y, top_z + .14)), tg, nl, .38, .38, .02)
    obox(acc('dt_concrete'), Vector((p.x, p.y, top_z + .2)), tg, nl, .25, .35, .2, faces={'+x', '-x', '+y', '-y', '+z'})
    pl = [tuple(p + tg * a + nl * b) for a, b in ((hl + .35, -hw - .35), (hl + .35, hw + .35), (-hl - .35, hw + .35), (-hl - .35, -hw - .35))]
    G.prism(acc('dt_footing'), pl, zg - .2, zg + .12, top=True)
    rep['piers'] += 1


def _joint(t, s, rep):
    """Expansion joint over a pier: steel finger plate across the running surface, rubber seal band round the
    girder and walls (4 cm), seal across the wall tops."""
    if s < .5 or s > t.L - .5:
        return
    p, tg, nl = t.at(s)
    obox(acc('dt_joint'), Vector((p.x, p.y, Z_RAIL + .006)), tg, nl, .16, WALL_IN - .02, .006, faces={'+z', '+x', '-x'})
    wall_r, web_r = _sec_right()
    hint = (0.0, Z_RAIL - .1)
    outer = wall_r[3:] + [(WEB_TOP, SLAB_B)] + web_r + [(-web_r[-1][0], Z_GB)] + [(-d, z) for d, z in web_r][::-1] + [(-WEB_TOP, SLAB_B)] + \
        [(-d, z) for d, z in wall_r[3:]][::-1]
    t.band(acc('dt_gap'), s - .02, s + .02, outer, .006, hint)
    rep['joints'] += 1


def _splice(t, s, rep):
    """Field splice of the steel box: bolted cover plates, 0.5 m wide, 12 mm proud on the webs and bottom flange."""
    wall_r, web_r = _sec_right()
    prof = [(WEB_TOP - .02, SLAB_B - .02)] + web_r + [(-web_r[-1][0], Z_GB)] + [(-d, z) for d, z in web_r][::-1] + [(-WEB_TOP + .02, SLAB_B - .02)]
    t.band(acc('dt_girder'), s - .25, s + .25, prof, .012, (0.0, Z_RAIL - .1))
    rep['splices'] += 1


def _rails(t, side, rep):
    """Guide rails (案内軌条) on both walls at 0.25 m, brackets every 2.5 m; the three-phase power rail set (電車線)
    on the wall away from the walkway, insulator brackets every 5 m."""
    for sgn in (1, -1):
        d0 = sgn * (WALL_IN - .07)
        prof = [(d0 - sgn * .05, Z_RAIL + .19), (d0 - sgn * .05, Z_RAIL + .33), (d0 + sgn * .01, Z_RAIL + .33), (d0 + sgn * .01, Z_RAIL + .19)]
        t.sweep(acc('dt_rail'), prof, closed=True, out_hint=(d0 - sgn * .02, Z_RAIL + .26), side=sgn)
    k = 1.25
    while k < t.L - .5:
        p, tg, nl = t.at(k)
        for sgn in (1, -1):
            if t.open_at(k, sgn):
                continue
            c = p + nl * (sgn * (WALL_IN - .035))
            obox(acc('dt_steel_grey'), Vector((c.x, c.y, Z_RAIL + .26)), tg, nl, .09, .035, .1, faces={'+x', '-x', '+z', '+y', '-y'})
            rep['brackets'] += 1
        k += 5.0
    ps = -side
    for j, z in enumerate((Z_RAIL + .46, Z_RAIL + .56, Z_RAIL + .66)):
        d0 = ps * (WALL_IN - .09)
        prof = [(d0 - ps * .025, z - .02), (d0 - ps * .025, z + .02), (d0 + ps * .015, z + .02), (d0 + ps * .015, z - .02)]
        t.sweep(acc('dt_power'), prof, closed=True, out_hint=(d0, z), side=ps)
    k = 2.0
    while k < t.L - .5:
        p, tg, nl = t.at(k)
        if t.open_at(k, ps):
            k += 10.0
            continue
        c = p + nl * (ps * (WALL_IN - .04))
        obox(acc('dt_insul'), Vector((c.x, c.y, Z_RAIL + .56)), tg, nl, .04, .045, .16, faces={'+x', '-x', '+z', '+y', '-y'})
        k += 10.0


def _walkway(t, side, piers, rep):
    """Maintenance walkway outboard of one wall: steel grating 0.7 m on knee brackets every 2 m, handrail (posts,
    top and knee rails, toe board), cable trough under it; an equipment box every ~90 m."""
    d_in, d_out = side * WALL_OUT, side * (WALL_OUT + .75)
    z = Z_RAIL + .35
    prof = [(d_out, z), (d_in, z)] if side > 0 else [(d_in, z), (d_out, z)]
    t.sweep(acc('dt_grating'), prof, out_hint=(side * (WALL_OUT + .37), z - 1), side=side)
    t.sweep(acc('dt_grating'), prof[::-1], out_hint=(side * (WALL_OUT + .37), z + 1), side=side)
    toe = [(d_out, z), (d_out, z + .1)]
    t.sweep(acc('dt_steel_grey'), toe, out_hint=(0.0, z), side=side)
    t.sweep(acc('dt_steel_grey'), toe[::-1], out_hint=(side * 9.0, z), side=side)
    for zz in (z + 1.1, z + .55):
        dd = d_out - side * .03
        t.sweep(acc('dt_steel_grey'), [(dd - .02, zz - .02), (dd - .02, zz + .02), (dd + .02, zz + .02), (dd + .02, zz - .02)], closed=True,
                out_hint=(dd, zz), side=side)
    cab = side * (WALL_OUT + .3)
    t.sweep(acc('dt_steel_grey'), [(cab - .18, z - .12), (cab - .18, z - .32), (cab + .18, z - .32), (cab + .18, z - .12)], out_hint=(cab, z - .2),
            side=side)
    k, j = 1.0, 0
    while k < t.L - .3:
        p, tg, nl = t.at(k)
        if t.open_at(k, side):
            k += 2.5
            continue
        c = p + nl * (side * (WALL_OUT + .72))
        obox(acc('dt_steel_grey'), Vector((c.x, c.y, z + .55)), tg, nl, .025, .025, .55, faces={'+x', '-x', '+y', '-y', '+z'})
        kb = p + nl * (side * (WALL_OUT + .37))
        obox(acc('dt_steel_grey'), Vector((kb.x, kb.y, z - .06)), tg, nl, .03, .37, .05, faces={'+x', '-x', '-z', '+y', '-y'})
        j += 1
        if j % 2 == 0:
            G.seg_box(acc('dt_steel_grey'), (kb.x, kb.y, z - .1), tuple(Vector((p.x, p.y, 0)) + Vector((nl.x, nl.y, 0)) * (side * WEB_TOP) + Vector((0, 0, SLAB_B - .4))),
                      .06, .06)
        k += 2.5
    rep['walkway_m'] += t.L
    k = 45.0
    while k < t.L - 20:
        if all(abs(k - s) > 3 for s in piers) and not t.open_at(k, side):
            p, tg, nl = t.at(k)
            c = p + nl * (side * (WALL_OUT + .45))
            obox(acc('dt_box'), Vector((c.x, c.y, z + .5)), tg, nl, .35, .2, .5)
            obox(acc('dt_reveal'), Vector((c.x, c.y, z + .55)) + Vector((nl.x, nl.y, 0)) * (side * .202), tg, nl, .3, .002, .4, faces={'+y', '-y'})
            rep['boxes'] += 1
        k += 90.0


def _drain(t, s, side, scn, dg, rep):
    """Deck drain: scupper by the wall 1.2 m before the pier, a downpipe under the girder to the pier, down its face
    to a ground cleanout."""
    if s < 2 or s > t.L - 2:
        return
    p, tg, nl = t.at(s - 1.4)
    pp, tgp, nlp = t.at(s)
    ds = -side * (WEB_BOT - .15)
    a = Vector((p.x, p.y, 0)) + Vector((nl.x, nl.y, 0)) * ds
    top = Vector((a.x, a.y, Z_GB - .05))
    face = Vector((pp.x, pp.y, 0)) - Vector((tgp.x, tgp.y, 0)) * (PIER_ALONG / 2 + .12) + Vector((nlp.x, nlp.y, 0)) * ds
    zg = _ground_z(pp.x, pp.y, scn, dg)
    pts = [tuple(top), (a.x, a.y, Z_CAP_TOP - .35), (face.x, face.y, Z_CAP_TOP - .9), (face.x, face.y, zg + .35), (face.x, face.y, zg - .05)]
    G.tube(acc('dt_pipe'), pts, .075, n=8, caps=True)
    for zz in (zg + 2.0, zg + 5.0, zg + 8.0):
        if zz < Z_CAP_TOP - 1.2:
            G.cyl(acc('dt_steel_grey'), (face.x, face.y), .095, zz, zz + .05, n=8, caps=(True, True))
    G.cyl(acc('dt_steel_grey'), (face.x, face.y), .14, zg - .02, zg + .25, n=8, caps=(False, True))
    sc = Vector((p.x, p.y, 0)) + Vector((nl.x, nl.y, 0)) * (-side * (WALL_IN - .2))
    obox(acc('dt_grating'), Vector((sc.x, sc.y, Z_RAIL + .004)), tg, nl, .2, .12, .004, faces={'+z'})
    rep['drains'] += 1


# ============================================================================================ 02 decks and railings

# ============================================================================================ road edges
# Close-range diagnosis (2026-12-13, dt09): the carriageway is one surface (no stacked or z-fighting faces: raycast
# stacks road z .11-.12 over lawn .04); its dark blocks are real footbridge shadows. What read as raw at 2 m was the
# edge: asphalt meeting lawn (z .14) with no kerb. Every free road edge (no road beyond it) now gets a granite kerb
# (150 mm top, 130 mm upstand, 20 mm arris chamfer), a 300 mm concrete gutter strip, and a cast-iron manhole every ~45 m
# of kerb, 1.5 m into the lane.
KERB_W, KERB_H, GUTTER_W = .15, .13, .30


def road_edges(report, step=45.0):
    scn = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    rep = dict(kerb_m=0.0, edges=0, skipped_road_beyond=0, manholes=0)
    kerb, gut, mh, rim = acc('kerb'), acc('dt_concrete'), acc('dt_rail_paint'), acc('dt_steel_grey')
    run = 0.0
    for o in [o for o in scn.objects if o.type == 'MESH' and not o.name.startswith(('D27_', 'VIADUCT27'))]:
        mats = [m.name if m else '' for m in o.data.materials]
        if 'z27_road' not in mats:
            continue
        ri = {i for i, n in enumerate(mats) if n == 'z27_road'}
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(o.matrix_world)
        bm.faces.ensure_lookup_table()
        for e in bm.edges:
            # road slabs are extruded (their side walls are z27_road too): only the upward road faces count
            rf = [f for f in e.link_faces if f.material_index in ri and f.normal.z > .7]
            if len(rf) != 1:
                continue
            a, b = e.verts[0].co.copy(), e.verts[1].co.copy()
            d = Vector((b.x - a.x, b.y - a.y, 0))
            L = d.length
            if L < .05 or abs(a.z - b.z) > .5 * L + .3:
                continue
            d /= L
            n = Vector((-d.y, d.x, 0))
            fc = rf[0].calc_center_median()
            if n.dot(Vector((fc.x - a.x, fc.y - a.y, 0))) > 0:
                n = -n                                   # n points away from the road
            m = (a + b) / 2
            ok, loc, _nr, idx, ob, _ = scn.ray_cast(dg, m + n * .45 + Vector((0, 0, 3.0)), Vector((0, 0, -1)), distance=6.0)
            if ok and ob.type == 'MESH' and ob.data.materials:
                mi = ob.data.polygons[idx].material_index
                mm = ob.data.materials[mi] if mi < len(ob.data.materials) else None
                if mm and mm.name == 'z27_road' and abs(loc.z - m.z) < .25:
                    rep['skipped_road_beyond'] += 1
                    continue
            # kerb: road-side upstand, chamfer, top, back
            z0a, z0b = a.z + .004, b.z + .004
            ia, ib = a - n * .0, b - n * .0
            oa, ob_ = a + n * KERB_W, b + n * KERB_W
            ch = .02
            quad(kerb, (ia.x, ia.y, z0a), (ib.x, ib.y, z0b), (ib.x, ib.y, z0b + KERB_H - ch), (ia.x, ia.y, z0a + KERB_H - ch))
            ca, cb = a + n * ch, b + n * ch
            quad(kerb, (ia.x, ia.y, z0a + KERB_H - ch), (ib.x, ib.y, z0b + KERB_H - ch), (cb.x, cb.y, z0b + KERB_H), (ca.x, ca.y, z0a + KERB_H))
            quad(kerb, (ca.x, ca.y, z0a + KERB_H), (cb.x, cb.y, z0b + KERB_H), (ob_.x, ob_.y, z0b + KERB_H), (oa.x, oa.y, z0a + KERB_H))
            back = loc.z if ok else a.z
            if back < a.z + KERB_H - .01:
                quad(kerb, (oa.x, oa.y, z0a + KERB_H), (ob_.x, ob_.y, z0b + KERB_H), (ob_.x, ob_.y, min(back, z0b) - .02), (oa.x, oa.y, min(back, z0a) - .02))
            # gutter strip (concrete channel) on the road side
            ga, gb = a - n * GUTTER_W, b - n * GUTTER_W
            quad(gut, (ga.x, ga.y, a.z + .006), (gb.x, gb.y, b.z + .006), (b.x, b.y, b.z + .005), (a.x, a.y, a.z + .005))
            rep['edges'] += 1
            rep['kerb_m'] += L
            run += L
            if run > step and L > 1.0:
                run = 0.0
                c = m - n * 1.5
                ok2, loc2, _n2, idx2, ob2, _ = scn.ray_cast(dg, c + Vector((0, 0, 3.0)), Vector((0, 0, -1)), distance=6.0)
                if ok2 and ob2 == o:
                    zc = loc2.z
                    rr, ring = .32, []
                    for k in range(16):
                        an = 2 * math.pi * k / 16
                        ring.append((c.x + rr * math.cos(an), c.y + rr * math.sin(an)))
                    mh.face([(x, y, zc + .008) for x, y in ring], [(.5 + .5 * math.cos(2 * math.pi * k / 16), .5 + .5 * math.sin(2 * math.pi * k / 16)) for k in range(16)])
                    for k in range(16):
                        x0, y0 = ring[k]
                        x1, y1 = ring[(k + 1) % 16]
                        s = (rr + .05) / rr
                        X0, Y0 = c.x + (x0 - c.x) * s, c.y + (y0 - c.y) * s
                        X1, Y1 = c.x + (x1 - c.x) * s, c.y + (y1 - c.y) * s
                        rim.face([(X0, Y0, zc + .007), (X1, Y1, zc + .007), (x1, y1, zc + .009), (x0, y0, zc + .009)])
                    rep['manholes'] += 1
        bm.free()
    rep['kerb_m'] = round(rep['kerb_m'], 1)
    report.update(rep)


def clip_line(poly, p, d):
    """Parameter intervals (t0, t1) of the line p + t d that lie inside the polygon."""
    ts = []
    n = len(poly)
    for i in range(n):
        a, b = Vector(poly[i]), Vector(poly[(i + 1) % n])
        e = b - a
        den = d.x * e.y - d.y * e.x
        if abs(den) < 1e-12:
            continue
        w = a - p
        t = (w.x * e.y - w.y * e.x) / den
        u = (w.x * d.y - w.y * d.x) / den
        if 0 <= u < 1:
            ts.append(t)
    ts.sort()
    return [(ts[i], ts[i + 1]) for i in range(0, len(ts) - 1, 2)]


def _strip(a_, p0, p1, w, zf, lift, flat=True):
    """Flat strip p0 -> p1 (2D), width w, at zf(x, y) + lift, with 1 cm sides when lift > 0."""
    d = (p1 - p0)
    if d.length < .05:
        return
    t = d.normalized()
    n = Vector((-t.y, t.x)) * (w / 2)
    cs = [p0 - n, p1 - n, p1 + n, p0 + n]
    pts = [(c.x, c.y, zf(c.x, c.y) + lift) for c in cs]
    a_.quad(*pts)
    if lift > .004:
        for i in range(4):
            q0, q1 = pts[i], pts[(i + 1) % 4]
            a_.quad((q1[0], q1[1], q1[2] - lift), (q0[0], q0[1], q0[2] - lift), q0, q1)


def deck_plaza(poly, zf, axis, report, gaps=(), beams=True, slab_t=.45):
    """A deck of any outline (W1 / AQUA plaza): border trim 0.3 m inside the upstand, a decorative stone band grid
    (7.2 m, 0.3 m) along the deck axis, expansion joints every 21.6 m, a drain channel along the longest edge,
    warning tactile pads at the bridge openings (gaps), and the girders under the slab (on the column grid lines,
    secondary beams every 3.6 m)."""
    e = Vector(axis).normalized()
    n = Vector((-e.y, e.x))
    poly = G.ccw(poly)
    o = Vector(poly[0])
    us = [(Vector(p) - o).dot(e) for p in poly]
    vs = [(Vector(p) - o).dot(n) for p in poly]
    rep = dict(bands_m=0.0, joints_m=0.0, trim_m=0.0, beams_m=0.0, tactile_m2=0.0, drain_m=0.0)
    inner = G.offset_poly(poly, -.45)
    band, trim, joint = acc('dt_stone_band'), acc('dt_trim'), acc('dt_joint')
    for i in range(len(poly)):
        a, b = Vector(poly[i]), Vector(poly[(i + 1) % len(poly)])
        a2, b2 = Vector(inner[i]), Vector(inner[(i + 1) % len(inner)])
        if (b - a).length < .3:
            continue
        mid_out = (a + b) / 2
        if any((mid_out - Vector(g[:2])).length < g[2] + 2 for g in gaps):
            continue
        a1, b1 = a.lerp(a2, .6), b.lerp(b2, .6)          # 0.27 .. 0.45 m in: trim beside the upstand
        q = [a1, b1, b2, a2]
        if (b1 - a1).cross(a2 - a1) < 0:
            q = q[::-1]
        trim.quad(*[(p.x, p.y, zf(p.x, p.y) + .008) for p in q])
        rep['trim_m'] += (b - a).length
    for k in range(int(min(us) // 7.2) - 1, int(max(us) // 7.2) + 2):
        p = o + e * (k * 7.2)
        for t0, t1 in clip_line(inner, p, n):
            _strip(band, p + n * t0, p + n * t1, .2, zf, .008)
            rep['bands_m'] += t1 - t0
            if k % 3 == 0:
                _strip(joint, p + e * .25 + n * t0, p + e * .3 + n * t1, .05, zf, .004)
                rep['joints_m'] += t1 - t0
    for k in range(int(min(vs) // 14.4) - 1, int(max(vs) // 14.4) + 2):     # long bands at twice the spacing
        p = o + n * (k * 14.4)
        for t0, t1 in clip_line(inner, p, e):
            _strip(band, p + e * t0, p + e * t1, .2, zf, .008)
            rep['bands_m'] += t1 - t0
    # drain channel: along the longest edge, 0.2 m grating 0.6 m in
    i = max(range(len(poly)), key=lambda i: (Vector(poly[(i + 1) % len(poly)]) - Vector(poly[i])).length)
    a, b = Vector(poly[i]), Vector(poly[(i + 1) % len(poly)])
    t = (b - a).normalized()
    nn = Vector((-t.y, t.x))
    _strip(acc('dt_grating'), a + nn * .62 + t * .6, b + nn * .62 - t * .6, .2, zf, .003)
    _strip(acc('dt_gap'), a + nn * .62 + t * .6, b + nn * .62 - t * .6, .2, zf, -.04)
    rep['drain_m'] += (b - a).length
    for gx, gy, hw in gaps:
        g = Vector((gx, gy))
        best = min(range(len(poly)), key=lambda i: _seg_dist(g, Vector(poly[i]), Vector(poly[(i + 1) % len(poly)])))
        a, b = Vector(poly[best]), Vector(poly[(best + 1) % len(poly)])
        t = (b - a).normalized()
        nn = Vector((-t.y, t.x))
        f = (g - a).dot(t)
        c = a + t * f + nn * .9
        tactile_pad(c, t, nn, hw * 2 - .6, .6, zf, dots=True)
        rep['tactile_m2'] += (hw * 2 - .6) * .6
    if beams:
        bm_acc = acc('dt_soffit')
        z_under = lambda x, y: zf(x, y) - slab_t                              # noqa: E731
        for k in range(int(min(vs) // 6.5) - 1, int(max(vs) // 6.5) + 2):
            p = o + n * (k * 6.5)
            for t0, t1 in clip_line(G.offset_poly(poly, -.8), p, e):
                _beam(bm_acc, p + e * t0, p + e * t1, .5, .6, z_under)
                rep['beams_m'] += t1 - t0
        for k in range(int(min(us) // 3.6) - 1, int(max(us) // 3.6) + 2):
            p = o + e * (k * 3.6)
            for t0, t1 in clip_line(G.offset_poly(poly, -.8), p, n):
                _beam(bm_acc, p + n * t0, p + n * t1, .3, .35, z_under)
                rep['beams_m'] += t1 - t0
    for k_, v in rep.items():
        report[k_] = round(report.get(k_, 0.0) + v, 1)
    return rep


def _seg_dist(p, a, b):
    ab = b - a
    f = max(0.0, min(1.0, (p - a).dot(ab) / max(1e-9, ab.length_squared)))
    return (a + ab * f - p).length


def _beam(a_, p0, p1, w, h, zu):
    """Down-standing beam under a slab: sides and bottom, top flush with the soffit zu(x, y)."""
    d = p1 - p0
    if d.length < .3:
        return
    t = d.normalized()
    n = Vector((-t.y, t.x)) * (w / 2)
    c = [p0 - n, p1 - n, p1 + n, p0 + n]
    top = [(q.x, q.y, zu(q.x, q.y)) for q in c]
    bot = [(q.x, q.y, zu(q.x, q.y) - h) for q in c]
    a_.quad(bot[3], bot[2], bot[1], bot[0])
    for i in range(4):
        j = (i + 1) % 4
        a_.quad(bot[i], bot[j], top[j], top[i])


def tactile_pad(c, t, n, length, width, zf, dots=True):
    """JIS yellow tactile blocks (0.3 m), dot (warning) or line (guidance), centred at c, length along t."""
    a_ = acc('tactile')
    k = max(1, int(round(length / .3)))
    m = max(1, int(round(width / .3)))
    for i in range(k):
        for j in range(m):
            q = c + t * ((i - (k - 1) / 2) * .3) + n * ((j - (m - 1) / 2) * .3)
            cs = [q - t * .148 - n * .148, q + t * .148 - n * .148, q + t * .148 + n * .148, q - t * .148 + n * .148]
            v0 = .5 if dots else 0.0
            a_.face([(p.x, p.y, zf(p.x, p.y) + .01) for p in cs], [(0, v0), (1, v0), (1, v0 + .5), (0, v0 + .5)])


def walk_detail(pts, zs, w, slab_t, report):
    """Bridge / walk slab: trims beside both upstands, stone bands every 7.2 m, a guidance tactile line down the
    middle (walks over 20 m), two main girders and cross beams every 3 m under the slab, drip groove line."""
    rep = dict(bands=0, beams_m=0.0, tactile_m=0.0)
    L, R = G.strip_edges(pts, w, 0.0)
    tot = sum((Vector(q) - Vector(p)).length for p, q in zip(pts, pts[1:]))
    acc_d = 0.0
    for i in range(len(pts) - 1):
        z0, z1 = zs[i], zs[i + 1]
        p0, p1 = Vector(pts[i]), Vector(pts[i + 1])
        seg = (p1 - p0).length
        if seg < .2:
            continue
        t = (p1 - p0) / seg
        n = Vector((-t.y, t.x))

        def zf(x, y, p0=p0, t=t, seg=seg, z0=z0, z1=z1):
            f = max(0.0, min(1.0, (Vector((x, y)) - p0).dot(t) / seg))
            return z0 + (z1 - z0) * f
        for sgn in (1, -1):
            a = p0 + n * (sgn * (w / 2 - .375))
            b = p1 + n * (sgn * (w / 2 - .375))
            _strip(acc('dt_trim'), a, b, .15, zf, .006)
        k = math.ceil(acc_d / 7.2)
        while k * 7.2 <= acc_d + seg:
            c = p0 + t * (k * 7.2 - acc_d)
            _strip(acc('dt_stone_band'), c - n * (w / 2 - .45), c + n * (w / 2 - .45), .3, zf, .006)
            rep['bands'] += 1
            k += 1
        if tot > 20:
            j = 0.0
            while j < seg - .3:
                tactile_pad(p0 + t * (j + .15), t, n, .3, .3, zf, dots=False)
                j += .3
            rep['tactile_m'] += seg
        zu = lambda x, y, zf=zf: zf(x, y) - slab_t          # noqa: E731
        for sgn in (1, -1):
            _beam(acc('dt_soffit'), p0 + n * (sgn * (w / 2 - 1.0)), p1 + n * (sgn * (w / 2 - 1.0)), .45, .55, zu)
            rep['beams_m'] += seg
        k = math.ceil(acc_d / 3.0)
        while k * 3.0 <= acc_d + seg:
            c = p0 + t * (k * 3.0 - acc_d)
            _beam(acc('dt_soffit'), c - n * (w / 2 - 1.2), c + n * (w / 2 - 1.2), .25, .38, zu)
            k += 1
        acc_d += seg
    for k_, v in rep.items():
        report[k_] = round(report.get(k_, 0.0) + v, 1)


def rail_detail(q0, q1, inn, k, report):
    """Railing fit-out at the k + 1 posts of a run (city file keeps posts, glass and handrail): base plates with
    anchor bolts on the upstand, two glass clamps each side, a handrail saddle; end posts get a ball cap."""
    t = (q1 - q0)
    if t.length < .1:
        return
    t = Vector((t.x, t.y, 0)).normalized()
    n = Vector((inn.x, inn.y, 0)).normalized()
    plate, clamp = acc('dt_stainless'), acc('dt_stainless')
    for j in range(k + 1):
        p = q0.lerp(q1, j / k)
        z0 = p.z + .24
        obox(plate, Vector((p.x, p.y, z0 + .006)), t, n, .07, .07, .006, faces={'+z', '+x', '-x', '+y', '-y'})
        for zz in (z0 + .25, z0 + .85):
            for s_ in ((-1, 1) if 0 < j < k else ((1,) if j == 0 else (-1,))):
                c = Vector((p.x, p.y, zz)) + t * (s_ * .045)
                obox(clamp, c, t, n, .02, .025, .03)
        obox(acc('dt_galv'), Vector((p.x, p.y, p.z + 1.31)), t, n, .02, .02, .025)
    report['posts'] = report.get('posts', 0) + k + 1


# ============================================================================================ 03 facades and entrances

FACADE_GROUPS = ('aquacity',)
PANEL_W, PANEL_H = 1.5, 3.0          # metal / ceramic cladding panel module (暫估)


def facades(report):
    """Blank cladding walls of the listed buildings: panel joints (20 mm dark reveals, deeper every floor), metal
    coping along the top, downpipes every ~24 m on long walls, louvre panels and service doors on the ground-floor
    walls, never over glazing (openings of the same wall plane are kept clear)."""
    rep = dict(walls=0, joints_m=0.0, coping_m=0.0, downpipes=0, louvres=0, doors=0)
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.get('z27_group') in FACADE_GROUPS]:
        me = o.data
        mw = o.matrix_world
        mats = me.materials
        walls, glass = [], []
        for p in me.polygons:
            nz = p.normal.z
            mn = mats[p.material_index].name if mats else ''
            if abs(nz) > .08:
                continue
            vs = [mw @ me.vertices[i].co for i in p.vertices]
            if mn in ('z27_paint', 'z27_stone', 'z27_block_WIN', 'z27_metal') and p.area > 25.0:
                walls.append((p, vs, mn))
            elif 'GLASS' in mn or 'glazing' in mn or p.area < 25.0:
                glass.append((Vector(p.normal), vs))
        zmin_obj = min((mw @ v.co).z for v in me.vertices)
        for p, vs, mn in walls:
            nrm = Vector((p.normal.x, p.normal.y, 0)).normalized()
            u_ax = Vector((-nrm.y, nrm.x, 0))
            o3 = vs[0]
            uz = [((v - o3).dot(u_ax), v.z) for v in vs]
            holes = []
            for gn, gvs in glass:
                if gn.dot(Vector((nrm.x, nrm.y, 0))) < .9:
                    continue
                if abs((gvs[0] - o3).dot(nrm)) > .6:
                    continue
                us = [(v - o3).dot(u_ax) for v in gvs]
                zs = [v.z for v in gvs]
                holes.append((min(us) - .15, max(us) + .15, min(zs) - .15, max(zs) + .15))
            off = nrm * .012
            W3 = lambda u, z: o3 + u_ax * u + Vector((0, 0, z - o3.z)) + off          # noqa: E731
            u0, u1 = min(a for a, _ in uz), max(a for a, _ in uz)
            z0, z1 = min(b for _, b in uz), max(b for _, b in uz)
            rep['walls'] += 1
            rv = acc('dt_reveal')
            # vertical joints
            u = math.ceil((u0 + .3) / PANEL_W) * PANEL_W
            while u < u1 - .3:
                for a, b in _poly_span_v(uz, u):
                    for a2, b2 in _minus(a, b, [(h[2], h[3]) for h in holes if h[0] < u < h[1]]):
                        if b2 - a2 > .3:
                            quad(rv, W3(u - .01, a2), W3(u + .01, a2), W3(u + .01, b2), W3(u - .01, b2))
                            rep['joints_m'] += b2 - a2
                u += PANEL_W
            z = math.ceil((z0 + .3) / PANEL_H) * PANEL_H
            while z < z1 - .3:
                wdt = .035 if abs((z - z0) % 6.0) < .1 else .01
                for a, b in _poly_span_h(uz, z):
                    for a2, b2 in _minus(a, b, [(h[0], h[1]) for h in holes if h[2] < z < h[3]]):
                        if b2 - a2 > .3:
                            quad(rv, W3(a2, z - wdt), W3(b2, z - wdt), W3(b2, z + wdt), W3(a2, z + wdt))
                            rep['joints_m'] += b2 - a2
                z += PANEL_H
            # coping on the wall top (aluminium, 0.35 m deep cap with a 0.12 m drip face)
            if z1 > 6.0:
                for a, b in _poly_span_h(uz, z1 - .05):
                    c0, c1 = W3(a, z1) - off, W3(b, z1) - off
                    G.seg_box(acc('dt_coping'), tuple(c0 + nrm * .08 + Vector((0, 0, .04))), tuple(c1 + nrm * .08 + Vector((0, 0, .04))), .38, .14)
                    rep['coping_m'] += b - a
            # downpipes every 24 m on walls longer than 18 m (clear of glazing)
            if u1 - u0 > 18 and z1 > 6:
                u = u0 + 6.0
                while u < u1 - 4:
                    if not any(h[0] - .3 < u < h[1] + .3 for h in holes):
                        base = W3(u, max(z0, zmin_obj)) + nrm * .1
                        topp = W3(u, z1 - .2) + nrm * .1
                        G.tube(acc('dt_pipe'), [tuple(topp), tuple(base + Vector((0, 0, .25))), tuple(base + nrm * .12)], .06, n=8)
                        zz = base.z + 1.5
                        while zz < topp.z - .5:
                            G.seg_box(acc('dt_steel_grey'), tuple(Vector((base.x, base.y, zz)) - nrm * .1), tuple(Vector((base.x, base.y, zz))), .14, .04)
                            zz += 2.5
                        rep['downpipes'] += 1
                    u += 24.0
            # ground-floor walls: a louvre panel every ~30 m (3.0 - 4.2 m), a steel service door every ~45 m
            if z0 < 1.0 and u1 - u0 > 12:
                u = u0 + 9.0
                k = 0
                while u < u1 - 4:
                    if not any(h[0] - .5 < u < h[1] + .5 and h[2] < 4.5 for h in holes):
                        if k % 2 == 0:
                            _louvre(W3, u, z0 + 3.0, nrm)
                            rep['louvres'] += 1
                        else:
                            _service_door(W3, u, z0, nrm)
                            rep['doors'] += 1
                    k += 1
                    u += 15.0 + (k % 3) * 4.0
    for k_, v in rep.items():
        report[k_] = round(v, 1) if isinstance(v, float) else v
    return rep


def _poly_span_v(uz, u):
    zs = []
    n = len(uz)
    for i in range(n):
        (a0, b0), (a1, b1) = uz[i], uz[(i + 1) % n]
        if (a0 - u) * (a1 - u) < 0:
            zs.append(b0 + (b1 - b0) * (u - a0) / (a1 - a0))
    zs.sort()
    return [(zs[i], zs[i + 1]) for i in range(0, len(zs) - 1, 2)]


def _poly_span_h(uz, z):
    us = []
    n = len(uz)
    for i in range(n):
        (a0, b0), (a1, b1) = uz[i], uz[(i + 1) % n]
        if (b0 - z) * (b1 - z) < 0:
            us.append(a0 + (a1 - a0) * (z - b0) / (b1 - b0))
    us.sort()
    return [(us[i], us[i + 1]) for i in range(0, len(us) - 1, 2)]


def _minus(a, b, cuts):
    out = [(a, b)]
    for c0, c1 in cuts:
        out = [r for r0, r1 in out for r in ((r0, min(r1, c0)), (max(r0, c1), r1)) if r[1] - r[0] > .01]
    return out


def _louvre(W3, u, z, nrm):
    """2.4 x 1.2 m aluminium louvre: frame and 10 inclined blades over a dark plenum."""
    fr, bl, dk = acc('dt_frame'), acc('dt_louver'), acc('dt_reveal')
    c = W3(u, z + .6)
    ua = Vector((-nrm.y, nrm.x, 0))
    G.box(dk, tuple(c + nrm * .005), tuple(ua * 1.2), tuple(nrm * .005), (0, 0, .6))
    for s_ in (-1, 1):
        G.box(fr, tuple(c + ua * (s_ * 1.2) + nrm * .06), tuple(ua * .03), tuple(nrm * .06), (0, 0, .63))
        G.box(fr, tuple(c + Vector((0, 0, s_ * .6)) + nrm * .06), tuple(ua * 1.23), tuple(nrm * .06), (0, 0, .03))
    for k in range(10):
        zz = -.54 + k * .12
        G.box(bl, tuple(c + Vector((0, 0, zz)) + nrm * .07), tuple(ua * 1.17), tuple(nrm * .05 + Vector((0, 0, -.025))), (0, 0, .006))


def _service_door(W3, u, z0, nrm):
    """Steel service / fire door 1.0 x 2.1 m in a frame, a small canopy, a green exit sign and a lamp over it."""
    ua = Vector((-nrm.y, nrm.x, 0))
    c = W3(u, z0 + 1.05)
    G.box(acc('dt_frame'), tuple(c + nrm * .02), tuple(ua * .56), tuple(nrm * .02), (0, 0, 1.1))
    G.box(acc('dt_door'), tuple(c + nrm * .045), tuple(ua * .5), tuple(nrm * .01), (0, 0, 1.03))
    G.box(acc('dt_stainless'), tuple(c + nrm * .065 + ua * .36), tuple(ua * .04), tuple(nrm * .015), (0, 0, .12))
    G.box(acc('dt_coping'), tuple(W3(u, z0 + 2.45) + nrm * .45), tuple(ua * .85), tuple(nrm * .45), (0, 0, .04))
    G.box(acc('dt_exit'), tuple(W3(u, z0 + 2.3) + nrm * .03), tuple(ua * .18), tuple(nrm * .02), (0, 0, .07))
    G.box(acc('lamp'), tuple(W3(u, z0 + 2.4) + nrm * .5), tuple(ua * .12), tuple(nrm * .12), (0, 0, .01), faces={'-z'})


def entrance(F, w, zf, depth, h, report):
    """Deck entrance fit-out on a links portal (frame F: U along the wall, V out): a 2.4 m deep glazed wind-break
    lobby (side glass, inner automatic doors), outer automatic sliding doors (four leaves on a track with a sensor
    and operator box), a recessed entrance mat, canopy downlights, a free-standing floor guide (フロアガイド)."""
    U, V = Vector(F.U), Vector(F.V)

    def c(u, v, z):
        return Vector(F.P(u, v, z))
    vg = depth - .12
    for s_ in (-1, 1):
        for leaf in (0, 1):
            uc = s_ * (w / 8 + leaf * w / 4) - s_ * .02
            G.box(acc('dt_frame'), tuple(c(uc, vg + .03, zf + 1.1)), tuple(U * (w / 8 - .02)), tuple(V * .025), (0, 0, .03), faces='all')
            G.box(acc('dt_frame'), tuple(c(uc + s_ * (w / 8 - .03), vg + .03, zf + 1.2)), tuple(U * .025), tuple(V * .03), (0, 0, 1.18))
    G.box(acc('dt_frame'), tuple(c(0, vg + .08, zf + 2.55)), tuple(U * (w / 2)), tuple(V * .09), (0, 0, .13))
    G.box(acc('dt_signbox'), tuple(c(0, vg + .18, zf + 2.47)), tuple(U * .12), tuple(V * .02), (0, 0, .03))
    G.box(acc('dt_mat'), tuple(c(0, depth + .9, zf + .004)), tuple(U * (w / 2 - .2)), tuple(V * .9), (0, 0, .004), faces={'+z'})
    for k in range(-2, 3):
        G.cyl(acc('downlight'), tuple(c(k * w / 5, depth + .7, 0))[:2], .09, zf + h - .02, zf + h - .015, n=10, caps=(True, False))
    gp = c(w / 2 + 2.2, depth + 1.6, zf)
    G.box(acc('dt_signbox'), tuple(gp + Vector((0, 0, .9))), tuple(U * .45), tuple(V * .06), (0, 0, .9))
    G.box(acc('led_cool'), tuple(gp + V * .065 + Vector((0, 0, 1.15))), tuple(U * .38), tuple(V * .004), (0, 0, .55))
    G.box(acc('dt_galv'), tuple(gp + Vector((0, 0, .02))), tuple(U * .5), tuple(V * .2), (0, 0, .02))
    report['entrances'] = report.get('entrances', 0) + 1

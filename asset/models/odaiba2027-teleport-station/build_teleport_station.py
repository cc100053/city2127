"""Odaiba 2027: Tokyo Teleport station (東京テレポート駅) exits A/B, Teleport Bridge landing and forecourt.

Rebuild (Blender 5.2, from the repository root):
    Blender -b --factory-startup --python-exit-code 1 -P asset/models/odaiba2027-teleport-station/build_teleport_station.py

v2 (2027 scene spec, 2026-12-05) writes odaiba2027_teleport_v2.blend and odaiba2027_core_teleport.glb beside this
script. The r1 files odaiba2027_teleport_station.blend/.glb were removed at the owner's request (2026-12-05); they
remain in git history at commit 4ec31b8d.
Blender metres, Z up, +Y north. Plans are drawn in the local station frame (origin = exit A forecourt) and every
vertex is moved by site_frame.ORIGIN_WORLD when the meshes are built, so the GLB sits at its world position with
identity node transforms (load it as is). Objects: one mesh per material, named Z27_A_teleport_<material>; trees and
lamps are TREE27_/LAMP27_ Empties for runtime instancing. Materials use vertex colour tints over a few shared
textures (_GLASS transparent, _WIN night emission). The GLB holds only TP27_SITE; sky, sun, cameras, evening lights
and the tree/lamp preview proxies live in TP27_PREVIEW. Sources and estimated (暫估) dimensions: DIMENSIONS.md.
"""
import math
import os
import random
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'city-kit-2127'))
sys.path.insert(0, os.path.join(HERE, '..'))
import site_frame as S  # noqa: E402
import tp_geom as G  # noqa: E402
import tp_textures as T  # noqa: E402
from tp_geom import P, Acc, box, cyl, tube, strip, vadd, vsub, vmul, vnorm, vlen, cross  # noqa: E402

OUT_BLEND = os.path.join(HERE, 'odaiba2027_teleport_v2.blend')
OUT_GLB = os.path.join(HERE, 'odaiba2027_core_teleport.glb')
TAN30 = math.tan(math.radians(30))
GROUND_MARK = .06   # spec: lines and marks on the ground stand at least 6 cm proud (no coplanar overlays)


# ============================================================ materials (v2: few shared materials, vertex colour tints)
#
# The 2027 scene budget is 48 materials and 40 textures for the whole island, so the r1 palette (56 materials,
# 28 textures) is folded into 11 materials and 7 textures. The r1 material names live on as *roles*: every
# b.a(group, role) call is unchanged, and the role decides the target material, a linear RGB tint written as the
# COLOR_0 vertex colour (multiplied by the base texture, as glTF defines it) and any UV remap into an atlas.
# z27_* materials are generic and meant to be shared by the other 2027 sites; tp27_* belong to this station.

def lin(c):
    return tuple(((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in c)


def tint(rgb, tex_mean=None):
    """Linear vertex colour that turns a texture of mean sRGB tex_mean into roughly sRGB rgb."""
    t = lin(rgb)
    if tex_mean is None:
        return t
    return tuple(min(1.0, a / b) for a, b in zip(t, lin(tex_mean)))


STONE_MEAN = (.75, .75, .75)          # T.speckle base for z27_stone
PAVING_MEAN = (.64, .61, .56)         # tp27_paving brick palette mean
LIGHT_PALETTE = {'downlight': (1, .88, .70), 'lamp': (1, .84, .62), 'led_cool': (.70, .86, 1), 'cab_light': (1, .92, .80)}
DROPPED = {'grate', 'stain', 'streak', 'wear'}   # alpha decals and grates: coplanar overlays, cut for the 6 cm rule


class Mats:
    def __init__(self):
        self.m = {}       # material name -> bpy material
        self.roles = {}   # role -> (material name, linear rgba, uv_scale, uv remap)

    def new(self, name, rough=.6, metal=0.0, alpha=1.0, tex=None, emit_tex=None, emit_str=0.0, spec=.5, interp='Linear'):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        b = nt.nodes['Principled BSDF']
        b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = metal
        b.inputs['Specular IOR Level'].default_value = spec
        vc = nt.nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'Col'
        base = vc.outputs['Color']
        tn = None
        if tex is not None:
            tn = nt.nodes.new('ShaderNodeTexImage')
            tn.image = tex
            tn.interpolation = interp
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs['Factor'].default_value = 1.0
            nt.links.new(tn.outputs['Color'], next(s for s in mix.inputs if s.identifier == 'A_Color'))
            nt.links.new(base, next(s for s in mix.inputs if s.identifier == 'B_Color'))
            base = next(s for s in mix.outputs if s.identifier == 'Result_Color')
        nt.links.new(base, b.inputs['Base Color'])
        if emit_tex is not None:
            en = tn if (tn is not None and tn.image == emit_tex) else nt.nodes.new('ShaderNodeTexImage')
            en.image = emit_tex
            en.interpolation = interp
            nt.links.new(en.outputs['Color'], b.inputs['Emission Color'])
            b.inputs['Emission Strength'].default_value = emit_str
        if alpha < 1:
            b.inputs['Alpha'].default_value = alpha
            m.surface_render_method = 'BLENDED'
            try:
                m.use_transparency_overlap = False
            except AttributeError:
                pass
        m.roughness = rough
        m.metallic = metal
        self.m[name] = m
        return m

    def role(self, role, mat, rgb=(1, 1, 1), mean=None, uv_scale=1.0, remap=None):
        self.roles[role] = (mat, (*tint(rgb, mean), 1.0), uv_scale, remap)


def light_palette(tex_dir):
    """8 x 2 px emission palette for z27_light_WIN; each light role samples one texel (nearest)."""
    import numpy as np
    cols = list(LIGHT_PALETTE.values())
    a = np.ones((2, 8, 3))
    for i in range(8):
        a[:, i] = cols[i % len(cols)]
    return T.save('tex_light_palette', a, tex_dir, alpha=True)


def tactile_atlas(tex_dir):
    """256 x 512: bottom tile = JIS line block (bars along U), top tile = dot block; U repeats, V picks the tile."""
    import numpy as np
    line = T.tactile('tmp_tactile_line', tex_dir, 'line')
    dot = T.tactile('tmp_tactile_dot', tex_dir, 'dot')
    px = []
    for img in (line, dot):
        arr = np.array(img.pixels[:], dtype=np.float32).reshape(img.size[1], img.size[0], 4)
        px.append(arr[..., :3])
        bpy.data.images.remove(img)
    return T.save('tex_tactile', np.concatenate(px, axis=0), tex_dir)


def sign_atlas(images, tex_dir, width=2048, pad=4):
    """Shelf-pack the sign and vending artwork into one texture (max 2048 wide; wider art is scaled down).
    Returns the packed image and {name: (u0, v0, u1, v1)} in UV space (V up)."""
    import numpy as np
    arts = {}
    for name, img in images.items():
        w, h = img.size
        arr = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., :3]
        if w > width:
            nw, nh = width, max(1, round(h * width / w))
            ys = np.linspace(0, h - 1, nh).astype(int)
            xs = np.linspace(0, w - 1, nw).astype(int)
            arr = arr[ys][:, xs]
        arts[name] = arr
    order = sorted(arts, key=lambda k: -arts[k].shape[0])
    places, x, y_top, shelf_h = {}, 0, 0, 0
    for name in order:
        h, w = arts[name].shape[:2]
        if x + w > width:
            x, y_top, shelf_h = 0, y_top + shelf_h + pad, 0
        places[name] = (x, y_top)
        x += w + pad
        shelf_h = max(shelf_h, h)
    height = 1 << max(0, (y_top + shelf_h - 1).bit_length())
    atlas = np.ones((height, width, 3), dtype=np.float32) * .5
    rects = {}
    for name, (x0, yt) in places.items():
        h, w = arts[name].shape[:2]
        r0 = height - yt - h          # pixel rows count from the bottom
        atlas[r0:r0 + h, x0:x0 + w] = arts[name]
        rects[name] = ((x0 + .5) / width, (r0 + .5) / height, (x0 + w - .5) / width, (r0 + h - .5) / height)
    for img in images.values():
        bpy.data.images.remove(img)
    return T.save('tex_signs_atlas', atlas, tex_dir), rects


def make_materials(tex_dir, sign_images):
    M = Mats()
    plaza = T.bricks('tex_paving', tex_dir, palette=[(.62, .61, .58), (.68, .64, .58), (.74, .70, .62), (.56, .47, .40), (.48, .47, .46)],
                     weights=[4, 3, 2, 1.4, 1], seed=1)
    stone = T.speckle('tex_stone', tex_dir, STONE_MEAN, dark=.3, light=.12, amount=.12, seed=31)
    asphalt = T.asphalt('tex_asphalt', tex_dir, s=512)
    hedge = T.foliage('tex_hedge', tex_dir)
    tact = tactile_atlas(tex_dir)
    lights = light_palette(tex_dir)
    signs, rects = sign_atlas(sign_images, tex_dir)
    M.new('tp27_paving', tex=plaza, rough=.8)
    M.new('z27_stone', tex=stone, rough=.62)
    M.new('z27_asphalt', tex=asphalt, rough=.92)
    M.new('z27_hedge', tex=hedge, rough=.85)
    M.new('tp27_tactile', tex=tact, rough=.6)
    M.new('z27_metal', metal=.8, rough=.34)
    M.new('z27_paint', rough=.55)
    M.new('z27_glass_GLASS', alpha=.24, rough=.04, spec=.8)
    M.new('z27_polycarb_GLASS', alpha=.62, rough=.35)
    M.new('z27_light_WIN', tex=lights, emit_tex=lights, emit_str=1.0, rough=.4, interp='Closest')
    M.new('tp27_signs_WIN', tex=signs, emit_tex=signs, emit_str=.5, rough=.35)
    # paving
    M.role('paving_plaza', 'tp27_paving', uv_scale=4.0)
    M.role('paving_platform', 'tp27_paving', (.58, .53, .50), PAVING_MEAN, uv_scale=3.0)
    M.role('paving_deck', 'tp27_paving', (.60, .60, .59), PAVING_MEAN, uv_scale=2.0)
    # stone family: one speckle texture, tinted
    for role, rgb, s in (('granite', (.70, .69, .67), 2.0), ('granite_dark', (.20, .20, .21), 1.5), ('stone_rough', (.72, .64, .52), 1.2),
                         ('concrete', (.68, .67, .64), 3.0), ('concrete_dark', (.50, .50, .49), 3.0), ('nosing', (.78, .78, .76), 1.0),
                         ('tile_wall', (.80, .77, .71), 1.2), ('soil', (.33, .26, .19), 2.0)):
        M.role(role, 'z27_stone', rgb, STONE_MEAN, uv_scale=s)
    M.role('asphalt', 'z27_asphalt', uv_scale=8.0)
    M.role('hedge', 'z27_hedge', uv_scale=1.5)
    M.role('leaf', 'z27_hedge', (.85, 1, .8), uv_scale=1.5)
    M.role('leaf_b', 'z27_hedge', (1, 1, .85), uv_scale=1.5)
    M.role('tactile', 'tp27_tactile')
    for role, rgb in (('alu_shell', (.80, .81, .82)), ('alu_seam', (.16, .17, .19)), ('alu_frame', (.72, .74, .76)), ('stainless', (.82, .82, .82)),
                      ('cable', (.86, .87, .88)), ('steel_blue', (.68, .76, .84)), ('paint_grey', (.40, .42, .44)), ('esc_step', (.55, .56, .58))):
        M.role(role, 'z27_metal', rgb)
    for role, rgb in (('soffit', (.86, .87, .87)), ('steel_white', (.93, .94, .94)), ('esc_panel', (.12, .18, .48)), ('fascia_navy', (.10, .15, .38)),
                      ('dark', (.06, .06, .07)), ('rubber', (.04, .04, .045)), ('recess', (.03, .03, .035)), ('bark', (.30, .23, .17)),
                      ('louver', (.42, .44, .46)), ('marking', (.92, .92, .90)), ('post_guard', (.95, .74, .10)), ('post_guard_dark', (.07, .07, .07)),
                      # bridge pass (2026-12-12): Teleport Bridge in daytime photos (Commons Tokyo Teleport Bridge 1 / 2):
                      # white painted pylon, light grey deck fascia / piers / canopy frame (paint, not bare metal)
                      ('tb_white', (.91, .92, .92)), ('tb_grey', (.80, .81, .81))):
        M.role(role, 'z27_paint', rgb)
    M.role('glass', 'z27_glass_GLASS', (.78, .86, .90))
    M.role('glass_tint', 'z27_glass_GLASS', (.42, .54, .64))
    M.role('polycarb', 'z27_polycarb_GLASS', (.90, .89, .84))
    for i, role in enumerate(LIGHT_PALETTE):
        M.role(role, 'z27_light_WIN', LIGHT_PALETTE[role], remap=('cell', ((i + .5) / 8, .5)))
    for name, r in rects.items():
        M.role(name, 'tp27_signs_WIN', remap=('rect', r))
    return M


# ============================================================ builder state

class B:
    def __init__(self, mats):
        self.mats = mats
        self.parts = {}     # (group, role) -> Acc
        self.empties = []   # (name, (u, v, z) local grid, yaw rad in Blender, scale, extras)

    def a(self, group, role):
        if role in DROPPED or role not in self.mats.roles:
            if role not in DROPPED:
                raise KeyError(f'no material role {role!r}')
            return Acc()   # discarded
        key = (group, role)
        if key not in self.parts:
            self.parts[key] = Acc(uv_scale=self.mats.roles[role][2], smooth=True, smooth_deg=35)
        return self.parts[key]

    def empty(self, name, u, v, z=0.0, yaw=0.0, scale=1.0, **extras):
        self.empties.append((name, (u, v, z), yaw, scale, extras))

    def finish(self, coll, root, offset, prefix):
        """One mesh per material (spec: merge same-material objects per zone), vertices moved by `offset`."""
        by_mat = {}
        for (group, role), acc in self.parts.items():
            if acc.f:
                by_mat.setdefault(self.mats.roles[role][0], []).append((group, role, acc))
        stats = {}
        for mname, parts in sorted(by_mat.items()):
            short = mname.split('_', 1)[1]
            ob = merged_mesh(f'{prefix}_{short}', parts, self.mats, offset, coll, root)
            stats[ob.name] = sum(acc.count_tris() for _, _, acc in parts)
        for name, (u, v, z), yaw, scale, extras in self.empties:
            e = bpy.data.objects.new(name, None)
            e.empty_display_type = 'PLAIN_AXES'
            e.empty_display_size = 1.5
            x, y, _ = P(u, v)
            e.location = (x + offset[0], y + offset[1], z + offset[2])
            e.rotation_euler = (0, 0, yaw)
            e.scale = (scale, scale, scale)
            for k, val in extras.items():
                e[k] = val
            coll.objects.link(e)
            e.parent = root
        return stats


def merged_mesh(name, parts, mats, offset, coll, parent):
    import bmesh
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    col = bm.loops.layers.float_color.new('Col')
    ox, oy, oz = offset
    for _group, role, acc in parts:
        _m, rgba, _s, remap = mats.roles[role]
        verts = [bm.verts.new((x + ox, y + oy, z + oz)) for x, y, z in acc.v]
        for f, fuv in zip(acc.f, acc.uv):
            try:
                face = bm.faces.new([verts[i] for i in f])
            except ValueError:
                continue
            for loop, uv in zip(face.loops, fuv):
                if remap is None:
                    loop[uvl].uv = uv
                elif remap[0] == 'cell':
                    loop[uvl].uv = remap[1]
                else:
                    u0, v0, u1, v1 = remap[1]
                    loop[uvl].uv = (u0 + uv[0] * (u1 - u0), v0 + uv[1] * (v1 - v0))
                loop[col] = rgba
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    try:
        me.set_sharp_from_angle(angle=math.radians(35))
    except AttributeError:
        pass
    me.color_attributes.active_color_name = 'Col'
    me.color_attributes.render_color_index = me.color_attributes.active_color_index
    me.materials.append(mats.m[mats.roles[parts[0][1]][0]])
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    ob.parent = parent
    return ob


class Frame:
    """Local frame on the grid: s along `axis` from `origin`, t to the right of the axis."""

    def __init__(self, origin, axis):
        self.o = origin
        self.a = axis
        self.r = (axis[1], -axis[0])

    def uv(self, s, t):
        return (self.o[0] + self.a[0] * s + self.r[0] * t, self.o[1] + self.a[1] * s + self.r[1] * t)

    def p(self, s, t, z):
        u, v = self.uv(s, t)
        return P(u, v, z)

    def vec(self, ds, dt, dz):
        u = self.a[0] * ds + self.r[0] * dt
        v = self.a[1] * ds + self.r[1] * dt
        x, y, _ = P(u, v)
        return (x, y, dz)


def fbox(acc, fr, s0, s1, t0, t1, z0, z1, faces='all'):
    c = fr.p((s0 + s1) / 2, (t0 + t1) / 2, (z0 + z1) / 2)
    box(acc, c, fr.vec((s1 - s0) / 2, 0, 0), fr.vec(0, (t1 - t0) / 2, 0), (0, 0, (z1 - z0) / 2), faces)


def fpoly(acc, fr, poly_sz, t0, t1, caps=True, sides=True):
    """Polygon in the (s, z) plane extruded across t0..t1."""
    a = [fr.p(s, t0, z) for s, z in poly_sz]
    b = [fr.p(s, t1, z) for s, z in poly_sz]
    if caps:
        acc.face(a)
        acc.face(b[::-1])
    if sides:
        n = len(poly_sz)
        for i in range(n):
            j = (i + 1) % n
            acc.quad(a[i], a[j], b[j], b[i])


def gquad(acc, u0, v0, u1, v1, z, uvs=None):
    acc.quad(P(u0, v0, z), P(u1, v0, z), P(u1, v1, z), P(u0, v1, z), uvs)


def decal(acc, center_uv, length, width, z, yaw=0.0):
    """Alpha decal quad (full texture) centred on the grid, long side along yaw."""
    cu, cv = center_uv
    c, s = math.cos(yaw), math.sin(yaw)
    pts = []
    for du, dv in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
        lu, lv = du * length / 2, dv * width / 2
        pts.append(P(cu + lu * c - lv * s, cv + lu * s + lv * c, z))
    acc.quad(*pts, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])


# ============================================================ ground

def ground(b):
    u0, u1, v0, v1 = S.SITE
    A = S.APRON
    iu0, iu1, iv0, iv1 = u0 + A, u1 - A, v0 + A, v1 - A
    inner = [(iu0, iv0), (iu1, iv0), (iu1, iv1), (iu0, iv1)]
    tmp = bpy.data.collections.new('tmp_bool')
    bpy.context.scene.collection.children.link(tmp)

    loop_uv = G.ccw(S.BUS_LOOP)
    loop_curb = G.offset_poly(loop_uv, .2)
    holes = [loop_curb]
    for ex in (S.EXIT_A, S.EXIT_B):
        fr = Frame(ex['front'], ex['axis'])
        hw = ex['width'] / 2 + .15
        holes.append([fr.uv(0, -hw), fr.uv(0, hw), fr.uv(ex['length'], hw), fr.uv(ex['length'], -hw)])
    for e in (S.ELEV_A, S.ELEV_B):
        cu, cv = e['c']
        holes.append([(cu + e['r'] * math.cos(2 * math.pi * k / 24), cv + e['r'] * math.sin(2 * math.pi * k / 24)) for k in range(24)])
    for poly, _h in S.BUILDINGS.values():
        holes.append(poly)
    beds = {k: G.clip_rect(G.ccw(p), iu0, iv0, iu1, iv1) for k, p in S.BEDS.items()}
    holes.extend(p for p in beds.values() if len(p) >= 3)

    pav = b.a('ground', 'paving_plaza')
    for f in G.boolean_top('plaza', inner, holes, 0.0, tmp):
        pav.face(f)
    asph = b.a('ground', 'asphalt')
    loop_clip = G.clip_rect(loop_uv, iu0, iv0, iu1, iv1)
    zebra = zebra_rects()
    for f in G.boolean_top('asphalt', loop_clip, list(S.ISLANDS.values()) + zebra, S.ROAD_Z, tmp):
        asph.face(f)
    bpy.data.collections.remove(tmp)
    # v2: road markings are inlaid in the asphalt (holes filled at the same level), not overlays
    for poly in zebra:
        b.a('ground', 'marking').face([P(u, v, S.ROAD_Z) for u, v in poly])

    # kerbs: granite top strip on the paving side, 150 mm face down to the asphalt
    curb = b.a('ground', 'granite')
    n = len(loop_uv)
    for i in range(n):
        a0, a1 = loop_uv[i], loop_uv[(i + 1) % n]
        c0, c1 = loop_curb[i], loop_curb[(i + 1) % n]
        mid = ((a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2)
        if not (iu0 < mid[0] < iu1 and iv0 < mid[1] < iv1):
            continue
        curb.quad(P(*a0, 0), P(*a1, 0), P(*c1, 0), P(*c0, 0))
        curb.quad(P(*a0, S.ROAD_Z), P(*a1, S.ROAD_Z), P(*a1, 0), P(*a0, 0))
    # bus islands: platform paving inside a granite kerb ring
    for poly in S.ISLANDS.values():
        p0 = G.ccw(poly)
        p1 = G.offset_poly(p0, -.2)
        b.a('bus', 'paving_platform').face([P(u, v, 0) for u, v in p1])
        m = len(p0)
        for i in range(m):
            j = (i + 1) % m
            curb.quad(P(*p0[i], 0), P(*p0[j], 0), P(*p1[j], 0), P(*p1[i], 0))
            curb.quad(P(*p0[j], S.ROAD_Z), P(*p0[i], S.ROAD_Z), P(*p0[i], 0), P(*p0[j], 0))
    # planting beds: kerb rim, soil, clipped hedge on the paving side
    for name, p0 in beds.items():
        if len(p0) < 3:
            continue
        p1 = G.offset_poly(p0, -.15)
        b.a('planting', 'soil').face([P(u, v, .05) for u, v in p1])
        m = len(p0)
        for i in range(m):
            j = (i + 1) % m
            curb.quad(P(*p0[i], .12), P(*p0[j], .12), P(*p1[j], .12), P(*p1[i], .12))
            curb.quad(P(*p0[i], 0), P(*p0[j], 0), P(*p0[j], .12), P(*p0[i], .12))
            curb.quad(P(*p1[j], .05), P(*p1[i], .05), P(*p1[i], .12), P(*p1[j], .12))
            edge_mid = ((p0[i][0] + p0[j][0]) / 2, (p0[i][1] + p0[j][1]) / 2)
            on_site_edge = min(abs(edge_mid[0] - iu0), abs(edge_mid[0] - iu1), abs(edge_mid[1] - iv0), abs(edge_mid[1] - iv1)) < .3
            L = math.hypot(p0[j][0] - p0[i][0], p0[j][1] - p0[i][1])
            if on_site_edge or L < 1.5 or name.startswith('sw_wood'):
                continue
            hedge(b, p0[i], p0[j], p0)
    apron(b, (u0, u1, v0, v1), (iu0, iu1, iv0, iv1), loop_uv, beds)


def hedge(b, a, c, poly):
    """Clipped azalea hedge 0.8 m wide, 0.75 m tall, set 0.25 m inside the bed edge a->c."""
    d = (c[0] - a[0], c[1] - a[1])
    L = math.hypot(*d)
    d = (d[0] / L, d[1] / L)
    n = (-d[1], d[0])
    mid = ((a[0] + c[0]) / 2 + n[0] * .5, (a[1] + c[1]) / 2 + n[1] * .5)
    if not G.point_in_poly(mid, poly):
        n = (-n[0], -n[1])
    acc = b.a('planting', 'hedge')
    o0, o1 = .25, 1.05
    ins = .3
    pa = (a[0] + d[0] * ins, a[1] + d[1] * ins)
    pc = (c[0] - d[0] * ins, c[1] - d[1] * ins)
    sect = [(o0, .05), (o0, .55), (o0 + .12, .75), (o1 - .12, .75), (o1, .55), (o1, .05)]
    ring_a = [P(pa[0] + n[0] * o, pa[1] + n[1] * o, z) for o, z in sect]
    ring_c = [P(pc[0] + n[0] * o, pc[1] + n[1] * o, z) for o, z in sect]
    for k in range(len(sect) - 1):
        acc.quad(ring_a[k], ring_c[k], ring_c[k + 1], ring_a[k + 1])
    acc.face(ring_a[::-1])
    acc.face(ring_c)


def apron(b, outer, inner, loop_uv, beds):
    """Outer 2 m band from the site level to the sampled masterplan heights (masterplan_edge_heights.json)."""
    import json
    path = os.path.join(HERE, 'masterplan_edge_heights.json')
    data = json.load(open(path, encoding='utf-8'))
    edge = [(p['u'], p['v'], p['dz'] or 0.0) for p in data['edge']]
    u0, u1, v0, v1 = outer
    iu0, iu1, iv0, iv1 = inner

    def inner_pt(u, v):
        return (min(max(u, iu0), iu1), min(max(v, iv0), iv1))

    def level(u, v):
        if G.point_in_poly((u, v), loop_uv) and not any(G.point_in_poly((u, v), isl) for isl in S.ISLANDS.values()):
            return S.ROAD_Z, 'asphalt'
        for poly in beds.values():
            if len(poly) >= 3 and G.point_in_poly((u, v), poly):
                return .05, 'soil'
        return 0.0, 'paving_plaza'
    n = len(edge)
    for k in range(n):
        ua, va, za = edge[k]
        ub, vb, zb = edge[(k + 1) % n]
        ia, ib = inner_pt(ua, va), inner_pt(ub, vb)
        mid = ((ia[0] + ib[0]) / 2, (ia[1] + ib[1]) / 2)
        zl, mat = level(*mid)
        za_in = level(*ia)[0]
        zb_in = level(*ib)[0]
        grp = 'planting' if mat == 'soil' else 'ground'
        b.a(grp, mat).quad(P(ua, va, za), P(ub, vb, zb), P(ib[0], ib[1], zb_in), P(ia[0], ia[1], za_in))


def zebra_rects():
    """Zebra crossings to the bus islands and their stop lines [EST], as grid polygons (CCW)."""
    out = []
    for c in (-35.5, -48.0, -60.1):
        v = 4.6
        while v < 16.8:
            out.append([(c - 2.0, v), (c + 2.0, v), (c + 2.0, v + .45), (c - 2.0, v + .45)])
            v += .9
        out.append([(c - 2.3, 17.0), (c + 2.3, 17.0), (c + 2.3, 17.3), (c - 2.3, 17.3)])
    return out


# ============================================================ escalators and stairs

def escalator(b, grp, fr, tc, s_flat0, z_hi, z_lo, w=1.62, flat=1.0):
    si0 = s_flat0 + flat
    run = (z_hi - z_lo) / TAN30
    si1 = si0 + run
    s_end = si1 + flat

    def nos(s):
        if s <= si0:
            return z_hi
        if s >= si1:
            return z_lo
        return z_hi - (s - si0) * TAN30
    R, H, ext = .45, .95, .9
    sa, sb = s_flat0 - ext, s_end + ext
    top = []
    for k in range(7):
        th = math.radians(180 - 90 * k / 6)
        top.append((sa + R + R * math.cos(th), z_hi + H - R + R * math.sin(th)))
    top += [(si0, z_hi + H), (si1, z_lo + H)]
    for k in range(7):
        th = math.radians(90 - 90 * k / 6)
        top.append((sb - R + R * math.cos(th), z_lo + H - R + R * math.sin(th)))
    poly = top + [(sb, z_lo), (si1, z_lo - 1.0), (si0, z_hi - 1.0), (sa, z_hi)]
    pan = b.a(grp, 'esc_panel')
    half = w / 2
    for side in (-1, 1):
        tp = tc + side * (half - .08)
        fpoly(pan, fr, poly, tp - .03, tp + .03)
        rail = [fr.p(s, tp, z + .045) for s, z in top]
        tube(b.a(grp, 'rubber'), rail, .045, n=6)   # v2: inner alu tube and step LED strip cut (unseen from outside)
    st = b.a(grp, 'esc_step')
    h = .4 * TAN30
    n = int(round(run / .4))
    t0, t1 = tc - .5, tc + .5
    for k in range(n):
        s0, s1 = si0 + k * .4, si0 + (k + 1) * .4
        z0, z1 = z_hi - k * h, z_hi - (k + 1) * h
        st.quad(fr.p(s0, t0, z1), fr.p(s1, t0, z1), fr.p(s1, t1, z1), fr.p(s0, t1, z1), uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
        st.quad(fr.p(s0, t0, z0), fr.p(s0, t0, z1), fr.p(s0, t1, z1), fr.p(s0, t1, z0), uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
    comb = b.a(grp, 'stainless')
    fbox(comb, fr, s_flat0, si0, t0 - .08, t1 + .08, z_hi - .05, z_hi + .01)
    fbox(comb, fr, si1, s_end, t0 - .08, t1 + .08, z_lo - .05, z_lo + .01)
    # skirt between steps and panels
    sk = b.a(grp, 'alu_frame')
    for tt in (t0 - .06, t1 + .06):
        fpoly(sk, fr, [(s_flat0, z_hi + .02), (si0, z_hi + .02), (si1, z_lo + .02), (s_end, z_lo + .02), (s_end, z_lo + .14),
                       (si1, z_lo + .14), (si0, z_hi + .14), (s_flat0, z_hi + .14)], tt - .01, tt + .01, sides=False)
    return si0, si1, s_end


def stair_flight(b, grp, fr, t0, t1, s0, z0, n, rise, tread, mat='granite_dark', nosing=True):
    pts = [(s0, z0)]
    for k in range(1, n + 1):
        z = z0 - k * rise
        s = s0 + (k - 1) * tread
        pts.append((s, z))
        if k < n:
            pts.append((s + tread, z))
    s_last = s0 + (n - 1) * tread
    z_end = z0 - n * rise
    poly = pts + [(s_last, z_end - .3), (s0, z0 - rise - .3)]
    fpoly(b.a(grp, mat), fr, poly, t0, t1)
    if nosing:
        ns = b.a(grp, 'nosing')
        for k in range(1, n):
            z = z0 - k * rise
            s = s0 + (k - 1) * tread
            fbox(ns, fr, s, s + .05, t0 + .05, t1 - .05, z, z + .004, faces={'+z'})
    return s_last, z_end


def handrail(b, grp, fr, t, pts_sz, hs=(.85, .65)):
    for h in hs:
        tube(b.a(grp, 'stainless'), [fr.p(s, t, z + h) for s, z in pts_sz], .022, n=6)
    for s, z in pts_sz[::max(1, len(pts_sz) // 6)]:
        tube(b.a(grp, 'stainless'), [fr.p(s, t, z), fr.p(s, t, z + max(hs))], .018, n=6, caps=False)


def railing(b, grp, pts, h=1.1, glass=True, spacing=1.5, n=6):
    """Glass balustrade with stainless posts and top rail along Blender points (base line). n: tube sides."""
    dense = [pts[0]]
    for i in range(len(pts) - 1):
        a, c = pts[i], pts[i + 1]
        L = vlen(vsub(c, a))
        k = max(1, math.ceil(L / spacing))
        for j in range(1, k + 1):
            dense.append(vadd(a, vmul(vsub(c, a), j / k)))
    ss = b.a(grp, 'stainless')
    tube(ss, [vadd(p, (0, 0, h)) for p in dense], .03, n=n)
    for p in dense:
        tube(ss, [p, vadd(p, (0, 0, h))], .025, n=n, caps=False)
    if glass:
        gl = b.a(grp, 'glass')
        for i in range(len(dense) - 1):
            a, c = dense[i], dense[i + 1]
            gl.quad(vadd(a, (0, 0, .08)), vadd(c, (0, 0, .08)), vadd(c, (0, 0, h - .06)), vadd(a, (0, 0, h - .06)))


# v2 tactile: one atlas (tp27_tactile, V 0..0.5 line block, 0.5..1 dot block, U repeats every 300 mm), and every
# block stands GROUND_MARK proud with side faces, so nothing lies coplanar on the paving.
EDGE_UV = [(.02, .02)] * 4


def tactile_line(b, grp, pts_uv, z=0.0, w=.3):
    acc = b.a(grp, 'tactile')
    pts = [P(u, v)[:2] for u, v in pts_uv]
    zt = z + GROUND_MARK
    lt, rt = G.strip_edges(pts, w - .02, zt)
    lb, rb = G.strip_edges(pts, w, z)
    dist = 0.0
    for i in range(len(pts) - 1):
        seg = vlen(vsub(pts[i + 1], pts[i]))
        a, c = dist / .3, (dist + seg) / .3
        acc.quad(rt[i], rt[i + 1], lt[i + 1], lt[i], uvs=[(a, 0), (c, 0), (c, .5), (a, .5)])
        acc.quad(rb[i], rb[i + 1], rt[i + 1], rt[i], uvs=EDGE_UV)
        acc.quad(lb[i + 1], lb[i], lt[i], lt[i + 1], uvs=EDGE_UV)
        dist += seg
    acc.quad(lb[0], rb[0], rt[0], lt[0], uvs=EDGE_UV)
    acc.quad(rb[-1], lb[-1], lt[-1], rt[-1], uvs=EDGE_UV)


def _pad(acc, pt, a_len, b_len, z):
    """Dot blocks over a rectangle: pt(a, b, z) maps local (a across, b along rows) to Blender, a x b pointing up.
    Rows of 300 mm along b keep V inside the dot tile."""
    n = max(1, round(b_len / .3))
    zt = z + GROUND_MARK
    for k in range(n):
        b0, b1 = b_len * k / n, b_len * (k + 1) / n
        acc.quad(pt(0, b0, zt), pt(a_len, b0, zt), pt(a_len, b1, zt), pt(0, b1, zt),
                 uvs=[(0, .5), (a_len / .3, .5), (a_len / .3, 1), (0, 1)])
    ring = [(0, 0), (a_len, 0), (a_len, b_len), (0, b_len)]
    for i in range(4):
        (a0, c0), (a1, c1) = ring[i], ring[(i + 1) % 4]
        acc.quad(pt(a0, c0, z), pt(a1, c1, z), pt(a1, c1, zt), pt(a0, c0, zt), uvs=EDGE_UV)


def tactile_pad(b, grp, cu, cv, du, dv, z=0.0, yaw=0.0):
    c, s = math.cos(yaw), math.sin(yaw)

    def pt(a, d, zz):
        lu, lv = a - du / 2, d - dv / 2
        return P(cu + lu * c - lv * s, cv + lu * s + lv * c, zz)
    _pad(b.a(grp, 'tactile'), pt, du, dv, z)


def ftactile_pad(b, grp, fr, s0, s1, t0, t1, z):
    _pad(b.a(grp, 'tactile'), lambda a, d, zz: fr.p(s0 + d, t0 + a, zz), t1 - t0, s1 - s0, z)


# ============================================================ exit hood

def exit_hood(b, ex):
    grp = 'exit_' + ex['letter']
    fr = Frame(ex['front'], ex['axis'])
    W, L = ex['width'], ex['length']
    hw = W / 2
    ea, eb, zc = hw + 1.0, 3.9, 3.55
    k_in = .12

    def zsh(t, k=0.0):
        r = (abs(t) / (ea - k)) if ea - k > 0 else 1
        return zc + (eb - k) * math.sqrt(max(0.0, 1 - r * r))
    # ---- pit layout
    sw, ne = ex['stair_w'], ex['escalators']
    total = sw + .3 + ne * 1.62
    ts = -total / 2
    stair_t = (ts, ts + sw)
    esc_t0 = ts + sw + .3
    pit_t = (ts - .3, ts + total + .3)
    S_PIT, S_BACK, Z_LOW = 2.6, 14.0, -4.0
    # floors at grade: landing, margins, service room
    fl = b.a(grp, 'granite')
    fbox(fl, fr, 0, S_PIT, -hw - .15, hw + .15, -.3, 0, faces={'+z'})
    fbox(fl, fr, S_PIT, S_BACK, -hw - .15, pit_t[0], -.3, 0, faces={'+z'})
    fbox(fl, fr, S_PIT, S_BACK, pit_t[1], hw + .15, -.3, 0, faces={'+z'})
    fbox(fl, fr, S_BACK, L, -hw - .15, hw + .15, -.3, 0, faces={'+z'})
    # pit: walls, lower landing, turn wall with a side passage
    wt = b.a(grp, 'tile_wall')
    fbox(wt, fr, S_PIT, S_BACK, pit_t[0] - .25, pit_t[0], Z_LOW, 0)
    fbox(wt, fr, S_PIT, S_BACK - 3.4, pit_t[1], pit_t[1] + .25, Z_LOW, 0)
    fbox(wt, fr, S_BACK - .8, S_BACK, pit_t[1], pit_t[1] + .25, Z_LOW, 0)
    fbox(wt, fr, S_BACK - 3.4, S_BACK - .8, pit_t[1], pit_t[1] + .25, Z_LOW + 2.6, 0)
    fbox(wt, fr, S_BACK, S_BACK + .25, pit_t[0] - .25, pit_t[1] + .25, Z_LOW, 0)
    fbox(b.a(grp, 'recess'), fr, S_BACK - 3.4, S_BACK - .8, pit_t[1] + .25, pit_t[1] + 2.4, Z_LOW, Z_LOW + 2.6, faces={'-z', '+z', '+y', '+x', '-x'})
    fbox(b.a(grp, 'cab_light'), fr, S_BACK - 3.2, S_BACK - 1.0, pit_t[1] + .5, pit_t[1] + 2.2, Z_LOW + 2.55, Z_LOW + 2.58, faces={'-z'})
    fbox(fl, fr, 9.4, S_BACK, pit_t[0], pit_t[1], Z_LOW - .3, Z_LOW, faces={'+z'})
    # stair (left) with nosings, handrails, tactile warning at top and bottom
    rise = (0 - Z_LOW) / 24
    s_last, _ = stair_flight(b, grp, fr, stair_t[0], stair_t[1], S_PIT, 0.0, 24, rise, .3)
    prof = [(S_PIT - .45, 0.0), (S_PIT, 0.0), (s_last, Z_LOW), (s_last + .45, Z_LOW)]
    handrail(b, grp, fr, stair_t[0] + .06, prof)
    handrail(b, grp, fr, stair_t[1] - .06, prof)
    ftactile_pad(b, grp, fr, S_PIT - .6, S_PIT - .3, stair_t[0] + .1, stair_t[1] - .1, 0.0)
    ftactile_pad(b, grp, fr, s_last + .3, s_last + .6, stair_t[0] + .1, stair_t[1] - .1, Z_LOW)
    # divider between stair and escalators
    fpoly(b.a(grp, 'esc_panel'), fr, [(S_PIT, 0), (S_PIT, 1.0), (s_last, Z_LOW + 1.0), (s_last + 1.0, Z_LOW + 1.0), (s_last + 1.0, Z_LOW),
                                      (s_last, Z_LOW - .4), (S_PIT, -.4)], stair_t[1] + .02, esc_t0 - .02)
    for k in range(ne):
        escalator(b, grp, fr, esc_t0 + .81 + k * 1.62, S_PIT, 0.0, Z_LOW)
    # glass balustrades round the pit at grade
    for tt in (pit_t[0] - .12, pit_t[1] + .12):
        railing(b, grp, [fr.p(S_PIT + .3, tt, 0), fr.p(S_BACK, tt, 0)])
    railing(b, grp, [fr.p(S_BACK - .12, pit_t[0], 0), fr.p(S_BACK - .12, pit_t[1], 0)])
    # landing tactile: line from the forecourt to the stair warning, cross line in front of the escalators
    tc_st = (stair_t[0] + stair_t[1]) / 2
    tactile_line(b, grp, [fr.uv(-3.0, tc_st), fr.uv(S_PIT - .6, tc_st)])
    tactile_line(b, grp, [fr.uv(1.2, tc_st + .15), fr.uv(1.2, esc_t0 + ne * 1.62 - .3)])
    ftactile_pad(b, grp, fr, 1.05, 1.35, tc_st - .15, tc_st + .15, 0.0)

    # ---- enclosure: side glass, C-fins, pilasters, front columns, soffit beam with sign band
    gl, frm = b.a(grp, 'glass'), b.a(grp, 'alu_frame')
    ztop_side = zsh(hw, k_in) - .05
    for side in (-1, 1):
        t = side * hw
        n_p = max(2, round((L - .4) / 1.38))
        ss = [.4 + (L - .4) * k / n_p for k in range(n_p + 1)]
        for i in range(n_p):
            gl.quad(fr.p(ss[i], t, .15), fr.p(ss[i + 1], t, .15), fr.p(ss[i + 1], t, ztop_side), fr.p(ss[i], t, ztop_side))
        for s in ss:
            fbox(frm, fr, s - .03, s + .03, t - .06, t + .06, .15, ztop_side)
        for z in (.15, 3.3, ztop_side):
            fbox(frm, fr, .4, L, t - .05, t + .05, z - .04, z + .04)
        fbox(b.a(grp, 'granite'), fr, .4, L, t - .15, t + .15, 0, .15)
    # back wall: silver panels to 3.3 m, tinted glass above
    fbox(b.a(grp, 'alu_shell'), fr, L - .1, L, -hw, hw, 0, 3.3)
    back = [fr.p(L - .05, t, max(3.3, zsh(t, k_in) - .02)) for t in [hw - W * k / 16 for k in range(17)]]
    for i in range(16):
        a, c = back[i], back[i + 1]
        gl.quad((a[0], a[1], 3.3), (c[0], c[1], 3.3), c, a)
    # C-fins carrying the shell edge
    def cfin(s, side):
        outer = []
        inner = []
        for k in range(9):
            f = k / 8
            n_o = (1 - f) ** 2 * .35 + 2 * (1 - f) * f * 1.55 + f * f * 1.0
            z = (1 - f) ** 2 * 0.0 + 2 * (1 - f) * f * 1.9 + f * f * (zc - .02)
            wdt = .12 + .22 * math.sin(math.pi * f)
            outer.append((n_o, z))
            inner.append((n_o - wdt, z))
        pts = outer + inner[::-1]
        acc = b.a(grp, 'alu_shell')
        a = [fr.p(s - .05, side * (hw + n), z) for n, z in pts]
        c = [fr.p(s + .05, side * (hw + n), z) for n, z in pts]
        acc.face(a)
        acc.face(c[::-1])
        m = len(pts)
        for i in range(m):
            j = (i + 1) % m
            acc.quad(a[i], a[j], c[j], c[i])
    s = 1.2
    while s <= L - .5:
        cfin(s, -1)
        cfin(s, 1)
        s += 2.4
    for side in (-1, 1):
        t0, t1 = sorted((side * (hw - .55), side * (hw + .15)))
        fbox(b.a(grp, 'stone_rough'), fr, -.45, 1.0, t0, t1, 0, 1.5)
        fbox(b.a(grp, 'granite'), fr, -.5, 1.05, t0 - .05, t1 + .05, 1.5, 1.6)
    for t in (esc_t0 - .15, hw - .8):
        cyl(b.a(grp, 'stainless'), fr.p(.6, t, 0)[:2], .18, 0, 3.3, n=16)
    sof = b.a(grp, 'soffit')
    fbox(sof, fr, 0, 3.0, -hw - .25, hw + .25, 3.3, 4.35, faces={'-z', '+x', '-y', '+y'})
    fbox(b.a(grp, 'fascia_navy'), fr, -.02, 0, -hw - .25, hw + .25, 3.3, 4.35, faces={'-x'})
    band = b.a(grp, 'sign_band_' + ex['letter'])
    band.quad(fr.p(-.03, -hw - .25, 3.3), fr.p(-.03, hw + .25, 3.3), fr.p(-.03, hw + .25, 4.35), fr.p(-.03, -hw - .25, 4.35),
              uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
    tube(b.a(grp, 'stainless'), [fr.p(-.08, -hw - .4, 4.47), fr.p(-.08, hw + .4, 4.47)], .09, n=12)
    for s in (.8, 2.2):
        for k in range(6):
            t = -hw + .9 + k * (W - 1.8) / 5
            cyl(b.a(grp, 'downlight'), fr.p(s, t, 0)[:2], .1, 3.285, 3.295, n=10, caps=(True, False))
    # front lunette glass under the arch, with radial-ish mullions
    lun = []
    nl = 20
    for k in range(nl + 1):
        th = math.pi * k / nl
        lun.append((math.cos(th) * (ea - k_in - .02), zc + (eb - k_in - .02) * math.sin(th)))
    gt = b.a(grp, 'glass_tint')
    for k in range(nl):
        (t0, z0), (t1, z1) = lun[k], lun[k + 1]
        gt.quad(fr.p(.05, t0, zc), fr.p(.05, t1, zc), fr.p(.05, t1, z1), fr.p(.05, t0, z0))
    for t in [-ea + 1.0 + k * (2 * ea - 2.0) / 7 for k in range(8)]:
        fbox(frm, fr, .02, .1, t - .03, t + .03, zc, zsh(t, k_in))
    tube(frm, [fr.p(.06, t, z) for t, z in lun], .05, n=6)
    fbox(frm, fr, .0, .12, -ea + .1, ea - .1, zc - .05, zc + .03)

    # ---- the shell: 16 arc panels x 2.2 m bays, dark seams, front trim, drip edges and gutters
    s_front, s_back = -1.7, L + .4
    nb = max(2, round((s_back - s_front) / 2.2))
    sb = [s_front + (s_back - s_front) * k / nb for k in range(nb + 1)]
    na = 16
    sh, seam = b.a(grp, 'alu_shell'), b.a(grp, 'alu_seam')
    g, gs = .018, .02

    def E(th, s, k):
        return fr.p(s, math.cos(th) * (ea - k), zc + (eb - k) * math.sin(th))
    for i in range(na):
        th0, th1 = math.pi * i / na + g, math.pi * (i + 1) / na - g
        for j in range(nb):
            s0, s1 = sb[j] + gs, sb[j + 1] - gs
            o = [E(th0, s0, 0), E(th1, s0, 0), E(th1, s1, 0), E(th0, s1, 0)]
            n_ = [E(th0, s0, k_in), E(th1, s0, k_in), E(th1, s1, k_in), E(th0, s1, k_in)]
            sh.quad(o[3], o[2], o[1], o[0])
            sh.quad(n_[0], n_[1], n_[2], n_[3])
            for a_, c_ in ((0, 1), (1, 2), (2, 3), (3, 0)):
                sh.quad(o[a_], o[c_], n_[c_], n_[a_])
        th0, th1 = math.pi * i / na, math.pi * (i + 1) / na
        seam.quad(E(th0, s_front + .01, .06), E(th1, s_front + .01, .06), E(th1, s_back - .01, .06), E(th0, s_back - .01, .06))
    # front trim (収まり板) and drip lip
    trim = b.a(grp, 'alu_frame')
    arc = [(math.pi * k / 32) for k in range(33)]
    for k in range(32):
        a0, a1 = arc[k], arc[k + 1]
        for s0, s1, k0, k1 in ((s_front - .1, s_front + .02, -.06, .32),):
            p = [E(a0, s0, k0), E(a1, s0, k0), E(a1, s0, k1), E(a0, s0, k1)]
            q = [E(a0, s1, k0), E(a1, s1, k0), E(a1, s1, k1), E(a0, s1, k1)]
            trim.quad(*p)
            trim.quad(*q[::-1])
            trim.quad(p[0], p[1], q[1], q[0])
            trim.quad(p[3], p[2], q[2], q[3])
    for side in (-1, 1):
        t_e = side * (ea + .06)
        fbox(trim, fr, s_front, s_back, t_e - .09, t_e + .09, zc - .16, zc - .02)
        fbox(b.a(grp, 'alu_seam'), fr, s_front, s_back, t_e - .06, t_e + .06, zc - .03, zc - .01, faces={'+z'})
        tube(trim, [fr.p(s_back - .2, t_e, zc - .1), fr.p(s_back - .2, t_e, .1), fr.p(s_back + .1, t_e, .05)], .05, n=8)
    for s in (2.2, 6.6, 11.0, 15.4):
        if s < L:
            for th in (math.radians(60), math.radians(90), math.radians(120)):
                c = E(th, s, k_in + .005)
                cyl(b.a(grp, 'downlight'), c[:2], .09, c[2] - .01, c[2], n=8, caps=(True, False))
    # ---- drainage and stains on the forecourt under the shell edges and at the threshold
    gr = b.a(grp, 'grate')
    for side in (-1, 1):
        t_e = side * (ea + .06)
        fbox(gr, fr, s_front, L, t_e - .15, t_e + .15, -.01, .003, faces={'+z'})
        streak = b.a(grp, 'streak')
        for k in range(3):
            s0 = s_front + k * (L - s_front) / 3
            c = fr.p(s0 + (L - s_front) / 6, t_e + side * .25, .004)
            u_, v_ = G.to_uv(c[0], c[1])
            yaw = math.atan2(fr.a[1], fr.a[0])
            decal(streak, (u_, v_), (L - s_front) / 3 + .4, .9, .004, yaw=yaw)
    fbox(gr, fr, -.35, -.05, -hw + .3, hw - .3, -.01, .003, faces={'+z'})
    c = fr.p(-1.0, 0, .005)
    u_, v_ = G.to_uv(c[0], c[1])
    decal(b.a(grp, 'wear'), (u_, v_), W * .9, 3.0, .005, yaw=math.atan2(fr.a[1], fr.a[0]) + math.pi / 2)
    return fr, stair_t, esc_t0, (ea, eb, zc)


# ============================================================ bridge landing, deck, pylon

def deck(b, grp, pts_uv, w, z_top, depth=.35, top_mat='paving_deck', side_mat='tb_grey', girder=None):
    pts = [P(u, v)[:2] for u, v in pts_uv]
    strip(b.a(grp, top_mat), pts, w, z_top, uv_len=2.0, uv_w=2.0)
    strip(b.a(grp, side_mat), pts[::-1], w, z_top - depth, down=True)
    sides = b.a(grp, side_mat)
    for sgn in (-1, 1):
        for i in range(len(pts) - 1):
            d = vnorm((pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], 0))
            n = (-d[1] * sgn * w / 2, d[0] * sgn * w / 2)
            a = (pts[i][0] + n[0], pts[i][1] + n[1])
            c = (pts[i + 1][0] + n[0], pts[i + 1][1] + n[1])
            sides.quad((a[0], a[1], z_top - depth - .25), (c[0], c[1], z_top - depth - .25), (c[0], c[1], z_top + .05), (a[0], a[1], z_top + .05))
    if girder:
        gw, gd = girder
        strip(b.a(grp, side_mat), pts[::-1], gw, z_top - depth - gd, down=True)
        for sgn in (-1, 1):
            for i in range(len(pts) - 1):
                d = vnorm((pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], 0))
                n = (-d[1] * sgn * gw / 2, d[0] * sgn * gw / 2)
                a = (pts[i][0] + n[0], pts[i][1] + n[1])
                c = (pts[i + 1][0] + n[0], pts[i + 1][1] + n[1])
                sides.quad((a[0], a[1], z_top - depth - gd), (c[0], c[1], z_top - depth - gd), (c[0], c[1], z_top - depth), (a[0], a[1], z_top - depth))


def barrel_cover(b, grp, stations, span, spring, rise, side_glass=True, ridge_light=True):
    """Translucent barrel roof on light-blue steel arches. stations: [(u, v, z_floor, (du, dv) path dir)]."""
    m = 10
    rings = []
    for u, v, zf, d in stations:
        n = (-d[1], d[0])
        ring = []
        for j in range(m + 1):
            th = math.pi * j / m
            lat = math.cos(th) * span / 2
            ring.append(P(u + n[0] * lat, v + n[1] * lat, zf + spring + rise * math.sin(th)))
        rings.append((ring, (u, v, zf, n)))
    pc, fr_ = b.a(grp, 'polycarb'), b.a(grp, 'tb_grey' if grp == 'bridge' else 'steel_blue')
    for i in range(len(rings) - 1):
        r0, r1 = rings[i][0], rings[i + 1][0]
        for j in range(m):
            pc.quad(r0[j], r1[j], r1[j + 1], r0[j + 1])
    for ring, (u, v, zf, n) in rings:   # v2: 4-sided members; the roof silhouette is unchanged
        tube(fr_, ring, .07, n=4)
        for sgn in (-1, 1):
            base = P(u + n[0] * sgn * span / 2, v + n[1] * sgn * span / 2, zf)
            top = P(u + n[0] * sgn * span / 2, v + n[1] * sgn * span / 2, zf + spring)
            tube(fr_, [base, top], .07, n=4)
    for sgn in (-1, 1):
        tube(fr_, [rings[i][0][0 if sgn > 0 else m] for i in range(len(rings))], .06, n=4)
    if ridge_light:
        tube(b.a(grp, 'led_cool'), [vadd(r[0][m // 2], (0, 0, -.12)) for r in rings], .02, n=4)
    if side_glass:
        gl = b.a(grp, 'glass')
        for i in range(len(rings) - 1):
            (_, (u0, v0, z0, n0)), (_, (u1, v1, z1, n1)) = rings[i], rings[i + 1]
            for sgn in (-1, 1):
                a = P(u0 + n0[0] * sgn * span / 2, v0 + n0[1] * sgn * span / 2, z0 + .1)
                c = P(u1 + n1[0] * sgn * span / 2, v1 + n1[1] * sgn * span / 2, z1 + .1)
                gl.quad(a, c, vadd(c, (0, 0, spring - .15)), vadd(a, (0, 0, spring - .15)))


def bridge(b):
    grp = 'bridge'
    U, Z = S.BRIDGE_U, S.DECK_Z
    hw = S.DECK_W / 2
    # main deck with box girder, piers
    deck(b, grp, [(U, S.LONG_STAIR['v_top']), (U, S.V_BRIDGE_END)], S.DECK_W, Z, girder=(3.0, 1.0))
    for v in (-30.0, -14.0, 2.0) + S.BRIDGE_PIERS_NORTH:
        z0 = 0.0 if v < S.SITE[3] else -.6   # north piers stand on masterplan ground (about -0.45..-0.55 local)
        cyl(b.a(grp, 'tb_grey'), P(U, v)[:2], .55, z0, Z - 1.3, n=16)
        box(b.a(grp, 'concrete'), P(U, v, z0 + .35), vmul(vnorm(P(1, 0, 0)), .9), vmul(vnorm(P(0, 1, 0)), .9), (0, 0, .35))
    # cross deck to the escalator hall and the branch to the elevator drum
    cu0, cu1, cv0, cv1 = S.CROSS_DECK
    deck(b, grp, [(cu0, (cv0 + cv1) / 2), (U - hw, (cv0 + cv1) / 2)], cv1 - cv0, Z)
    br = [(S.ELEV_BRANCH[0][0], cv1 - .2)] + S.ELEV_BRANCH[1:-1] + [(S.ELEV_BRANCH[-1][0], S.ELEV_BRANCH[-1][1] - .4)]
    deck(b, grp, br, 3.0, Z)
    for (u, v) in ((11.2, 22.2), (19.8, 22.2), (6.6, 33.0), (1.0, 39.2)):
        cyl(b.a(grp, 'tb_grey'), P(u, v)[:2], .35, 0, Z - .35, n=12)
    # railings
    z = Z
    far = dict(spacing=2.5, n=4)   # v2: the long deck is seen from afar (hero 2.2 px/m); coarser posts and rails
    railing(b, grp, [P(U + hw - .1, 15.2, z), P(U + hw - .1, S.V_BRIDGE_END, z)], **far)
    railing(b, grp, [P(U - hw + .1, 22.8, z), P(U - hw + .1, S.V_BRIDGE_END, z)], **far)
    railing(b, grp, [P(14.1, cv1 - .1, z), P(U - hw, cv1 - .1, z)])
    railing(b, grp, [P(S.ESC_HALL['u1'] + .1, cv0 + .1, z), P(U - hw, cv0 + .1, z)])
    for sgn in (-1, 1):
        pts = []
        for i, (u, v) in enumerate(br):
            if i == 0:
                d = vnorm((br[1][0] - u, br[1][1] - v, 0))
            elif i == len(br) - 1:
                d = vnorm((u - br[i - 1][0], v - br[i - 1][1], 0))
            else:
                d = vnorm((br[i + 1][0] - br[i - 1][0], br[i + 1][1] - br[i - 1][1], 0))
            pts.append(P(u - d[1] * sgn * 1.4, v + d[0] * sgn * 1.4, z))
        railing(b, grp, pts, **far)
    # covered south section of the deck (v -35.2 .. 15.2)
    st = [(U, v, Z, (0.0, 1.0)) for v in [S.LONG_STAIR['v_top'] + 2.5 * k for k in range(21)]]
    barrel_cover(b, grp, st, S.DECK_W, 2.8, 1.1)
    # tactile on the decks
    tactile_line(b, grp, [(U, S.LONG_STAIR['v_top'] + .9), (U, S.V_BRIDGE_END - 1)], z=Z)
    tactile_line(b, grp, [(16.1, 15.6), (16.1, 19.0), (U - .6, 19.0)], z=Z)
    tactile_line(b, grp, [(13.0, 19.0), (12.6, 23.6), (6.6, 33.0), (2.7, 39.2), (-2.5, 39.1), (-2.5, 40.4)], z=Z)
    tactile_pad(b, grp, U, 19.0, .9, .9, z=Z)
    tactile_pad(b, grp, 13.0, 19.0, .9, .9, z=Z)
    tactile_pad(b, grp, -2.5, 40.9, 1.2, .6, z=Z)
    tactile_pad(b, grp, U, S.LONG_STAIR['v_top'] + .45, 3.6, .6, z=Z)
    deck_leds(b, grp)
    long_stair(b)
    north_stair(b)
    esc_hall(b)
    pylon(b)


def north_stair(b):
    """v2: open stair from the deck end down to the north kerb of Route 357 (4 flights x 12 risers) [EST]."""
    grp = 'bridge'
    U, Z, hw = S.BRIDGE_U, S.DECK_Z, S.DECK_W / 2
    z_foot = S.NORTH_STAIR_FOOT_Z
    fr = Frame((U, S.V_BRIDGE_END), (0.0, 1.0))
    nf, nr, tread, land = 4, 12, .45, 1.8
    rise = (Z - z_foot) / (nf * nr)
    s, z, prof = 0.0, Z, []
    for k in range(nf):
        s_last, z_end = stair_flight(b, grp, fr, -hw + .3, hw - .3, s, z, nr, rise, tread)
        prof += [(s, z), (s_last, z_end)]
        if k < nf - 1:
            fbox(b.a(grp, 'paving_deck'), fr, s_last, s_last + land, -hw + .3, hw - .3, z_end - .3, z_end, faces={'+z', '-z'})
            fbox(b.a(grp, 'tb_grey'), fr, s_last, s_last + land, -hw, hw, z_end - .55, z_end - .3)
            for t in (-hw + .5, hw - .5):
                cyl(b.a(grp, 'tb_grey'), fr.p(s_last + land / 2, t, 0)[:2], .22, z_foot - .1, z_end - .55, n=10)
            ftactile_pad(b, grp, fr, s_last + .3, s_last + .6, -hw + .4, hw - .4, z_end)
            s, z = s_last + land, z_end
    for t in (-hw + .15, hw - .15):
        fpoly(b.a(grp, 'tb_grey'), fr, [(sx, zx + .2) for sx, zx in prof] + [(sx, zx - .55) for sx, zx in prof[::-1]], t - .15, t + .15)
        handrail(b, grp, fr, t - math.copysign(.18, t), prof, hs=(.85,))
    s_end = prof[-1][0]
    fbox(b.a(grp, 'concrete'), fr, s_end - .1, s_end + 3.0, -hw - .3, hw + .3, z_foot - .4, z_foot, faces={'+z', '+x', '-y', '+y'})
    ftactile_pad(b, grp, fr, s_end + .3, s_end + .6, -hw + .4, hw - .4, z_foot)
    ftactile_pad(b, grp, fr, -.6, -.3, -hw + .4, hw - .4, Z)


def deck_leds(b, grp):
    U, Z, hw = S.BRIDGE_U, S.DECK_Z, S.DECK_W / 2
    for sgn in (-1, 1):
        tube(b.a(grp, 'led_cool'), [P(U + sgn * (hw - .16), 16.0, Z + .9), P(U + sgn * (hw - .16), S.V_BRIDGE_END, Z + .9)], .015, n=4)


def long_stair(b):
    grp = 'bridge'
    U, Z = S.BRIDGE_U, S.DECK_Z
    v_top, v_bot = S.LONG_STAIR['v_top'], S.LONG_STAIR['v_bot']
    fr = Frame((U, v_top), (0.0, -1.0))
    run_total = v_top - v_bot
    nf, nr, rise, tread = 4, 11, .15, .45
    flight_run = (nr - 1) * tread
    land = (run_total - nf * flight_run) / (nf - 1)
    hw = S.DECK_W / 2
    s, z = 0.0, Z
    prof = []
    for k in range(nf):
        s_last, z_end = stair_flight(b, grp, fr, -hw + .3, hw - .3, s, z, nr, rise, tread)
        prof += [(s, z), (s_last, z_end)]
        if k < nf - 1:
            fbox(b.a(grp, 'paving_deck'), fr, s_last, s_last + land, -hw + .3, hw - .3, z_end - .3, z_end, faces={'+z', '-z'})
            fbox(b.a(grp, 'tb_grey'), fr, s_last, s_last + land, -hw, hw, z_end - .55, z_end - .3)
            for sl in (s_last + .6, s_last + land - .6):
                for t in (-hw + .5, hw - .5):
                    cyl(b.a(grp, 'tb_grey'), fr.p(sl, t, 0)[:2], .22, 0, z_end - .55, n=10)
            ftactile_pad(b, grp, fr, s_last + .3, s_last + .6, -hw + .4, hw - .4, z_end)
            s = s_last + land
            z = z_end
    for t in (-hw + .15, hw - .15):
        fpoly(b.a(grp, 'tb_grey'), fr, [(sx, zx + .2) for sx, zx in prof] + [(sx, zx - .55) for sx, zx in prof[::-1]], t - .15, t + .15)
        handrail(b, grp, fr, t - math.copysign(.18, t), prof, hs=(.85,))
    ftactile_pad(b, grp, fr, run_total + .3, run_total + .6, -hw + .4, hw - .4, 0.0)
    # cover follows the mean slope
    st = []
    n = 16
    for k in range(n + 1):
        sk = run_total * k / n
        st.append((U, v_top - sk, Z * (1 - sk / run_total), (0.0, -1.0)))
    barrel_cover(b, grp, st, S.DECK_W + .4, 3.7, 1.1)
    c = fr.p(run_total + 2.0, 0, .005)
    decal(b.a(grp, 'wear'), G.to_uv(c[0], c[1]), 4.0, 3.0, .005)


def esc_hall(b):
    """Two up escalators and a stair from the forecourt to the bridge deck under a sloped barrel roof."""
    grp = 'bridge_hall'
    h = S.ESC_HALL
    Z = S.DECK_Z
    fr = Frame((0.0, 15.2), (0.0, -1.0))   # s = 15.2 - v, t = -u
    for uc in (12.35, 13.80):
        escalator(b, grp, fr, -uc, .57, Z, 0.0, w=1.45)
    # stair: two flights of 20 risers with a 1.8 m landing
    t0, t1 = -17.8, -15.0
    sl1, z1 = stair_flight(b, grp, fr, t0, t1, 0.0, Z, 20, Z / 40, .3)
    fbox(b.a(grp, 'paving_deck'), fr, sl1, sl1 + 1.8, t0, t1, z1 - .3, z1, faces={'+z', '-z', '-x', '+x'})
    sl2, z2 = stair_flight(b, grp, fr, t0, t1, sl1 + 1.8, z1, 20, Z / 40, .3)
    prof = [(-.3, Z), (0.0, Z), (sl1, z1), (sl1 + 1.8, z1), (sl2, z2), (sl2 + .45, 0.0)]
    handrail(b, grp, fr, t0 + .06, prof)
    handrail(b, grp, fr, t1 - .06, prof)
    ftactile_pad(b, grp, fr, sl2 + .3, sl2 + .6, t0 + .1, t1 - .1, 0.0)
    ftactile_pad(b, grp, fr, -.6, -.3, t0 + .1, t1 - .1, Z)
    # landing slab at the top joins the cross deck. Round 16 (stairs_r16.py): it ran 0.57 m out (the escalators' flat
    # step) across the whole hall, i.e. over the stair's first two treads too (0.13 m headroom at the stair head): over
    # the stair it stops at the head nosing (s 0)
    for ta, tb, s1 in ((-h['u1'], t0, .57), (t0, t1, 0.0), (t1, -h['u0'], .57)):
        if tb - ta > .01:
            fbox(b.a(grp, 'paving_deck'), fr, -.1, s1, ta, tb, Z - .35, Z, faces={'+z', '-z'})
    # side walls: steel-blue spandrel under the rising floor line, glass above
    def zf(v):
        return Z * min(1.0, max(0.0, (v - 1.6) / 13.4))
    for u in (h['u0'], h['u1']):
        vs = [h['v0'] + (S.CROSS_DECK[3] - h['v0']) * k / 12 for k in range(13)]
        sp = b.a(grp, 'steel_blue')
        gl = b.a(grp, 'glass')
        for i in range(12):
            va, vb = vs[i], vs[i + 1]
            if zf(vb) > .05:
                sp.quad(P(u, va, 0), P(u, vb, 0), P(u, vb, zf(vb)), P(u, va, zf(va)))
            gl.quad(P(u, va, zf(va) + .1), P(u, vb, zf(vb) + .1), P(u, vb, zf(vb) + 3.0), P(u, va, zf(va) + 3.0))
    st = [((h['u0'] + h['u1']) / 2, v, zf(v), (0.0, 1.0)) for v in [h['v0'] + (S.CROSS_DECK[3] - h['v0']) * k / 10 for k in range(11)]]
    barrel_cover(b, grp, st, h['u1'] - h['u0'], 3.2, 1.4, side_glass=False)
    sign = b.a(grp, 'sign_bridge')
    uc = (h['u0'] + h['u1']) / 2
    sign.quad(P(uc - 3.0, h['v0'] - .05, 2.45), P(uc + 3.0, h['v0'] - .05, 2.45), P(uc + 3.0, h['v0'] - .05, 3.15), P(uc - 3.0, h['v0'] - .05, 3.15),
              uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
    fbox(b.a(grp, 'fascia_navy'), Frame((uc, h['v0']), (0.0, 1.0)), -.04, .2, -3.1, 3.1, 2.4, 3.2)
    c = P(uc, h['v0'] - 1.5, .005)
    decal(b.a(grp, 'wear'), G.to_uv(c[0], c[1]), 6.0, 2.4, .005)


def loft(acc, rings):
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        n = len(r0)
        for k in range(n):
            j = (k + 1) % n
            acc.quad(r0[k], r0[j], r1[j], r1[k])
    acc.face(rings[0][::-1])
    acc.face(rings[-1])


def rect_ring(c, du, dv, z, chamfer=.0):
    hu, hv = du / 2, dv / 2
    k = chamfer
    pts = [(-hu + k, -hv), (hu - k, -hv), (hu, -hv + k), (hu, hv - k), (hu - k, hv), (-hu + k, hv), (-hu, hv - k), (-hu, -hv + k)]
    return [P(c[0] + a, c[1] + d, z) for a, d in pts]


def pylon(b):
    grp = 'bridge_pylon'
    acc = b.a(grp, 'tb_white')        # bridge pass: the real pylon is white paint (Commons Tokyo Teleport Bridge 1 / 2)
    pl = S.PYLON
    jz = pl['join_z']
    tu, tv, tz = pl['top']
    join = (S.BRIDGE_U, pl['legs'][0][1] + 2.0)
    for lu, lv in pl['legs']:
        rings = []
        for k in range(7):
            f = k / 6
            c = (lu + (join[0] - lu) * f * .82, lv + (join[1] - lv) * f)
            rings.append(rect_ring(c, 1.4 - .3 * f, 2.2 - .3 * f, jz * f, chamfer=.25))
        loft(acc, rings)
    rings = []
    for k in range(9):
        f = k / 8
        c = (join[0] + (tu - join[0]) * f, join[1] + (tv - join[1]) * f)
        rings.append(rect_ring(c, 3.4 - 2.2 * f, 2.2 - 1.2 * f, jz - 1.5 + (tz - jz + 1.5) * f, chamfer=.3 - .15 * f))
    loft(acc, rings)
    for lu, lv in pl['legs']:
        box(b.a(grp, 'concrete'), P(lu, lv, .25), vmul(vnorm(P(1, 0, 0)), 1.3), vmul(vnorm(P(0, 1, 0)), 1.6), (0, 0, .25))
    # stays: two planes to the deck edges (main span north) and backstays to ground anchors (south)
    cab = b.a(grp, 'cable')

    def mast(f):
        return P(join[0] + (tu - join[0]) * f, join[1] + (tv - join[1]) * f, jz - 1.5 + (tz - jz + 1.5) * f)
    hw = S.DECK_W / 2 + .2
    for k in range(5):
        top = mast(.97 - k * .05)
        v = 44.0 + 14.0 * k
        for sgn in (-1, 1):
            a = vadd(top, vmul(vnorm(P(1, 0, 0)), sgn * .45))
            tube(cab, [a, P(S.BRIDGE_U + sgn * hw, v, S.DECK_Z - .1)], .065, n=6, caps=False)
    for k, v in enumerate((3.0, -1.0, -5.0)):
        top = mast(.93 - k * .05)
        for sgn in (-1, 1):
            a = vadd(top, vmul(vnorm(P(1, 0, 0)), sgn * .45))
            g = P(S.BRIDGE_U + sgn * 4.0, v, 1.0)
            tube(cab, [a, g], .065, n=6, caps=False)
    for sgn in (-1, 1):
        box(b.a(grp, 'concrete'), P(S.BRIDGE_U + sgn * 4.0, -1.0, .5), vmul(vnorm(P(1, 0, 0)), .8), vmul(vnorm(P(0, 1, 0)), 4.6), (0, 0, .5))
    cyl(b.a(grp, 'lamp'), mast(1.0)[:2], .25, mast(1.0)[2], mast(1.0)[2] + .25, n=8)


# ============================================================ elevators, canopies, bus, signs, lights, planting

def elevators(b):
    grp = 'elevators'
    c = P(*S.ELEV_A['c'])[:2]
    r = S.ELEV_A['r']
    H = S.DECK_Z + 3.5
    cyl(b.a(grp, 'glass'), c, r, .2, H - .3, n=24, caps=(False, False))
    for z in (.1, 3.3, S.DECK_Z - .2, S.DECK_Z + .05, H - .3):
        cyl(b.a(grp, 'alu_frame'), c, r + .06, z, z + .18, n=24, caps=(False, False))
    for k in range(12):
        a = 2 * math.pi * k / 12
        p = (c[0] + (r + .03) * math.cos(a), c[1] + (r + .03) * math.sin(a))
        cyl(b.a(grp, 'alu_frame'), p, .06, .1, H - .3, n=6)
    cyl(b.a(grp, 'alu_shell'), c, r + .25, H - .3, H, n=24, caps=(True, True))
    cyl(b.a(grp, 'granite'), c, r + .3, 0, .1, n=24, caps=(False, True))
    fr = Frame(S.ELEV_A['c'], (1.0, 0.0))
    fbox(b.a(grp, 'cab_light'), fr, -1.0, 1.0, -1.1, 1.1, .15, 2.6)
    fbox(b.a(grp, 'alu_frame'), fr, -1.05, 1.05, -1.15, 1.15, 2.6, 2.8)
    fbox(b.a(grp, 'alu_frame'), fr, -1.3, 1.3, -1.3, 1.3, .1, 1.0, faces={'+z'})
    for z0 in (0.0, S.DECK_Z):
        dfr = Frame(S.ELEV_A['c'], (1.0, 0.0)) if z0 == 0 else Frame(S.ELEV_A['c'], (0.0, -1.0))
        fbox(b.a(grp, 'alu_frame'), dfr, r - .05, r + .2, -.75, .75, z0 + 2.2, z0 + 2.45)
        for t in (-.8, .8):
            fbox(b.a(grp, 'alu_frame'), dfr, r - .05, r + .2, t - .06, t + .06, z0 + .1, z0 + 2.45)
        fbox(b.a(grp, 'stainless'), dfr, r - .02, r + .02, -.7, .7, z0 + .1, z0 + 2.2, faces={'+x', '-x'})
    sg = b.a(grp, 'sign_elevator')
    q = Frame(S.ELEV_A['c'], (0.0, -1.0))
    sg.quad(q.p(r + .08, -1.2, 2.0), q.p(r + .08, -1.6, 2.0), q.p(r + .08, -1.6, 2.8), q.p(r + .08, -1.2, 2.8), uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
    # B side: concrete drum to B1 with a glass door facing the forecourt
    cb = P(*S.ELEV_B['c'])[:2]
    rb = S.ELEV_B['r']
    cyl(b.a(grp, 'concrete'), cb, rb, 0, 4.1, n=20, caps=(False, False))
    for k in range(10):
        a = 2 * math.pi * k / 10
        cyl(b.a(grp, 'concrete_dark'), (cb[0] + rb * math.cos(a), cb[1] + rb * math.sin(a)), .03, 0, 4.1, n=4)
    cyl(b.a(grp, 'alu_shell'), cb, rb + .2, 4.1, 4.35, n=20, caps=(True, True))
    fb = Frame(S.ELEV_B['c'], (0.0, -1.0))
    fbox(b.a(grp, 'alu_frame'), fb, rb - .05, rb + .12, -.75, .75, 0, 2.5)
    fbox(b.a(grp, 'glass_tint'), fb, rb + .12, rb + .14, -.62, .62, .05, 2.35, faces={'+x'})
    sg.quad(fb.p(rb + .15, 1.3, 1.6), fb.p(rb + .15, .9, 1.6), fb.p(rb + .15, .9, 2.4), fb.p(rb + .15, 1.3, 2.4), uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
    tactile_pad(b, grp, S.ELEV_B['c'][0], S.ELEV_B['c'][1] - rb - .75, 1.2, .6)
    tactile_pad(b, grp, S.ELEV_A['c'][0] + r + .8, S.ELEV_A['c'][1], .6, 1.2)


def sweep_section(acc, pts_uv, z0, section):
    """Loft a cross-section [(lateral, z)] along a grid polyline with mitred joints (no caps)."""
    rings = []
    n = len(pts_uv)
    for i in range(n):
        if i == 0:
            d = vnorm((pts_uv[1][0] - pts_uv[0][0], pts_uv[1][1] - pts_uv[0][1], 0))
            nn, k = (-d[1], d[0]), 1.0
        elif i == n - 1:
            d = vnorm((pts_uv[-1][0] - pts_uv[-2][0], pts_uv[-1][1] - pts_uv[-2][1], 0))
            nn, k = (-d[1], d[0]), 1.0
        else:
            d0 = vnorm((pts_uv[i][0] - pts_uv[i - 1][0], pts_uv[i][1] - pts_uv[i - 1][1], 0))
            d1 = vnorm((pts_uv[i + 1][0] - pts_uv[i][0], pts_uv[i + 1][1] - pts_uv[i][1], 0))
            n0, n1 = (-d0[1], d0[0]), (-d1[1], d1[0])
            nn = vnorm((n0[0] + n1[0], n0[1] + n1[1], 0))[:2]
            k = 1.0 / max(.4, nn[0] * n0[0] + nn[1] * n0[1])
        rings.append([P(pts_uv[i][0] + nn[0] * l * k, pts_uv[i][1] + nn[1] * l * k, z0 + z) for l, z in section])
    for i in range(n - 1):
        for j in range(len(section) - 1):
            acc.quad(rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1])
    return rings


def canopy_walk(b, grp, path, w, h=3.0, spacing=4.0):
    hw = w / 2
    sec_top = [(-hw - .1, h + .08)] + [(-hw + w * k / 8, h + .18 + .22 * math.sin(math.pi * k / 8)) for k in range(9)] + [(hw + .1, h + .08)]
    rings = sweep_section(b.a(grp, 'steel_white'), path, 0, sec_top)
    sec_bot = [(l, z - .12) for l, z in sec_top[::-1]]
    sweep_section(b.a(grp, 'steel_white'), path, 0, sec_bot)
    sweep_section(b.a(grp, 'led_cool'), path, 0, [(-.06, h + .05), (.06, h + .05)])
    for ring in (rings[0], rings[-1]):
        for k in range(len(ring) - 1):
            a, c = ring[k], ring[k + 1]
            b.a(grp, 'steel_white').quad(a, c, vadd(c, (0, 0, -.12)), vadd(a, (0, 0, -.12)))
    for i in range(len(path) - 1):
        a, c = path[i], path[i + 1]
        L = math.hypot(c[0] - a[0], c[1] - a[1])
        d = ((c[0] - a[0]) / L, (c[1] - a[1]) / L)
        n = (-d[1], d[0])
        k = max(1, round(L / spacing))
        for j in range(k + (1 if i == len(path) - 2 else 0)):
            f = j / k
            for sgn in (-1, 1):
                pu = a[0] + d[0] * L * f + n[0] * sgn * (hw - .2)
                pv = a[1] + d[1] * L * f + n[1] * sgn * (hw - .2)
                cyl(b.a(grp, 'steel_white'), P(pu, pv)[:2], .07, 0, h + .1, n=8)
                for band in range(3):   # v2: yellow/black guard as geometry bands instead of a stripe texture
                    cyl(b.a(grp, 'post_guard' if band % 2 == 0 else 'post_guard_dark'), P(pu, pv)[:2], .085, .9 + .2 * band, 1.1 + .2 * band,
                        n=8, caps=(False, band == 2))


def bus(b):
    grp = 'bus'
    rng = random.Random(5)
    isl = {k: v for k, v in S.ISLANDS.items()}
    for key, uc in S.BUS_SHELTERS:
        v0, v1 = -20.0, 1.0
        fr = Frame((uc, v0), (0.0, 1.0))
        fbox(b.a(grp, 'steel_white'), fr, 0, v1 - v0, -1.6, 1.6, 2.65, 2.85)
        fbox(b.a(grp, 'led_cool'), fr, .5, v1 - v0 - .5, -.06, .06, 2.63, 2.65, faces={'-z'})
        for s in [k * (v1 - v0) / 4 + .5 for k in range(4)] + [v1 - v0 - .5]:
            fbox(b.a(grp, 'steel_white'), fr, s - .08, s + .08, -.08, .08, 0, 2.65)
        for s in (4.0, 12.0):
            kit(b, grp, 'bench', uc + .7, v0 + s, 0, yaw=-math.pi / 2)
    faces = {'1': (0, -1), '2': (0, -1), 'a': (0, -1), '3': (-1, .3), '4': (-1, .3), '5': (-1, .3), '6': (0, 1), 'X': (1, 0)}
    for key, (u, v) in S.BUS_STOPS.items():
        bus_pole(b, grp, u, v, faces[key])
    guide = Frame((-14.5, 20.6), (0.0, -1.0))
    for t in (-1.55, 1.55):
        cyl(b.a(grp, 'paint_grey'), guide.p(0, t, 0)[:2], .05, 0, 2.9, n=8)
    face_quad(b.a(grp, 'sign_bus_guide'), guide, .01, 1.5, 2.3, 2.85)
    face_quad(b.a(grp, 'sign_bus_guide'), guide, -.09, 1.5, 2.3, 2.85, back=True)
    fbox(b.a(grp, 'fascia_navy'), guide, -.08, 0, -1.52, 1.52, 2.28, 2.87)


def face_quad(acc, fr, s, half_w, z0, z1, back=False):
    """Artwork quad in the plane s of a frame whose axis points at the viewer (back=True: seen from -axis)."""
    q = [fr.p(s, half_w, z0), fr.p(s, -half_w, z0), fr.p(s, -half_w, z1), fr.p(s, half_w, z1)]
    if back:
        q = [q[1], q[0], q[3], q[2]]
    acc.quad(*q, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])


def bus_pole(b, grp, u, v, face):
    d = vnorm((face[0], face[1], 0))
    fr = Frame((u, v), (d[0], d[1]))
    dk = b.a(grp, 'dark')
    for t in (-.26, .26):
        fbox(dk, fr, -.03, .03, t - .03, t + .03, .05, 2.05)
    tube(dk, [fr.p(0, .26 * math.cos(math.pi * k / 8), 2.05 + .26 * math.sin(math.pi * k / 8)) for k in range(9)], .03, n=6)
    fbox(dk, fr, -.2, .2, -.35, .35, 0, .05)
    pn = b.a(grp, 'sign_bus_panel')
    face_quad(pn, fr, .035, .225, .72, 2.02)
    face_quad(pn, fr, -.035, .225, .72, 2.02, back=True)
    fbox(dk, fr, -.03, .03, -.24, .24, .7, .72)


def rinkai_pylon(b, grp, u, v, face):
    d = vnorm((face[0], face[1], 0))
    fr = Frame((u, v), (d[0], d[1]))
    cyl(b.a(grp, 'paint_grey'), P(u, v)[:2], .075, 0, 3.0, n=10)
    fbox(b.a(grp, 'steel_white'), fr, -.11, .11, -.52, .52, 2.75, 4.05, faces={'+y', '-y', '+z', '-z'})
    sg = b.a(grp, 'sign_rinkai_pylon')
    face_quad(sg, fr, .115, .5, 2.77, 4.03)
    face_quad(sg, fr, -.115, .5, 2.77, 4.03, back=True)


def map_board(b, grp, u, v, face):
    d = vnorm((face[0], face[1], 0))
    fr = Frame((u, v), (d[0], d[1]))
    for t in (-.95, .95):
        fbox(b.a(grp, 'paint_grey'), fr, -.05, .05, t - .05, t + .05, 0, 2.0)
    fbox(b.a(grp, 'paint_grey'), fr, -.1, 0, -1.0, 1.0, .55, 1.85)
    face_quad(b.a(grp, 'sign_map_board'), fr, .01, .9, .6, 1.8)


def vending(b, grp, u, v, face, n=2):
    """Generic drinks machines (no brand), front toward `face`, backs on the line (u, v)."""
    d = vnorm((face[0], face[1], 0))
    fr = Frame((u, v), (d[0], d[1]))
    for k in range(n):
        t = (k - (n - 1) / 2) * 1.04
        fbox(b.a(grp, 'steel_white'), fr, -.78, 0, t - .5, t + .5, .06, 1.83, faces={'-x', '+y', '-y', '+z'})
        b.a(grp, 'vending').quad(fr.p(.005, t + .5, .06), fr.p(.005, t - .5, .06), fr.p(.005, t - .5, 1.83), fr.p(.005, t + .5, 1.83),
                                 uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
        fbox(b.a(grp, 'dark'), fr, -.8, .02, t - .52, t + .52, 0, .06)


def signs_and_furniture(b):
    grp = 'signs'
    rinkai_pylon(b, grp, -9.6, -3.6, (0, -1))
    rinkai_pylon(b, grp, -97.2, 30.4, (-1, 0))
    map_board(b, grp, 5.2, -4.6, (0, -1))
    map_board(b, grp, -99.5, 27.0, (-1, 0))
    vending(b, grp, 7.7, 1.0, (0, -1), n=2)
    vending(b, grp, -96.6, 46.0, (-1, 0), n=2)
    for (u, v, yaw) in ((-30.0, 30.0, math.pi), (-55.0, 29.5, math.pi), (-108.0, 34.0, math.pi / 2), (-20.0, -74.0, 0), (5.0, -74.0, 0)):
        kit(b, grp, 'bench', u, v, 0, yaw=yaw)


def lamp(b, grp, u, v, tall=False):
    if tall:
        cyl(b.a(grp, 'paint_grey'), P(u, v)[:2], .14, 0, 10.0, n=12, r1=.09)
        for sgn in (-1, 1):
            a = P(u, v, 9.6)
            e = P(u + sgn * 1.6, v, 9.9)
            tube(b.a(grp, 'paint_grey'), [a, e], .06, n=6)
            box(b.a(grp, 'paint_grey'), e, vmul(vnorm(P(1, 0, 0)), .35), vmul(vnorm(P(0, 1, 0)), .16), (0, 0, .07))
            box(b.a(grp, 'lamp'), vadd(e, (0, 0, -.075)), vmul(vnorm(P(1, 0, 0)), .3), vmul(vnorm(P(0, 1, 0)), .12), (0, 0, .005))
        return [P(u - 1.6, v, 9.75), P(u + 1.6, v, 9.75)]
    cyl(b.a(grp, 'paint_grey'), P(u, v)[:2], .085, 0, 4.2, n=10, r1=.06)
    cyl(b.a(grp, 'paint_grey'), P(u, v)[:2], .24, 4.2, 4.3, n=12)
    cyl(b.a(grp, 'lamp'), P(u, v)[:2], .2, 4.3, 4.75, n=12)
    cyl(b.a(grp, 'paint_grey'), P(u, v)[:2], .26, 4.75, 4.85, n=12)
    return [P(u, v, 4.5)]


LAMPS = [(13.5, -10.0), (13.5, -26.0), (13.5, -42.0), (13.5, -58.0), (-20.0, 21.5), (-40.0, 21.5), (-60.0, 21.5), (-80.0, 21.5),
         (-107.0, 30.0), (-107.0, 8.0), (-107.0, -14.0), (-107.0, -36.0), (-30.0, -70.0), (-5.0, -70.0), (15.0, -74.0), (-50.0, -74.0),
         (-90.0, -73.0), (5.0, -6.0), (-6.0, 30.0), (-92.0, 28.0)]
TALL_LAMPS = [(-105.0, 16.0), (-105.0, -52.0), (-14.5, -64.0), (4.5, -32.0)]


LAMP_KINDS = {'pedestrian': dict(tall=False, height_m=4.85), 'road': dict(tall=True, height_m=10.0)}


def lights(b):
    """v2: LAMP27_<kind> Empties (runtime instancing); returns the lamp heads for the preview point lights."""
    heads = []
    for kind, pts in (('pedestrian', LAMPS), ('road', TALL_LAMPS)):
        tall = LAMP_KINDS[kind]['tall']
        for u, v in pts:
            b.empty(f'LAMP27_{kind}', u, v, 0.0, yaw=math.radians(G.GRID_DEG), height_m=LAMP_KINDS[kind]['height_m'])
            heads += lamp(Acc_sink(), 'lighting', u, v, tall=tall)
    return heads


class Acc_sink:
    """Stand-in builder whose geometry is thrown away (lamp() then only reports its head positions)."""

    def a(self, group, role):
        return Acc()


def kit(b, grp, name, u, v, z, yaw=0.0, scale=1.0, leaf='leaf'):
    """Bake a city-kit-2127 prop (asset/models/LIBRARY.md) with this site's materials."""
    import geo_helpers as GH
    import modules as MK
    a = {role: GH.Acc() for role in MK.ROLES}
    ctx = MK.Ctx(a, random.Random(1))
    x, y, _ = P(u, v)
    MK.kit_prop(ctx, name, x, z, -y, yaw=yaw + math.radians(G.GRID_DEG))
    roles = {'white': 'steel_white', 'wood': 'bark' if name.startswith('tree') else 'bench_wood', 'green': leaf, 'slate': 'paint_grey',
             'fabric': 'steel_white', 'dark': 'dark'}
    for role, acc in a.items():
        if not acc.f:
            continue
        mat = roles.get(role, 'steel_white')
        if mat == 'bench_wood':
            mat = 'bark'
        tgt = b.a(grp, mat)
        for f in acc.f:
            pts = []
            for i in f:
                px, py, pz = acc.v[i]
                pts.append((x + (px - x) * scale, y + (py - y) * scale, z + (pz - z) * scale))
            tgt.face(pts)


TREES = [(-120, -90, 'l'), (-108, -93, 'l'), (-96, -88, 'l'), (-84, -93, 'l'), (-75, -86, 'l'), (-61.5, -92, 'l'),
         (-118, -74.3, 's'), (-104, -74.3, 's'), (-90, -74.3, 's'), (-76, -74.3, 's'),
         (31, -12, 'm'), (37, -24, 'l'), (31, -36, 'm'), (37, -48, 'l'), (31, -60, 'm'), (39, -66, 'm'),
         (-40, 46, 'l'), (-27, 44, 'm'), (-16, 47, 'l'), (-72, 46, 'm'), (14.5, 47, 'm'),
         (-40, -76.0, 'm'), (-10, -76.0, 'm'), (-108.5, 26.5, 'm')]


TREE_SCALE = {'l': 1.75, 'm': 1.6, 's': 1.4}


def kit_height(mats, name, scale):
    sink = B(mats)
    kit(sink, 'tmp', name, 0.0, 0.0, 0.0, scale=scale)
    return round(max((p[2] for acc in sink.parts.values() for p in acc.v), default=0.0), 2)


def planting(b):
    """v2: TREE27_round Empties (species not confirmed, DIMENSIONS.md); the preview instances city-kit tree_round_*."""
    for u, v, kind in TREES:
        sc = TREE_SCALE[kind]
        yaw = (u * 7 + v * 3) % 6.28 + math.radians(G.GRID_DEG)
        b.empty('TREE27_round', u, v, .05, yaw=yaw, scale=sc, kit=f'tree_round_{kind}', height_m=kit_height(b.mats, 'tree_round_' + kind, sc))


def make_proxies(mats, coll):
    """Preview-only stand-ins for the TREE27_/LAMP27_ Empties (not exported): one collection per kind, built at
    the origin and turned back by the grid angle, because each Empty carries the turn in its rotation."""
    from mathutils import Matrix
    out = {}
    back = Matrix.Rotation(-math.radians(G.GRID_DEG), 4, 'Z')
    for kind in TREE_SCALE:
        pb = B(mats)
        kit(pb, 'proxy', 'tree_round_' + kind, 0.0, 0.0, 0.0, leaf='leaf_b' if kind == 'm' else 'leaf')
        out[f'tree_round_{kind}'] = pb
    for kind, spec in LAMP_KINDS.items():
        pb = B(mats)
        lamp(pb, 'proxy', 0.0, 0.0, tall=spec['tall'])
        out[f'lamp_{kind}'] = pb
    colls = {}
    for key, pb in out.items():
        c = bpy.data.collections.new(f'TP27_PROXY_{key}')
        coll.children.link(c)
        pb.finish(c, None, (0.0, 0.0, 0.0), f'TP27_PROXY_{key}')
        for ob in c.objects:
            ob.data.transform(back)
        colls[key] = c
    return colls


def context_buildings(b):
    grp = 'context_buildings'
    for name, (poly, h) in S.BUILDINGS.items():
        p = G.ccw(poly)   # v2: whole OSM footprint, so it replaces the masterplan CTX block one for one
        pts = [P(u, v)[:2] for u, v in p]
        G.prism(b.a(grp, 'concrete'), pts, -.8, h, top=True, sides=True)   # footings reach the lower ground past the site edge
        G.prism(b.a(grp, 'louver'), [P(*q)[:2] for q in G.offset_poly(p, .03)], 1.4, min(3.4, h - .6), top=False, sides=True)
        G.prism(b.a(grp, 'concrete_dark'), [P(*q)[:2] for q in G.offset_poly(p, .08)], h - .25, h + .35, top=True, sides=True)
    p = S.BUILDINGS['station_facility_north'][0]
    for k in range(6):
        uu = -70 + k * 14
        gb = Frame((uu, 58.8), (1.0, 0.0))
        fpoly(b.a(grp, 'glass_tint'), gb, [(-5, 5.85), (5, 5.85), (4.2, 7.0), (-4.2, 7.0)], -2.2, 2.2)


def routes(b):
    """Tactile guidance network on the forecourt (JIS line and warning blocks)."""
    grp = 'ground'
    J_A = (-3.0, -1.6)
    tactile_line(b, grp, [(-3.0, 0.0), J_A])
    tactile_line(b, grp, [J_A, (-8.7, -1.6), (-13.6, 24.9), (-98.0, 24.9), (-98.0, 40.8), (-96.5, 40.8)])
    tactile_line(b, grp, [(-98.0, 39.2), (-122.5, 39.2)])
    tactile_line(b, grp, [J_A, (16.1, -1.6), (16.1, .4)])
    tactile_line(b, grp, [(13.1, -1.6), (13.1, .4)])
    tactile_line(b, grp, [(11.3, -1.6), (11.4, -49.0), (11.3, -79.0), (-52.0, -79.0)])
    tactile_line(b, grp, [(9.6, -1.6), (9.6, 45.1), (1.1, 45.1)])
    for (u, v) in ((-28.0, 24.9), (-53.0, 24.9), (-75.0, 24.9)):
        tactile_line(b, grp, [(u, v), (u, 18.6)])
        tactile_pad(b, grp, u, v, .9, .9)
        tactile_pad(b, grp, u, 18.45, 1.2, .3)
    tactile_line(b, grp, [(-43.0, 24.9), (-43.0, 27.4)])
    tactile_pad(b, grp, -43.0, 24.9, .9, .9)
    for (v, ue) in ((-12.3, -8.6), (-30.2, -3.0), (-49.0, 2.4)):
        tactile_line(b, grp, [(11.35, v), (ue, v)])
        tactile_pad(b, grp, 11.35, v, .9, .9)
        tactile_pad(b, grp, ue - .15, v, .3, 1.2)
    for (u, v) in (J_A, (-8.7, -1.6), (-13.6, 24.9), (-98.0, 24.9), (-98.0, 38.2), (16.1, -1.6), (13.1, -1.6), (11.3, -1.6),
                   (9.6, -1.6), (11.4, -49.0), (11.3, -79.0), (9.6, 45.1), (-98.0, 39.2), (-98.0, 40.8)):
        tactile_pad(b, grp, u, v, .9, .9)
    tactile_pad(b, grp, 16.1, .55, 2.6, .3)
    tactile_pad(b, grp, 13.1, .55, 3.0, .3)
    # catch-basin grates along kerbs and wear on the busiest crossings
    gr = b.a(grp, 'grate')
    for (u, v) in ((-20.0, 17.9), (-45.0, 18.0), (-70.0, 18.0), (-95.0, 18.0), (-103.0, -10.0), (-103.0, -40.0), (-50.0, -66.0), (-20.0, -66.6),
                   (-6.5, -20.0), (-.5, -40.0)):
        gquad(gr, u - .3, v - .3, u + .3, v + .3, .003, uvs=[(0, 0), (2, 0), (2, 2), (0, 2)])
        decal(b.a(grp, 'stain'), (u, v), 1.8, 1.4, .0045)
    for (u, v, L, W, yaw) in ((-35.5, 20.6, 4.0, 2.4, 0), (-48.0, 20.6, 4.0, 2.4, 0), (-60.1, 20.6, 4.0, 2.4, 0), (-98.0, 31.0, 12.0, 2.6, math.pi / 2),
                              (11.3, -30.0, 30.0, 2.4, math.pi / 2), (-40.0, 24.9, 40.0, 2.4, 0)):
        decal(b.a(grp, 'wear'), (u, v), L, W, .005, yaw=yaw)


# ============================================================ preview collection (not exported)

def preview(coll, heads, exits):
    scn = bpy.context.scene
    sun_d = bpy.data.lights.new('TP27_SUN', 'SUN')
    sun_d.energy = 4.2
    sun_d.angle = math.radians(.6)
    sun = bpy.data.objects.new('TP27_SUN', sun_d)
    coll.objects.link(sun)
    sun.rotation_euler = (math.radians(50), 0, math.radians(215))
    ev = bpy.data.collections.new('TP27_EVENING_LIGHTS')
    coll.children.link(ev)
    for i, h in enumerate(heads):
        d = bpy.data.lights.new(f'tp27_lamp_{i}', 'POINT')
        d.energy = 260 if h[2] > 7 else 90
        d.color = (1, .82, .6)
        d.shadow_soft_size = .3
        d.use_shadow = False
        o = bpy.data.objects.new(f'tp27_lamp_{i}', d)
        o.location = (h[0], h[1], h[2] - .25)
        ev.objects.link(o)
    for fr, letter in exits:
        for s in (.5, 2.5, 7.0, 11.5):
            d = bpy.data.lights.new(f'tp27_hood_{letter}_{s}', 'AREA')
            d.energy = 380 if s < 3 else 260
            d.size = 4.0
            d.color = (1, .9, .78)
            o = bpy.data.objects.new(d.name, d)
            o.location = fr.p(s, 0, 3.2 if s < 3 else 5.4)
            ev.objects.link(o)
    for v in (-30.0, -10.0, 8.0, 40.0, 70.0, 100.0):
        d = bpy.data.lights.new(f'tp27_deck_{v}', 'AREA')
        d.energy = 160
        d.size = 3.0
        d.color = (.9, .95, 1)
        o = bpy.data.objects.new(d.name, d)
        o.location = P(S.BRIDGE_U, v, S.DECK_Z + 3.0)
        ev.objects.link(o)
    for v in (3.0, 9.0, 15.0, 20.0):
        d = bpy.data.lights.new(f'tp27_hall_{v}', 'AREA')
        d.energy = 200
        d.size = 3.0
        d.color = (1, .92, .8)
        o = bpy.data.objects.new(d.name, d)
        o.location = P(14.45, v, S.DECK_Z * min(1, max(0, (v - 1.6) / 13.4)) + 3.6)
        ev.objects.link(o)
    ev.hide_render = True
    cams = {}

    def cam(name, loc, target, lens=28, ortho=None):
        d = bpy.data.cameras.new(name)
        d.lens = lens
        d.sensor_width = 36
        d.clip_end = 3000
        if ortho:
            d.type = 'ORTHO'
            d.ortho_scale = ortho
        o = bpy.data.objects.new(name, d)
        coll.objects.link(o)
        o.location = loc
        dvec = vsub(target, loc)
        import mathutils
        o.rotation_euler = mathutils.Vector(dvec).to_track_quat('-Z', 'Y').to_euler()
        cams[name] = o
        return o
    cam('CAM_FRONT_OBLIQUE', P(-17.0, -21.0, 4.2), P(3.0, 9.0, 4.0), lens=24)
    fr_a = exits[0][0]
    # on the A stair, 6th riser from the top (s 4.1, tread z -1.0), eye 1.55 m, looking out over the landing tactile
    cam('CAM_EXIT_CLOSEUP', fr_a.p(4.1, -3.2, -1.0 + 1.55), fr_a.p(-6.0, -1.8, -.6), lens=20)
    cam('CAM_PLAZA_TOP', (-38.0, -18.0, 400.0), (-38.0, -18.0, 0.0), ortho=285.0)
    cams['CAM_PLAZA_TOP'].rotation_euler = (0, 0, 0)
    # v2: the site lights and cameras above are laid out in the local frame; hang them on an Empty at the anchor
    frame = bpy.data.objects.new('TP27_PREVIEW_FRAME', None)
    coll.objects.link(frame)
    frame.location = S.ORIGIN_WORLD
    for ob in list(coll.all_objects):
        if ob is not frame and ob.parent is None and ob.type in {'CAMERA', 'LIGHT'} and ob.name != 'TP27_SUN':
            ob.parent = frame
    # 2027 scene spec hero camera (world): sensor fit vertical 24 mm, 31.26 mm (42° vertical), Track To the target
    hc = S.HERO_CAM
    tgt = bpy.data.objects.new('CAM_HERO_TARGET', None)
    coll.objects.link(tgt)
    tgt.location = hc['target']
    d = bpy.data.cameras.new('CAM_HERO')
    d.sensor_fit = 'VERTICAL'
    d.sensor_height = hc['sensor']
    d.sensor_width = hc['sensor']
    d.lens = hc['lens']
    d.clip_start, d.clip_end = 1.0, 6000.0
    o = bpy.data.objects.new('CAM_HERO', d)
    coll.objects.link(o)
    o.location = hc['loc']
    con = o.constraints.new('TRACK_TO')
    con.target = tgt
    con.track_axis = 'TRACK_NEGATIVE_Z'
    con.up_axis = 'UP_Y'
    cams['CAM_HERO'] = o
    # fly-in check: points on the straight line from the hero camera to 30 m west of HAL223, looking at the window
    import mathutils
    hal = mathutils.Vector(S.HAL223)
    start, end = mathutils.Vector(hc['loc']), hal + mathutils.Vector((-30.0, 0, 0))
    for k, f in enumerate((.35, .7, .92)):
        d = bpy.data.cameras.new(f'CAM_FLYIN_{k + 1}')
        d.sensor_fit = 'VERTICAL'
        d.sensor_height = hc['sensor']
        d.lens = hc['lens']
        d.clip_start, d.clip_end = 1.0, 6000.0
        o = bpy.data.objects.new(d.name, d)
        coll.objects.link(o)
        o.location = start.lerp(end, f)
        o.rotation_euler = (hal - o.location).to_track_quat('-Z', 'Y').to_euler()
        cams[d.name] = o
    scn.camera = cams['CAM_HERO']
    return cams


def world(scn):
    w = bpy.data.worlds.new('TP27_WORLD')
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.name = 'SKY_RAMP'
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[1].position = .6
    ramp.color_ramp.elements[0].color = (*lin((.80, .85, .90)), 1)
    ramp.color_ramp.elements[1].color = (*lin((.36, .55, .82)), 1)
    bg.inputs['Strength'].default_value = 1.0
    scn.world = w


# ============================================================ main

def main():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob)
    scn = bpy.context.scene
    scn.name = 'TP27'
    scn.unit_settings.system = 'METRIC'
    import tempfile
    tex_dir = tempfile.mkdtemp(prefix='tp27_tex_')
    font, font_path = T.load_font()
    signs = {}
    for nm, canvas in (('sign_band_A', T.sign_band('A', S.EXIT_A['width'] + .5)), ('sign_band_B', T.sign_band('B', S.EXIT_B['width'] + .5)),
                       ('sign_rinkai_pylon', T.rinkai_pylon()), ('sign_bus_panel', T.bus_panel()), ('sign_map_board', T.map_board()),
                       ('sign_bridge', T.bridge_sign()), ('sign_elevator', T.elevator_sign()), ('sign_bus_guide', T.bus_guide())):
        signs[nm] = canvas.render(tex_dir, font)
    signs['vending'] = T.vending('tex_vending', tex_dir)
    mats = make_materials(tex_dir, signs)
    site = bpy.data.collections.new('TP27_SITE')
    scn.collection.children.link(site)
    prev = bpy.data.collections.new('TP27_PREVIEW')
    scn.collection.children.link(prev)
    root = bpy.data.objects.new(S.NAME_PREFIX, None)   # identity transform: the geometry already sits in world space
    site.objects.link(root)
    root['anchor_world'] = list(S.ORIGIN_WORLD)
    root['anchor'] = 'exit A forecourt paving centre (local origin of site_frame.py)'
    root['grid_deg_baked'] = G.GRID_DEG
    root['load'] = 'identity: no extra translation or rotation (glTF +Y up; three.js (x, y, z) = Blender (X, Z, -Y))'
    root['zone'] = 'A (odaiba2027_core)'
    root['year'] = 2027
    b = B(mats)
    ground(b)
    routes(b)
    fa = exit_hood(b, S.EXIT_A)[0]
    fb = exit_hood(b, S.EXIT_B)[0]
    bridge(b)
    elevators(b)
    canopy_walk(b, 'canopies', S.CANOPY_B[:-1] + [(-124.0, S.CANOPY_B[-1][1])], 4.2)
    canopy_walk(b, 'canopies', S.CANOPY_A, 3.0)
    bus(b)
    signs_and_furniture(b)
    heads = lights(b)
    planting(b)
    context_buildings(b)
    stats = b.finish(site, root, S.ORIGIN_WORLD, S.NAME_PREFIX)
    world(scn)
    preview(prev, heads, [(fa, 'A'), (fb, 'B')])
    proxies = make_proxies(mats, prev)
    for lc in bpy.context.view_layer.layer_collection.children['TP27_PREVIEW'].children:
        if lc.name.startswith('TP27_PROXY_'):
            lc.exclude = True
    instanced = []
    for ob in site.objects:
        key = ob.get('kit') or (('lamp_' + ob.name.split('_')[1].split('.')[0]) if ob.name.startswith('LAMP27_') else None)
        if ob.type == 'EMPTY' and key in proxies:
            ob.instance_type = 'COLLECTION'
            ob.instance_collection = proxies[key]
            instanced.append(ob)
    r = scn.render
    r.engine = 'BLENDER_EEVEE'
    r.resolution_x, r.resolution_y = 3840, 2160
    scn.view_settings.view_transform = 'AgX'
    tris = sum(stats.values())
    print('TP27 tris', tris, 'meshes', len(stats), 'empties', len(b.empties), 'materials', len(mats.m), 'font', font_path)
    for k, v in sorted(stats.items(), key=lambda kv: -kv[1]):
        print('  ', k, v)
    print('TP27 largest parts (group/role):', ', '.join(f'{g}/{r} {a.count_tris()}' for (g, r), a in
                                                     sorted(b.parts.items(), key=lambda kv: -kv[1].count_tris())[:16]))
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND, compress=True)
    # export without the preview instancing: the Empties travel as plain nodes for runtime instancing
    for ob in instanced:
        ob.instance_type = 'NONE'
    lc = bpy.context.view_layer.layer_collection.children['TP27_SITE']
    bpy.context.view_layer.active_layer_collection = lc
    bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', use_active_collection=True, export_apply=True, export_yup=True,
                              export_lights=False, export_cameras=False, export_animations=False, export_extras=True,
                              export_image_format='AUTO', export_draco_mesh_compression_enable=False,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    print('TP27 wrote', OUT_BLEND, OUT_GLB, os.path.getsize(OUT_GLB))


if __name__ == '__main__':
    main()

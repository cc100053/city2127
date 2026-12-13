"""Shared builder kit for the 2027 Odaiba real-world sites (TOYOTA ARENA TOKYO, Odaiba Marine Park, Daiba station).

Imported by each site's build script. It holds what the 2027 scene spec (rex, 2026-12-04, `pivot/2027-2127`) makes
common to every site, taken from the Tokyo Teleport station v2 builder (odaiba2027-teleport-station, the reference
for materials, naming and export):

- world frame: odaiba-masterplan metres, Fuji TV control point = origin, +X east, +Y north, Z up; OSM lon/lat
  convert with the masterplan generator's own projection (lonlat_xy). Geometry is drawn straight in world
  coordinates (z27_geom.set_grid sets a site grid), so every GLB node has an identity transform.
- materials: the z27_* family is defined exactly as in build_teleport_station.py (same textures, seeds and
  factors), so one material per name serves the whole island. Colour per part is the COLOR_0 vertex colour tint
  (role table). New shared materials here: z27_slabs (large paving slabs) and z27_boards (timber boards).
- names: one mesh per material, Z27_<zone>_<site>_<material>; everything inside a 2027 lot ring goes into one
  LOT27_<lot> object (spec rule 4); trees TREE27_<kind> and lamps LAMP27_<kind> are Empties.
- export: glTF binary, +Y up, no Draco, no cameras/lights/animations, embedded textures, vertex colour COLOR_0.
"""
import math
import os
import sys

import bpy

KIT = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.dirname(KIT)
sys.path.insert(0, KIT)
sys.path.insert(0, os.path.join(MODELS, 'odaiba2027-teleport-station'))   # tp_textures: shared texture generators
import tp_textures as T  # noqa: E402
import z27_geom as G  # noqa: E402
from z27_geom import Acc  # noqa: E402

# ============================================================ 2027 scene spec constants

ORIGIN_LON, ORIGIN_LAT, R_EARTH = 139.774251, 35.6267596, 6378137.0
_COS = math.cos(math.radians(ORIGIN_LAT))
_OX = R_EARTH * math.radians(ORIGIN_LON)
_OY = R_EARTH * math.log(math.tan(math.pi / 4 + math.radians(ORIGIN_LAT) / 2))


def lonlat_xy(lon, lat):
    """OSM lon/lat -> masterplan world (x, y), the generator's own scaled Web Mercator."""
    return ((R_EARTH * math.radians(lon) - _OX) * _COS,
            (R_EARTH * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) - _OY) * _COS)


# Blender world (X, Y) centre and diameter of the 13 lots (pivot/2027-2127, rex 12/4).
LOTS = {'Q01': (-445, 110, 150), 'Q02A': (-375, 170, 66), 'Q02B': (-175, 480, 128), 'Q02C': (310, 390, 170),
        'Q03': (-104, -77, 50), 'Q04': (-410, -175, 86), 'Q05': (-210, 135, 48), 'Q06A': (-408, -272, 104),
        'Q06B': (-230, 245, 94), 'Q06C': (-355, 270, 160), 'Q07': (295, 109, 62), 'Q08': (560, 330, 188),
        'Q09': (43, 300, 60)}
SEA_LOTS = {'Q02A', 'Q02B', 'Q06B', 'Q06C'}
LOT_BUFFER = 20.0        # land lots: no important object within 20 m outside the ring
SEA_LOT_CLEAR = 15.0     # sea lots: no structure in the ring or within 15 m of it
LOT_MAX_H = 30.0         # land lot contents at most 30 m
HERO_CAM = dict(loc=(-660.0, 600.0, 230.0), target=(3.0, 1.0, 55.0), sensor=24.0, lens=31.26, res=(3840, 2160))
HAL223 = (-51.0, -59.8, 143.0)
ZONE_A = (-650.0, 700.0, -600.0, 550.0)   # X0, X1, Y0, Y1 (Blender)


def zone_of(x, y):
    x0, x1, y0, y1 = ZONE_A
    return 'A' if x0 <= x <= x1 and y0 <= y <= y1 else 'B'


def lot_at(x, y):
    """Lot whose ring contains (x, y), else None."""
    for name, (lx, ly, d) in LOTS.items():
        if math.hypot(x - lx, y - ly) <= d / 2:
            return name
    return None


def project_hero(p):
    """Pixel (x from left, y from top) and depth of world point p in the 3840 x 2160 hero frame."""
    hc = HERO_CAM
    cam, tgt = hc['loc'], hc['target']

    def sub(a, b):
        return [x - y for x, y in zip(a, b)]

    def dot(a, b):
        return sum(x * y for x, y in zip(a, b))

    def nrm(a):
        n = math.sqrt(dot(a, a))
        return [x / n for x in a]
    f = nrm(sub(tgt, cam))
    r = nrm([f[1], -f[0], 0.0])
    u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    d = sub(p, cam)
    z = dot(d, f)
    t = hc['sensor'] / 2 / hc['lens']
    w, h = hc['res']
    return (w / 2 * (1 + dot(d, r) / z / (t * w / h)), h / 2 * (1 - dot(d, u) / z / t), z)


# ============================================================ materials

def lin(c):
    return tuple(((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in c)


def tint(rgb, tex_mean=None):
    """Linear vertex colour that turns a texture of mean sRGB tex_mean into roughly sRGB rgb."""
    t = lin(rgb)
    if tex_mean is None:
        return t
    return tuple(min(1.0, a / b) for a, b in zip(t, lin(tex_mean)))


STONE_MEAN = (.75, .75, .75)          # T.speckle base for z27_stone (as Teleport)
SLAB_MEAN = (.70, .69, .66)           # z27_slabs palette mean
BOARD_MEAN = (.58, .45, .33)          # z27_boards palette mean
LIGHT_PALETTE = {'downlight': (1, .88, .70), 'lamp': (1, .84, .62), 'led_cool': (.70, .86, 1), 'cab_light': (1, .92, .80)}


class Mats:
    """Copied from build_teleport_station.py (v2) so the shared z27_ materials build identically."""

    def __init__(self):
        self.m = {}
        self.roles = {}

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
    """8 x 2 px emission palette for z27_light_WIN (identical to Teleport's)."""
    import numpy as np
    cols = list(LIGHT_PALETTE.values())
    a = np.ones((2, 8, 3))
    for i in range(8):
        a[:, i] = cols[i % len(cols)]
    return T.save('tex_light_palette', a, tex_dir, alpha=True)


def tactile_atlas(tex_dir):
    """Teleport's tp27_tactile atlas (line block bottom, dot block top), shared as is."""
    import numpy as np
    line = T.tactile('tmp_tactile_line', tex_dir, 'line')
    dot = T.tactile('tmp_tactile_dot', tex_dir, 'dot')
    px = []
    for img in (line, dot):
        arr = np.array(img.pixels[:], dtype=np.float32).reshape(img.size[1], img.size[0], 4)
        px.append(arr[..., :3])
        bpy.data.images.remove(img)
    return T.save('tex_tactile', np.concatenate(px, axis=0), tex_dir)


def sign_atlas(images, tex_dir, name, width=2048, pad=4):
    """Shelf-pack sign artwork into one texture; returns (image, {name: (u0, v0, u1, v1)})."""
    import numpy as np
    arts = {}
    for nm, img in images.items():
        w, h = img.size
        arr = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., :3]
        if w > width:
            nw, nh = width, max(1, round(h * width / w))
            arr = arr[np.linspace(0, h - 1, nh).astype(int)][:, np.linspace(0, w - 1, nw).astype(int)]
        arts[nm] = arr
    order = sorted(arts, key=lambda k: -arts[k].shape[0])
    places, x, y_top, shelf_h = {}, 0, 0, 0
    for nm in order:
        h, w = arts[nm].shape[:2]
        if x + w > width:
            x, y_top, shelf_h = 0, y_top + shelf_h + pad, 0
        places[nm] = (x, y_top)
        x += w + pad
        shelf_h = max(shelf_h, h)
    height = 1 << max(0, (y_top + shelf_h - 1).bit_length())
    atlas = np.ones((height, width, 3), dtype=np.float32) * .5
    rects = {}
    for nm, (x0, yt) in places.items():
        h, w = arts[nm].shape[:2]
        r0 = height - yt - h
        atlas[r0:r0 + h, x0:x0 + w] = arts[nm]
        rects[nm] = ((x0 + .5) / width, (r0 + .5) / height, (x0 + w - .5) / width, (r0 + h - .5) / height)
    for img in images.values():
        bpy.data.images.remove(img)
    return T.save(name, atlas, tex_dir), rects


def shared_materials(tex_dir, slabs=False, boards=False, tactile=False, asphalt=True, hedge=True, polycarb=False):
    """The z27_ family as built by the Teleport station (and the two new shared ones on request)."""
    M = Mats()
    stone = T.speckle('tex_stone', tex_dir, STONE_MEAN, dark=.3, light=.12, amount=.12, seed=31)
    M.new('z27_stone', tex=stone, rough=.62)
    if asphalt:
        M.new('z27_asphalt', tex=T.asphalt('tex_asphalt', tex_dir, s=512), rough=.92)
        M.role('asphalt', 'z27_asphalt', uv_scale=8.0)
        M.role('marking_inlay', 'z27_asphalt', (.92, .92, .90), (.25, .25, .255), uv_scale=8.0)
    if hedge:
        M.new('z27_hedge', tex=T.foliage('tex_hedge', tex_dir), rough=.85)
        M.role('hedge', 'z27_hedge', uv_scale=1.5)
        M.role('leaf', 'z27_hedge', (.85, 1, .8), uv_scale=1.5)
        M.role('lawn', 'z27_hedge', (1.15, 1.25, .95), (.16, .33, .12), uv_scale=3.0)
    M.new('z27_metal', metal=.8, rough=.34)
    M.new('z27_paint', rough=.55)
    M.new('z27_glass_GLASS', alpha=.24, rough=.04, spec=.8)
    if polycarb:
        M.new('z27_polycarb_GLASS', alpha=.62, rough=.35)
        M.role('polycarb', 'z27_polycarb_GLASS', (.90, .89, .84))
    lights = light_palette(tex_dir)
    M.new('z27_light_WIN', tex=lights, emit_tex=lights, emit_str=1.0, rough=.4, interp='Closest')
    if slabs:
        tex = T.bricks('tex_slabs', tex_dir, size_px=1024, tile_m=6.0, bw=1.2, bh=.6,
                       palette=[(.72, .71, .68), (.69, .68, .65), (.74, .72, .68), (.66, .65, .62)], weights=[3, 3, 2, 1],
                       joint=(.42, .41, .39), joint_m=.006, seed=41, bond=0.0, grime=.035)
        M.new('z27_slabs', tex=tex, rough=.78)
    if boards:
        tex = T.bricks('tex_boards', tex_dir, size_px=1024, tile_m=4.0, bw=2.0, bh=.15,
                       palette=[(.60, .47, .34), (.55, .42, .30), (.63, .50, .37), (.52, .40, .29)], weights=[3, 3, 2, 2],
                       joint=(.16, .12, .09), joint_m=.004, seed=43, bond=.37, grime=.05)
        M.new('z27_boards', tex=tex, rough=.82)
    if tactile:
        M.new('tp27_tactile', tex=tactile_atlas(tex_dir), rough=.6)
        M.role('tactile', 'tp27_tactile')
    # ---- roles (Teleport's role table for the shared materials, plus the new sites' roles)
    for role, rgb, s in (('granite', (.70, .69, .67), 2.0), ('granite_dark', (.20, .20, .21), 1.5), ('stone_rough', (.72, .64, .52), 1.2),
                         ('concrete', (.68, .67, .64), 3.0), ('concrete_dark', (.50, .50, .49), 3.0), ('nosing', (.78, .78, .76), 1.0),
                         ('tile_wall', (.80, .77, .71), 1.2), ('soil', (.33, .26, .19), 2.0),
                         ('concrete_light', (.80, .79, .76), 3.0), ('granite_warm', (.66, .60, .52), 1.6), ('granite_red', (.52, .40, .34), 1.6),
                         ('sand_dry', (.80, .72, .58), 2.5), ('sand_wet', (.55, .48, .38), 2.5), ('revetment', (.58, .57, .54), 2.0),
                         ('patina', (.31, .52, .45), .8), ('patina_dark', (.21, .37, .32), .8), ('patina_edge', (.40, .61, .53), .8),
                         ('gilt', (.85, .66, .30), .5)):
        M.role(role, 'z27_stone', rgb, STONE_MEAN, uv_scale=s)
    for role, rgb in (('alu_shell', (.80, .81, .82)), ('alu_seam', (.16, .17, .19)), ('alu_frame', (.72, .74, .76)), ('stainless', (.82, .82, .82)),
                      ('cable', (.86, .87, .88)), ('steel_blue', (.68, .76, .84)), ('paint_grey', (.40, .42, .44)), ('esc_step', (.55, .56, .58)),
                      ('alu_dark', (.30, .31, .33)), ('alu_champagne', (.74, .70, .62))):
        M.role(role, 'z27_metal', rgb)
    for role, rgb in (('soffit', (.86, .87, .87)), ('steel_white', (.93, .94, .94)), ('esc_panel', (.12, .18, .48)), ('fascia_navy', (.10, .15, .38)),
                      ('dark', (.06, .06, .07)), ('rubber', (.04, .04, .045)), ('recess', (.03, .03, .035)), ('bark', (.30, .23, .17)),
                      ('louver', (.42, .44, .46)), ('marking', (.92, .92, .90)), ('post_guard', (.95, .74, .10)), ('post_guard_dark', (.07, .07, .07)),
                      ('panel_white', (.84, .84, .82)), ('panel_warm', (.80, .78, .74)), ('panel_grey', (.64, .65, .66)), ('charcoal', (.14, .15, .16)),
                      ('red', (.78, .10, .12)), ('interior_warm', (.62, .56, .48)), ('interior_dark', (.20, .19, .18)), ('green_paint', (.20, .36, .26))):
        M.role(role, 'z27_paint', rgb)
    # bridge pass (2026-12-12): bridge / viaduct roles on the existing shared materials (vertex tints only, no new
    # material or texture). Colours from daytime Commons photos (refs: asset/models/odaiba2027/BRIDGES.md):
    # Yurikamome girders and guide walls pale blue-grey paint, light concrete piers, grey-beige running surface;
    # Daiba-side pedestrian decks with dark charcoal steel railings and grey concrete edges / soffits / piers.
    # yk_deck: the masterplan guideway is one single-sided sheet, so the street sees its back face as the soffit; a
    # neutral light concrete (not the photo's darker grey-beige running surface) reads right from above and below
    for role, rgb, s in (('yk_pier', (.72, .73, .73), 3.0), ('yk_deck', (.66, .67, .66), 3.0),
                         ('pd_edge', (.67, .67, .66), 3.0), ('pd_soffit', (.70, .70, .68), 3.0), ('pd_pier', (.68, .68, .67), 3.0),
                         ('b1_girder', (.74, .70, .63), 3.0), ('b1_soffit', (.70, .67, .61), 3.0)):
        M.role(role, 'z27_stone', rgb, STONE_MEAN, uv_scale=s)
    # all on matte paint: the masterplan viaduct's side walls on z27_metal (metal .8, rough .34) mirrored the sky as a
    # blue band in round 2; painted steel and concrete read dull in the photos
    for role, rgb in (('yk_girder', (.74, .79, .83)), ('pd_rail', (.22, .23, .25)), ('b1_rail', (.86, .85, .80))):
        M.role(role, 'z27_paint', rgb)
    M.role('glass', 'z27_glass_GLASS', (.78, .86, .90))
    M.role('glass_tint', 'z27_glass_GLASS', (.42, .54, .64))
    M.role('glass_dark', 'z27_glass_GLASS', (.22, .28, .34))
    for i, role in enumerate(LIGHT_PALETTE):
        M.role(role, 'z27_light_WIN', LIGHT_PALETTE[role], remap=('cell', ((i + .5) / 8, .5)))
    if slabs:
        M.role('slabs', 'z27_slabs', uv_scale=6.0)
        M.role('slabs_warm', 'z27_slabs', (.74, .70, .63), SLAB_MEAN, uv_scale=6.0)
        M.role('slabs_dark', 'z27_slabs', (.52, .51, .49), SLAB_MEAN, uv_scale=6.0)
    if boards:
        M.role('boards', 'z27_boards', uv_scale=4.0)
        M.role('boards_grey', 'z27_boards', (.56, .53, .48), BOARD_MEAN, uv_scale=4.0)
        M.role('wood_soffit', 'z27_boards', (.68, .52, .36), BOARD_MEAN, uv_scale=3.0)
    return M


def add_signs(M, tex_dir, name, canvases, font):
    """Render SignCanvas artwork into one <site>_signs_WIN atlas material; each canvas becomes a role (rect remap)."""
    imgs = {nm: c.render(tex_dir, font) for nm, c in canvases.items()}
    atlas, rects = sign_atlas(imgs, tex_dir, f'tex_{name}')
    M.new(name, tex=atlas, emit_tex=atlas, emit_str=.5, rough=.35)
    for nm, r in rects.items():
        M.role(nm, name, remap=('rect', r))
    return atlas


# ============================================================ builder

class B:
    def __init__(self, mats):
        self.mats = mats
        self.parts = {}     # (group, role) -> Acc
        self.empties = []   # (name, (x, y, z) world, yaw, scale, extras)

    def a(self, group, role):
        if role not in self.mats.roles:
            raise KeyError(f'no material role {role!r}')
        key = (group, role)
        if key not in self.parts:
            self.parts[key] = Acc(uv_scale=self.mats.roles[role][2], smooth=True, smooth_deg=35)
        return self.parts[key]

    def empty(self, name, x, y, z=0.0, yaw=0.0, scale=1.0, **extras):
        self.empties.append((name, (x, y, z), yaw, scale, extras))

    def finish(self, coll, root, prefix):
        """One mesh per material for the zone; groups named 'LOT27_<lot>' become one object per lot (all materials)."""
        by_mat, by_lot = {}, {}
        for (group, role), acc in self.parts.items():
            if not acc.f:
                continue
            if group.startswith('LOT27_'):
                by_lot.setdefault(group.split('/')[0], []).append((group, role, acc))
            else:
                by_mat.setdefault(self.mats.roles[role][0], []).append((group, role, acc))
        stats = {}
        for mname, parts in sorted(by_mat.items()):
            short = mname.split('_', 1)[1]
            ob = merged_mesh(f'{prefix}_{short}', parts, self.mats, coll, root)
            stats[ob.name] = sum(acc.count_tris() for _, _, acc in parts)
        for lot, parts in sorted(by_lot.items()):
            ob = merged_mesh(lot, parts, self.mats, coll, root)
            ob['lot'] = lot[len('LOT27_'):]
            stats[ob.name] = sum(acc.count_tris() for _, _, acc in parts)
        for name, (x, y, z), yaw, scale, extras in self.empties:
            e = bpy.data.objects.new(name, None)
            e.empty_display_type = 'PLAIN_AXES'
            e.empty_display_size = 1.5
            e.location = (x, y, z)
            e.rotation_euler = (0, 0, yaw)
            e.scale = (scale, scale, scale)
            for k, val in extras.items():
                e[k] = val
            coll.objects.link(e)
            e.parent = root
        return stats


def merged_mesh(name, parts, mats, coll, parent):
    """bmesh merge of (group, role, Acc) parts; one material slot per distinct material (sorted)."""
    import bmesh
    names = sorted({mats.roles[role][0] for _, role, _ in parts})
    slot = {n: i for i, n in enumerate(names)}
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    col = bm.loops.layers.float_color.new('Col')
    for _group, role, acc in parts:
        mname, rgba, _s, remap = mats.roles[role]
        verts = [bm.verts.new(p) for p in acc.v]
        for f, fuv in zip(acc.f, acc.uv):
            try:
                face = bm.faces.new([verts[i] for i in f])
            except ValueError:
                continue
            face.material_index = slot[mname]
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
    for n in names:
        me.materials.append(mats.m[n])
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    if parent is not None:
        ob.parent = parent
    return ob


# ============================================================ preview helpers (not exported)

def proxy_tree(acc_trunk, acc_leaf, h=6.0, crown=2.4, n=7):
    """Low-poly preview tree at the origin: trunk + two stacked faceted crowns (Empty scale applies on top)."""
    G.cyl(acc_trunk, (0, 0), .14, 0, h * .45, n=6, r1=.1)
    for z0, z1, r in ((h * .30, h * .78, crown), (h * .62, h, crown * .62)):
        G.cyl(acc_leaf, (0, 0), r * .55, z0, z0 + (z1 - z0) * .25, n=n, r1=r, caps=(True, False))
        G.cyl(acc_leaf, (0, 0), r, z0 + (z1 - z0) * .25, z1, n=n, r1=r * .25, caps=(False, True))


def proxy_lamp(acc_pole, acc_light, h=5.0, arm=0.0):
    G.cyl(acc_pole, (0, 0), .09, 0, h, n=8, r1=.06)
    if arm:
        G.tube(acc_pole, [(0, 0, h - .2), (arm, 0, h)], .05, n=6)
        G.box(acc_light, (arm, 0, h - .05), (.3, 0, 0), (0, .12, 0), (0, 0, .06))
    else:
        G.cyl(acc_light, (0, 0), .22, h, h + .4, n=10)


def make_proxies(mats, coll, kinds, tag):
    """kinds: {key: ('tree', h, crown) | ('lamp', h, arm)} -> {key: collection} built at the origin (excluded
    from the view layer; Empties instance them in the saved .blend and the previews only)."""
    out = {}
    for key, spec in kinds.items():
        pb = B(mats)
        if spec[0] == 'tree':
            proxy_tree(pb.a('p', 'bark'), pb.a('p', 'leaf'), spec[1], spec[2])
        else:
            proxy_lamp(pb.a('p', 'paint_grey'), pb.a('p', 'lamp'), spec[1], spec[2])
        c = bpy.data.collections.new(f'{tag}_PROXY_{key}')
        coll.children.link(c)
        pb.finish(c, None, f'{tag}_PROXY_{key}')
        out[key] = c
    return out


def world(scn, tag):
    w = bpy.data.worlds.new(f'{tag}_WORLD')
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


def cam(coll, name, loc, target, lens=28.0, ortho=None, sensor=36.0):
    import mathutils
    d = bpy.data.cameras.new(name)
    d.lens = lens
    d.sensor_width = sensor
    d.clip_start, d.clip_end = .3, 6000.0
    if ortho:
        d.type = 'ORTHO'
        d.ortho_scale = ortho
    o = bpy.data.objects.new(name, d)
    coll.objects.link(o)
    o.location = loc
    o.rotation_euler = (mathutils.Vector(target) - mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o


def preview_rig(coll, tag, lights=()):
    """Sun, evening light collection (point/area lights given as (kind, loc, energy, size, rgb)), the spec hero
    camera with Track To, and three fly-in frames toward HAL223."""
    import mathutils
    scn = bpy.context.scene
    sun_d = bpy.data.lights.new('Z27_SUN', 'SUN')
    sun_d.energy = 4.2
    sun_d.angle = math.radians(.6)
    sun = bpy.data.objects.new('Z27_SUN', sun_d)
    coll.objects.link(sun)
    sun.rotation_euler = (math.radians(50), 0, math.radians(215))
    ev = bpy.data.collections.new('Z27_EVENING_LIGHTS')
    coll.children.link(ev)
    for i, (kind, loc, energy, size, rgb) in enumerate(lights):
        d = bpy.data.lights.new(f'{tag}_ev_{i}', kind)
        d.energy = energy
        d.color = rgb
        if kind == 'AREA':
            d.size = size
        else:
            d.shadow_soft_size = size
        d.use_shadow = kind == 'AREA'
        o = bpy.data.objects.new(d.name, d)
        o.location = loc
        if kind == 'SPOT':
            o.rotation_euler = (0, 0, 0)
        ev.objects.link(o)
    ev.hide_render = True
    hc = HERO_CAM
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
    hal = mathutils.Vector(HAL223)
    start, end = mathutils.Vector(hc['loc']), hal + mathutils.Vector((-30.0, 0, 0))
    for k, f in enumerate((.35, .7, .92)):
        d = bpy.data.cameras.new(f'CAM_FLYIN_{k + 1}')
        d.sensor_fit = 'VERTICAL'
        d.sensor_height = hc['sensor']
        d.lens = hc['lens']
        d.clip_start, d.clip_end = 1.0, 6000.0
        c = bpy.data.objects.new(d.name, d)
        coll.objects.link(c)
        c.location = start.lerp(end, f)
        c.rotation_euler = (hal - c.location).to_track_quat('-Z', 'Y').to_euler()
    scn.camera = o


def finish_scene(site, prev, root, b, mats, tag, proxies_spec, out_blend, out_glb, preview_lights, cameras):
    """Merge, preview rig, proxies, save .blend (Empties instance proxies) and export the GLB (instancing off)."""
    scn = bpy.context.scene
    stats = b.finish(site, root, root.name)
    world(scn, tag)
    preview_rig(prev, tag, preview_lights)
    for args in cameras:
        cam(prev, *args[:3], **(args[3] if len(args) > 3 else {}))
    proxies = make_proxies(mats, prev, proxies_spec, tag)
    for lc in bpy.context.view_layer.layer_collection.children[prev.name].children:
        if '_PROXY_' in lc.name:
            lc.exclude = True
    instanced = []
    for ob in site.objects:
        key = ob.get('proxy')
        if ob.type == 'EMPTY' and key in proxies:
            ob.instance_type = 'COLLECTION'
            ob.instance_collection = proxies[key]
            instanced.append(ob)
    r = scn.render
    r.engine = 'BLENDER_EEVEE'
    r.resolution_x, r.resolution_y = 3840, 2160
    scn.view_settings.view_transform = 'AgX'
    print(f'{tag} tris', sum(stats.values()), 'meshes', len(stats), 'empties', len(b.empties), 'materials', len(mats.m))
    for k, v in sorted(stats.items(), key=lambda kv: -kv[1]):
        print('  ', k, v)
    print(f'{tag} largest parts:', ', '.join(f'{g}/{ro} {a.count_tris()}' for (g, ro), a in
                                           sorted(b.parts.items(), key=lambda kv: -kv[1].count_tris())[:18]))
    bpy.ops.wm.save_as_mainfile(filepath=out_blend, compress=True)
    for ob in instanced:
        ob.instance_type = 'NONE'
    lc = bpy.context.view_layer.layer_collection.children[site.name]
    bpy.context.view_layer.active_layer_collection = lc
    bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', use_active_collection=True, export_apply=True, export_yup=True,
                              export_lights=False, export_cameras=False, export_animations=False, export_extras=True,
                              export_image_format='AUTO', export_draco_mesh_compression_enable=False,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    for ob in instanced:
        ob.instance_type = 'COLLECTION'
    print(f'{tag} wrote', out_blend, out_glb, os.path.getsize(out_glb))
    return stats


def new_scene(tag, root_name, extras):
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob)
    scn = bpy.context.scene
    scn.name = tag
    scn.unit_settings.system = 'METRIC'
    site = bpy.data.collections.new(f'{tag}_SITE')
    scn.collection.children.link(site)
    prev = bpy.data.collections.new(f'{tag}_PREVIEW')
    scn.collection.children.link(prev)
    root = bpy.data.objects.new(root_name, None)
    site.objects.link(root)
    root['load'] = 'identity: world position is in the vertices (glTF +Y up; three.js (x, y, z) = Blender (X, Z, -Y))'
    root['year'] = 2027
    for k, v in extras.items():
        root[k] = v
    return scn, site, prev, root


# ============================================================ small geometry helpers shared by the sites

def ring_pts(c, rx, ry, n, a0=0.0, a1=2 * math.pi, rot=0.0, closed=True):
    """Ellipse points (Blender x, y) centred at c, semi-axes rx, ry turned rot radians."""
    cr, sr = math.cos(rot), math.sin(rot)
    m = n if closed else n + 1
    out = []
    for k in range(m):
        t = a0 + (a1 - a0) * k / n
        x, y = rx * math.cos(t), ry * math.sin(t)
        out.append((c[0] + x * cr - y * sr, c[1] + x * sr + y * cr))
    return out


def railing(acc_post, acc_rail, acc_glass, pts, z, h=1.1, spacing=2.0, glass=True, n=6):
    """Handrail along a 3D-flat polyline (Blender x, y) at base height z: posts, top rail, optional glass infill."""
    tot = 0.0
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        k = max(1, int(round(L / spacing)))
        for j in range(k + (1 if i == len(pts) - 2 else 0)):
            f = j / k
            p = (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)
            G.box(acc_post, (p[0], p[1], z + h / 2), (.03, 0, 0), (0, .03, 0), (0, 0, h / 2))
        if glass and acc_glass is not None:
            acc_glass.quad((a[0], a[1], z + .1), (b[0], b[1], z + .1), (b[0], b[1], z + h - .08), (a[0], a[1], z + h - .08))
            acc_glass.quad((b[0], b[1], z + .1), (a[0], a[1], z + .1), (a[0], a[1], z + h - .08), (b[0], b[1], z + h - .08))
        tot += L
    G.tube(acc_rail, [(p[0], p[1], z + h) for p in pts], .025, n=n, caps=True)


def stair_handrail(acc, p0, p1, h=.9, r=.03, spacing=1.5, post_r=.02, n=6, drop=.22, rise=0.0):
    """Round 16: handrail over a stair p0 -> p1 (3D Blender points: the flight's plan ends a / b of stair() at its
    bottom / top level), the rail h above the nosing line (stair(): the nosings run one riser above the line a,z0 ->
    b,z1, so pass rise), standing on posts every ~spacing (both ends included). Between two noses the tread lies up to
    one riser under the nosing line, so each post runs drop below the line into the tread / stringer. R1-R15 drew
    stair rails as a bare tube 0.9 m over the line with nothing under it (support_r16.py: 浮空)."""
    p0, p1 = (p0[0], p0[1], p0[2] + rise), (p1[0], p1[1], p1[2] + rise)
    G.tube(acc, [(p0[0], p0[1], p0[2] + h), (p1[0], p1[1], p1[2] + h)], r, n=n, caps=True)
    L = math.dist(p0[:2], p1[:2])
    k = max(1, int(round(L / spacing)))
    for j in range(k + 1):
        f = j / k
        q = [p0[i] + (p1[i] - p0[i]) * f for i in range(3)]
        G.tube(acc, [(q[0], q[1], q[2] - (drop if 0 < j else .01)), (q[0], q[1], q[2] + h)], post_r, n=n, caps=True)


def stair(acc_tread, acc_side, a, b, w, z0, z1, n, nosing_acc=None, landing=None):
    """Straight flight from plan point a (bottom, z0) to b (top, z1), width w, n risers; closed side stringers."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy)
    ux, uy = dx / L, dy / L
    nx, ny = -uy * w / 2, ux * w / 2
    rise = (z1 - z0) / n
    run = L / n
    for k in range(n):
        s0, s1 = k * run, (k + 1) * run
        zt = z0 + (k + 1) * rise
        p0 = (a[0] + ux * s0, a[1] + uy * s0)
        p1 = (a[0] + ux * s1, a[1] + uy * s1)
        # riser (faces down the flight) and tread (faces up). Round 12: both were wound the other way (measured on the
        # Fuji grand stair: tread normals nz -1), so single-sided renderers culled every step seen from above.
        acc_tread.quad((p0[0] + nx, p0[1] + ny, zt - rise), (p0[0] - nx, p0[1] - ny, zt - rise), (p0[0] - nx, p0[1] - ny, zt), (p0[0] + nx, p0[1] + ny, zt))
        acc_tread.quad((p0[0] + nx, p0[1] + ny, zt), (p0[0] - nx, p0[1] - ny, zt), (p1[0] - nx, p1[1] - ny, zt), (p1[0] + nx, p1[1] + ny, zt))
        if nosing_acc is not None:
            nosing_acc.quad((p0[0] + nx, p0[1] + ny, zt + .004), (p0[0] - nx, p0[1] - ny, zt + .004),
                            (p0[0] - nx + ux * .05, p0[1] - ny + uy * .05, zt + .004), (p0[0] + nx + ux * .05, p0[1] + ny + uy * .05, zt + .004))
    # side stringers (sawtooth closed by a soffit line 0.25 m below the nosings)
    for sgn in (-1, 1):
        ox, oy = sgn * nx, sgn * ny
        pts_top = []
        for k in range(n):
            s0, s1 = k * run, (k + 1) * run
            zt = z0 + (k + 1) * rise
            pts_top += [(a[0] + ux * s0 + ox, a[1] + uy * s0 + oy, zt), (a[0] + ux * s1 + ox, a[1] + uy * s1 + oy, zt)]
        bot0 = (a[0] + ox, a[1] + oy, z0 - .3)
        bot1 = (b[0] + ox, b[1] + oy, z1 - .3)
        for i in range(len(pts_top) - 1):
            p, q = pts_top[i], pts_top[i + 1]
            fp = ((p[0] - a[0] - ox) * ux + (p[1] - a[1] - oy) * uy) / L
            fq = ((q[0] - a[0] - ox) * ux + (q[1] - a[1] - oy) * uy) / L
            bp = tuple(bot0[j] + (bot1[j] - bot0[j]) * fp for j in range(3))
            bq = tuple(bot0[j] + (bot1[j] - bot0[j]) * fq for j in range(3))
            f = [bp, bq, q, p]
            acc_side.face(f if sgn > 0 else f[::-1])
    # soffit
    acc_side.quad((b[0] - nx, b[1] - ny, z1 - .3), (b[0] + nx, b[1] + ny, z1 - .3), (a[0] + nx, a[1] + ny, z0 - .3), (a[0] - nx, a[1] - ny, z0 - .3))

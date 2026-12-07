"""Materials for the whole-city scene: the shared z27_ family (z27_kit.shared_materials, identical to the four sites)
plus the window materials for the masterplan buildings and Fuji TV, the roof membrane, and the masterplan colour ->
material mapping.

z27_glazing_WIN: curtain wall; z27_block_WIN: punched windows in a pale wall (the context blocks). Both carry an
emission map, so the program's night cycle lights the windows. One texture repeat = 8 bays x 6 floors; each building
maps it with its own bay width, floor pitch and ground-floor level (GRID, round 4), so the texture's floor lines and
bays fall on the building's own. Round 4 drops the random lit / unlit cells (they read as a dark-light checkerboard in
daylight): every bay of a floor is the same, the floors differ only by a fixed, gentle level sequence at night.
Small glass panes (single windows already modelled in the masterplan) sample one vision-glass point of the texture
(pane_uv) instead of whatever mullion / spandrel happened to land on them.
z27_roof: roof membrane with welded seams and drain lines, shared by every flat roof (round 4).
Colours come from the vertex colour (COLOR_0).
"""
import math

import bpy
import numpy as np

import z27_kit as K
import tp_textures as T
from city_lib import lin, FACADE_M

CW = CH = 128                    # px per bay / floor cell
NB, NF = 8, 6                    # bays x floors per repeat
W, H = CW * NB, CH * NF
FLOOR_LEVEL = (.95, .80, .90, .70, .86, .76)    # night emission per floor row (fixed, no randomness)
# round 5: at night a whole floor lit evenly read as a glowing band. Each bay of the 8 x 6 repeat now has its own fixed
# occupancy level (most rooms on, some dimmed, a few nearly dark), in the EMISSION map only: the daylight colour map
# stays identical bay to bay, so the day facade keeps the regular R4 rhythm and no checkerboard comes back.
BAY_LEVEL = (1.0, .92, .62, 1.0, .18, .85, 1.0, .40, .95, .70, 1.0, .88, .30, 1.0, .78, .55)


def bay_level(row, bay):
    return BAY_LEVEL[(row * 5 + bay * 3 + (row * bay) % 4) % len(BAY_LEVEL)]

# per building: bay width (m), floor pitch (m), level of the first floor line (m)  -- from the masterplan geometry
# (window rows / slab edges measured in the round-4 inventory) and the reference photos' rhythm
GRID = {'decks': (3.0, 4.2, .2), 'aquacity': (3.0, 4.5, 0.0), 'hilton': (3.6, 3.15, 10.4), 'nikko': (3.4, 3.6, 2.9),
        'divercity': (3.0, 4.5, 0.0), 'divercity_office': (3.2, 3.9, 5.0), 'telecom': (3.2, 4.2, 4.1), 'blocks': (3.0, 3.6, 0.0)}
GRID_DEFAULT = (3.0, 4.0, 0.0)
PANE_MAX_A = 16.0                # m2: a vertical glazing face smaller than this is one modelled window pane


def grid_of(group):
    bay, fl, z0 = GRID.get(group, GRID_DEFAULT)
    return bay * NB, fl * NF, z0


def pane_uv(z, group, x=0.0, y=0.0):
    """One point in the middle of a vision-glass cell, on the floor row of height z (so a pane gets that floor's
    flat glass colour). Round 5: the bay column comes from the pane's plan position (a fixed hash), so panes of one
    floor take different night levels (BAY_LEVEL) while their day colour stays the same."""
    _, fl, z0 = GRID.get(group, GRID_DEFAULT)
    row = int((z - z0) // fl) % NF
    bay = (int(math.floor(x / 2.7)) * 7 + int(math.floor(y / 2.7)) * 3) % NB
    return ((bay + .5) / NB, (row + .62) / NF)


def facade_images(tex_dir):
    yy, xx = np.mgrid[0:H, 0:W]
    cx, cy = xx % CW, yy % CH
    row = yy // CH
    bays = np.array([[bay_level(r, c) for c in range(NB)] for r in range(NF)])
    level = np.array(FLOOR_LEVEL)[row] * bays[row, xx // CW]
    warm = np.array([1.0, .86, .64])
    # --- curtain wall: spandrel panel at the slab edge, vision glass with the sky reflection falling off downwards,
    # a slim mullion per bay and a transom on the floor line
    t = (cy - 30) / (CH - 30)
    base = np.zeros((H, W, 3))
    top, bot = np.array([.47, .56, .64]), np.array([.25, .31, .37])
    base[:] = (bot + (top - bot) * np.clip(t, 0, 1)[..., None])
    vision = cy >= 30
    span = (cy >= 4) & (cy < 30)
    base[span] = [.36, .40, .44]
    base[(cy >= 26) & (cy < 30)] = [.60, .64, .67]                      # sill transom
    base[cy < 4] = [.70, .73, .76]                                       # floor-line transom
    mull = (cx < 3) | (cx >= CW - 3)
    base[mull] = [.70, .73, .76]
    base[(cx == 3) | (cx == CW - 4)] *= .82                              # mullion shadow line
    emit = np.zeros((H, W, 3))
    on = vision & ~mull
    emit[on] = (warm * level[..., None])[on]
    glz = T.save('tex_glazing', base, tex_dir)
    glz_e = T.save('tex_glazing_emit', emit, tex_dir)
    # --- punched windows in a pale wall: frame, reveal shadow (head and one jamb) for depth, projecting sill
    base = np.zeros((H, W, 3))
    base[:] = [.80, .79, .76]
    base[cy < 2] = [.70, .69, .66]                                       # floor-line panel joint
    x0, x1, y0, y1 = 22, CW - 22, 36, CH - 14
    win = (cx >= x0) & (cx < x1) & (cy >= y0) & (cy < y1)
    tw = (cy - y0) / (y1 - y0)
    glass = bot + (top - bot) * np.clip(tw, 0, 1)[..., None]
    base[win] = glass[win]
    frame = win & ((cx < x0 + 4) | (cx >= x1 - 4) | (cy < y0 + 4) | (cy >= y1 - 4))
    base[frame] = [.86, .86, .85]
    head = win & (cy >= y1 - 12) & (cy < y1 - 4) & (cx >= x0 + 4) & (cx < x1 - 4)
    base[head] *= .62
    jamb = win & (cx >= x0 + 4) & (cx < x0 + 9) & (cy >= y0 + 4) & (cy < y1 - 4)
    base[jamb] *= .72
    sill = (cx >= x0 - 4) & (cx < x1 + 4) & (cy >= y0 - 6) & (cy < y0)
    base[sill] = [.92, .92, .90]
    base[(cx >= x0 - 4) & (cx < x1 + 4) & (cy >= y0 - 9) & (cy < y0 - 6)] *= .78   # sill shadow
    emit = np.zeros((H, W, 3))
    lit = win & ~frame
    emit[lit] = (warm * level[..., None])[lit]
    blk = T.save('tex_block', base, tex_dir)
    blk_e = T.save('tex_block_emit', emit, tex_dir)
    means = {}
    for nm, img in (('glazing', glz), ('block', blk)):
        a = np.array(img.pixels[:], dtype=np.float32).reshape(img.size[1], img.size[0], 4)[..., :3]
        means[nm] = tuple(float(v) for v in a.reshape(-1, 3).mean(0))   # byte image: sRGB values, as z27_kit's *_MEAN
    return (glz, glz_e), (blk, blk_e), means


ROOF_MEAN = (.68, .68, .67)

# ------------------------------------------------------------------------------------------- round 6: Fuji TV
# fj27_facade_WIN: a 4 x 2 atlas of facade cells, one cell = one frame bay x one Fuji floor (the tower faces are built
# cell by cell with explicit UVs, so every window sits between the modelled mullions). Photos (JPX p.15 / p.19, R6 notes):
# white aluminium wall, recessed dark-blue windows with a transom, a continuous glass strip on the narrow faces.
FJ_CELL = 256
FJ_SLOTS = {'punch1': 0, 'punch1_dim': 1, 'punch2': 2, 'punch2_dim': 3, 'strip': 4, 'curtain': 5, 'panel': 6, 'curtain_dim': 7}
FJ_WALL = (.76, .775, .79)        # infill wall a step below the white frame (layers read by value, R6)


def fuji_facade_image(tex_dir):
    n = FJ_CELL
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    fx, fy = xx / n, yy / n                          # 0..1 across the cell, fy = 0 at the floor line (row 0 bottom)
    top, bot = np.array([.24, .33, .46]), np.array([.06, .10, .18])
    warm = np.array([1.0, .86, .64])

    def glass_grad(y0, y1):
        t = np.clip((fy - y0) / max(y1 - y0, 1e-6), 0, 1)[..., None]
        return bot + (top - bot) * t ** 1.4

    def wall():
        a = np.ones((n, n, 3)) * np.array(FJ_WALL)
        a[fy < .012] = [.74, .75, .76]               # floor-line panel joint
        a[(fx < .008) | (fx > .992)] *= .93          # bay joint
        return a

    def window(a, e, x0, x1, y0, y1, level, transom=.74):
        win = (fx >= x0) & (fx < x1) & (fy >= y0) & (fy < y1)
        g = glass_grad(y0, y1)
        a[win] = g[win]
        fr = win & ((fx < x0 + .018) | (fx >= x1 - .018) | (fy < y0 + .018) | (fy >= y1 - .018))
        a[fr] = [.46, .48, .50]                      # dark anodised frame
        tr = win & (np.abs(fy - (y0 + (y1 - y0) * transom)) < .008)
        a[tr] = [.46, .48, .50]
        # reveal: the window sits ~0.35 m behind the wall face; head and left jamb in shadow (sun high, from the left)
        head = win & ~fr & (fy >= y1 - .07)
        a[head] *= .55
        jamb = win & ~fr & (fx < x0 + .05)
        a[jamb] *= .68
        sill = (fx >= x0 - .01) & (fx < x1 + .01) & (fy >= y0 - .03) & (fy < y0)
        a[sill] = [.93, .93, .93]
        lit = win & ~fr & ~tr
        e[lit] = (warm * level)
        return a, e

    cells = {}
    for name, level in (('punch1', .95), ('punch1_dim', .30), ('punch2', .9), ('punch2_dim', .22)):
        a, e = wall(), np.zeros((n, n, 3))
        if name.startswith('punch1'):
            a, e = window(a, e, .16, .84, .30, .88, level)
        else:
            a, e = window(a, e, .08, .47, .30, .88, level)
            a, e = window(a, e, .53, .92, .30, .88, level * .85)
        cells[name] = (a, e)
    # strip: the continuous vertical glazing of the narrow faces (spandrel glass at the slab, slim side mullions)
    a, e = np.zeros((n, n, 3)), np.zeros((n, n, 3))
    a[:] = glass_grad(.18, 1.0)
    a[fy < .18] = [.16, .20, .26]
    a[(fy >= .17) & (fy < .19)] = [.50, .52, .54]
    a[(fx < .03) | (fx >= .97)] = [.62, .64, .66]
    e[(fy >= .19) & (fx >= .03) & (fx < .97)] = warm * .85
    cells['strip'] = (a, e)
    # curtain: glass behind the lattice (void faces, sky corridors): two lights, a transom, a spandrel band
    for name, level in (('curtain', .8), ('curtain_dim', .25)):
        a, e = np.zeros((n, n, 3)), np.zeros((n, n, 3))
        a[:] = glass_grad(.16, 1.0) * 1.08
        a[fy < .16] = [.22, .25, .30]
        a[(np.abs(fx - .5) < .008) | (fx < .012) | (fx >= .988)] = [.58, .60, .62]
        a[np.abs(fy - .16) < .01] = [.58, .60, .62]
        a[np.abs(fy - .78) < .006] = [.58, .60, .62]
        e[(fy >= .17) & (np.abs(fx - .5) >= .008) & (fx >= .012) & (fx < .988)] = warm * level
        cells[name] = (a, e)
    # panel: solid white bay (cores, stair shafts), 2 x 2 panel joints
    a = wall()
    a[np.abs(fy - .5) < .006] *= .9
    a[np.abs(fx - .5) < .006] *= .9
    cells['panel'] = (a, np.zeros((n, n, 3)))
    base, emit = np.zeros((2 * n, 4 * n, 3)), np.zeros((2 * n, 4 * n, 3))
    for name, k in FJ_SLOTS.items():
        c, r = k % 4, k // 4
        base[r * n:(r + 1) * n, c * n:(c + 1) * n], emit[r * n:(r + 1) * n, c * n:(c + 1) * n] = cells[name]
    return T.save('tex_fj27_facade', base, tex_dir), T.save('tex_fj27_facade_emit', emit, tex_dir)


def fj_cell_uv(slot, u0=0.0, u1=1.0, v0=0.0, v1=1.0):
    """UVs (bl, br, tr, tl) of the part u0..u1 x v0..v1 of an atlas cell."""
    k = FJ_SLOTS[slot]
    c, r = k % 4, k // 4
    e = .75 / (4 * FJ_CELL)
    cu = lambda t: (c + e * 4 + t * (1 - 8 * e)) / 4
    cv = lambda t: (r + e * 4 + t * (1 - 8 * e)) / 2
    return [(cu(u0), cv(v0)), (cu(u1), cv(v0)), (cu(u1), cv(v1)), (cu(u0), cv(v1))]


# fj27_titan: the sphere's titanium skin in latitude / longitude UV (u = longitude / 360, v = (latitude + 90) / 180).
# Kikukawa (R6 notes): 3,200 fan-shaped 0.8 mm titanium panels, "dull" mill finish, each set at a slight angle so the
# skin is a polyhedron; joints run through to the poles. 96 x 48 panels (3.75 deg, the geometry's grid), so a panel
# reads at the real sphere's angular size; per panel: tone, a facet gradient, an edge glint, and its own roughness.
TI_COLS, TI_ROWS = 96, 48


def titan_images(tex_dir):
    W_, H_ = 2048, 1024
    rng = np.random.default_rng(61)
    yy, xx = np.mgrid[0:H_, 0:W_].astype(float)
    pu, pv = xx * TI_COLS / W_, yy * TI_ROWS / H_
    ci, ri = np.floor(pu).astype(int), np.floor(pv).astype(int)
    fu, fv = pu - ci, pv - ri
    tone = rng.normal(0, .018, (TI_ROWS, TI_COLS))
    tilt_u = rng.normal(0, .02, (TI_ROWS, TI_COLS))
    tilt_v = rng.uniform(.005, .03, (TI_ROWS, TI_COLS))
    # round 12, neutral-daylight check against Commons '2018 FCG Headquarters Building 1' (linear pixels, same sun):
    # ball flank (.53 .49 .43) vs the white tower facade (.55 .58 .63), i.e. a tint of about (1, .88, .70) against
    # white: warm champagne, not the cold grey (.70 .705 .71) of R6-R11. The photo also shows the sky mirrored in the
    # upper half and the ground in the lower half with a soft blur, so the finish is smoother than R6's .38-.46.
    rough = rng.uniform(.24, .32, (TI_ROWS, TI_COLS))
    base = np.array([.745, .70, .63])[None, None, :] * np.ones((H_, W_, 3))
    t = tone[ri, ci] + tilt_u[ri, ci] * (fu - .5) + tilt_v[ri, ci] * (fv - .5)
    base += t[..., None]
    lat = (yy / H_ - .5) * 180.0
    cl = np.maximum(np.cos(np.radians(lat)), .02)
    # towards the poles the meridian joints merge (Kikukawa: the accordion pole panels keep the joints running
    # through without a dark knot): every 2nd joint above 66 deg, every 4th above 78, every 8th above 84
    step = np.where(np.abs(lat) > 84, 8, np.where(np.abs(lat) > 78, 4, np.where(np.abs(lat) > 66, 2, 1)))
    pu2 = pu / step
    fu2 = pu2 - np.floor(pu2)
    ju = .022 / (cl * step)                                     # joint ~constant metres as the panels narrow
    jv = .034
    joint = (fu2 < ju) | (fu2 > 1 - ju) | (fv < jv) | (fv > 1 - jv)
    glint = ~joint & (fv > 1 - jv - .045)                      # upper edge of each panel catches the sky
    base[glint] += .06
    base[joint] = [.56, .525, .47]                              # round 12: joints read faint in the photo
    rm = np.zeros((H_, W_, 3))
    rm[..., 1] = rough[ri, ci]
    rm[..., 2] = 1.0
    rm[joint, 1] = .6
    rm[joint, 2] = .5
    return T.save('tex_fj27_titan', base, tex_dir), T.save('tex_fj27_titan_rm', rm, tex_dir)


def titan_material(M, tex, rm):
    m = M.new('fj27_titan', tex=tex, metal=1.0, rough=.3, spec=.5)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    rn = nt.nodes.new('ShaderNodeTexImage')
    rn.image = rm
    rm.colorspace_settings.name = 'Non-Color'
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(rn.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Green'], b.inputs['Roughness'])
    nt.links.new(sep.outputs['Blue'], b.inputs['Metallic'])
    return m


def roof_image(tex_dir):
    """Roof membrane, 8 m repeat: 2 m sheets with welded seams (lap lines), a few darker patches, a drain gutter line."""
    return T.bricks('tex_roof', tex_dir, size_px=1024, tile_m=8.0, bw=8.0, bh=2.0,
                    palette=[(.69, .69, .68), (.67, .67, .66), (.70, .70, .69), (.65, .65, .64)], weights=[3, 3, 2, 1],
                    joint=(.50, .50, .50), joint_m=.025, seed=47, bond=.5, grime=.05)


def city_materials(tex_dir):
    M = K.shared_materials(tex_dir, slabs=True, boards=True, tactile=True, polycarb=True)
    (glz, glz_e), (blk, blk_e), means = facade_images(tex_dir)
    M.new('z27_glazing_WIN', tex=glz, emit_tex=glz_e, emit_str=1.0, rough=.2, metal=.2, spec=.6)
    M.new('z27_block_WIN', tex=blk, emit_tex=blk_e, emit_str=1.0, rough=.75)
    M.new('z27_roof', tex=roof_image(tex_dir), rough=.85)
    M.means = means
    # Fuji: one texture floor = one Fuji floor (4.95 local x 1.35 = 6.68 m), bay 5.0 m (the frame's 4.7 m bays)
    M.role('fuji_curtain', 'z27_glazing_WIN', (.40, .50, .58), means['glazing'], uv_scale=6 * 4.95 * 1.35)
    M.role('fuji_titan', 'z27_metal', (.80, .82, .84))
    # round 6: Fuji TV facade cells and the sphere's titanium skin (explicit UVs, no tint)
    fac, fac_e = fuji_facade_image(tex_dir)
    # emission .25: the day setting (x .12) must not warm the dark-blue glass; night (x 5) still lights the rooms
    M.new('fj27_facade_WIN', tex=fac, emit_tex=fac_e, emit_str=.25, rough=.42, metal=.1, spec=.55)
    M.role('fuji_cell', 'fj27_facade_WIN')
    titan_material(M, *titan_images(tex_dir))
    M.role('titan', 'fj27_titan')
    M.role('shop_wall', 'z27_block_WIN', (.82, .80, .76), means['block'], uv_scale=FACADE_M)
    M.role('roof', 'z27_roof', uv_scale=8.0)
    M.role('roof_dark', 'z27_roof', (.50, .51, .52), ROOF_MEAN, uv_scale=8.0)
    M.role('roof_green', 'z27_hedge', (.30, .40, .22), (.16, .33, .12), uv_scale=4.0)
    return M


def tint_for(M, mat_name, target_lin, tex_mean_srgb=None):
    if tex_mean_srgb is None:
        t = target_lin
    else:
        m = lin(tex_mean_srgb)
        t = tuple(a / b for a, b in zip(target_lin, m))
    return tuple(min(1.0, max(0.0, v)) for v in t) + (1.0,)


def classify(M, mat, ctx_wall=False, ctx_roof=False):
    """Masterplan material -> (shared material name, linear RGBA vertex tint, uv scale)."""
    if mat is None:
        return 'z27_paint', (.5, .5, .5, 1.0), 1.0
    nm = mat.name.lower()
    b = mat.node_tree.nodes.get('Principled BSDF') if mat.use_nodes and mat.node_tree else None
    base = tuple(b.inputs['Base Color'].default_value[:3]) if b else tuple(mat.diffuse_color[:3])
    metal = b.inputs['Metallic'].default_value if b else 0.0
    alpha = b.inputs['Alpha'].default_value if b else 1.0
    if nm.startswith('context_'):
        if ctx_wall:
            return 'z27_block_WIN', tint_for(M, nm, base, M.means['block']), FACADE_M
        return 'z27_roof', tint_for(M, nm, tuple(v * .85 for v in base), ROOF_MEAN), 8.0
    if nm == 'road':
        return 'z27_asphalt', tint_for(M, nm, base, (.25, .25, .255)), 8.0
    if nm in ('sidewalk', 'plaza', 'service_area'):
        return 'z27_stone', tint_for(M, nm, base, K.STONE_MEAN), 3.0
    if nm in ('landscape', 'vegetation_muted'):
        return 'z27_hedge', tint_for(M, nm, base, (.16, .33, .12)), 3.0
    if nm == 'road_marking' or 'sign' in nm:
        return 'z27_paint', tint_for(M, nm, base), 1.0
    if alpha < .95:
        return 'z27_glass_GLASS', tint_for(M, nm, base), 1.0
    if any(k in nm for k in ('glaz', 'glass', 'window')) and 'frame' not in nm and 'reveal' not in nm and 'mullion' not in nm:
        if 'alternate' in nm:
            # round 4: the masterplan's 'alternate window reflection' panes (a second, pinker glass sprinkled between the
            # main ones) read as a random checker; they take the building's main glass colour (same .00x suffix)
            suf = mat.name.rsplit('.', 1)[1] if '.' in mat.name else ''
            twin = next((m for m in bpy.data.materials if m is not mat and 'glass' in m.name.lower() and 'alternate' not in m.name.lower()
                         and (m.name.rsplit('.', 1)[1] if '.' in m.name else '') == suf and m.node_tree
                         and m.node_tree.nodes.get('Principled BSDF') is not None
                         and m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value >= .95), None)
            if twin is not None:
                return classify(M, twin)
        return 'z27_glazing_WIN', tint_for(M, nm, base, M.means['glazing']), FACADE_M
    if metal >= .4:
        return 'z27_metal', tint_for(M, nm, base), 1.0
    return 'z27_paint', tint_for(M, nm, base), 1.0

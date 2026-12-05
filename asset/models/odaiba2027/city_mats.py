"""Materials for the whole-city scene: the shared z27_ family (z27_kit.shared_materials, identical to the four sites)
plus two window materials for the masterplan buildings and Fuji TV, and the masterplan colour -> material mapping.

z27_glazing_WIN: curtain wall (glass bays, mullions, spandrels); z27_block_WIN: punched windows in a pale wall (the
context blocks). Both carry an emission map of lit / unlit rooms, so the program's night cycle lights the windows.
One texture repeat = 24 x 24 m: 8 bays of 3 m by 6 floors of 4 m. Colours come from the vertex colour (COLOR_0).
"""
import numpy as np

import z27_kit as K
import tp_textures as T
from city_lib import lin, FACADE_M

W, H, CW, CH = 512, 384, 64, 64


def _cells(seed):
    rng = np.random.default_rng(seed)
    lit = rng.random((6, 8))
    warm = rng.random((6, 8))
    level = .55 + .45 * rng.random((6, 8))
    return lit, warm, level


def facade_images(tex_dir):
    yy, xx = np.mgrid[0:H, 0:W]
    cx, cy = xx % CW, yy % CH
    col, row = xx // CW, yy // CH
    # --- curtain wall
    lit, warm, level = _cells(7)
    base = np.zeros((H, W, 3))
    glass = np.array([.34, .42, .49])
    shade = (.92 + .16 * (cy / CH))[..., None]
    base[:] = glass * shade
    mull = (cx < 3) | (cx > CW - 3)
    span = cy < 11
    base[span] = [.50, .55, .58]
    base[mull] = [.66, .70, .73]
    emit = np.zeros((H, W, 3))
    on = (lit[row, col] < .42) & ~mull & ~span
    wcol = np.where((warm[row, col] < .7)[..., None], np.array([1.0, .84, .60]), np.array([.80, .90, 1.0]))
    emit[on] = (wcol * level[row, col][..., None])[on]
    glz = T.save('tex_glazing', base, tex_dir)
    glz_e = T.save('tex_glazing_emit', emit, tex_dir)
    # --- punched windows in a wall
    lit, warm, level = _cells(11)
    base = np.zeros((H, W, 3))
    base[:] = [.80, .79, .76]
    win = (cx > 9) & (cx < CW - 9) & (cy > 18) & (cy < CH - 10)
    base[win] = [.30, .36, .42]
    sill = (cx > 7) & (cx < CW - 7) & (cy >= 15) & (cy <= 18)
    base[sill] = [.62, .62, .60]
    emit = np.zeros((H, W, 3))
    on = (lit[row, col] < .45) & win
    wcol = np.where((warm[row, col] < .75)[..., None], np.array([1.0, .86, .64]), np.array([.82, .91, 1.0]))
    emit[on] = (wcol * level[row, col][..., None])[on]
    blk = T.save('tex_block', base, tex_dir)
    blk_e = T.save('tex_block_emit', emit, tex_dir)
    means = {}
    for nm, img in (('glazing', glz), ('block', blk)):
        a = np.array(img.pixels[:], dtype=np.float32).reshape(img.size[1], img.size[0], 4)[..., :3]
        means[nm] = tuple(float(v) for v in a.reshape(-1, 3).mean(0))   # byte image: sRGB values, as z27_kit's *_MEAN
    return (glz, glz_e), (blk, blk_e), means


def city_materials(tex_dir):
    M = K.shared_materials(tex_dir, slabs=True, boards=True, tactile=True, polycarb=True)
    (glz, glz_e), (blk, blk_e), means = facade_images(tex_dir)
    M.new('z27_glazing_WIN', tex=glz, emit_tex=glz_e, emit_str=1.0, rough=.2, metal=.2, spec=.6)
    M.new('z27_block_WIN', tex=blk, emit_tex=blk_e, emit_str=1.0, rough=.75)
    M.means = means
    M.role('fuji_curtain', 'z27_glazing_WIN', (.42, .52, .60), means['glazing'], uv_scale=FACADE_M)
    M.role('fuji_titan', 'z27_metal', (.80, .82, .84))
    M.role('shop_wall', 'z27_block_WIN', (.82, .80, .76), means['block'], uv_scale=FACADE_M)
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
        return 'z27_paint', tint_for(M, nm, tuple(v * .85 for v in base)), 1.0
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
        return 'z27_glazing_WIN', tint_for(M, nm, base, M.means['glazing']), FACADE_M
    if metal >= .4:
        return 'z27_metal', tint_for(M, nm, base), 1.0
    return 'z27_paint', tint_for(M, nm, base), 1.0

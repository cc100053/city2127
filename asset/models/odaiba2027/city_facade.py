"""Bay-face detail on DECKS and AQUA CiTY (the faces the hero camera looks at), round 2.

Read off the masterplan geometry, not drawn freehand: every face of the building that looks out of the bay face
(normal . V > 0.9, within 2 m of the facade plane) is classified by its material after retexture:
  glazing   -> curtain-wall mullions every 1.5 m and a slab-edge transom at each 4.2 m floor line (aluminium, proud);
  wall      -> panel joints: vertical every 3.0 m, horizontal every 1.8 m (shallow dark reveals, 1.5 cm proud);
along the ground floor (except at the porches): a shop front set 0.6 m forward of the wall (glass with 1.5 m mullions
and a transom, pilasters every 9 m, the lit back wall and a ceiling strip behind the glass), a 2.2 m steel canopy on
tie-rods with tenant sign bands on its fascia; along the parapet: an aluminium coping.
Far away all of this falls below a pixel; the shared z27_ glazing / block textures carry the window pattern.
"""
import math

import bpy
from mathutils import Vector

import z27_geom as G
import z27_kit as K

MULL, FLOOR, JOINT_U, JOINT_Z = 1.5, 4.2, 3.0, 1.8
SHOP_H, SHOP_D, CANOPY_D = 4.2, 1.2, 2.2
# round 4: shop fronts only where the masterplan's street band is glazed (solid wall stays solid wall), 1.2 m deep
# (floor, lit ceiling strips, back wall, display counters behind the glass), frames 0.15 m proud of the glass, a
# granite stall riser under each window
GLAZED_PAD = .5
# round 5: DECKS' masterplan V structure (Main_Diagonal_Structure, legs every 12 m, 0.3 m proud of the wall) and the
# bay stair tower (Exterior_Return_Stairs) came down through the R4 shop boxes and canopies. Wherever such a member
# passes through the shop-front volume (wall .. canopy edge, floor .. canopy top) the run of shop front is broken,
# POST_PAD clear each side: the legs stand free in the gaps, each shop box between two legs gets its own end returns,
# riser and canopy.
POST_NAMES = ('Main_Diagonal_Structure', 'Exterior_Return_Stairs')
POST_PAD = .45


def post_gaps(objs, F, v_f, z0, z1, v1):
    """u intervals where a POST_NAMES member crosses the box v_f-.5 .. v1, z0 .. z1 (edges sampled, clipped to z)."""
    out = []
    for o in objs:
        if not any(k in o.name for k in POST_NAMES):
            continue
        me = o.data
        mw = o.matrix_world
        co = [mw @ v.co for v in me.vertices]
        for p in me.polygons:
            us = []
            vs = p.vertices
            for i in range(len(vs)):
                a, b = co[vs[i]], co[vs[(i + 1) % len(vs)]]
                for k in range(9):
                    q = a.lerp(b, k / 8)
                    if z0 - .1 <= q.z <= z1:
                        uu, vv = F.uv(q.x, q.y)
                        if v_f - .5 <= vv <= v1:
                            us.append(uu)
            if us:
                out.append((min(us) - POST_PAD, max(us) + POST_PAD))
    out.sort()
    merged = []
    for a, b in out:
        if merged and a <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], b))
        else:
            merged.append((a, b))
    return merged


def subtract(spans, gaps, min_len=2.4):
    res = []
    for s0, s1 in spans:
        pieces = [(s0, s1)]
        for g0, g1 in gaps:
            nxt = []
            for a, b in pieces:
                if g1 <= a or g0 >= b:
                    nxt.append((a, b))
                    continue
                if g0 - a >= min_len:
                    nxt.append((a, g0))
                if b - g1 >= min_len:
                    nxt.append((g1, b))
            pieces = nxt
        res += pieces
    return res


def faces_bay(objs, F, v_f):
    out = []
    for o in objs:
        me = o.data
        for p in me.polygons:
            if p.normal.dot(F.V) < .9 or p.area < 1.0:
                continue
            uu, vv = F.uv(p.center.x, p.center.y)
            if abs(vv - v_f) > 2.0:
                continue
            vs = [me.vertices[i].co for i in p.vertices]
            us = [F.uv(v.x, v.y)[0] for v in vs]
            zs = [v.z for v in vs]
            m = me.materials[p.material_index].name if me.materials else ''
            out.append(dict(mat=m, u0=min(us), u1=max(us), z0=min(zs), z1=max(zs), v=vv, area=p.area))
    return out


def building(M, coll, name, objs, F, v_f, floor, porches):
    """porches: list of (u_centre, width) kept clear of shop front and canopy."""
    b = K.B(M)
    g = f'FACADE27_{name}'
    U, V = F.U, F.V
    fr, dark, coping = b.a(g, 'alu_frame'), b.a(g, 'charcoal'), b.a(g, 'alu_shell')
    fs = faces_bay(objs, F, v_f)
    n_m = n_j = 0

    def at(u, v, z):
        return F.P(u, v, z)

    def free(u, half):
        return all(abs(u - pu) > pw / 2 + half + .4 for pu, pw in porches)
    for f in fs:
        w, h = f['u1'] - f['u0'], f['z1'] - f['z0']
        if w < 1.2 or h < 1.0:
            continue
        v = f['v']
        if 'glazing' in f['mat']:
            k = f['u0'] + MULL
            while k < f['u1'] - .3:
                if f['z0'] > floor + SHOP_H - .1 or free(k, .1):
                    G.box(fr, at(k, v + .06, (f['z0'] + f['z1']) / 2), tuple(U * .035), tuple(V * .06), (0, 0, h / 2))
                    n_m += 1
                k += MULL
            z = math.ceil((f['z0'] - floor) / FLOOR) * FLOOR + floor
            while z < f['z1'] - .2:
                if z > f['z0'] + .2:
                    G.box(fr, at((f['u0'] + f['u1']) / 2, v + .08, z), tuple(U * (w / 2)), tuple(V * .08), (0, 0, .12))
                    n_m += 1
                z += FLOOR
        elif f['area'] > 20 and f['z1'] > floor + SHOP_H + 1:
            z0 = max(f['z0'], floor + SHOP_H + .6)
            k = f['u0'] + JOINT_U
            while k < f['u1'] - .5:
                G.box(dark, at(k, v + .012, (z0 + f['z1']) / 2), tuple(U * .02), tuple(V * .012), (0, 0, (f['z1'] - z0) / 2), faces={'+y', '+x', '-x'})
                n_j += 1
                k += JOINT_U
            z = z0 + JOINT_Z
            while z < f['z1'] - .4:
                G.box(dark, at((f['u0'] + f['u1']) / 2, v + .012, z), tuple(U * (w / 2)), tuple(V * .012), (0, 0, .015), faces={'+y', '+z', '-z'})
                n_j += 1
                z += JOINT_Z
    # extent of the bay face at street level and the parapet line
    low = [f for f in fs if f['z0'] < floor + 1.0 and f['area'] > 5]
    u_min = min(f['u0'] for f in low) + 1.5
    u_max = max(f['u1'] for f in low) - 1.5
    roof = max(f['z1'] for f in fs)
    # spans of shop front between porches, and only where the street band is glazed in the masterplan
    cuts = sorted((pu - pw / 2 - .6, pu + pw / 2 + .6) for pu, pw in porches)
    between, a = [], u_min
    for c0, c1 in cuts:
        if c0 > a:
            between.append((a, c0))
        a = max(a, c1)
    if u_max > a:
        between.append((a, u_max))
    glazed = sorted((f['u0'] - GLAZED_PAD, f['u1'] + GLAZED_PAD) for f in fs
                    if 'glazing' in f['mat'] and f['z0'] < floor + 7.0 and f['z1'] > floor + 2.5 and f['u1'] - f['u0'] > 1.0)
    runs = []
    for g0, g1 in glazed:
        if runs and g0 <= runs[-1][1]:
            runs[-1] = (runs[-1][0], max(runs[-1][1], g1))
        else:
            runs.append((g0, g1))
    spans = [(max(s0, r0), min(s1, r1)) for s0, s1 in between for r0, r1 in runs if min(s1, r1) - max(s0, r0) > 3.0]
    wall_m = sum(s1 - s0 for s0, s1 in between) - sum(s1 - s0 for s0, s1 in spans)
    gaps = post_gaps(objs, F, v_f, floor, floor + SHOP_H + .6, v_f + SHOP_D + CANOPY_D + .3)
    spans_r4 = list(spans)
    spans = subtract(spans, gaps)
    vf = v_f + SHOP_D
    glass, back, ceil, pil = b.a(g, 'glass'), b.a(g, 'interior_warm'), b.a(g, 'soffit'), b.a(g, 'granite')
    canopy, rod, sign = b.a(g, 'steel_white'), b.a(g, 'stainless'), b.a(g, 'cab_light')
    floor_in, counter, riser = b.a(g, 'granite_warm'), b.a(g, 'interior_dark'), b.a(g, 'granite_dark')
    zt = floor + SHOP_H
    for s0, s1 in spans:
        L = s1 - s0
        mid = (s0 + s1) / 2
        back.quad(at(s0, v_f + .03, floor), at(s1, v_f + .03, floor), at(s1, v_f + .03, zt), at(s0, v_f + .03, zt))
        G.box(ceil, at(mid, v_f + SHOP_D / 2, zt - .01), tuple(U * (L / 2)), tuple(V * (SHOP_D / 2)), (0, 0, .01), faces={'-z'})
        G.box(floor_in, at(mid, v_f + SHOP_D / 2, floor + .01), tuple(U * (L / 2)), tuple(V * (SHOP_D / 2)), (0, 0, .01), faces={'+z'})
        G.box(sign, at(mid, v_f + SHOP_D * .55, zt - .03), tuple(U * (L / 2 - .3)), tuple(V * .08), (0, 0, .01), faces={'-z'})   # lit strip
        for side in (s0, s1):                                                              # end returns of the box
            back.quad(at(side, v_f, floor), at(side, vf, floor), at(side, vf, zt), at(side, v_f, zt))
        k = s0 + 1.5
        while k + 2.0 < s1 - .5:                                                           # display counters
            G.box(counter, at(k + 1.0, v_f + .35, floor + .45), tuple(U * 1.0), tuple(V * .3), (0, 0, .45), faces={'+y', '+z', '+x', '-x'})
            k += 3.0
        G.box(riser, at(mid, vf, floor + .225), tuple(U * (L / 2)), tuple(V * .08), (0, 0, .225), faces={'+y', '+z', '-y'})
        G.box(glass, at(mid, vf, floor + .45 + (SHOP_H - .45) / 2), tuple(U * (L / 2)), tuple(V * .01), (0, 0, (SHOP_H - .45) / 2), faces={'+y', '-y'})
        G.box(fr, at(mid, vf + .075, floor + 2.7), tuple(U * (L / 2)), tuple(V * .09), (0, 0, .06))
        G.box(fr, at(mid, vf + .05, floor + .5), tuple(U * (L / 2)), tuple(V * .07), (0, 0, .05))
        k = s0
        while k <= s1 + .01:
            G.box(fr, at(k, vf + .075, floor + SHOP_H / 2), tuple(U * .05), tuple(V * .09), (0, 0, SHOP_H / 2))
            k += MULL
        k = s0 + 4.5
        while k < s1 - 1:
            G.box(pil, at(k, vf + .12, floor + SHOP_H / 2), tuple(U * .3), tuple(V * .3), (0, 0, SHOP_H / 2))
            k += 9.0
        # canopy with tie-rods to the wall and a sign band on the fascia
        G.box(canopy, at(mid, vf + CANOPY_D / 2, zt + .25), tuple(U * (L / 2)), tuple(V * (CANOPY_D / 2)), (0, 0, .09))
        G.box(b.a(g, 'soffit'), at(mid, vf + CANOPY_D / 2, zt + .155), tuple(U * (L / 2 - .05)), tuple(V * (CANOPY_D / 2 - .05)), (0, 0, .005),
              faces={'-z'})
        G.box(b.a(g, 'alu_dark'), at(mid, vf + CANOPY_D, zt + .3), tuple(U * (L / 2)), tuple(V * .05), (0, 0, .22))
        k = s0 + 3.0
        while k < s1 - 1:
            G.seg_box(rod, at(k, vf + CANOPY_D - .1, zt + .34), at(k, v_f + .05, zt + 2.6), .05, .05)
            k += 6.0
        k = s0 + 4.0
        while k + 3.0 < s1:
            G.box(sign, at(k + 1.5, vf + CANOPY_D + .06, zt + .32), tuple(U * 1.5), tuple(V * .01), (0, 0, .14), faces={'+y'})
            k += 12.0
    # (round 4: the parapet coping comes from city_roofs.py, on every roof edge, not just the bay face)
    del coping
    parts = [(gg, ro, a) for (gg, ro), a in b.parts.items() if a.f]
    ob = K.merged_mesh(g, parts, M, coll, None)
    ob['z27_group'] = name
    tris = sum(a.count_tris() for _, _, a in parts)
    return ob, dict(bay_faces=len(fs), mullions_transoms=n_m, panel_joints=n_j, shopfront_spans=[(round(a, 1), round(c, 1)) for a, c in spans],
                    glazed_runs=[(round(a, 1), round(c, 1)) for a, c in runs], solid_wall_kept_m=round(wall_m, 1),
                    shop_depth=SHOP_D, parapet_z=round(roof, 1), tris=tris,
                    post_gaps=[(round(a, 1), round(c, 1)) for a, c in gaps], spans_before_post_gaps=len(spans_r4))

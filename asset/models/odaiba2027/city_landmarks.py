"""Round 7: named buildings checked against photos and OpenStreetMap, corrected in the 2027 build (not in the shared GLBs).

Orientation (ROT180). Three landmark GLBs stand in src/odaiba-layout.json turned half a turn: their footprint fills the
right plot, but the sea face looks inland. Evidence (ref sources in DIMENSIONS.md, round 7):
  aquacity  the mint-green cinema block with its two-storey glass loggia and white columns and the coloured terraced
            shop fronts face the beach in every bay-side photo (Commons 2019-04-19 north view; 2011-12 / 2012-03 sets);
            the GLB puts them (Mint_End_Main, Recessed_Glass_and_Columns, Sea_Commercial_Setbacks) on the south side.
  decks     the seaside terraces with awnings, the open stairs and the blue stair tower face the beach (Commons panoramio
            2009 from the north; 2013-08 seaside); OSM: シーサイドモール north, ジョイポリス south-west, アイランドモール
            east; the GLB has Seaside_* on the south, Joypolis_End_Extension north-east, Island_Mall west.
  hilton    the curved guest wing bulges toward the bay with the high end and the symbol tower at the west, the Luce Mare
            glass chapel on the bay side (Commons panoramio 2009 from the bay; 2017-04-08 chapel, taken north-east of
            it); OSM's outline has the curved edge on the north-west; the GLB has the arc bulging south, the tower east
            and the chapel on the station side (the seam-3 clash with the Yurikamome girder came from that).
The fix: every vertex of the group turned 180 deg about the centre of its footprint box in the building's own frame
(layout rotationZ), so the footprint box stays where it was; nothing is mirrored (faces keep their winding).
"""
import math

from mathutils import Vector

ROT180 = ('aquacity', 'decks', 'hilton')


def footprint_pivot(objs, a, zmax=3.0):
    """Centre (world x, y) of the group's footprint box (vertices below zmax) in the frame at angle a (rad)."""
    U, V = Vector((math.cos(a), math.sin(a))), Vector((-math.sin(a), math.cos(a)))
    us, vs = [], []
    for o in objs:
        for v in o.data.vertices:
            if v.co.z < zmax:
                p = Vector((v.co.x, v.co.y))
                us.append(p.dot(U))
                vs.append(p.dot(V))
    uc, vc = (min(us) + max(us)) / 2, (min(vs) + max(vs)) / 2
    c = U * uc + V * vc
    return (c.x, c.y), (round(max(us) - min(us), 2), round(max(vs) - min(vs), 2))


def orient(objects, layout, layout_id):
    """Turn the ROT180 groups in place (objects at identity, world vertices). Returns the report and the pivots."""
    rep, piv = {}, {}
    for g in ROT180:
        obs = [o for o in objects if o.type == 'MESH' and o.get('z27_group') == g]
        if not obs:
            continue
        a = layout[layout_id[g]]['rotationZ']
        (px, py), ext = footprint_pivot(obs, a)
        n = 0
        for o in obs:
            for v in o.data.vertices:
                v.co.x, v.co.y = 2 * px - v.co.x, 2 * py - v.co.y
                n += 1
            o.data.update()
        piv[g] = (px, py)
        rep[g] = dict(turned_deg=180, pivot=(round(px, 2), round(py, 2)), footprint_box_uv=ext, objects=len(obs), vertices=n,
                      layout_position=[round(c, 2) for c in layout[layout_id[g]]['positionBlender'][:2]])
    return rep, piv


# base-map link-bridge quads that end in the air (round 8): plan boxes (x0, x1, y0, y1) holding their centres
DANGLING_LINKS = {'Fuji north -> toward AQUA (ends 40 m short)': (-25.0, 35.0, 0.0, 55.0),
                  'Fuji south -> into DiverCity': (65.0, 97.0, -170.0, -145.0)}


def drop_pieces(o, boxes):
    """Remove the connected face groups of mesh o (world = local) whose centre lies in one of the named plan boxes."""
    import bmesh
    if o is None:
        return {}
    bm = bmesh.new()
    bm.from_mesh(o.data)
    seen, out, kill = set(), {}, []
    for f0 in bm.faces:
        if f0.index in seen:
            continue
        comp, st = [], [f0]
        seen.add(f0.index)
        while st:
            f = st.pop()
            comp.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g.index not in seen:
                        seen.add(g.index)
                        st.append(g)
        vs = [v.co for f in comp for v in f.verts]
        cx, cy = sum(v.x for v in vs) / len(vs), sum(v.y for v in vs) / len(vs)
        for nm, (x0, x1, y0, y1) in boxes.items():
            if x0 <= cx <= x1 and y0 <= cy <= y1:
                kill += comp
                out[nm] = dict(faces=len(comp), centre=(round(cx, 1), round(cy, 1)), z=round(vs[0].z, 2),
                               x=(round(min(v.x for v in vs), 1), round(max(v.x for v in vs), 1)),
                               y=(round(min(v.y for v in vs), 1), round(max(v.y for v in vs), 1)))
    if kill:
        bmesh.ops.delete(bm, geom=kill, context='FACES')
        bm.to_mesh(o.data)
    bm.free()
    return out


def turned_frame(frame, pivot):
    """A frame (x, y, deg) moved with the building: origin turned about the pivot, angle + 180. Local (u, v) in the
    turned frame name the same part of the turned building as they did in the original frame before the turn."""
    x, y, d = frame
    return (2 * pivot[0] - x, 2 * pivot[1] - y, d + 180.0)


def bay_face_v(objs, F, v_min, zmax=7.0, min_area=4.0):
    """The bay face of a building after the turn: v (frame F, V toward the bay) of the outermost large wall that faces
    +V at street level (area-weighted v histogram, 0.25 m bins, the outermost bin holding >= 15 % of that area)."""
    bins = {}
    for o in objs:
        me = o.data
        for p in me.polygons:
            if p.area < min_area or p.center.z > zmax:
                continue
            n = Vector((p.normal.x, p.normal.y))
            if n.dot(F.V.xy if hasattr(F.V, 'xy') else Vector((F.V[0], F.V[1]))) < .9:
                continue
            v = F.uv(p.center.x, p.center.y)[1]
            if v > v_min:
                k = round(v * 4) / 4
                bins[k] = bins.get(k, 0.0) + p.area
    if not bins:
        return None
    tot = sum(bins.values())
    for k in sorted(bins, reverse=True):
        if bins[k] >= .15 * tot:
            return k
    return max(bins, key=bins.get)

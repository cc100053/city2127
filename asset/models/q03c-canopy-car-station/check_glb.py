"""Reimport check of q03c-canopy-car-station.glb in a blank scene (nothing is written into the model).

blender -b --factory-startup --python-exit-code 1 -P check_glb.py
Imports the GLB alone and writes check.json beside this file: triangle / object / material counts, bounds, leaf
transparency (alpha, blend mode, double-sided) and how much sky the main view sees through the leaves, canopy heights,
wheel-to-ground gaps, door-opening clearance beside both cars, and the narrowest point of the main walkway. All
distances are ray casts on the reimported meshes. Renders previews/q03c-reimport-main.png from the main camera.
"""
import json
import math
import os

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
GLB = os.path.join(HERE, "q03c-canopy-car-station.glb")
CAM = ((-5.4, -13.4, 1.6), (-0.61, -0.24, 2.45), 17)      # same as CAM_MAIN in the build script
WALK_X = -4.0                                              # centre line of the main walkway
WALK_LIMIT = (-10.0, 1.5)                                  # module edge on the housing side .. bay curb


def alpha(m):
    b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m and m.node_tree else None
    return 1.0 if b is None else b.inputs["Alpha"].default_value


def hit(o, d, skip, maxd=60.0):
    """First hit of an object not in skip; returns (distance, object name, material name) or None."""
    sc, dg = bpy.context.scene, bpy.context.evaluated_depsgraph_get()
    travelled = 0.0
    if "CAR_" in skip:
        skip = set(skip) | {o.name for o in car_parts("CAR_")}
    for _ in range(40):
        ok, loc, _n, idx, ob, _mw = sc.ray_cast(dg, o, d, distance=maxd - travelled)
        if not ok:
            return None
        travelled += (loc - o).length
        if ob.name.split(".")[0] in skip or any(ob.name.startswith(s) for s in skip):
            o = loc + d * 1e-4
            continue
        m = ob.material_slots[ob.data.polygons[idx].material_index].material if ob.material_slots else None
        return travelled, ob.name, m.name if m else "?"
    return None


CAR_ROOTS = {"CAR_PICKUP": "Q03C_HABUNE_V2", "CAR_CHARGING": "Q03C_HABUNE_V2_charging"}   # Habune v2 instances


def car_parts(prefix):
    """Meshes of one car ("CAR_PICKUP" / "CAR_CHARGING") or of both ("CAR_")."""
    roots = [o for o in bpy.context.scene.objects if o.name.split(".")[0] in
             ([CAR_ROOTS[prefix]] if prefix in CAR_ROOTS else CAR_ROOTS.values())]
    return [o for r in roots for o in r.children_recursive if o.type == "MESH"]


def world_verts(o, skip_mat=("shadow", "pool")):
    me = o.data
    skip = {i for i, s in enumerate(o.material_slots) if s.material and any(k in s.material.name for k in skip_mat)}
    out = []
    for p in me.polygons:
        if p.material_index in skip:
            continue
        out += [o.matrix_world @ me.vertices[i].co for i in p.vertices]
    return out


def wheels(prefix):
    vs = [v for o in car_parts(prefix) for v in world_verts(o)]
    cx = sum(v.x for v in vs) / len(vs)
    cy = sum(v.y for v in vs) / len(vs)
    res = {}
    cars = car_parts("CAR_")
    for o in cars:          # ground rays must not start inside a tyre that touches the bay surface
        o.hide_viewport = True
    bpy.context.view_layer.update()
    for qx in (-1, 1):
        for qy in (-1, 1):
            q = [v for v in vs if (v.x - cx) * qx > .3 and (v.y - cy) * qy > .8]
            low = min(q, key=lambda v: v.z)
            g = hit(Vector((low.x, low.y, low.z + .5)), Vector((0, 0, -1)), {"CAR_"})
            gz = low.z + .5 - g[0] if g else None
            res[f"{'R' if qx > 0 else 'L'}{'R' if qy > 0 else 'F'}"] = {
                "tyre_low_z": round(low.z, 4), "ground_z": round(gz, 4) if gz is not None else None,
                "gap_m": round(low.z - gz, 4) if gz is not None else None}
    for o in cars:
        o.hide_viewport = False
    bpy.context.view_layer.update()
    return res, (min(v.x for v in vs), max(v.x for v in vs), min(v.y for v in vs), max(v.y for v in vs))


def door_clear(prefix, side=-1):
    """Free distance outward from the car's side over the door length (car centre +-0.75 m), at 0.3-1.3 m height."""
    res, box = wheels(prefix)
    x0, x1, y0, y1 = box
    yc = (y0 + y1) / 2
    gz = min(w["ground_z"] for w in res.values())
    best = None
    for dy in [k * .25 - .75 for k in range(7)]:
        for h in (.3, .6, 1.0, 1.3):
            o = Vector(((x0 if side < 0 else x1) - .01 * side * -1, yc + dy, gz + h))
            r = hit(o, Vector((side, 0, 0)), {"CAR_"}, 6.0)
            d = r[0] if r else 6.0
            if best is None or d < best[0]:
                best = (d, r[1] if r else "nothing within 6 m", round(dy, 2), h)
    return {"min_free_m": round(best[0], 3), "nearest": best[1], "at_dy": best[2], "at_h": best[3]}


def walkway():
    best = (99, None, None)
    for k in range(int(22 / .05) + 1):
        y = -11 + k * .05
        for h in (.05, .2, .5, 1.0, 1.8):
            o = Vector((WALK_X, y, h))
            l = hit(o, Vector((-1, 0, 0)), {"CAR_"}, WALK_X - WALK_LIMIT[0])
            r = hit(o, Vector((1, 0, 0)), {"CAR_"}, WALK_LIMIT[1] - WALK_X)
            w = (l[0] if l else WALK_X - WALK_LIMIT[0]) + (r[0] if r else WALK_LIMIT[1] - WALK_X)
            if w < best[0]:
                best = (w, round(y, 2), h, l[1] if l else "-", r[1] if r else "-")
    return {"narrowest_m": round(best[0], 3), "at_y": best[1], "at_h": best[2], "left_edge": best[3], "right_edge": best[4]}


def sky_through_leaves(cam, nx=160, ny=120):
    """Main-view rays that cross a leaf panel and then reach open sky (nothing opaque behind)."""
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = nx * 10, ny * 10
    fr = cam.data.view_frame(scene=sc)
    mw = cam.matrix_world
    o0 = mw.translation
    leaf = sky = 0
    dg = bpy.context.evaluated_depsgraph_get()
    for j in range(ny):
        for i in range(nx):
            u, v = (i + .5) / nx, (j + .5) / ny
            p = mw @ fr[3].lerp(fr[0], u).lerp(fr[2].lerp(fr[1], u), v)
            d = (p - o0).normalized()
            o, crossed = o0.copy(), False
            for _ in range(30):
                ok, loc, _n, idx, ob, _ = sc.ray_cast(dg, o, d)
                if not ok:
                    sky += crossed
                    break
                m = ob.material_slots[ob.data.polygons[idx].material_index].material if ob.material_slots else None
                if m and "leaf_glass" in m.name:
                    crossed = True
                    o = loc + d * 1e-3
                    continue
                if m and alpha(m) < .99:
                    o = loc + d * 1e-3
                    continue
                break
            leaf += crossed
    return {"rays_through_leaf": leaf, "of_which_reach_sky": sky}


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    objs = list(bpy.context.scene.objects)
    meshes = [o for o in objs if o.type == "MESH"]
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in meshes:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo, hi = Vector(map(min, lo, w)), Vector(map(max, hi, w))
    mats = sorted({s.material.name for o in meshes for s in o.material_slots if s.material})
    trans = {}
    for n in mats:
        m = bpy.data.materials[n]
        if alpha(m) < 1:
            trans[n] = {"alpha": round(alpha(m), 3), "render_method": m.surface_render_method,
                        "double_sided": not m.use_backface_culling}
    leaf = [v for o in meshes if o.name.startswith(("CANOPY_LEAF_P", "CANOPY_LEAF_FRAMES")) for v in world_verts(o)]
    cam_d = bpy.data.cameras.new("CAM")
    cam_d.lens = CAM[2]
    cam = bpy.data.objects.new("CAM", cam_d)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = CAM[0]
    cam.rotation_euler = (Vector(CAM[1]) - Vector(CAM[0])).to_track_quat("-Z", "Y").to_euler()
    bpy.context.view_layer.update()
    pick_w, _ = wheels("CAR_PICKUP")
    chg_w, _ = wheels("CAR_CHARGING")
    report = {
        "glb": os.path.basename(GLB), "glb_bytes": os.path.getsize(GLB), "objects": len(objs), "meshes": len(meshes),
        "unique_meshes": len({o.data.name for o in meshes}), "triangles": tris, "materials": len(mats),
        "bounds_min": [round(v, 3) for v in lo], "bounds_max": [round(v, 3) for v in hi],
        "bounds_size": [round(v, 3) for v in hi - lo],
        "canopy": {"lowest_eave_z_m": round(min(v.z for v in leaf), 3), "top_z_m": round(max(v.z for v in leaf), 3),
                   "extent_x_m": round(max(v.x for v in leaf) - min(v.x for v in leaf), 3),
                   "extent_y_m": round(max(v.y for v in leaf) - min(v.y for v in leaf), 3),
                   "leaf_panels": sorted(o.name for o in meshes if o.name.startswith("CANOPY_LEAF_P"))},
        "transparent_materials": trans,
        "sky_through_leaves_main_view": sky_through_leaves(cam),
        "wheels_pickup": pick_w, "wheels_charging": chg_w,
        "door_clearance_pickup_platform_side": door_clear("CAR_PICKUP", -1),
        "door_clearance_charging_left_side": door_clear("CAR_CHARGING", -1),
        "walkway": walkway(),
        "vehicle_nodes": sorted(o.name for o in objs if o.name.split(".")[0] in CAR_ROOTS.values()),
    }
    with open(os.path.join(HERE, "check.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(report, f, indent=1, ensure_ascii=False)
    print("CHECK", json.dumps(report, ensure_ascii=False))
    # main view from the reimported GLB alone (no background layer)
    sc = bpy.context.scene
    sd = bpy.data.lights.new("SUN", "SUN")
    sd.energy, sd.color = 1.6, (1, .95, .86)
    s = bpy.data.objects.new("SUN", sd)
    s.rotation_euler = Vector((-.45, -.38, -.81)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(s)
    w = bpy.data.worlds.new("W")
    sc.world = w
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (.45, .62, .9, 1)
    bg.inputs["Strength"].default_value = .42
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 32
    sc.view_settings.view_transform, sc.view_settings.look = "Standard", "Medium High Contrast"
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = 1600, 1200
    sc.render.filepath = os.path.join(HERE, "previews", "q03c-reimport-main.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()

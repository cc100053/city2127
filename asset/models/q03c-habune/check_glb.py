"""Reimport check of q03c-habune.glb in a blank scene (nothing is written into the model).

blender -b --factory-startup --python-exit-code 1 -P check_glb.py [-- q03c-habune-v2]
Imports the GLB alone and writes check.json beside this file: counts, bounds, the default state (door in its closed
place, charge cover shut, four tyres touching z 0), glass-to-seat visibility from the front-left main view, the
status-panel texture, then moves the door through its 0.08 m out / 0.96 m back travel (overlaps and clearances against
the body and wheels) and measures the open door's clear width. Renders previews/habune-reimport-main.png.
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL = (sys.argv[sys.argv.index("--") + 1:] or ["q03c-habune"])[0] if "--" in sys.argv else "q03c-habune"
GLB = os.path.join(HERE, MODEL + ".glb")
SUFFIX = MODEL[len("q03c-habune"):]                    # "" for v1, "-v2" for v2
CAM = ((-4.1, 4.9, 1.55), (0, .1, .72), 50)          # CAM_FRONT_LEFT in the build script
DOOR_Y, OUT, BACK = (-0.160, 0.760), .08, .96


def obj(name):
    return next(o for o in bpy.context.scene.objects if o.name.split(".")[0] == name)


def wverts(o):
    return [o.matrix_world @ v.co for v in o.data.vertices]


def tree(o):
    vs = wverts(o)
    return BVHTree.FromPolygons(vs, [tuple(p.vertices) for p in o.data.polygons]), vs


def alpha(m):
    b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m and m.node_tree else None
    return 1.0 if b is None else b.inputs["Alpha"].default_value


def glass_to_seat(cam, nx=200, ny=150):
    sc, dg = bpy.context.scene, bpy.context.evaluated_depsgraph_get()
    sc.render.resolution_x, sc.render.resolution_y = nx * 8, ny * 8
    fr = cam.data.view_frame(scene=sc)
    mw = cam.matrix_world
    o0 = mw.translation
    seat = through = 0
    for j in range(ny):
        for i in range(nx):
            u, v = (i + .5) / nx, (j + .5) / ny
            d = ((mw @ fr[3].lerp(fr[0], u).lerp(fr[2].lerp(fr[1], u), v)) - o0).normalized()
            o, crossed = o0.copy(), False
            for _ in range(20):
                ok, loc, _n, idx, ob, _ = sc.ray_cast(dg, o, d)
                if not ok:
                    break
                m = ob.material_slots[ob.data.polygons[idx].material_index].material if ob.material_slots else None
                if m and alpha(m) < .99:
                    crossed = crossed or "glass" in m.name
                    o = loc + d * 1e-4
                    continue
                if m and "fabric_teal" in m.name:
                    seat += 1
                    through += crossed
                break
    return {"rays_on_seat_fabric": seat, "of_which_through_glass": through}


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    objs = list(bpy.context.scene.objects)
    meshes = [o for o in objs if o.type == "MESH"]
    bpy.context.view_layer.update()
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
    allv = [v for o in meshes for v in wverts(o)]
    lo = Vector((min(v.x for v in allv), min(v.y for v in allv), min(v.z for v in allv)))
    hi = Vector((max(v.x for v in allv), max(v.y for v in allv), max(v.z for v in allv)))
    door = obj("DOOR_L")
    dv = wverts(door)
    door_y = tuple(door.get("closed_y_range", DOOR_Y))
    wheels = {n: round(min(v.z for v in wverts(obj(n))), 5) for n in ("WHEEL_FL", "WHEEL_FR", "WHEEL_RL", "WHEEL_RR")}
    cover = obj("CHARGE_COVER")
    panel = obj("STATUS_PANEL")
    pm = panel.material_slots[0].material
    img = next((n.image for n in pm.node_tree.nodes if n.type == "TEX_IMAGE" and n.image), None)
    cd = bpy.data.cameras.new("CAM")
    cd.lens = CAM[2]
    cam = bpy.data.objects.new("CAM", cd)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = CAM[0]
    cam.rotation_euler = (Vector(CAM[1]) - Vector(CAM[0])).to_track_quat("-Z", "Y").to_euler()
    bpy.context.view_layer.update()
    report = {
        "glb": os.path.basename(GLB), "glb_bytes": os.path.getsize(GLB), "objects": len(objs), "meshes": len(meshes),
        "unique_meshes": len({o.data.name for o in meshes}), "triangles": tris,
        "materials": len({s.material.name for o in meshes for s in o.material_slots if s.material}),
        "bounds_min": [round(v, 4) for v in lo], "bounds_max": [round(v, 4) for v in hi],
        "size_m": [round(v, 4) for v in hi - lo],
        "default_state": {
            "door_y_range": [round(min(v.y for v in dv), 4), round(max(v.y for v in dv), 4)],
            "door_closed": abs(min(v.y for v in dv) - door_y[0]) < .002 and abs(max(v.y for v in dv) - door_y[1]) < .002,
            "door_closed_y_expected": list(door_y),
            "door_outer_x": round(min(v.x for v in dv), 4),
            "charge_cover_rotation_deg": [round(math.degrees(a), 2) for a in cover.matrix_world.to_euler()],
            "wheel_lowest_z": wheels,
        },
        "status_panel": {"material": pm.name, "texture": img.name if img else None,
                         "texture_size": list(img.size) if img else None},
        "glass_to_seat_front_left": glass_to_seat(cam),
        "part_names": sorted(o.name for o in objs),
    }
    # door travel on the reimported meshes
    body_t, _ = tree(obj("BODY_SHELL"))
    rl_t, _ = tree(obj("WHEEL_RL"))
    others = [(n, tree(o)[0]) for n in ("BODY_SHELL", "WHEEL_RL", "BODY_TRIM", "WINDOW_FRAMES", "BODY_DETAILS", "BODY_GLASS")
              for o in [next((x for x in bpy.context.scene.objects if x.name.split(".")[0] == n), None)] if o]
    base = door.location.copy()
    hits, mins = [], {"BODY_SHELL": 9.0, "WHEEL_RL": 9.0}
    for s in [i * .02 for i in range(1, 5)] + [OUT + i * .06 for i in range(17)]:
        out, back = min(s, OUT), max(0.0, s - OUT)
        door.location = base + Vector((-out, -back, 0))
        bpy.context.view_layer.update()
        dt, dvs = tree(door)
        for n, t in others:
            ov = dt.overlap(t)
            if ov:
                hits.append([round(s, 3), n, len(ov)])
        if s >= OUT:
            for n, t in (("BODY_SHELL", body_t), ("WHEEL_RL", rl_t)):
                mins[n] = min(mins[n], min(t.find_nearest(v)[3] for v in dvs[::2]))
    report["door_travel"] = {"overlaps": hits, "min_clearance_m": {k: round(v, 4) for k, v in mins.items()},
                             "open_door_y_range": [round(min(v.y for v in wverts(door)), 4), round(max(v.y for v in wverts(door)), 4)]}
    # clear width with the door open
    sc, dg = bpy.context.scene, bpy.context.evaluated_depsgraph_get()
    best = None
    for z in (.40, .60, .80, 1.0, 1.2, 1.4):
        o = Vector((-.816, (door_y[0] + door_y[1]) / 2, z))
        a = sc.ray_cast(dg, o, Vector((0, 1, 0)), distance=3)
        b = sc.ray_cast(dg, o, Vector((0, -1, 0)), distance=3)
        w = (a[1].y if a[0] else 3.3) - (b[1].y if b[0] else -2.7)
        if best is None or w < best[0]:
            best = (w, z, a[4].name if a[0] else "-", b[4].name if b[0] else "-")
    report["door_clear_width"] = {"clear_width_m": round(best[0], 4), "at_z": best[1], "front": best[2], "rear": best[3]}
    door.location = base
    bpy.context.view_layer.update()
    seats = next((x for x in objs if x.name.split(".")[0] == "INTERIOR_SEATS"), None)
    if seats:
        st, _ = tree(seats)
        report["seat_fit_overlaps"] = {n: len(st.overlap(tree(o)[0])) for n in ("BODY_SHELL", "INTERIOR_TRIM", "BODY_TRIM", "INTERIOR_BASKET", "DOOR_L")
                                       for o in [next((x for x in objs if x.name.split(".")[0] == n), None)] if o}
    with open(os.path.join(HERE, "check%s.json" % SUFFIX), "w", encoding="utf-8", newline="\n") as f:
        json.dump(report, f, indent=1, ensure_ascii=False)
    print("CHECK", json.dumps(report, ensure_ascii=False))
    # render the reimported default state
    sd = bpy.data.lights.new("SUN", "SUN")
    sd.energy = 1.7
    s = bpy.data.objects.new("SUN", sd)
    s.rotation_euler = Vector((-.35, .45, -.82)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(s)
    me = bpy.data.meshes.new("ground")
    me.from_pydata([(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)], [], [(0, 1, 2, 3)])
    g = bpy.data.objects.new("ground", me)
    sc.collection.objects.link(g)
    w = bpy.data.worlds.new("W")
    sc.world = w
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value, bg.inputs["Strength"].default_value = (.55, .65, .82, 1), .45
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 32
    sc.view_settings.view_transform, sc.view_settings.look = "Standard", "Medium High Contrast"
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = 1600, 1200
    sc.render.filepath = os.path.join(HERE, "previews", "habune%s-reimport-main.png" % SUFFIX)
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()

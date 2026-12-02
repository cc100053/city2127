"""Reimport check of q03b-carousel-garage.glb in a blank scene (nothing is written into the model).

blender -b --factory-startup --python-exit-code 1 -P check_glb.py
Imports the GLB alone and writes check.json beside this file: counts, bounds and size, materials, shared fleet mesh,
the default (pickup) pose: turntable angle, slot 07 empty, the reserved car on the fixed pickup bay with its door open
and four tyres on z 0, the isolation door closed again, then renders previews/q03b-reimport-main.png.
"""
import json
import math
import os

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
GLB = os.path.join(HERE, "q03b-carousel-garage.glb")
CAM = ((-6.0, -32.5, 17.0), (-1.2, 0.0, 8.6), 19)    # CAM_MAIN in the build script
SLOT_R, PICK_R = 9.5, 15.5


def base(o):
    return o.name.split(".")[0]


def find(name):
    return next((o for o in bpy.context.scene.objects if base(o) == name), None)


def wverts(o):
    return [o.matrix_world @ v.co for v in o.data.vertices]


def step_check():
    """BOARDING_STEP: deployed in the default (boarding) pose, edge just outside the open door, top below the platform."""
    st = find("BOARDING_STEP")
    if st is None:
        return {"present": False}
    vs = wverts(st)
    door = wverts(find("DOOR_L"))
    return {"present": True, "location_y": round(st.location.y, 3), "deployed": abs(st.location.y - st.get("deployed_y", -1)) < .01,
            "edge_y": round(min(v.y for v in vs), 3), "gap_to_open_door_m": round(min(v.y for v in vs) - max(v.y for v in door), 3),
            "top_z": round(max(v.z for v in vs), 3)}


def unit_check(meshes):
    """Front dwelling units: instances and the shared meshes behind them."""
    us = [o for o in meshes if base(o).startswith("UNIT_")]
    by = {}
    for o in us:
        k = "_".join(base(o).split("_")[:-1])
        by.setdefault(k, set()).add(o.data.name)
    return {"instances": len(us), "kinds": {k: len([o for o in us if base(o).startswith(k + "_")]) for k in sorted(by)},
            "each_kind_shares_one_mesh": all(len(v) == 1 for v in by.values())}


def roof_check(meshes, mats):
    """ROOF_PV_FINS present, old roof planters gone; count PV fin pairs from the panel triangles themselves:
    each panel-top triangle is put back into the roof frame (axis turned 12 deg, s = 0 high tip .. 1 low end) and
    binned to its fin j (a = .12 + .085 j) and side (left / right of the roof axis)."""
    fins = find("ROOF_PV_FINS")
    out = {"ROOF_PV_FINS": fins is not None, "ROOF_PLANTERS_absent": find("ROOF_PLANTERS") is None,
           "tree_trunk_material_absent": not any(m.startswith("q03b_trunk") for m in mats)}
    # vegetation (leaf / blossom / soil) that has the roof shell directly beneath it = something still on the roof
    sc, dg = bpy.context.scene, bpy.context.evaluated_depsgraph_get()
    on_roof, veg = 0, 0
    for o in meshes:
        if base(o) in ("ROOF_SHELL", "ROOF_PV_FINS"):
            continue
        nm = [sl.material.name if sl.material else "" for sl in o.material_slots]
        o.data.calc_loop_triangles()
        for t in o.data.loop_triangles:
            if not nm or not nm[t.material_index].startswith(("q03b_leaf", "q03b_blossom", "q03b_soil")):
                continue
            veg += 1
            p = o.matrix_world @ t.center
            hit = sc.ray_cast(dg, p + Vector((0, 0, -.02)), Vector((0, 0, -1)), distance=40)
            if hit[0] and base(hit[4]) == "ROOF_SHELL":
                on_roof += 1
    out["vegetation_triangles_total"] = veg
    out["vegetation_triangles_on_roof"] = on_roof
    if fins is None:
        return out
    phi = math.radians(12.0)
    c, s_ = math.cos(phi), math.sin(phi)
    me = fins.data
    me.calc_loop_triangles()
    mw = fins.matrix_world
    names = [sl.material.name if sl.material else "" for sl in fins.material_slots]
    bins, panel_tris = set(), 0
    for t in me.loop_triangles:
        if not names[t.material_index].startswith("q03b_pv_cell"):
            continue
        if t.normal.z < .3:                                   # panel tops only, not the slab sides
            continue
        panel_tris += 1
        p = mw @ t.center
        u, w = p.x * c + p.y * s_, -p.x * s_ + p.y * c
        s = (u + 23.0) / 44.0
        yc = 1.0 - 1.0 * s
        half = 13.8 * (1 - (1 - s) ** 3) * max(0.0, 1 - s ** 6) ** .5     # roof_w(s) in the build script
        t_ = abs(w - yc) / half
        j = round((s - .045 * t_ - .034 - .12) / .085)                    # undo the v2 wing sweep (a + .045 t + chord/2)
        bins.add((j, "R" if w > yc else "L"))
    js = sorted({j for j, _ in bins})
    out.update({"triangles": sum(len(p_.vertices) - 2 for p_ in me.polygons),
                "materials": sorted(n.split(".")[0] for n in names),
                "panel_top_triangles": panel_tris,
                "fins_found": len(bins), "fin_indices": js,
                "pairs_complete": sum(1 for j in js if (j, "L") in bins and (j, "R") in bins)})
    return out


def interior_check(meshes, mats):
    """v3 interiors survive the round trip: room shells, lobby, curtains, the four furnished units, the hero slider
    open (as posed at frame 240), and the interior materials."""
    sl = find("UNIT_HERO_SLIDER")
    op = sl.get("open_loc") if sl else None
    want = ("q03b_room_wall", "q03b_floor_oak", "q03b_cabinet", "q03b_counter", "q03b_shade", "q03b_under_light", "q03b_cove",
            "q03b_curtain", "q03b_lobby_stone")
    out = {k: find(k) is not None for k in ("HOUSING_ROOMS", "HOUSING_LOBBY", "HOUSING_CURTAINS", "UNIT_KITCHEN_01",
                                             "UNIT_READING_01", "UNIT_DESK_01", "UNIT_CORNER_01")}
    out["interior_materials_present"] = all(any(m.startswith(w) for m in mats) for w in want)
    out["interior_triangles"] = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes
                                    if base(o).startswith(("HOUSING_ROOMS", "HOUSING_LOBBY", "HOUSING_CURTAINS", "UNIT_KITCHEN",
                                                           "UNIT_READING", "UNIT_DESK", "UNIT_CORNER", "UNIT_HERO_SLIDER")))
    if sl and op:
        w = sl.matrix_world.translation
        out["hero_slider_open_in_default_pose"] = (Vector(w) - Vector(op)).length < .02
    return out


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    bpy.context.view_layer.update()
    objs = list(bpy.context.scene.objects)
    meshes = [o for o in objs if o.type == "MESH"]
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
    lo = Vector((1e9, 1e9, 1e9))
    hi = -lo
    for o in meshes:
        for v in wverts(o):
            lo = Vector(map(min, lo, v))
            hi = Vector(map(max, hi, v))
    building = [o for o in meshes if not base(o).startswith(("CAR_SLOT", "BODY", "DOOR", "WHEEL", "INTERIOR", "LAMPS",
                                                                "ROOF", "WINDOW", "STATUS", "CHARGE"))
                or base(o).startswith(("ROOF_SHELL", "ROOF_TRIM_RIBS", "ROOF_PLANTERS", "ROOF_POSTS"))]
    blo, bhi = Vector((1e9, 1e9, 1e9)), Vector((-1e9, -1e9, -1e9))
    for o in building:
        if base(o).startswith(("SITE", "BG")):
            continue
        for v in wverts(o):
            blo = Vector(map(min, blo, v))
            bhi = Vector(map(max, bhi, v))
    pivot = find("Q03B_CAROUSEL")
    car = find("CAR_RESERVED_07")
    door = find("DOOR_L")
    iso = find("ISOLATION_DOOR")
    fleet = [o for o in meshes if base(o).startswith("CAR_SLOT_")]
    slot_world = Vector((SLOT_R, 0, 0))
    tyres = {n: round(min(v.z for v in wverts(find(n))), 4) for n in ("WHEEL_FL", "WHEEL_FR", "WHEEL_RL", "WHEEL_RR")}
    closed = door.get("closed_loc")
    door_shift = [round(door.location[i] - closed[i], 3) for i in range(3)] if closed else None
    mats = sorted({s.material.name for o in meshes for s in o.material_slots if s.material})
    report = {
        "glb": os.path.basename(GLB), "glb_bytes": os.path.getsize(GLB),
        "objects": len(objs), "meshes": len(meshes), "unique_mesh_data": len({o.data.name for o in meshes}),
        "triangles": tris,
        "triangles_by_group": {
            "building_site": sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes
                                 if not base(o).startswith("CAR_SLOT") and o.parent and base(o.parent) != "CAR_RESERVED_07"),
            "fleet_11_instances": sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in fleet),
            "reserved_car": sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes
                                if o.parent and base(o.parent) == "CAR_RESERVED_07"),
        },
        "bounds_min": [round(v, 3) for v in lo], "bounds_max": [round(v, 3) for v in hi],
        "size_m_all": [round(v, 3) for v in hi - lo],
        "building_size_m_without_site": [round(v, 3) for v in bhi - blo],
        "building_height_m": round(bhi.z, 3),
        "materials": len(mats),
        "fleet": {"instances": len(fleet), "share_one_mesh": len({o.data.name for o in fleet}) == 1,
                  "parented_to_turntable": all(o.parent == pivot for o in fleet),
                  "tris_per_instance": sum(len(p.vertices) - 2 for p in fleet[0].data.polygons) if fleet else 0},
        "default_pose": {
            "turntable_rotation_deg": round(math.degrees(pivot.matrix_world.to_euler().z), 2),
            "slot_07_world_xy": [SLOT_R, 0.0],
            "slot_07_empty": all((o.matrix_world.translation - slot_world).length > 2.0 for o in fleet),
            "nearest_fleet_car_to_slot_07_m": round(min((o.matrix_world.translation - slot_world).length for o in fleet), 3),
            "reserved_car_xy": [round(car.matrix_world.translation.x, 3), round(car.matrix_world.translation.y, 3)],
            "reserved_car_heading_deg": round(math.degrees(car.matrix_world.to_euler().z) + 90, 2),
            "reserved_car_parent": base(car.parent) if car.parent else None,
            "reserved_car_on_pickup_bay": abs(car.matrix_world.translation.x - PICK_R) < .01 and abs(car.matrix_world.translation.y) < .01,
            "door_shift_from_closed_local": door_shift,
            "door_open": bool(door_shift) and abs(door_shift[1]) > .9,
            "tyre_lowest_z": tyres,
            "isolation_door_y": round(iso.location.y, 3),
            "isolation_door_closed": abs(iso.location.y) < .01,
        },
        "status_panel_material": next((s.material.name for s in find("STATUS_PANEL").material_slots if s.material), None),
        "roof": roof_check(meshes, mats),
        "boarding_step": step_check(),
        "units": unit_check(meshes),
        "interiors": interior_check(meshes, mats),
        "node_names": sorted({base(o) for o in objs if o.type == "EMPTY"}),
    }
    with open(os.path.join(HERE, "check.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(report, f, indent=1, ensure_ascii=False)
    print("CHECK", json.dumps(report, ensure_ascii=False))
    # render the reimported default state with a plain sun and ground
    sc = bpy.context.scene
    sd = bpy.data.lights.new("SUN", "SUN")
    sd.energy = 3.3
    s = bpy.data.objects.new("SUN", sd)
    s.rotation_euler = Vector((.45, .62, -.64)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(s)
    me = bpy.data.meshes.new("ground")
    me.from_pydata([(-300, -300, -.03), (300, -300, -.03), (300, 300, -.03), (-300, 300, -.03)], [], [(0, 1, 2, 3)])
    sc.collection.objects.link(bpy.data.objects.new("ground", me))
    w = bpy.data.worlds.new("W")
    sc.world = w
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value, bg.inputs["Strength"].default_value = (.55, .68, .88, 1), 1.0
    cd = bpy.data.cameras.new("CAM")
    cd.lens = CAM[2]
    cam = bpy.data.objects.new("CAM", cd)
    sc.collection.objects.link(cam)
    cam.location = CAM[0]
    cam.rotation_euler = (Vector(CAM[1]) - Vector(CAM[0])).to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 32
    sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure = "Standard", "Medium High Contrast", -.55
    sc.render.resolution_x, sc.render.resolution_y = 1600, 1214
    sc.render.filepath = os.path.join(HERE, "previews", "q03b-reimport-main.png")
    bpy.ops.render.render(write_still=True)
    # higher view: the PV fins on the roof and the garage ring beneath in one frame
    cam.location = (-12.0, -40.0, 36.0)
    cam.rotation_euler = (Vector((1.5, 1.0, 5.0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cd.lens = 22
    sc.render.resolution_x, sc.render.resolution_y = 2000, 1500
    sc.render.filepath = os.path.join(HERE, "previews", "q03b-reimport-high-pv.png")
    bpy.ops.render.render(write_still=True)
    # hero unit close-up from outside the glass, no room lamps: EEVEE, then a plain material preview (Workbench)
    import math as _m
    yw = _m.radians(-21.0)
    nin = Vector((-_m.sin(yw), _m.cos(yw), 0))
    g = Vector((-8.08, -2.18, 0))
    cam.location = g - nin * 6.2 + Vector((0, 0, 10.9 + 1.6))
    cam.rotation_euler = ((g + nin * 1.8 + Vector((0, 0, 12.1))) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cd.lens, cd.clip_start = 24, .1
    sc.render.resolution_x, sc.render.resolution_y = 1600, 1000
    sc.render.filepath = os.path.join(HERE, "previews", "q03b-reimport-hero-close.png")
    bpy.ops.render.render(write_still=True)
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.light, sc.display.shading.color_type = "STUDIO", "MATERIAL"
    sc.display.shading.show_shadows = True
    sc.view_settings.look, sc.view_settings.exposure = "None", 0
    sc.render.filepath = os.path.join(HERE, "previews", "q03b-reimport-hero-matpreview.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()

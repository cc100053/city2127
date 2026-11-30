"""Q05-C resident 志乃 set, one GLB beside the accepted snow-cloud fountain (which stays as built):

  bench          the library's kit `bench` (city-kit-2127 modules.kit_prop), seat front toward -Y (glTF +Z)
  lantern        a small warm paper lantern standing on the bench's right end, lit only at night (the beat's key light)
  haru           her grandson Haru, 9 (1.32 m), a rigid-part child from `build_itsuki_set.kid()`: hips > torso > head,
                 arm.L/R, leg.L/R; yellow tee, navy shorts, black hair, white trainers
  drop           one meltwater drop (the beat drops it from her palm into the snow)

Every node starts at the origin of its own frame; the beat places them (src/devShino.ts).

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P build_shino_set.py
"""
import os
import random
import sys
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parent
MODELS = ROOT.parent
sys.path.insert(0, str(MODELS / "resident-nagi"))
sys.path.insert(0, str(MODELS / "resident-itsuki"))
sys.path.insert(0, str(MODELS))
sys.path.insert(0, str(MODELS / "city-kit-2127"))
import build_itsuki_set as K  # noqa: E402  (imports build_nagi; its palette is replaced below)
from build_nagi import ORDER, ROLES, Part, lin, material  # noqa: E402
from geo_helpers import Acc, finish_mesh, material as kit_material  # noqa: E402
import modules as M  # noqa: E402

PALETTE = {
    "res_skin": "#efc6a6", "res_hair": "#26211f", "res_face_dark": "#2a2427",
    "haru_top": "#f2cf4a", "haru_bot": "#33496f", "kid_shoe": "#f4f4f1",
    "set_lantern": "#f7e3b8", "set_lantern_frame": "#7a5a3c", "set_drop": "#cfe6ff",
}
ORDER[:] = PALETTE
ROLES.clear()
ROLES.update({name: (lin(color), .85, None, 0) for name, color in PALETTE.items()})
ROLES["set_lantern"] = (lin(PALETTE["set_lantern"]), .6, lin("#ffcf8a"), 3.0)
ROLES["set_drop"] = (lin(PALETTE["set_drop"]), .1, lin("#dfeeff"), .6)


def kit_bench(root):
    """The kit bench as the kit builds it (its accumulators are already in Blender axes), one mesh per role."""
    ctx = M.Ctx({k: Acc() for k in M.ROLES}, random.Random(5))
    M.kit_prop(ctx, "bench", 0, 0, 0, 0)
    node = bpy.data.objects.new("bench", None)
    bpy.context.collection.objects.link(node)
    node.parent = root
    tris = 0
    for role, acc in ctx.a.items():
        if not acc.v:
            continue
        rgba, emit, strength = M.ROLES[role]
        ob = finish_mesh(f"bench_{role}", acc, kit_material(f"shino_bench_{role}", rgba, .6, emit=emit, emit_strength=strength))
        bpy.context.collection.objects.link(ob)
        ob.parent = node
        tris += sum(len(p.vertices) - 2 for p in ob.data.polygons)
    return tris


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = bpy.data.objects.new("shino-set", None)
    bpy.context.collection.objects.link(root)
    materials = [material(name) for name in ORDER]
    parts = K.kid("haru", "haru_top", "haru_bot", 1.32, (0, 0, 0))
    lantern = Part("lantern", (0, 0, 0))
    lantern.prism("set_lantern_frame", (0, 0, 0), (0, 0, .02), .055, .055, 8)
    lantern.ellipsoid("set_lantern", (0, 0, .1), (.06, .06, .08), 10, 6)
    lantern.prism("set_lantern_frame", (0, 0, .175), (0, 0, .19), .03, .03, 8)
    parts.append(lantern)
    drop = Part("drop", (0, 0, 0))
    drop.ellipsoid("set_drop", (0, 0, .0), (.012, .012, .016), 6, 4)
    parts.append(drop)

    objects = {}
    for mesh in parts:
        obj = mesh.build(materials)
        bpy.context.collection.objects.link(obj)
        obj.parent = objects[mesh.parent.name] if mesh.parent else root
        obj.location = mesh.world - mesh.parent.world if mesh.parent else mesh.world
        objects[mesh.name] = obj
    bench_tris = kit_bench(root)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "shino-set.blend"))
    bpy.ops.export_scene.gltf(filepath=str(ROOT / "shino-set.glb"), export_format="GLB", export_animations=False)
    tris = bench_tris + sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objects.values())
    print("@@BUILD@@", {"tris": tris, "bench_tris": bench_tris, "nodes": len(objects) + 1, "bytes": os.path.getsize(ROOT / "shino-set.glb")})


if __name__ == "__main__":
    build()

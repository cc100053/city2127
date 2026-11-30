"""Q05-C resident 志乃 (Shino), 81, who saw Tokyo's last snow as a child: rigid parts on named nodes with a pivot at each
joint, built with the library's `build_nagi.Part` (as Aoi and Itsuki). Measured from artifacts/resident-shino/target/
character.jpg (rex's delegate pick, 2026-11-29): short soft white bob, a wide-brimmed pale straw hat with a lavender ribbon,
a loose pale lavender blouse with three-quarter sleeves, long slate grey-blue trousers, flat grey shoes, a beige cloth
bag on a strap across the body. Small and a little stooped (1.50 m, head a little large as in the sheet).

Blender Z up, front -Y (glTF +Z). Nodes (pivot at the joint):
hips > torso > head > hair, hat.worn, hairSnow, mouth.calm / mouth.smile / mouth.wistful (one shown at a time);
torso > bag (strap and bag ride on the torso); torso > upperArm.L/R > lowerArm.L/R > hand.L/R;
hand.L > hat.held (the hat in her hand; the beat shows it when hat.worn hides); hand.R > palmSnow (a pinch of snow, melts);
hips > upperLeg.L/R > lowerLeg.L/R > foot.L/R.

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P build_shino.py
  ... -P build_shino.py -- --review OUTDIR      (also renders front / three-quarter / back and the hat-and-palm pose)
"""
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Matrix

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "resident-nagi"))
from build_nagi import ORDER, ROLES, Part, lin, material  # noqa: E402

PALETTE = {
    "res_blouse": "#cdbfdc",      # pale lavender blouse
    "res_blouse_dk": "#b6a6c8",   # blouse folds, cuffs
    "res_trousers": "#6a7183",    # slate grey-blue trousers
    "res_skin": "#ecc6a8",
    "res_hair": "#e4e2df",        # soft white hair
    "res_shoe": "#8f8f8c",        # flat grey shoes
    "res_straw": "#e6d5ae",       # straw hat
    "res_ribbon": "#b39bd0",      # lavender ribbon
    "res_bag": "#d6c6a8",         # beige cloth bag and strap
    "res_face_dark": "#2c2526",   # eyes, mouths
    "res_brow": "#bdb8b2",        # pale brows
    "res_blush": "#eaa99a",
    "res_snow": "#f4f8ff",        # snow on the hair and in the palm
}
ORDER[:] = PALETTE
ROLES.clear()
ROLES.update({name: (lin(color), .85, None, 0) for name, color in PALETTE.items()})
ROLES["res_snow"] = (lin(PALETTE["res_snow"]), .6, lin("#dfe9ff"), .35)   # a faint self-light so the snow reads at night

HAT_BRIM, HAT_CROWN = .19, .105


def hat_mesh(part, c):
    """Wide-brimmed straw hat: a flat brim disc, a rounded crown, a lavender band; centred on c, brim plane at c."""
    cx, cy, cz = c
    part.prism("res_straw", (cx, cy, cz - .006), (cx, cy, cz + .006), HAT_BRIM, HAT_BRIM * .97, 16)
    part.ellipsoid("res_straw", (cx, cy, cz + .05), (HAT_CROWN, HAT_CROWN, .075), 12, 6)
    part.prism("res_ribbon", (cx, cy, cz + .006), (cx, cy, cz + .034), HAT_CROWN + .004, HAT_CROWN + .002, 16)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = bpy.data.objects.new("Shino", None)
    bpy.context.collection.objects.link(rig)
    materials = [material(name) for name in ORDER]
    parts = []

    def part(name, position, parent=None):
        result = Part(name, position, parent)
        parts.append(result)
        return result

    def find(name):
        return next(p for p in parts if p.name == name)

    hips = part("hips", (0, 0, .78))
    hips.frustum("res_trousers", (0, 0, .02), .3, .31, .2, .16, .035)
    torso = part("torso", (0, 0, .82), hips)
    # Loose blouse to the hip, slightly A-line, the upper back rounded (stoop built into the shape).
    torso.frustum("res_blouse", (0, .005, .18), .35, .27, .21, .42, .05, slope=.015, segments=2)
    torso.ellipsoid("res_blouse", (0, .06, .36), (.11, .07, .055), 8, 5)          # rounded upper back
    torso.box("res_blouse_dk", (0, -.112, .2), (.005, .004, .2), 0)                # front seam
    torso.prism("res_skin", (0, -.01, .38), (0, -.014, .43), .046, .044, 10)       # neck
    torso.ellipsoid("res_blouse_dk", (0, 0, .4), (.088, .07, .015), 10, 4)          # round neckline
    # Bag strap from the right shoulder across the chest to a small bag at the left hip.
    strap = [(-.12, -.07, .4), (.05, -.12, .2), (.16, -.1, .02)]
    for a, b in zip(strap, strap[1:]):
        torso.prism("res_bag", a, b, .011, .011, 4)
    bag = part("bag", (.17, -.08, .8), torso)
    bag.box("res_bag", (0, 0, -.05), (.06, .14, .12), .015)
    bag.box("res_blouse_dk", (0, -.075, -.03), (.055, .004, .035), .004)           # flap edge

    head = part("head", (0, -.025, 1.245), torso)
    head.prism("res_skin", (0, 0, -.04), (0, 0, .06), .046, .05, 10)
    head.ellipsoid("res_skin", (0, -.01, .13), (.106, .104, .108), 8, 6)            # soft round face
    hair = part("hair", (0, -.025, 1.245), head)
    hair.ellipsoid("res_hair", (0, .02, .165), (.118, .116, .108), 8, 6)            # crown
    for sign in (-1, 1):                                                            # bob to the jaw, framing the face
        hair.ellipsoid("res_hair", (sign * .092, .015, .1), (.03, .08, .075), 8, 5)
    hair.ellipsoid("res_hair", (0, .07, .08), (.09, .055, .09), 8, 5)               # back of the bob
    hair.ellipsoid("res_hair", (-.02, -.075, .19), (.075, .03, .028), 8, 4, Matrix.Rotation(.2, 4, "Y"))  # soft fringe
    head.ellipsoid("res_skin", (0, -.116, .12), (.012, .013, .016), 6, 4)          # nose
    for sign in (-1, 1):
        head.ellipsoid("res_face_dark", (sign * .04, -.108, .145), (.01, .006, .009), 6, 4)   # eyes (smiling, narrow)
        head.box("res_brow", (sign * .044, -.109, .172), (.026, .004, .0045), .0015,
                 Matrix.Rotation(sign * .18, 4, "Y"))                                # gently raised brows
        head.ellipsoid("res_blush", (sign * .062, -.1, .11), (.018, .006, .011), 6, 3)
        head.box("res_blush", (sign * .072, -.098, .14), (.012, .003, .002), 0, Matrix.Rotation(sign * -.4, 4, "Y"))  # crow's feet
    for name, size, z in (("mouth.calm", (.018, .007, .0035), .07), ("mouth.smile", (.024, .007, .0045), .07),
                          ("mouth.wistful", (.016, .007, .0035), .066)):
        m = part(name, (0, -.11, 1.245 + z + .01), head)
        m.ellipsoid("res_face_dark", (0, 0, 0), size, 6, 4)
        if name != "mouth.calm":                                                     # corners up (smile) or down (wistful)
            lift = .004 if name == "mouth.smile" else -.003
            for sign in (-1, 1):
                m.ellipsoid("res_face_dark", (sign * (.019 if name == "mouth.smile" else .014), 0, lift), (.005, .005, .0035), 5, 3)
    worn = part("hat.worn", (0, -.025, 1.245 + .215), head)                            # brim just above the ears
    hat_mesh(worn, (0, 0, 0))
    flakes = part("hairSnow", (0, -.025, 1.245), head)                                # snow settling on the hair (runtime scales it in)
    for x, y, z in ((-.05, .0, .27), (.04, .03, .265), (.0, -.05, .255), (-.08, .05, .2), (.085, .02, .2), (.02, .08, .23),
                    (-.03, .09, .17), (.06, -.04, .245)):
        flakes.ellipsoid("res_snow", (x, y, z), (.022, .022, .013), 5, 3)

    for sign, side in ((1, "L"), (-1, "R")):
        x = sign * .085
        upper = part(f"upperLeg.{side}", (x, 0, .76), hips)
        upper.prism("res_trousers", (0, 0, -.35), (0, 0, .02), .058, .08, 6)
        lower = part(f"lowerLeg.{side}", (x, 0, .41), upper)
        lower.prism("res_trousers", (0, 0, -.33), (0, 0, .01), .056, .06, 6)        # straight long trousers to the ankle
        foot = part(f"foot.{side}", (x, 0, .07), lower)
        foot.ellipsoid("res_skin", (0, 0, .0), (.03, .03, .02), 6, 3)                # a sliver of ankle
        foot.ellipsoid("res_shoe", (0, -.04, -.035), (.048, .105, .03), 8, 5, n=2.6)

        ax = sign * .16
        arm = part(f"upperArm.{side}", (ax, 0, 1.17), torso)
        arm.prism("res_blouse", (0, 0, -.24), (0, 0, -.02), .052, .06, 6)            # loose sleeve
        arm.ellipsoid("res_blouse", (-sign * .01, 0, -.03), (.058, .062, .04), 8, 6)
        fore = part(f"lowerArm.{side}", (ax, 0, .93), arm)
        fore.prism("res_blouse_dk", (0, 0, -.09), (0, 0, .0), .054, .052, 6)          # three-quarter sleeve end
        fore.prism("res_skin", (0, 0, -.2), (0, 0, -.08), .03, .036, 6)
        hand = part(f"hand.{side}", (ax, 0, .72), fore)
        hand.ellipsoid("res_skin", (0, 0, -.05), (.036, .018, .062), 8, 5)
        hand.ellipsoid("res_skin", (-sign * .03, -.011, -.038), (.016, .018, .036), 6, 4)

    held = part("hat.held", (.16, -.05, .66), find("hand.L"))                      # brim vertical, crown out to the front
    hat_mesh(held, (0, 0, 0))
    held_obj_rot = Matrix.Rotation(math.pi / 2, 4, "X")
    snow = part("palmSnow", (-.16, -.03, .67), find("hand.R"))                      # on the palm (palm faces -y when raised)
    snow.ellipsoid("res_snow", (0, 0, .015), (.042, .042, .03), 7, 4)          # a small mound (z up once placed on the palm)
    snow.ellipsoid("res_snow", (.015, .01, .035), (.022, .022, .02), 6, 3)

    objects = {}
    for mesh in parts:
        obj = mesh.build(materials)
        bpy.context.collection.objects.link(obj)
        obj.parent = objects[mesh.parent.name] if mesh.parent else rig
        obj.location = mesh.world - mesh.parent.world if mesh.parent else mesh.world
        objects[mesh.name] = obj
    objects["hat.held"].rotation_euler = held_obj_rot.to_euler()
    for name in HIDDEN:
        objects[name].hide_render = objects[name].hide_viewport = True
    return rig, objects


HIDDEN = ("mouth.smile", "mouth.wistful", "hat.held", "hairSnow", "palmSnow")   # rest: hat on, calm mouth, no snow


def export(rig, objects):
    for name in HIDDEN:
        objects[name].hide_render = objects[name].hide_viewport = False  # export everything; the runtime picks what shows
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "resident-shino.blend"))
    bpy.ops.export_scene.gltf(filepath=str(ROOT / "resident-shino.glb"), export_format="GLB", export_animations=False)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objects.values())
    print("@@BUILD@@", {"tris": tris, "nodes": len(objects), "bytes": os.path.getsize(ROOT / "resident-shino.glb")})


def review(rig, objects, out):
    sys.argv[:] = [sys.argv[0], "--", out]
    import review_nagi as R
    sc, cam = R.setup()
    for az, n in ((0, "front"), (35, "q3"), (180, "back")):
        R.shot(sc, cam, f"turn-{n}", az, scale=1.85, cz=.78)
    R.shot(sc, cam, "head-front", 0, w=700, h=700, scale=.6, cz=1.45, el=4)
    # Hat to the chest in the left hand, right palm out with snow, snow on the hair, wistful smile (K2/K3).
    for name in ("hat.worn", "mouth.calm"):
        objects[name].hide_render = True
    for name in ("hat.held", "hairSnow", "palmSnow", "mouth.smile"):
        objects[name].hide_render = False
    for name, rot in (("upperArm.L", (-.9, 0, -.35)), ("lowerArm.L", (-1.35, 0, 0)), ("upperArm.R", (-.75, 0, .15)),
                      ("lowerArm.R", (-.6, 0, 0)), ("hand.R", (0, -1.4, 0))):
        objects[name].rotation_euler = rot
    bpy.context.view_layer.update()
    R.shot(sc, cam, "pose-hat-palm", 25, scale=2.0, cz=.9)


if __name__ == "__main__":
    rig, objects = build()
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if "--review" in argv:
        review(rig, objects, argv[argv.index("--review") + 1])
    else:
        export(rig, objects)

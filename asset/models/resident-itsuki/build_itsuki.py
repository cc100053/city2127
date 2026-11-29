"""Q05-B resident 樹 (Itsuki), the giant leaf's plant doctor: rigid parts on named nodes with a pivot at each joint, built
with the library's `build_nagi.Part` (as Aoi). Measured from artifacts/resident-itsuki/target/character.jpg (rex's
delegate pick, 2026-11-29): sage work jacket with rolled cuffs over a white tee, khaki trousers, sage boots with white
soles, dark hair in a low ponytail, a tan tool belt carrying a soft brush, a slim thermometer and a tape measure.

Blender Z up, front -Y (glTF +Z). Height ≈ 1.66 m, head a little large as in the sheet.
Nodes (pivot at the joint): hips > torso > head > mouth.calm / mouth.smile / mouth.open (one shown at a time);
hips > upperLeg.L/R > lowerLeg.L/R > foot.L/R; torso > upperArm.L/R > lowerArm.L/R > hand.L/R;
hand.R > brush (held, hidden by default); hand.L > thermo > thermo.36 / thermo.27 (display digits, swapped at runtime);
hips > belt.brush / belt.thermo (the holstered copies; the beat hides one when the hand copy shows).

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P build_itsuki.py
  ... -P build_itsuki.py -- --review OUTDIR      (also renders front / three-quarter / back and a held-props pose)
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
    "res_jacket": "#9fb09a",      # sage work jacket
    "res_cuff": "#b9c7b3",        # rolled cuffs, collar edge (lighter sage)
    "res_tee": "#f2f1ec",         # white tee at the collar, boot soles
    "res_trousers": "#cdbb9c",    # khaki trousers
    "res_belt": "#a58d72",        # tan belt, holster
    "res_skin": "#efc6a6",
    "res_hair": "#3a3431",
    "res_shoe": "#93a58f",        # sage boots
    "res_face_dark": "#2a2427",   # eyes, mouths
    "res_wood": "#9b7650",        # brush handle
    "res_bristle": "#e6d7b4",
    "res_metal": "#cfd3d4",       # thermometer body, tape case trim
    "res_tape": "#e6c24a",        # tape measure (yellow)
    "res_display": "#1f3330",     # thermometer screen
    "res_digit": "#ffd9a0",       # lit digits (warm amber, clear of the hologram cyan)
    "res_blush": "#f2aa9c",       # cheeks
}
ORDER[:] = PALETTE
ROLES.clear()
ROLES.update({name: (lin(color), .85, None, 0) for name, color in PALETTE.items()})
ROLES["res_digit"] = (lin(PALETTE["res_digit"]), .5, lin(PALETTE["res_digit"]), 2.2)

# Seven-segment layout in a 1 x 2 cell: segment -> (x0, z0, x1, z1) in cell units.
SEGMENTS = {"a": (0, 2, 1, 2), "b": (1, 1, 1, 2), "c": (1, 0, 1, 1), "d": (0, 0, 1, 0), "e": (0, 0, 0, 1), "f": (0, 1, 0, 2), "g": (0, 1, 1, 1)}
DIGITS = {"2": "abged", "3": "abgcd", "6": "afgedc", "7": "abc"}


def digits(part, text, origin, cell=.0062, gap=.003, y=-.0112):
    """Lit seven-segment digits on the thermometer screen, then a small degree ring and a 'C'."""
    x = origin[0]
    for ch in text:
        for seg in DIGITS[ch]:
            x0, z0, x1, z1 = SEGMENTS[seg]
            a = (x + x0 * cell, origin[1] + z0 * cell)
            b = (x + x1 * cell, origin[1] + z1 * cell)
            part.box("res_digit", ((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2),
                     (abs(b[0] - a[0]) + .0012, .0012, abs(b[1] - a[1]) + .0012), 0)
        x += cell + gap
    part.box("res_digit", (x + .0008, y, origin[1] + 1.8 * cell), (.0016, .0012, .0016), 0)  # degree mark
    x += .003
    for seg in "afed":                                                                       # 'C'
        x0, z0, x1, z1 = SEGMENTS[seg]
        a, b = (x + x0 * cell, origin[1] + z0 * cell), (x + x1 * cell, origin[1] + z1 * cell)
        part.box("res_digit", ((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2), (abs(b[0] - a[0]) + .0012, .0012, abs(b[1] - a[1]) + .0012), 0)


def brush_mesh(part, c, axis="z"):
    """Soft short-handled brush: wooden handle, metal ferrule, a flat block of pale bristles; the handle runs along -z."""
    cx, cy, cz = c
    part.prism("res_wood", (cx, cy, cz - .1), (cx, cy, cz + .03), .012, .014, 8)
    part.box("res_metal", (cx, cy, cz + .05), (.066, .024, .04), .003)
    part.box("res_bristle", (cx, cy, cz + .1), (.07, .02, .065), .005)


def thermo_mesh(part, c):
    """Slim handheld thermometer: a pale body, a dark screen facing -y, a probe below."""
    cx, cy, cz = c
    part.box("res_metal", (cx, cy, cz), (.046, .018, .13), .005)
    part.box("res_display", (cx, cy - .0095, cz + .03), (.037, .002, .044), 0)
    part.prism("res_metal", (cx, cy, cz - .065), (cx, cy, cz - .12), .0035, .0015, 6)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = bpy.data.objects.new("Itsuki", None)
    bpy.context.collection.objects.link(rig)
    materials = [material(name) for name in ORDER]
    parts = []

    def part(name, position, parent=None):
        result = Part(name, position, parent)
        parts.append(result)
        return result

    hips = part("hips", (0, 0, .86))
    hips.frustum("res_trousers", (0, 0, .03), .3, .31, .2, .2, .035)
    # Belt over the jacket at the waist, as in the sheet: tape pouch on the left hip, brush holster on the right.
    hips.box("res_belt", (0, 0, .135), (.335, .238, .042), .008)
    hips.box("res_belt", (0, -.12, .135), (.05, .006, .034), .002)           # buckle plate
    hips.box("res_metal", (0, -.124, .135), (.026, .004, .02), .001)
    hips.box("res_belt", (.15, -.06, .1), (.05, .075, .08), .006)            # tape pouch (left hip)
    hips.prism("res_tape", (.178, -.06, .105), (.19, -.06, .105), .03, .03, 10)
    hips.box("res_metal", (.18, -.06, .105), (.012, .03, .02), .002)
    hb = part("belt.brush", (-.16, -.06, .99), hips)                          # holstered brush, right hip, bristles up
    hb.box("res_belt", (0, 0, -.07), (.06, .05, .09), .006)
    brush_mesh(hb, (0, -.012, -.04))
    ht = part("belt.thermo", (.075, -.125, .99), hips)                        # thermometer clipped at the front left
    thermo_mesh(ht, (0, 0, -.045))

    torso = part("torso", (0, 0, .92), hips)
    torso.frustum("res_jacket", (0, 0, .17), .33, .35, .22, .44, .05, slope=.02, segments=2)
    torso.box("res_jacket", (0, 0, -.03), (.33, .225, .1), .02)               # jacket skirt to the hip, under the belt
    torso.box("res_cuff", (0, -.116, .18), (.008, .006, .36), 0)              # placket
    for sign in (-1, 1):
        torso.box("res_tee", (sign * .09, -.113, .09), (.006, .004, .06), 0, None)  # pocket slits (pale, as in the sheet)
    torso.prism("res_tee", (0, -.005, .36), (0, -.005, .42), .074, .07, 12)  # white tee at the neck
    torso.ellipsoid("res_cuff", (0, .01, .4), (.105, .095, .022), 14, 6)    # collar ring
    for sign in (-1, 1):                                                       # open collar points over the tee
        torso.box("res_cuff", (sign * .04, -.085, .39), (.045, .01, .035), .003, Matrix.Rotation(sign * .5, 4, "Y"))

    head = part("head", (0, 0, 1.325), torso)
    head.prism("res_skin", (0, 0, -.08), (0, 0, .14), .052, .055, 12)
    head.ellipsoid("res_skin", (0, -.01, .185), (.12, .12, .148), 12, 9)      # face: narrower, soft chin
    head.ellipsoid("res_hair", (0, .028, .222), (.134, .13, .146), 12, 9)      # hair cap over the crown and back
    for sign in (-1, 1):                                                       # side locks framing the face to the cheek
        head.ellipsoid("res_hair", (sign * .112, -.01, .225), (.03, .07, .07), 8, 6)
    head.ellipsoid("res_hair", (.025, -.078, .29), (.11, .045, .05), 10, 6, Matrix.Rotation(-.28, 4, "Y"))  # side-swept fringe
    head.ellipsoid("res_hair", (0, .13, .1), (.05, .045, .055), 10, 7)          # low ponytail knot at the nape
    head.ellipsoid("res_hair", (0, .15, .035), (.034, .032, .06), 8, 6)
    head.prism("res_cuff", (0, .128, .135), (0, .135, .15), .028, .028, 8)      # hair tie
    head.ellipsoid("res_skin", (0, -.126, .162), (.013, .014, .018), 8, 5)     # small nose
    for sign in (-1, 1):
        head.ellipsoid("res_face_dark", (sign * .047, -.12, .198), (.0125, .007, .017), 8, 5)  # eyes
        head.box("res_face_dark", (sign * .06, -.119, .214), (.012, .004, .004), 0, Matrix.Rotation(sign * -.5, 4, "Y"))  # lash flick
        head.box("res_hair", (sign * .05, -.121, .236), (.032, .005, .0045), .0015, Matrix.Rotation(sign * .1, 4, "Y"))  # soft brows, outer ends a touch lower
        head.ellipsoid("res_blush", (sign * .072, -.108, .148), (.022, .006, .013), 8, 4)  # cheeks
    for name, size, z in (("mouth.calm", (.022, .008, .004), .118), ("mouth.smile", (.028, .008, .005), .118), ("mouth.open", (.02, .008, .013), .116)):
        m = part(name, (0, -.122, 1.325 + z), head)
        m.ellipsoid("res_face_dark", (0, 0, 0), size, 8, 5)
        if name == "mouth.smile":                                                # upturned corners
            for sign in (-1, 1):
                m.ellipsoid("res_face_dark", (sign * .022, 0, .004), (.006, .005, .004), 6, 4)

    for sign, side in ((1, "L"), (-1, "R")):
        x = sign * .095
        upper = part(f"upperLeg.{side}", (x, 0, .84), hips)
        upper.prism("res_trousers", (0, 0, -.39), (0, 0, .02), .06, .085, 8)
        lower = part(f"lowerLeg.{side}", (x, 0, .45), upper)
        lower.prism("res_trousers", (0, 0, -.34), (0, 0, .01), .052, .062, 8)
        lower.prism("res_shoe", (0, 0, -.36), (0, 0, -.25), .054, .056, 8)     # boot shaft
        foot = part(f"foot.{side}", (x, 0, .08), lower)
        foot.ellipsoid("res_shoe", (0, -.045, -.025), (.058, .12, .045), 10, 6, n=2.8)
        foot.box("res_tee", (0, -.045, -.068), (.11, .23, .014), .005)         # white sole

        ax = sign * .182
        arm = part(f"upperArm.{side}", (ax, 0, 1.29), torso)
        arm.prism("res_jacket", (0, 0, -.25), (0, 0, -.03), .05, .062, 8)
        arm.ellipsoid("res_jacket", (-sign * .01, 0, -.035), (.06, .064, .042), 10, 7)
        fore = part(f"lowerArm.{side}", (ax, 0, 1.03), arm)
        fore.prism("res_cuff", (0, 0, -.07), (0, 0, .01), .056, .06, 8)     # rolled cuff just below the elbow
        fore.prism("res_skin", (0, 0, -.2), (0, 0, -.06), .034, .04, 8)     # bare forearm
        hand = part(f"hand.{side}", (ax, 0, .82), fore)
        hand.ellipsoid("res_skin", (0, 0, -.055), (.04, .02, .07), 10, 6)
        hand.ellipsoid("res_skin", (-sign * .034, -.012, -.042), (.018, .02, .04), 8, 5)

    br = part("brush", (-.182, -.01, .76), [p for p in parts if p.name == "hand.R"][0])  # held brush: grip in the palm, bristles up
    brush_mesh(br, (0, -.01, .0))
    # Held thermometer, gripped in the fist and reaching past the fingers (rest: pointing down; raised: up), screen to the front.
    th = part("thermo", (.182, -.02, .765), [p for p in parts if p.name == "hand.L"][0])
    thermo_mesh(th, (0, 0, -.11))
    for text in ("36", "27"):
        d = part(f"thermo.{text}", (.182, -.02, .765 - .11 + .03 - .0062), th)
        digits(d, text, (-.0145, .0))

    objects = {}
    for mesh in parts:
        obj = mesh.build(materials)
        bpy.context.collection.objects.link(obj)
        obj.parent = objects[mesh.parent.name] if mesh.parent else rig
        obj.location = mesh.world - mesh.parent.world if mesh.parent else mesh.world
        objects[mesh.name] = obj
    for name in ("brush", "thermo", "mouth.smile", "mouth.open", "thermo.27"):  # rest: tools holstered, calm mouth, 36℃
        objects[name].hide_render = objects[name].hide_viewport = True
    return rig, objects


def export(rig, objects):
    for name in ("brush", "thermo", "mouth.smile", "mouth.open", "thermo.27"):
        objects[name].hide_render = objects[name].hide_viewport = False  # export everything; the runtime picks what shows
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "resident-itsuki.blend"))
    bpy.ops.export_scene.gltf(filepath=str(ROOT / "resident-itsuki.glb"), export_format="GLB", export_animations=False)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objects.values())
    print("@@BUILD@@", {"tris": tris, "nodes": len(objects), "bytes": os.path.getsize(ROOT / "resident-itsuki.glb")})


def review(rig, objects, out):
    sys.path.insert(0, str(ROOT.parent / "resident-nagi"))
    sys.argv[:] = [sys.argv[0], "--", out]
    import review_nagi as R
    sc, cam = R.setup()
    for az, n in ((0, "front"), (35, "q3"), (180, "back")):
        R.shot(sc, cam, f"turn-{n}", az, scale=2.0, cz=.86)
    R.shot(sc, cam, "head-front", 0, w=700, h=700, scale=.6, cz=1.5, el=4)
    # Held props: brush up in the right hand (K3), thermometer shown to the camera in the left (K4, 27℃).
    for name in ("belt.brush", "belt.thermo", "thermo.36", "mouth.calm"):
        objects[name].hide_render = True
    for name in ("brush", "thermo", "thermo.27", "mouth.smile"):
        objects[name].hide_render = False
    bpy.context.view_layer.update()
    R.shot(sc, cam, "thermo-close", 0, w=500, h=500, scale=.16, cx=.182, cz=.65, el=0)
    for name, rx in (("upperArm.R", -2.6), ("lowerArm.R", -.5), ("upperArm.L", -.5), ("lowerArm.L", -1.2)):
        objects[name].rotation_euler = (rx, 0, 0)
    bpy.context.view_layer.update()
    R.shot(sc, cam, "pose-props", 25, scale=2.3, cz=1.0)


if __name__ == "__main__":
    rig, objects = build()
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if "--review" in argv:
        review(rig, objects, argv[argv.index("--review") + 1])
    else:
        export(rig, objects)

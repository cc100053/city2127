"""Q05-B resident 樹 set: the leaf-tip repair and the two children, one GLB on top of the accepted leaf (which stays as built;
the local mist gap is a runtime fade of the leaf's own mist vertex alpha, src/devItsuki.ts). Model frame = the leaf's (lot
centre (-210, 0, -135), no rotation); coordinates below are three.js world points measured on q05b-breathing-leaf-2127.glb
(leaf_rim / leaf_u vertices) and converted here.

Nodes:
  tip_crust          white salt crust along the lowest tip's rim (both edges, ~1.8 m back from the tip); K2–K3, brushed off in K3
  tip_trickle.0..6   blue water running down the underside from the nearest vein end to the tip, revealed one by one in K3
  step_stool         her three-step folding stool (1.0 m) under the tip (the walk there is 2.9 m below the tip's rim); she steps up for K3
  kid.A / kid.B      two children (≈ 1.1 / 1.2 m) as rigid-part rigs: hips > torso > head, arm.L/R, leg.L/R (pivots at joints)

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P build_itsuki_set.py
"""
import math
import os
import sys
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "resident-nagi"))
from build_nagi import ORDER, ROLES, Part, lin, material  # noqa: E402

LOT = (-210.0, -135.0)
PALETTE = {
    "set_salt": "#f4f2ea",
    "set_salt_d": "#d9d5c8",
    "set_trickle": "#5cb8ff",
    "res_skin": "#efc6a6", "res_hair": "#3a3431", "res_face_dark": "#2a2427",
    "kid_a_top": "#e8a35a", "kid_a_bot": "#5d6f8c",   # orange tee, blue shorts
    "kid_b_top": "#8db6d9", "kid_b_bot": "#3f5a78",   # light-blue tee, navy skirt
    "kid_shoe": "#f2f1ec",
    "set_stool": "#eef0ee", "set_stool_top": "#9fb09a",
}
ORDER[:] = PALETTE
ROLES.clear()
ROLES.update({name: (lin(color), .85, None, 0) for name, color in PALETTE.items()})
ROLES["set_trickle"] = (lin(PALETTE["set_trickle"]), .3, lin("#5aa8ff"), 6.0)

# Rim of the lowest tip (three.js world, lower edge), from the south edge round the tip to the north edge.
RIM = [(-232.76, 3.24, -130.99), (-233.11, 2.97, -130.43), (-233.41, 2.72, -129.88), (-233.67, 2.52, -129.41),
       (-233.85, 2.67, -129.08), (-233.52, 2.63, -128.89), (-233.06, 3.02, -128.63), (-232.51, 3.46, -128.32)]
# The stool stands on the outer walk under the tip (ground y measured at run time ≈ -0.35; the beat places it).
STOOL_H = 1.0

# Underside path from the nearest vein end down to the tip.
TRICKLE = [(-232.222, 4.132, -129.781), (-232.379, 4.005, -129.496), (-232.704, 3.719, -129.656), (-232.868, 3.574, -129.356),
           (-233.185, 3.298, -129.531), (-233.358, 3.128, -129.217), (-233.666, 2.515, -129.406)]


def b(p):
    """three.js world point -> Blender coordinates in the leaf's model frame."""
    x, y, z = p
    return (x - LOT[0], -(z - LOT[1]), y)


def kid(name, top, bot, height, at):
    """A child as rigid parts (Aoi's proportions scaled to `height`, head larger): hips > torso > head; arms and legs."""
    s = height / 1.66
    parts = []

    def part(n, pos, parent=None):
        r = Part(f"{name}.{n}" if n != "root" else name, (at[0] + pos[0] * s, at[1] + pos[1] * s, at[2] + pos[2] * s), parent)
        parts.append(r)
        return r

    hips = part("hips", (0, 0, .86))
    hips.frustum(bot, (0, 0, -.02 * s), .3 * s, .3 * s, .2 * s, .16 * s, .03 * s)
    torso = part("torso", (0, 0, .92), hips)
    torso.frustum(top, (0, 0, .17 * s), .32 * s, .34 * s, .21 * s, .42 * s, .04 * s, slope=.015 * s)
    head = part("head", (0, 0, 1.32), torso)
    hs = s * 1.25                                                            # children: bigger heads
    head.prism("res_skin", (0, 0, -.05 * s), (0, 0, .08 * s), .05 * s, .05 * s, 8)
    head.ellipsoid("res_skin", (0, -.01 * hs, .17 * hs), (.12 * hs, .12 * hs, .14 * hs), 12, 8)
    head.ellipsoid("res_hair", (0, .03 * hs, .21 * hs), (.13 * hs, .125 * hs, .135 * hs), 12, 8)
    for sign in (-1, 1):
        head.ellipsoid("res_face_dark", (sign * .045 * hs, -.118 * hs, .19 * hs), (.012 * hs, .007 * hs, .014 * hs), 6, 4)
    head.ellipsoid("res_face_dark", (0, -.118 * hs, .12 * hs), (.025 * hs, .007 * hs, .008 * hs), 6, 4)  # smile
    for sign, side in ((1, "L"), (-1, "R")):
        leg = part(f"leg.{side}", (sign * .09, 0, .82), hips)
        leg.prism(bot, (0, 0, -.42 * s), (0, 0, .02 * s), .06 * s, .075 * s, 8)
        leg.prism("res_skin", (0, 0, -.76 * s), (0, 0, -.4 * s), .045 * s, .05 * s, 8)
        leg.ellipsoid("kid_shoe", (0, -.04 * s, -.79 * s), (.06 * s, .11 * s, .04 * s), 8, 5)
        arm = part(f"arm.{side}", (sign * .19, 0, 1.28), torso)
        arm.prism(top, (0, 0, -.16 * s), (0, 0, -.02 * s), .05 * s, .06 * s, 8)
        arm.prism("res_skin", (0, 0, -.5 * s), (0, 0, -.15 * s), .036 * s, .04 * s, 8)
        arm.ellipsoid("res_skin", (0, 0, -.55 * s), (.04 * s, .025 * s, .06 * s), 8, 5)
    return parts


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = bpy.data.objects.new("itsuki-set", None)
    bpy.context.collection.objects.link(root)
    materials = [material(name) for name in ORDER]
    parts = []

    crust = Part("tip_crust", b(RIM[3]))
    o = crust.world
    for k in range(len(RIM) - 1):                                           # lumps along each rim segment, thinning away from the tip
        p0, p1 = b(RIM[k]), b(RIM[k + 1])
        for q in range(7):                                                   # overlapping flat flakes: a chalky crust, not beads
            u = (q + .5) / 7
            p = tuple(p0[i] + (p1[i] - p0[i]) * u - o[i] for i in range(3))
            fade = max(0, 1 - abs((k + u) - 3) / 4.2)
            r = .045 + .05 * fade
            jitter = ((k * 7 + q) * 37 % 11) / 11 - .5
            crust.ellipsoid("set_salt" if (k * 7 + q) % 3 else "set_salt_d", (p[0] + .02 * jitter, p[1] - .02 * jitter, p[2] - .02),
                            (r * 1.5, r * 1.25, r * .45), 7, 4)
    parts.append(crust)
    for k in range(len(TRICKLE) - 1):                                        # one node per stretch, revealed in order
        seg = Part(f"tip_trickle.{k}", b(TRICKLE[k]))
        p0, p1 = b(TRICKLE[k]), b(TRICKLE[k + 1])
        rel = tuple(p1[i] - p0[i] for i in range(3))
        seg.prism("set_trickle", (0, 0, -.035), (rel[0], rel[1], rel[2] - .035), .045, .045, 6)
        seg.ellipsoid("set_trickle", (rel[0], rel[1], rel[2] - .035), (.055, .055, .055), 6, 4)
        parts.append(seg)
    stool = Part("step_stool", (0, 0, 0))                                 # placed by the beat (src/devItsuki.ts)
    for sx in (-1, 1):
        for sy in (-1, 1):
            stool.prism("set_stool", (sx * .17, sy * .11, 0), (sx * .14, sy * .09, STOOL_H - .03), .016, .014, 6)
    stool.box("set_stool_top", (0, 0, STOOL_H - .018), (.4, .3, .036), .01)
    for k, z in enumerate((.34, .67)):                                       # two lower steps, stepping back
        stool.box("set_stool", (0, -.1 + .05 * k, z), (.34, .14, .03), .005)
    parts.append(stool)
    # The children start at the origin of the model frame; the beat places and walks them (src/devItsuki.ts).
    parts += kid("kid.A", "kid_a_top", "kid_a_bot", 1.12, (0, 0, 0))
    parts += kid("kid.B", "kid_b_top", "kid_b_bot", 1.22, (0, 0, 0))

    objects = {}
    for mesh in parts:
        obj = mesh.build(materials)
        bpy.context.collection.objects.link(obj)
        obj.parent = objects[mesh.parent.name] if mesh.parent else root
        obj.location = mesh.world - mesh.parent.world if mesh.parent else mesh.world
        objects[mesh.name] = obj
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "itsuki-set.blend"))
    bpy.ops.export_scene.gltf(filepath=str(ROOT / "itsuki-set.glb"), export_format="GLB", export_animations=False)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objects.values())
    print("@@BUILD@@", {"tris": tris, "nodes": len(objects), "bytes": os.path.getsize(ROOT / "itsuki-set.glb")})


if __name__ == "__main__":
    build()

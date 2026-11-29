"""Gen's scene props (Q05-A reverse-AC tower, resident scene): the child with a paper pinwheel, a dust film for one louvre bay and the
night headlamp beam. Each prop is a root-level node with its own pivot; src/devGen.ts places them in the world.

Re-run headless (Blender 5.2):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P build_gen_set.py
Writes gen-set.blend and gen-set.glb next to this file. Real metres, facing Blender -Y (= glTF/three +Z), mesh builder build_nagi.Part.

Nodes (pivots at joints, rest rotations zero):
  kid (feet) > kid_torso (waist) > kid_head (neck) ; kid_torso > kid_arm.L / kid_arm.R (shoulders) ; kid_arm.R > pinwheel (hand)
  pinwheel > pinwheel_blades (hub; spins about its local Y, the glTF axis pointing out of the blades toward -Z three)
  dust: a 1.0 x 0.5 m blotchy dust film in its own XY plane (+Z three out of the louvre), pivot at its left edge centre, so code can
        shrink scale.x from the right as the cloth clears it; its material res_dust is drawn transparent at runtime.
  beam: headlamp light cone, 2.4 m along -Y Blender (+Z three), apex at the origin; res_beam is drawn additive at runtime.
The child is a reusable small rigid character (1.15 m) for any scene that needs one: build_kid() returns its parts.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "resident-nagi"))
import build_nagi as N  # noqa: E402

lin = N.lin
ROLES = {
    "res_kid_skin": (lin("#e8bd9c"), .85, None, 0),
    "res_kid_hair": (lin("#3b2a22"), 1.0, None, 0),     # dark brown bowl cut (day-wipe target)
    "res_kid_shirt": (lin("#58c4a8"), .9, None, 0),      # bright tie-dye T-shirt: teal base
    "res_kid_dye": (lin("#f09a52"), .9, None, 0),        # orange tie-dye bands, shorts
    "res_kid_shoe": (lin("#f2f0ea"), .8, None, 0),
    "res_face_dark": (lin("#2b2523"), .7, None, 0),
    "res_paper_r": (lin("#e2534a"), .7, None, 0),       # pinwheel blades: red, yellow, blue, green
    "res_paper_y": (lin("#f2cc4a"), .7, None, 0),
    "res_paper_b": (lin("#4a8fe0"), .7, None, 0),
    "res_paper_g": (lin("#5cbf6a"), .7, None, 0),
    "res_stick": (lin("#c8a272"), .8, None, 0),
    "res_dust": (lin("#7a6c5a"), 1.0, None, 0),         # grey-brown dust (runtime: transparent, opacity animated)
    "res_beam": (lin("#fff1c8"), 1.0, lin("#fff1c8"), 1.0),  # headlamp beam (runtime: additive)
}


def build_kid(node):
    """A 1.15 m child, facing -Y: legs and shoes on the root, torso, big head with a bowl cut, two arms; returns the right hand point."""
    kid = node("kid", (0, 0, 0))
    for s in (1, -1):
        kid.prism("res_kid_skin", (s * .055, 0, .50), (s * .055, 0, .07), .040, .034, u=6)      # bare legs
        kid.prism("res_kid_dye", (s * .055, 0, .58), (s * .055, 0, .40), .058, .056, u=6)        # shorts
        kid.ellipsoid("res_kid_shoe", (s * .055, -.025, .035), (.045, .085, .035), 6, 4)
    torso = node("kid_torso", (0, 0, .56), "kid")
    torso.frustum("res_kid_shirt", (0, 0, .15), .23, .24, .15, .32, .03)                       # T-shirt, .56 -> .88
    for z in (.06, .16, .26):
        torso.box("res_kid_dye", (0, 0, z), (.246, .156, .028), 0)                                  # tie-dye bands round the shirt
    head = node("kid_head", (0, 0, .88), "kid_torso")
    head.prism("res_kid_skin", (0, 0, -.02), (0, 0, .05), .035, .035, u=6)
    head.ellipsoid("res_kid_skin", (0, -.005, .14), (.098, .095, .105), 10, 7, n=2.3)             # head .88 -> 1.13
    head.ellipsoid("res_kid_hair", (0, .012, .175), (.106, .102, .088), 10, 6, n=2.2)             # bowl cut: crown and back
    head.box("res_kid_hair", (0, -.085, .215), (.15, .03, .05), .012)                              # fringe
    for s in (1, -1):
        head.ellipsoid("res_face_dark", (s * .036, -.094, .145), (.012, .006, .015), 4, 3)          # big eyes
        head.ellipsoid("res_kid_skin", (s * .098, 0, .135), (.016, .02, .026), 4, 3)                # ears
    head.box("res_face_dark", (0, -.097, .095), (.034, .006, .010), 0)                             # open happy mouth
    hand = {}
    for s, side in ((1, "L"), (-1, "R")):
        sh = Vector((s * .135, 0, .84))
        arm = node(f"kid_arm.{side}", sh, "kid_torso")
        arm.ellipsoid("res_kid_shirt", (0, 0, 0), (.042, .042, .042), 6, 4)                        # sleeve
        arm.prism("res_kid_skin", (0, 0, -.03), (0, 0, -.30), .030, .026, u=6)
        arm.ellipsoid("res_kid_skin", (0, -.005, -.33), (.030, .026, .036), 6, 4)                 # fist
        hand[side] = sh + Vector((0, -.005, -.33))
    return hand["R"]


def build_pinwheel(node, at):
    """Paper pinwheel on a 0.45 m stick held upright in the fist; four curled blades on a hub at the top."""
    pw = node("pinwheel", at, "kid_arm.R")
    pw.prism("res_stick", (0, 0, -.05), (0, 0, .42), .008, .008, u=5)
    hub = Vector((0, -.02, .42))
    blades = node("pinwheel_blades", at + hub, "pinwheel")
    blades.ellipsoid("res_stick", (0, -.006, 0), (.012, .012, .012), 5, 3)
    for k, role in enumerate(("res_paper_r", "res_paper_y", "res_paper_b", "res_paper_g")):
        a = k * math.pi / 2
        # one blade: a triangle from the hub out to the tip, folded forward at its outer corner (the paper curl)
        r = .11
        tip = Vector((math.cos(a) * r, 0, math.sin(a) * r))
        side = Vector((math.cos(a + math.pi / 2) * r * .55, 0, math.sin(a + math.pi / 2) * r * .55))
        bm, v = blades.bm, blades.bm.verts
        p0, p1, p2 = v.new((0, 0, 0)), v.new(tip), v.new(tip * .55 + side + Vector((0, -.035, 0)))
        q0, q1, q2 = v.new((0, .002, 0)), v.new(tip + Vector((0, .002, 0))), v.new(tip * .55 + side + Vector((0, -.033, 0)))
        bm.faces.new((p0, p1, p2)); bm.faces.new((q0, q2, q1))
        blades._tag(role)


def build_dust(node):
    """Blotchy dust film: a pale base sheet and darker blotches, all on one plane, pivot at the left edge centre."""
    d = node("dust", (0, 0, 0))
    W, H = 1.0, .62
    d.box("res_dust", (W / 2, 0, 0), (W, .004, H), 0)
    import random
    rnd = random.Random(5)
    for _ in range(12):
        x, z = rnd.uniform(.08, W - .08), rnd.uniform(-H / 2 + .06, H / 2 - .06)
        d.ellipsoid("res_dust", (x, -.004, z), (rnd.uniform(.07, .14), .003, rnd.uniform(.04, .09)), 6, 3)


def build_beam(node):
    b = node("beam", (0, 0, 0))
    bmesh.ops.create_cone(b.bm, cap_ends=False, segments=12, radius1=.02, radius2=.55, depth=2.4,
                          matrix=Matrix.Translation((0, -1.2, 0)) @ Matrix.Rotation(math.radians(90), 4, "X"))
    b._tag("res_beam")


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    N.ROLES, N.ORDER = ROLES, list(ROLES)
    mats = [N.material(n) for n in N.ORDER]
    parts = {}

    def node(name, world, parent=None):
        p = N.Part(name, world, parent)
        parts[name] = p
        return p

    hand = build_kid(node)
    build_pinwheel(node, hand)
    build_dust(node)
    build_beam(node)
    root = bpy.data.objects.new("ROOT_GEN_SET", None)
    bpy.context.scene.collection.objects.link(root)
    obs = {}
    for name, p in parts.items():
        ob = p.build(mats)
        obs[name] = ob
        bpy.context.scene.collection.objects.link(ob)
    for name, p in parts.items():
        ob = obs[name]
        ob.parent = obs[p.parent] if p.parent else root
        ob.location = p.world - (parts[p.parent].world if p.parent else Vector((0, 0, 0)))
    obs["dust"].location = (2.0, 0, 1.0)   # spread out for the review render; devGen.ts sets every root prop's place
    obs["beam"].location = (-1.5, 0, 1.4)
    bpy.context.view_layer.update()
    return root, obs


def main():
    root, obs = build()
    per = {n: sum(len(p.vertices) - 2 for p in ob.data.polygons) for n, ob in obs.items()}
    blend, glb = os.path.join(HERE, "gen-set.blend"), os.path.join(HERE, "gen-set.glb")
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=blend)
    bpy.ops.object.select_all(action="DESELECT")
    for ob in [root, *obs.values()]:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
                              export_normals=True, export_materials="EXPORT", export_animations=False,
                              export_cameras=False, export_lights=False, export_extras=False)
    print("@@BUILD@@", {"tris": sum(per.values()), "glb_bytes": os.path.getsize(glb), "per_node": per})


if __name__ == "__main__":
    main()

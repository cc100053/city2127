"""Gen (源), 66, Reverse-AC tower caretaker: rigid-part character for city2127 (target: artifacts/resident-gen/target/character.jpg).

Re-run headless (Blender 5.2):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P build_gen.py
Writes gen.blend and gen.glb next to this file (glTF preset, no Meshopt/Draco). Review renders: review_gen.py.

Real metres, 1.70 m (hair top to boot sole), origin between the feet, facing Blender -Y (= glTF/three +Z). Character's left (.L) is +X.
No armature, no skinning: an object hierarchy with the pivot of every node at its joint, rest rotations all zero:
  hips > torso (waist pivot, towel on it) > head > hair, mouth_neutral, mouth_smile, mouth_wistful, headlamp
  torso > upperArm.L/R > lowerArm.L/R > hand.L/R
  hips > upperLeg.L/R > lowerLeg.L/R > foot.L/R
  hand.R > toolbox > toolbox_lid (pivot on the back hinge; Rx < 0 opens it); hand.L > cloth. Matches the sheet's hands.
Swaps by scale (glTF has no visibility flag): mouth_neutral shows; mouth_smile, mouth_wistful and headlamp (night only) are scaled to 0.0001.
Stoop: built into the geometry (head and neck sit 2-3 cm forward of the neck pivot), so pose code may set absolute rotations.
Mesh builder: build_nagi.Part, as Minato. Proportions from the sheet's front view as fractions of H = 1.70 m (see the handoff).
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

lin, basis = N.lin, N.basis
ROLES = {  # role: (rgba, roughness, emission rgba, strength); colours sampled from the sheet's lit sides
    "res_jacket": (lin("#565d77"), .92, None, 0),       # faded navy work jacket
    "res_seam": (lin("#2c3247"), .9, None, 0),          # placket, pocket slits
    "res_cuff": (lin("#6e748e"), .92, None, 0),         # rolled-up sleeve (inside of the cloth)
    "res_stripe": (lin("#a9d8e2"), .5, lin("#a9d8e2"), .35),  # thin ice-blue reflective stripe
    "res_trousers": (lin("#777778"), .92, None, 0),       # also the worn boot toe caps
    "res_boot": (lin("#3a3a35"), .85, None, 0),         # dark worn work boots
    "res_skin": (lin("#d8b193"), .85, None, 0),
    "res_line": (lin("#b48c70"), .85, None, 0),         # age lines: a skin shadow tone
    "res_hair": (lin("#a4a3a1"), 1.0, None, 0),         # short grey hair, brows, grey T-shirt at the open collar
    "res_face_dark": (lin("#2b2523"), .7, None, 0),     # eyes, mouths, latch, headlamp body, boot laces
    "res_towel": (lin("#e2e1dc"), .95, None, 0),        # white rolled towel
    "res_metal": (lin("#828180"), .55, None, 0),        # dented grey toolbox
    "res_cloth": (lin("#7f7e75"), .95, None, 0),        # folded grey wiping cloth
    "res_lamp": (lin("#fff1c8"), .3, lin("#fff1c8"), 4.0),  # headlamp lens
    "res_rust": (lin("#8a5a3c"), .95, None, 0),          # rust on the toolbox edge
}


def torus(part, role, c, R, r, u=10, v=5):
    """Ring around +Z at c: major radii R = (rx, ry), tube radius r (towel, headlamp strap)."""
    bm = part.bm
    rings = []
    for i in range(u):
        a = 2 * math.pi * i / u
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(v):
            b = 2 * math.pi * j / v
            k = 1 + r * math.cos(b) / max(R)  # tube offset outward, scaled per axis
            ring.append(bm.verts.new((c[0] + R[0] * ca * k, c[1] + R[1] * sa * k, c[2] + r * math.sin(b))))
        rings.append(ring)
    for i in range(u):
        for j in range(v):
            a, b = rings[i], rings[(i + 1) % u]
            bm.faces.new((a[j], b[j], b[(j + 1) % v], a[(j + 1) % v]))
    part._tag(role, True)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    N.ROLES, N.ORDER = ROLES, list(ROLES)
    mats = [N.material(n) for n in N.ORDER]
    parts = {}

    def node(name, world, parent=None):
        p = N.Part(name, world, parent)
        parts[name] = p
        return p

    # ---- hips and legs: crotch .656, hip joint .72, knee .43, ankle .10, trouser hem / boot top .19
    hips = node("hips", (0, 0, .80))
    hips.frustum("res_trousers", (0, 0, -.06), .355, .36, .21, .18, .03)
    for s, side in ((1, "L"), (-1, "R")):
        ul = node(f"upperLeg.{side}", (s * .085, 0, .72), "hips")
        ul.ellipsoid("res_trousers", (0, 0, 0), (.072, .072, .072), 6, 4)
        ul.prism("res_trousers", (0, 0, 0), (0, 0, -.29), .072, .069, u=8)
        ll = node(f"lowerLeg.{side}", (s * .085, 0, .43), f"upperLeg.{side}")
        ll.ellipsoid("res_trousers", (0, 0, 0), (.067, .067, .067), 6, 3)         # round knee
        ll.prism("res_trousers", (0, 0, -.01), (0, 0, -.245), .069, .071, u=8)    # straight leg, a little wider at the hem
        ft = node(f"foot.{side}", (s * .085, 0, .10), f"lowerLeg.{side}")
        ft.prism("res_boot", (0, .005, .09), (0, .005, -.04), .073, .077, u=8)     # boot shaft, just under the trouser hem
        ft.ellipsoid("res_boot", (0, -.045, -.052), (.070, .150, .048), 8, 5, n=3)  # .29 x .13 boot, sole at z 0
        for lz, ly in ((-.005, -.074), (-.028, -.098)):                           # two cross laces on the boot front
            ft.box("res_face_dark", (0, ly, lz), (.052, .006, .007), 0, Matrix.Rotation(math.radians(-38), 4, "X"))
        ft.box("res_trousers", (0, -.160, -.050), (.072, .046, .030), 0)              # worn pale toe cap, half sunk into the boot

    # ---- torso: jacket hem .775 -> shoulders 1.275, .35 wide at the hem, .36 at the chest, .22 deep; pivot at the waist (.88)
    torso = node("torso", (0, 0, .88), "hips")
    torso.frustum("res_jacket", (0, 0, .145), .385, .37, .225, .50, .035, slope=.05)
    torso.prism("res_jacket", (0, .006, .37), (0, .01, .44), .086, .090, u=8)    # folded collar, mostly under the towel
    torso.box("res_hair", (0, -.110, .312), (.046, .006, .046), 0, Matrix.Rotation(math.radians(45), 4, "Y"))  # grey T-shirt V
    FY, BY = -.1140, .1140
    torso.strip("res_seam", (0, -.10), (0, .30), FY, .007)                        # placket
    for x0, x1 in ((-.185, -.130), (-.066, .066), (.130, .185)):                   # chest stripe (world 1.147), broken by the towel ends
        torso.strip("res_stripe", (x0, .267), (x1, .267), FY, .014)
    torso.strip("res_stripe", (-.165, .31), (.165, .31), BY, .014)                # back stripe (world 1.19)
    for s in (1, -1):
        torso.strip("res_seam", (s * .118, .07), (s * .088, -.02), FY, .008)      # slanted pocket slits
    # rolled towel: a ring on the shoulders round the neck, two flat ends down the chest with rolled tips (to world 1.09)
    torus(torso, "res_towel", (0, .004, .425), (.098, .088), .034, 8, 4)
    for s in (1, -1):
        torso.box("res_towel", (s * .098, -.128, .32), (.074, .030, .21), 0, Matrix.Rotation(math.radians(-6), 4, "X"))
        torso.prism("res_towel", (s * .062, -.134, .222), (s * .134, -.134, .222), .022, .022, u=6)

    # ---- head: pivot at the neck base (1.30); chin 1.34, eyes 1.496, mouth 1.399, hair top 1.70. Skull 2 cm forward (stoop).
    head = node("head", (0, 0, 1.30), "torso")
    head.prism("res_skin", (0, -.008, -.05), (0, -.016, .09), .050, .050, u=8)
    SK_C, SK_R, SK_N = Vector((0, -.022, .205)), (.124, .124, .160), 3.0

    def face_y(x, z, off=0.0):
        k = 1 - abs(x / SK_R[0]) ** SK_N - abs((z - SK_C[2]) / SK_R[2]) ** SK_N
        return SK_C[1] - SK_R[1] * max(k, 0) ** (1 / SK_N) - off

    head.ellipsoid("res_skin", SK_C, SK_R, 12, 7, n=SK_N)
    for s in (1, -1):
        head.ellipsoid("res_skin", (s * .118, -.012, .19), (.018, .026, .036), 6, 3)               # ears
        x = s * .045
        head.ellipsoid("res_face_dark", (x, face_y(x, .196, .002), .196), (.010, .006, .012), 4, 3)  # small eyes
        head.box("res_hair", (s * .047, face_y(s * .047, .232, .002), .232), (.046, .007, .011), 0,
                 Matrix.Rotation(s * math.radians(8), 4, "Y"))                                       # grey brows, outer ends lower
        head.box("res_line", (s * .040, face_y(s * .040, .128, .001), .128), (.004, .004, .040), 0,
                 Matrix.Rotation(s * math.radians(16), 4, "Y"))                                      # nose-to-mouth line
    for z, w in ((.262, .074), (.278, .060)):
        head.box("res_line", (0, face_y(0, z, .001), z), (w, .004, .004), 0)                         # forehead lines
    head.prism("res_skin", (0, face_y(0, .150) - .012, .150), (0, face_y(0, .198) + .004, .198), .017, .006, u=6)  # nose
    MZ = .099
    MY = face_y(0, MZ)
    m = node("mouth_neutral", (0, MY, 1.30 + MZ), "head")                       # default: the sheet's flat line
    m.box("res_face_dark", (0, .003, 0), (.046, .005, .005), 0)
    for name, mid, end, lift in (("mouth_smile", .034, .022, 24), ("mouth_wistful", .030, .016, -12)):
        m = node(name, (0, MY, 1.30 + MZ), "head")
        m.box("res_face_dark", (0, .003, 0), (mid, .005, .005), 0)
        ex = mid / 2 + end * .42
        for s in (1, -1):
            m.box("res_face_dark", (s * ex, face_y(s * ex, MZ, .001) - MY + .004, end * .16 * (1 if lift > 0 else -1)),
                  (end, .005, .005), 0, Matrix.Rotation(-s * math.radians(lift), 4, "Y"))

    # ---- hair: its own node; a closed shell over the skull, the face window and the cheeks cut with bisects and sunk into the skull
    hair = node("hair", (0, 0, 1.30), "head")
    hair.ellipsoid("res_hair", (0, -.010, .250), (.146, .149, .158), 10, 7, n=2.4)
    LINE, TEMPLE, SIDE, NAPE = .325, .088, .205, .135  # forehead hairline (world 1.625), half window width, sideburn bottom, nape

    def cut(co, no):
        geom = list({*hair.bm.faces, *hair.bm.edges, *hair.bm.verts})
        bmesh.ops.bisect_plane(hair.bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no)

    for co, no in (((0, SK_C[1], 0), (0, 1, 0)), ((0, 0, LINE), (0, 0, 1)), ((0, 0, SIDE), (0, 0, 1)), ((0, 0, NAPE), (0, 0, 1)),
                   ((TEMPLE, 0, 0), (1, 0, 0)), ((-TEMPLE, 0, 0), (1, 0, 0))):
        cut(co, no)
    E = 1e-4
    for vert in hair.bm.verts:
        c = vert.co
        front = c.y < SK_C[1] - E
        if c.z < NAPE - E or (front and (c.z < SIDE - E or (abs(c.x) < TEMPLE - E and c.z < LINE - E))):
            vert.co = SK_C + (c - SK_C) * .80
    # short messy crop: low flattened tufts on the crown and the back break the smooth shell (cones read as horns)
    for c, r, tilt in (((-.060, -.075, .368), (.052, .042, .026), (-30, 0, 22)), ((.050, -.085, .366), (.052, .042, .026), (-30, 0, -22)),
                       ((-.005, -.100, .350), (.045, .030, .026), (-50, 0, 0)), ((0, .000, .402), (.070, .060, .024), (0, 0, 0)),
                       ((-.085, .010, .362), (.040, .060, .028), (0, -30, 0)), ((.085, .010, .362), (.040, .060, .028), (0, 30, 0)),
                       ((-.120, -.020, .300), (.026, .060, .045), (0, -15, 0)), ((.120, -.020, .300), (.026, .060, .045), (0, 15, 0)),
                       ((0, .120, .300), (.075, .032, .050), (20, 0, 0))):
        m = Matrix.Rotation(math.radians(tilt[0]), 4, "X") @ Matrix.Rotation(math.radians(tilt[1]), 4, "Y") @ Matrix.Rotation(math.radians(tilt[2]), 4, "Z")
        hair.ellipsoid("res_hair", c, r, 6, 3, m)

    # ---- headlamp (night): strap round the head at the brow, lamp on the forehead; hidden by scale
    lamp = node("headlamp", (0, 0, 1.30), "head")
    torus(lamp, "res_face_dark", (0, -.012, .285), (.146, .149), .009, 8, 3)
    lamp.box("res_face_dark", (0, -.160, .285), (.040, .022, .030), 0)
    lamp.prism("res_lamp", (0, -.168, .285), (0, -.175, .285), .011, .011, u=6)

    # ---- arms: shoulder (+-.21, 1.225); upper .21 (elbow ~1.02), rolled cuff below the elbow, bare forearm to the wrist (~.71)
    tilt = math.radians(6)
    for s, side in ((1, "L"), (-1, "R")):
        d = Vector((s * math.sin(tilt), 0, -math.cos(tilt)))
        sh = Vector((s * .212, 0, 1.19))
        ua = node(f"upperArm.{side}", sh, "torso")
        ua.ellipsoid("res_jacket", (-s * .008, 0, .004), (.060, .060, .058), 8, 4)  # rounded shoulder under the sloped jacket line
        ua.prism("res_jacket", (0, 0, 0), d * .20, .058, .056, u=8)
        la = node(f"lowerArm.{side}", sh + d * .21, f"upperArm.{side}")
        la.ellipsoid("res_jacket", (0, 0, 0), (.055, .055, .055), 8, 4)
        la.prism("res_cuff", d * .040, d * .120, .064, .064, u=8)                  # rolled sleeve, sheet 0.437-0.472 of H
        la.prism("res_skin", d * .115, d * .305, .044, .037, u=8)                  # bare forearm
        hd = node(f"hand.{side}", sh + d * .52, f"lowerArm.{side}")
        hd.ellipsoid("res_skin", d * .052, (.046, .030, .066), 8, 4, basis(d))      # mitten
        hd.ellipsoid("res_skin", d * .026 + Vector((-s * .022, -.040, 0)), (.015, .015, .034), 6, 3, basis(d) @ Matrix.Rotation(math.radians(-25), 4, "X"))  # thumb, set apart in front of the palm
        if side == "L":  # folded cloth hanging from the left hand, as on the sheet (he wipes with it)
            cl = node("cloth", sh + d * .52, "hand.L")
            cl.box("res_cloth", d * .100 + Vector((s * .008, -.012, 0)), (.030, .095, .120), .010, Matrix.Rotation(math.radians(8), 4, "Z"))
            cl.box("res_cloth", d * .150 + Vector((s * .020, -.010, 0)), (.012, .085, .080), 0, Matrix.Rotation(math.radians(-14), 4, "X"))

    # ---- toolbox: one dented grey metal box .17 x .33 x .155, carried in the right hand (pivot on the floor centre; runtime re-parents it
    # to the ground when he sets it down); lid hinged at the back top edge
    grip = Vector((-.212 - math.sin(tilt) * .52, 0, 1.19 - math.cos(tilt) * .52 - .075))   # hand.R grip point, below the wrist
    TB = grip - Vector((0, 0, .195))
    tb = node("toolbox", TB, "hand.R")
    tb.box("res_metal", (0, 0, .055), (.17, .33, .11), .006)
    for dy, dz, ang in ((-.08, .066, 4),):                                               # a dent: a skewed panel on the side
        tb.box("res_metal", (0, dy, dz), (.173, .07, .036), 0, Matrix.Rotation(math.radians(ang), 4, "X"))
    tb.box("res_rust", (0, 0, .004), (.174, .334, .010), 0)                             # rust along the bottom edge
    tb.box("res_face_dark", (0, -.168, .095), (.030, .008, .026), 0)                   # latch
    tb.box("res_face_dark", (0, 0, .1085), (.150, .310, .004), 0)                       # dark open interior, seen once the lid is up
    tb.box("res_rust", (.035, -.06, .112), (.026, .12, .020), 0)                         # tools inside: a red screwdriver handle
    tb.box("res_metal", (-.03, .05, .112), (.030, .16, .012), 0)                         # and a wrench
    lid = node("toolbox_lid", TB + Vector((0, .165, .11)), "toolbox")
    lid.box("res_metal", (0, -.165, .0225), (.176, .336, .045), .008)
    for y in (-.105, -.225):
        lid.box("res_metal", (0, y, .060), (.012, .012, .030), 0)                          # handle posts
    lid.box("res_metal", (0, -.165, .078), (.014, .140, .012), 0)                       # grip

    # ---- objects, hierarchy
    root = bpy.data.objects.new("ROOT_GEN", None)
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
    for hidden in ("mouth_smile", "mouth_wistful", "headlamp"):
        obs[hidden].scale = (1e-4, 1e-4, 1e-4)
    bpy.context.view_layer.update()
    return root, obs


def main():
    root, obs = build()
    per = {n: sum(len(p.vertices) - 2 for p in ob.data.polygons) for n, ob in obs.items()}
    blend = os.path.join(HERE, "gen.blend")
    glb = os.path.join(HERE, "gen.glb")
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

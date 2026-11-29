"""Gen review renders (EEVEE soft light, headless), the Nagi/Minato rig: turnaround as the sheet holds him, kneel test pose, head close-up.

  Blender -b --factory-startup --python-exit-code 1 -P review_gen.py -- OUTDIR
Writes OUTDIR/turn-{front,q3,back}.png, kneel.png, kneel-open.png, head-{front,q3}.png, rest-front.png and prints @@CHECK@@ numbers.
For the turnaround only, the toolbox hangs from the right hand and the cloth from the left, as on the sheet (in gen.glb the cloth is
on hand.R and the toolbox stands on the ground).
`POSES` doubles as the rig recipe for the beat code: node -> (rx, ry, rz) degrees, absolute (rest is all zero); Rx < 0 swings a limb
forward, Rx > 0 leans the torso or head forward. KNEEL_HIPS is the hips height for the kneel.
"""
import math, os, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "resident-nagi")]
import build_gen as B  # noqa: E402
import review_nagi as R  # noqa: E402  (setup, shot; OUT comes from the same argv)

HIPS_Z, KNEEL_HIPS = .80, .43
POSES = {
    "hold": {"upperArm.R": (0, 4, 0)},  # the box hangs clear of the right thigh
    # down on the right knee, left foot forward, leaning in; right hand reaches to wipe, left hand rests on the left knee
    "kneel": {"upperLeg.R": (4, 0, 0), "lowerLeg.R": (105, 0, 0), "foot.R": (0, 0, 0),
              "upperLeg.L": (-104, 0, 0), "lowerLeg.L": (104, 0, 0),
              "torso": (24, 0, 0), "head": (14, 0, 0),
              "upperArm.R": (-62, 0, -8), "lowerArm.R": (-28, 0, 0), "upperArm.L": (-30, 0, 0), "lowerArm.L": (-20, 0, 0)},
}


def apply(obs, pose, hips_z=HIPS_Z):
    for n, ob in obs.items():
        ob.rotation_mode = "XYZ"
        ob.rotation_euler = tuple(math.radians(a) for a in pose.get(n, (0, 0, 0)))
    obs["hips"].location.z = hips_z
    bpy.context.view_layer.update()


def min_z(ob):
    return min((ob.matrix_world @ v.co).z for v in ob.data.vertices)


root, obs = B.build()
sc, cam = R.setup()
R.shot(sc, cam, "rest-front", 0, scale=2.0, cz=.86)

# turnaround: sheet hold, toolbox in the right hand, cloth moved to the left hand
apply(obs, POSES["hold"])
tb, cl = obs["toolbox"], obs["cloth"]
grip_r = obs["hand.R"].matrix_world @ Vector((0, 0, -.075))
tb.location = grip_r - Vector((0, 0, .195))
mw = cl.matrix_world.copy()
cl.parent = obs["hand.L"]
cl.matrix_world = obs["hand.L"].matrix_world @ obs["hand.R"].matrix_world.inverted() @ mw
cl.scale.x = -1  # mirror it into the other hand
bpy.context.view_layer.update()
for az, n in ((0, "front"), (-35, "q3"), (180, "back")):  # the sheet's three-quarter view shows his right side
    R.shot(sc, cam, f"turn-{n}", az, scale=2.0, cz=.86)
for az, n in ((0, "front"), (-35, "q3")):
    R.shot(sc, cam, f"head-{n}", az, w=700, h=700, scale=.55, cz=1.50, el=4)

# kneel test pose: toolbox back on the ground in front of him, cloth back in the right hand
cl.parent = obs["hand.R"]
cl.matrix_parent_inverse.identity()
cl.location, cl.rotation_euler, cl.scale = Vector((0, 0, 0)), (0, 0, 0), (1, 1, 1)
apply(obs, POSES["kneel"], KNEEL_HIPS)
tb.location = Vector((.10, -.55, 0))
bpy.context.view_layer.update()
body = [n for n in obs if n not in ("toolbox", "toolbox_lid", "headlamp", "mouth_wistful")]
lowest = {n: round(min_z(obs[n]), 3) for n in ("lowerLeg.R", "foot.R", "foot.L", "hips")}
print("@@CHECK@@ kneel min z", round(min(min_z(obs[n]) for n in body), 3), lowest)
R.shot(sc, cam, "kneel", 90, w=800, h=800, scale=1.5, cz=.55)
obs["toolbox_lid"].rotation_euler = (math.radians(-100), 0, 0)
obs["headlamp"].scale = (1, 1, 1)
bpy.context.view_layer.update()
lid_top = max((obs["toolbox_lid"].matrix_world @ v.co).z for v in obs["toolbox_lid"].data.vertices)
print("@@CHECK@@ lid open top z", round(lid_top, 3), "box hinge", tuple(round(c, 3) for c in obs["toolbox_lid"].matrix_world.translation))
R.shot(sc, cam, "kneel-open", 50, w=800, h=800, scale=1.5, cz=.55)
print("@@REVIEW@@", R.OUT)

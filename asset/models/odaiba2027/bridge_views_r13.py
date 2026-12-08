"""Round 13: the sphere -> east tower bridge, three views from the GLBs re-imported into an empty scene.

Blender -b --factory-startup -P asset/models/odaiba2027/bridge_views_r13.py -- <glb_dir> <out_dir> <deck_local>
  down     looking down from the ball's ribbon (north-east side, above the bridge) onto the bridge and the tower junction
           (the owner's view, estimated: no camera data came with it)
  walk     eye height (1.5 m) at the ball door, looking along the bridge at the tower door
  section  orthographic longitudinal section on the bridge centre line (local z 4), cut by the camera's clip plane,
           seen from the rear (south, ball left / tower right): ball threshold, deck, tower door and the floor behind it
deck_local: the deck top in civic-local metres (eye height and the section framing follow it).
Neutral sun + sky, EEVEE (down / walk); Workbench studio light with cavity for the section.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'odaiba2027-kit'))
import fuji27 as F  # noqa: E402
from city_lib import civic  # noqa: E402

a = sys.argv[sys.argv.index('--') + 1:]
glb_dir, out, deck = a[0], a[1], float(a[2])
os.makedirs(out, exist_ok=True)
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
for n in ('odaiba2027_core.glb', 'odaiba2027_fuji.glb', 'odaiba2027_mid.glb'):
    bpy.ops.import_scene.gltf(filepath=os.path.join(glb_dir, n))
scn = bpy.context.scene
w = bpy.data.worlds.new('neutral')
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .7, .8, 1)
scn.world = w
sd = bpy.data.lights.new('SUN', 'SUN')
sd.energy, sd.color, sd.angle = 4.0, (1.0, .98, .95), math.radians(1.0)
sun = bpy.data.objects.new('SUN', sd)
sun.rotation_euler = (math.radians(45), 0, math.radians(150))
scn.collection.objects.link(sun)
cd = bpy.data.cameras.new('V')
cam = bpy.data.objects.new('V', cd)
scn.collection.objects.link(cam)
scn.camera = cam
eng = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
EEVEE = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in eng else 'BLENDER_EEVEE'


def W(x, y, z):
    p = civic(x, y, z)
    return Vector((*F.turn_xy(p[0], p[1]), p[2]))


def aim(p, t):
    cam.location = p
    cam.rotation_euler = (t - p).to_track_quat('-Z', 'Y').to_euler()


def shoot(name, res=(1600, 1100)):
    scn.render.resolution_x, scn.render.resolution_y = res
    scn.render.filepath = os.path.join(out, name + '.png')
    bpy.ops.render.render(write_still=True)
    print('VIEW', scn.render.filepath, flush=True)


eye = deck + 1.5 / 1.35
sx = F.SPHERE27_C[0] + math.sqrt(F.SPHERE27_R ** 2 - (deck - F.SPHERE27_C[1]) ** 2)       # ball skin at the deck, x
scn.render.engine = EEVEE
cd.type, cd.clip_start, cd.clip_end = 'PERSP', .05, 3000
# down: from just outside the ribbon on the bay (north) side, above the bridge, looking down-east at the tower door
cd.lens = 24
aim(W(-6.0, 113.0, -9.0), W(14.0, deck, 4.0))
shoot('down')
# walk: standing in the ball door, eye 1.5 m over the deck
cd.lens = 20
aim(W(sx - 1.0, eye, 4.0), W(F.EAST[0] + 4.0, eye - .1, 4.0))
shoot('walk')
# section: orthographic, from the bay (local -z), the clip plane on the bridge centre line z 4
scn.render.engine = 'BLENDER_WORKBENCH'
sh = scn.display.shading
sh.light, sh.color_type = 'STUDIO', 'MATERIAL'
sh.show_cavity, sh.cavity_type = True, 'BOTH'
sh.show_backface_culling = False
cd.type = 'ORTHO'
cd.ortho_scale = 40.0 * 1.35
zc = 48.0                                    # from the rear (south): the ball on the left, the tower on the right
cd.clip_start = (zc - 4.0) * 1.35 - .02
cd.clip_end = 3000
xm = (sx + F.EAST[0]) / 2 + 2.0
aim(W(xm, deck + 2.0, zc), W(xm, deck + 2.0, 4.0))
shoot('section', (1800, 1000))

# labels (Traditional Chinese, Microsoft JhengHei), flat in the camera plane, for the two cutaways below
FONT = 'C:/Windows/Fonts/msjh.ttc'
fnt = bpy.data.fonts.load(FONT) if os.path.exists(FONT) else None
lab_mat = bpy.data.materials.new('LABEL')
lab_mat.diffuse_color = (.85, .1, .05, 1)
labels = []


def label(text, p, size=.9):
    td = bpy.data.curves.new('L', 'FONT')
    td.body = text
    if fnt:
        td.font = fnt
    td.size = size
    td.align_x = 'CENTER'
    o = bpy.data.objects.new('LABEL', td)
    o.location = p
    o.rotation_euler = cam.rotation_euler
    o.data.materials.append(lab_mat)
    scn.collection.objects.link(o)
    labels.append(o)


def leader(p, q, r=.05):
    """Red line (a curve with thickness, readable from any side) from label p to feature q."""
    cu = bpy.data.curves.new('LEAD', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    sp = cu.splines.new('POLY')
    sp.points.add(1)
    sp.points[0].co = (*p, 1)
    sp.points[1].co = (*q, 1)
    o = bpy.data.objects.new('LEAD', cu)
    o.data.materials.append(lab_mat)
    scn.collection.objects.link(o)
    labels.append(o)


xs_sill = sx
x_tw = F.EAST[0]
dm = deck * 1.35
# labelled cutaway: the clip plane through the bridge centre line (local z 4) at the deck, tilted so the camera looks
# down 25 deg from the rear (south); the far half of every floor (ball lobby, thresholds, deck, tower lobby) faces the
# camera. Labels and leaders are pushed behind the clip plane so they are not cut away.
fntb = 'C:/Windows/Fonts/msjhbd.ttc'
if os.path.exists(fntb):
    fnt = bpy.data.fonts.load(fntb)
sh.color_type = 'TEXTURE'
el = math.radians(25.0)
fl = Vector((0.0, -math.sin(el), -math.cos(el)))                   # view direction, local
D = 60.0


def behind(pl, anchor, gap=.4):
    """Local point pl moved along the view so it lies at least gap behind the clip plane through anchor."""
    d = (pl - anchor).dot(fl)
    return pl + fl * (gap - d) if d < gap else pl


items = (('球內 24F 大堂樓板', (sx - 4.0, deck, 2.5), (-1.0, 6.0)),
         ('球端門檻（齊平 +2 cm）', (xs_sill, deck, 2.5), (1.5, 4.2)),
         (f'連橋橋面 地上 {dm:.2f} m', ((xs_sill + x_tw) / 2, deck, 2.5), (0, -4.2)),
         ('塔端門檻（齊平 +2 cm）', (x_tw, deck, 2.5), (-1.5, 4.2)),
         ('東塔 24F 電梯廳樓板', (x_tw + 3.0, deck, 2.5), (1.5, -4.2)))
for name, x_c, width, ts in (('section_cutaway', xm, 40.0, 1.0), ('cutaway_ball_end', xs_sill - 1.5, 16.0, .55),
                             ('cutaway_tower_end', x_tw + 1.0, 16.0, .55)):
    for o in labels:
        bpy.data.objects.remove(o, do_unlink=True)
    labels.clear()
    anchor = Vector((x_c, deck, 4.0))
    aim(W(*(anchor - fl * D)), W(*anchor))
    cd.ortho_scale = width * 1.35
    cd.clip_start = D * 1.35 - .05
    for txt, at, off in items:
        q_l = Vector(at)
        p_l = behind(Vector((at[0] + off[0], at[1] + off[1] * ts * 1.6, at[2])), anchor)
        label(txt, W(*p_l), 1.1 * ts)
        leader(W(*(p_l - Vector((0, .25 * ts, 0)))), W(*behind(q_l, anchor, .1)), .06 * ts)
    shoot(name, (2000, 1200))
for o in labels:
    bpy.data.objects.remove(o, do_unlink=True)

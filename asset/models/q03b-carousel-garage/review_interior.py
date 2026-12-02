"""Interior review for Q03-B: the hero unit (level 2, dining-kitchen) and the façade seen from outside the glass.

Same cameras, exposure, samples and size on any build. Render one build (opens its .blend at frame 240):
  blender -b v2/q03b-carousel-garage.blend --factory-startup -P review_interior.py -- render v2 "v2 修改前"
  blender -b q03b-carousel-garage.blend    --factory-startup -P review_interior.py -- render v3 "v3 室內深化"
Options after the label: --dusk (low warm sun, dark sky: interior lamps carry the room), --views a,b,c,
--pan (five stills along the façade arc), --video (6 s pan, 144 frames, MP4).
Pair two builds (left / right) per view:
  blender -b --factory-startup -P review_interior.py -- compose v2 v3 [day|dusk]
Writes previews/interior/<tag>-<light>-<view>.png and pair-<light>-<view>.png.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "previews", "interior")
FONT = r"C:\Windows\Fonts\msjhbd.ttc"
FRAME = 240
G, YAW, ZF = Vector((-8.08, -2.18, 0)), math.radians(-21.0), 10.9          # hero glass centre, unit yaw, floor z
NIN = Vector((-math.sin(YAW), math.cos(YAW), 0))                            # into the room
RES = (1600, 1000)


def orbit(az_deg, dist, z, depth=1.6, zt=1.25, g=None, yaw=None, zf=None):
    """Camera on an arc around a unit's glass (default: the hero): az 0 = square to the glass, negative = from the left."""
    g, yaw, zf = (G if g is None else g), (YAW if yaw is None else yaw), (ZF if zf is None else zf)
    nin = Vector((-math.sin(yaw), math.cos(yaw), 0))
    a = math.radians(az_deg)
    out = -nin
    d = Vector((out.x * math.cos(a) - out.y * math.sin(a), out.x * math.sin(a) + out.y * math.cos(a), 0))
    loc = g + d * dist
    loc.z = z
    tgt = g + nin * depth
    tgt.z = zf + zt
    return loc, tgt


def unit_views():
    """Front and two obliques of every furnished unit and the level-3 lift lobby, from the instance transforms."""
    out = {}
    for o in bpy.data.objects:
        nm = o.name
        if nm.startswith("UNIT_") and nm.endswith("_01") and nm.split("_")[1] in ("READING", "DESK", "CORNER", "KITCHEN"):
            g, yw, zf = Vector((o.location.x, o.location.y, 0)), o.rotation_euler.z, o.location.z
            kind = nm.split("_")[1].lower()
            hi = zf > 14                                    # top level sits under the eave: stay below the roof
            for az in (-30, 0, 30):
                out["%s%+d" % (kind, az)] = (*orbit(az, 8.0 if hi else 10.5, zf + (1.3 if hi else 2.3), 1.6, 1.2, g, yw, zf), 30)
    fr = [o for o in bpy.data.objects if o.name.startswith("UNIT_DOOR_FRAME") and abs(o.location.z - 7.5) < .1]
    for o in sorted(fr, key=lambda o: o.location.x)[1:3]:
        g, yw, zf = Vector((o.location.x, o.location.y, 0)), o.rotation_euler.z, o.location.z
        out["lobby%+d" % round(o.location.x)] = (*orbit(0, 9.5, zf + 2.0, 1.2, 1.3, g, yw, zf), 30)
    return out


VIEWS = {   # name: (loc, target, lens)
    "street": (*orbit(0, 26, 1.7, 1.5, 1.6), 42),
    "left35": (*orbit(-35, 11.5, ZF + 2.5), 30),
    "front": (*orbit(0, 11.5, ZF + 2.5), 30),
    "right35": (*orbit(35, 11.5, ZF + 2.5), 30),
    "close": (*orbit(0, 6.2, ZF + 1.6, 1.8, 1.2), 24),
}
PAN = [(-50 + 25 * i) for i in range(5)]


def settings(dusk):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 64
    for attr, val in (("use_raytracing", True), ("use_shadows", True)):
        if hasattr(sc.eevee, attr):
            setattr(sc.eevee, attr, val)
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "Medium High Contrast"
    sc.view_settings.exposure = -.55
    if hasattr(sc.eevee, "shadow_pool_size"):
        sc.eevee.shadow_pool_size = "1024"
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.film_transparent = False
    sun = bpy.data.objects.get("SUN")
    w = sc.world
    bg = next((n for n in w.node_tree.nodes if n.type == "BACKGROUND"), None) if w and w.node_tree else None
    if dusk:
        if sun:
            sun.data.energy, sun.data.color = .55, (1, .52, .30)
            sun.rotation_euler = Vector((.85, .35, -.12)).to_track_quat("-Z", "Y").to_euler()
        if bg:
            bg.inputs["Strength"].default_value = .16
        sc.view_settings.exposure = .1
    for o in bpy.data.objects:                       # interior lamps: on at dusk, on in daytime too (lived-in)
        if o.name.startswith("ROOM_LAMP_"):
            o.hide_render = False


def label(cam, text):
    cu = bpy.data.curves.new("rv_label", "FONT")
    cu.body = text
    cu.size = .032
    cu.align_x, cu.align_y = "LEFT", "TOP"
    cu.font = bpy.data.fonts.load(FONT)
    ob = bpy.data.objects.new("RV_LABEL", cu)
    sc = bpy.context.scene
    sc.collection.objects.link(ob)
    m = bpy.data.materials.new("rv_label")
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (1, 1, 1, 1)
    b.inputs["Emission Color"].default_value = (1, 1, 1, 1)
    b.inputs["Emission Strength"].default_value = 3
    cu.materials.append(m)
    fr = cam.data.view_frame(scene=sc)
    sx, sy = fr[0].x / -fr[0].z, fr[0].y / -fr[0].z
    ob.parent = cam
    ob.location = (-sx * .95, sy * .92, -1)
    me = bpy.data.meshes.new("rv_label_bg")
    w, h = .032 * len(text) * .95 + .02, .05
    x0, y0 = -sx * .965, sy * .94
    me.from_pydata([(x0, y0, -1.001), (x0 + w, y0, -1.001), (x0 + w, y0 - h, -1.001), (x0, y0 - h, -1.001)], [], [(0, 1, 2, 3)])
    mb = bpy.data.materials.new("rv_label_bg")
    bb = next(n for n in mb.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bb.inputs["Base Color"].default_value = (.05, .07, .1, 1)
    me.materials.append(mb)
    bg = bpy.data.objects.new("RV_LABEL_BG", me)
    sc.collection.objects.link(bg)
    bg.parent = cam
    return [ob, bg]


def new_cam(name, loc, tgt, lens):
    cd = bpy.data.cameras.new(name)
    cd.lens, cd.clip_start, cd.clip_end = lens, .1, 2000
    cam = bpy.data.objects.new(name, cd)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = loc
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return cam


def shoot(cam, path, text):
    sc = bpy.context.scene
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = RES
    bpy.context.view_layer.update()
    objs = label(cam, text) if text else []
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for o in objs:
        bpy.data.objects.remove(o)


def render(tag, text, opts):
    sc = bpy.context.scene
    os.makedirs(OUT, exist_ok=True)
    sc.frame_set(FRAME)
    for c in bpy.data.collections:
        if c.name.startswith("Q03B_Review"):
            for o in c.all_objects:
                o.hide_render = True
    dusk = "--dusk" in opts
    light = "dusk" if dusk else "day"
    settings(dusk)
    views = dict(VIEWS)
    if "--units" in opts:
        views = unit_views()
    names = opts[opts.index("--views") + 1].split(",") if "--views" in opts else list(views)
    for name in names:
        loc, tgt, lens = views[name]
        cam = new_cam("RV_" + name, loc, tgt, lens)
        shoot(cam, os.path.join(OUT, "%s-%s-%s.png" % (tag, light, name)), "%s  %s  %s" % (text, light, name))
    if "--pan" in opts:
        for i, az in enumerate(PAN):
            loc, tgt = orbit(az, 11.5, ZF + 2.5)
            cam = new_cam("RV_pan%d" % i, loc, tgt, 30)
            shoot(cam, os.path.join(OUT, "%s-%s-pan%d.png" % (tag, light, i + 1)), "%s  %s  %d/5  %+d°" % (text, light, i + 1, az))
    if "--video" in opts:
        video(tag, light)


def video(tag, light):
    """6 s pan along the façade arc (-50 to +50 deg), 24 fps; the model stays at the pickup pose."""
    sc = bpy.context.scene
    loc, tgt = orbit(0, 11.5, ZF + 2.5)
    cam = new_cam("RV_video", loc, tgt, 30)
    tg = bpy.data.objects.new("RV_video_target", None)
    sc.collection.objects.link(tg)
    tg.location = tgt
    con = cam.constraints.new("TRACK_TO")
    con.target, con.track_axis, con.up_axis = tg, "TRACK_NEGATIVE_Z", "UP_Y"
    for o in bpy.data.objects:                      # freeze the model at frame 240 while the camera moves
        ad = o.animation_data
        if ad and ad.action and o is not cam:
            o.animation_data_clear()
    for i in range(144):
        t = i / 143
        az = -50 + 100 * (t * t * (3 - 2 * t))
        cam.location = orbit(az, 11.5, ZF + 2.5)[0]
        cam.keyframe_insert("location", frame=i + 1)
    sc.frame_start, sc.frame_end, sc.render.fps = 1, 144, 24
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = 1280, 800
    sc.eevee.taa_render_samples = 32
    out = os.path.join(OUT, "%s-%s-pan6s" % (tag, light))
    try:
        sc.render.image_settings.media_type = "VIDEO"
    except (AttributeError, TypeError):
        pass
    sc.render.image_settings.file_format = "FFMPEG"
    sc.render.ffmpeg.format = "MPEG4"
    sc.render.ffmpeg.codec = "H264"
    sc.render.ffmpeg.constant_rate_factor = "HIGH"
    sc.render.filepath = out + ".mp4"
    bpy.ops.render.render(animation=True)


def load(p):
    im = bpy.data.images.load(p)
    w, h = im.size
    a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    bpy.data.images.remove(im)
    return a


def save(a, p):
    h, w = a.shape[:2]
    im = bpy.data.images.new(os.path.basename(p), w, h, alpha=False)
    im.pixels = a.ravel()
    im.filepath_raw = p
    im.file_format = "PNG"
    im.save()
    bpy.data.images.remove(im)


def compose(a_tag, b_tag, light):
    names = list(VIEWS) + ["pan%d" % (i + 1) for i in range(5)]
    for name in names:
        pa, pb = (os.path.join(OUT, "%s-%s-%s.png" % (t, light, name)) for t in (a_tag, b_tag))
        if not (os.path.exists(pa) and os.path.exists(pb)):
            continue
        A, B = load(pa), load(pb)
        gap = np.ones((A.shape[0], 16, 4), dtype=np.float32)
        save(np.concatenate([A, gap, B], axis=1), os.path.join(OUT, "pair-%s-%s.png" % (light, name)))


def strip(tag, light):
    """Five pan stills stacked into one contact sheet (top = from the left)."""
    tiles = [load(os.path.join(OUT, "%s-%s-pan%d.png" % (tag, light, i + 1))) for i in range(5)]
    tiles = [t[::2, ::2] for t in tiles]
    gap = np.ones((8, tiles[0].shape[1], 4), dtype=np.float32)
    rows = []
    for t in tiles[::-1]:                            # image rows are bottom-up
        rows += [t, gap]
    save(np.concatenate(rows[:-1], axis=0), os.path.join(OUT, "%s-%s-pan-sheet.png" % (tag, light)))


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    if args[0] == "render":
        render(args[1], args[2], args[3:])
    elif args[0] == "strip":
        strip(args[1], args[2])
    else:
        compose(args[1], args[2], args[3] if len(args) > 3 else "day")

"""Before/after review for Q03-B: the same four cameras, exposure, samples and size on any build of the model.

Render one build (opens its .blend, pickup frame 240, review overlays hidden):
  blender -b v1/q03b-carousel-garage.blend --factory-startup -P review_compare.py -- render v1 "v1 修改前"
  blender -b q03b-carousel-garage.blend    --factory-startup -P review_compare.py -- render v2 "v2 修改後"
Pair them (left = v1, right = v2) and make 400 px-wide thumbnails of the main view:
  blender -b --factory-startup -P review_compare.py -- compose v1 v2
Writes previews/compare/<tag>-<view>.png, previews/compare/pair-<view>.png and pair-main-400px.png.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "previews", "compare")
FONT = r"C:\Windows\Fonts\msjhbd.ttc"
FRAME = 240
# name: (location, target, lens, resolution) - identical for every build
VIEWS = {
    "main": ((-6.0, -32.5, 17.0), (-1.2, 0.0, 8.6), 19, (1600, 1214)),
    "dwelling": ((-9.34, -9.65, 12.9), (-7.51, -.69, 12.15), 28, (1600, 1100)),      # hero unit, level 2, under the eave
    "roof": ((-12.0, -40.0, 36.0), (1.5, 1.0, 5.0), 22, (1600, 1200)),
    "pickup": ((28.0, 6.0, 4.6), (15.0, 1.2, .9), 28, (1600, 1100)),
}


def settings():
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 64
    for attr, val in (("use_raytracing", True), ("use_shadows", True)):
        if hasattr(sc.eevee, attr):
            setattr(sc.eevee, attr, val)
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "Medium High Contrast"
    sc.view_settings.exposure = -.55
    sc.view_settings.gamma = 1.0
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.film_transparent = False


def label(cam, text):
    """Version tag in the top-left corner of the frame (same place in every build)."""
    cu = bpy.data.curves.new("rv_label", "FONT")
    cu.body = text
    cu.size = .035
    cu.align_x, cu.align_y = "LEFT", "TOP"
    cu.font = bpy.data.fonts.load(FONT)
    ob = bpy.data.objects.new("RV_LABEL", cu)
    bpy.context.scene.collection.objects.link(ob)
    m = bpy.data.materials.new("rv_label")
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (1, 1, 1, 1)
    b.inputs["Emission Color"].default_value = (1, 1, 1, 1)
    b.inputs["Emission Strength"].default_value = 3
    cu.materials.append(m)
    sc = bpy.context.scene
    fr = cam.data.view_frame(scene=sc)
    d = 1.0
    sx, sy = fr[0].x / -fr[0].z * d, fr[0].y / -fr[0].z * d
    ob.parent = cam
    ob.location = (-sx * .95, sy * .93, -d)
    me = bpy.data.meshes.new("rv_label_bg")
    w, h = .035 * len(text) * .9 + .02, .055
    x0, y0 = -sx * .965, sy * .945
    me.from_pydata([(x0, y0, -d - .001), (x0 + w, y0, -d - .001), (x0 + w, y0 - h, -d - .001), (x0, y0 - h, -d - .001)], [],
                   [(0, 1, 2, 3)])
    mb = bpy.data.materials.new("rv_label_bg")
    bb = next(n for n in mb.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bb.inputs["Base Color"].default_value = (.05, .07, .1, 1)
    me.materials.append(mb)
    bg = bpy.data.objects.new("RV_LABEL_BG", me)
    sc.collection.objects.link(bg)
    bg.parent = cam
    return [ob, bg]


def render(tag, text):
    sc = bpy.context.scene
    os.makedirs(OUT, exist_ok=True)
    sc.frame_set(FRAME)
    for c in bpy.data.collections:
        if c.name.startswith("Q03B_Review"):
            for o in c.all_objects:
                o.hide_render = True
    settings()
    for name, (loc, tgt, lens, (rx, ry)) in VIEWS.items():
        cd = bpy.data.cameras.new("RV_" + name)
        cd.lens, cd.clip_end = lens, 2000
        cam = bpy.data.objects.new("RV_" + name, cd)
        sc.collection.objects.link(cam)
        cam.location = loc
        cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        sc.render.resolution_x, sc.render.resolution_y = rx, ry
        bpy.context.view_layer.update()
        objs = label(cam, text)
        sc.camera = cam
        sc.render.filepath = os.path.join(OUT, "%s-%s.png" % (tag, name))
        bpy.ops.render.render(write_still=True)
        for o in objs:
            bpy.data.objects.remove(o)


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


def shrink(a, w_new):
    """Area-average downscale to w_new pixels wide (what a 400 px thumbnail actually shows)."""
    h, w = a.shape[:2]
    f = w / w_new
    h_new = int(h / f)
    out = np.zeros((h_new, w_new, 4), dtype=np.float32)
    for j in range(h_new):
        y0, y1 = int(j * f), max(int(j * f) + 1, int((j + 1) * f))
        row = a[y0:y1].mean(axis=0)
        for i in range(w_new):
            x0, x1 = int(i * f), max(int(i * f) + 1, int((i + 1) * f))
            out[j, i] = row[x0:x1].mean(axis=0)
    return out


def compose(a_tag, b_tag):
    for name in VIEWS:
        A, B = load(os.path.join(OUT, "%s-%s.png" % (a_tag, name))), load(os.path.join(OUT, "%s-%s.png" % (b_tag, name)))
        gap = np.ones((A.shape[0], 16, 4), dtype=np.float32)
        save(np.concatenate([A, gap, B], axis=1), os.path.join(OUT, "pair-%s.png" % name))
    A, B = load(os.path.join(OUT, "%s-main.png" % a_tag)), load(os.path.join(OUT, "%s-main.png" % b_tag))
    a4, b4 = shrink(A, 400), shrink(B, 400)
    gap = np.ones((a4.shape[0], 8, 4), dtype=np.float32)
    save(np.concatenate([a4, gap, b4], axis=1), os.path.join(OUT, "pair-main-400px.png"))


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    if args[0] == "render":
        render(args[1], args[2])
    else:
        compose(args[1], args[2])

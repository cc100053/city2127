"""Round 6 (Fuji TV look): crops and side-by-side sheets from rendered PNGs and reference photos (Blender's numpy, no PIL).

Blender -b --factory-startup -P asset/models/odaiba2027/fuji_sheet.py -- crop <src> <dst> <x0> <y0> <x1> <y1> [<out_w>]
Blender -b --factory-startup -P asset/models/odaiba2027/fuji_sheet.py -- pair <left> <right> <dst> [<height>]
    pixels from the top-left; pair scales both images to one height and puts them side by side with an 8 px gap.
Blender -b --factory-startup -P asset/models/odaiba2027/fuji_sheet.py -- row <dst> <height> <img> <img> ...
"""
import sys

import bpy
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]


def load(path):
    im = bpy.data.images.load(path, check_existing=False)
    w, h = im.size
    a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, im.channels)
    bpy.data.images.remove(im)
    if a.shape[2] == 3:
        a = np.concatenate([a, np.ones((h, w, 1), np.float32)], 2)
    return a[::-1]                     # top row first


def save(a, path):
    h, w = a.shape[:2]
    im = bpy.data.images.new('out', w, h, alpha=False)
    im.pixels.foreach_set(np.ascontiguousarray(a[::-1], dtype=np.float32).ravel())
    im.filepath_raw = path
    im.file_format = 'PNG' if path.lower().endswith('.png') else 'JPEG'
    im.save()
    bpy.data.images.remove(im)
    print('SHEET wrote', path, w, h, flush=True)


def resize(a, w, h):
    """Box-filtered resize (area average when shrinking, nearest-neighbour blocks when growing)."""
    H, W = a.shape[:2]
    ys = np.linspace(0, H, h + 1)
    xs = np.linspace(0, W, w + 1)
    if H >= h and W >= w:
        c = np.cumsum(np.cumsum(np.pad(a, ((1, 0), (1, 0), (0, 0))), 0), 1)
        y0, y1 = ys[:-1].astype(int), np.maximum(ys[1:].astype(int), ys[:-1].astype(int) + 1)
        x0, x1 = xs[:-1].astype(int), np.maximum(xs[1:].astype(int), xs[:-1].astype(int) + 1)
        s = c[y1][:, x1] - c[y0][:, x1] - c[y1][:, x0] + c[y0][:, x0]
        return s / ((y1 - y0)[:, None, None] * (x1 - x0)[None, :, None])
    yi = np.clip(((np.arange(h) + .5) * H / h).astype(int), 0, H - 1)
    xi = np.clip(((np.arange(w) + .5) * W / w).astype(int), 0, W - 1)
    return a[yi][:, xi]


if argv[0] == 'crop':
    src, dst = argv[1], argv[2]
    x0, y0, x1, y1 = (int(v) for v in argv[3:7])
    a = load(src)[y0:y1, x0:x1]
    if len(argv) > 7:
        ow = int(argv[7])
        a = resize(a, ow, round(a.shape[0] * ow / a.shape[1]))
    save(a, dst)
elif argv[0] == 'pair':
    l, r, dst = load(argv[1]), load(argv[2]), argv[3]
    h = int(argv[4]) if len(argv) > 4 else max(l.shape[0], r.shape[0])
    l = resize(l, round(l.shape[1] * h / l.shape[0]), h)
    r = resize(r, round(r.shape[1] * h / r.shape[0]), h)
    gap = np.ones((h, 8, 4), np.float32)
    save(np.concatenate([l, gap, r], 1), dst)
elif argv[0] == 'row':
    # row <dst> <height> <img> <img> ...: any number of images side by side at one height
    dst, h = argv[1], int(argv[2])
    parts = []
    for p in argv[3:]:
        a = load(p)
        parts += [resize(a, round(a.shape[1] * h / a.shape[0]), h), np.ones((h, 8, 4), np.float32)]
    save(np.concatenate(parts[:-1], 1), dst)

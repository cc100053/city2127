"""Round 16: contact sheet / before-after sheet of PNGs (Blender, numpy; the system Python has no PIL).

Blender -b --factory-startup -P sheet_r16.py -- <out.png> <cols> <cell_w> <png> [<png> ...] [--labels a|b|...]
Each cell keeps the image's aspect (cell height from the first image); labels are drawn by the caller's renders.
A glob pattern (with *) expands to the sorted files. JPEG when out ends in .jpg.
"""
import glob
import sys

import bpy
import numpy as np


def load(p, w):
    im = bpy.data.images.load(p)
    iw, ih = im.size
    h = round(ih * w / iw)
    im.scale(w, h)
    px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    bpy.data.images.remove(im)
    return px


def main():
    a = sys.argv[sys.argv.index('--') + 1:]
    out, cols, cw = a[0], int(a[1]), int(a[2])
    files = []
    for p in a[3:]:
        files += sorted(glob.glob(p)) if '*' in p else [p]
    cells = [load(p, cw) for p in files]
    ch = max(c.shape[0] for c in cells)
    rows = (len(cells) + cols - 1) // cols
    pad = 6
    W, H = cols * cw + (cols + 1) * pad, rows * ch + (rows + 1) * pad
    sheet = np.ones((H, W, 4), dtype=np.float32)
    sheet[..., :3] = .12
    for i, c in enumerate(cells):
        r, k = divmod(i, cols)
        r = rows - 1 - r                      # Blender pixels start at the bottom row
        y0 = pad + r * (ch + pad) + (ch - c.shape[0])
        x0 = pad + k * (cw + pad)
        sheet[y0:y0 + c.shape[0], x0:x0 + cw] = c
    im = bpy.data.images.new('sheet', W, H, alpha=False)
    im.pixels[:] = sheet.ravel()
    scn = bpy.context.scene
    scn.render.image_settings.file_format = 'JPEG' if out.lower().endswith('.jpg') else 'PNG'
    if out.lower().endswith('.jpg'):
        scn.render.image_settings.quality = 85
    im.save_render(out, scene=scn)
    print('SHEET', out, W, H, len(cells), flush=True)


main()

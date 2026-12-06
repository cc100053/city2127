"""Hero alignment sheet helpers (run after render_previews.py --only=hero [--rings]).

Blender -b --factory-startup -P asset/models/odaiba2027-teleport-station/compose_hero.py -- <out_dir> [<hero-a.jpg>]

Writes into <out_dir>:
- tp27v2_hero_station_crop.png: native 4K pixels around the station (1920 x 1080 crop, no upscaling), with and
  without the lot rings.
- tp27v2_hero_overlay_hero-a.png: the 2027 hero (scaled to 1920 x 1080) over the 2127 hero screenshot
  artifacts/hero-fill/hero-a.jpg from pivot/2027-2127 at 50 %, to compare coast, roads and Fuji TV.
The station's screen position comes from projecting the anchor through CAM_HERO's spec parameters.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import site_frame as S  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0]
REF = argv[1] if len(argv) > 1 else None


def load(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    return a, img


def save(arr, path):
    h, w = arr.shape[:2]
    img = bpy.data.images.new(os.path.basename(path), w, h, alpha=True)
    img.pixels.foreach_set(np.clip(arr, 0, 1).ravel())
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    print('TP27 wrote', path)


def project(p):
    """Pixel (x from left, y from bottom) of world point p in the 3840 x 2160 hero frame."""
    hc = S.HERO_CAM
    cam, tgt = Vector(hc['loc']), Vector(hc['target'])
    f = (tgt - cam).normalized()
    r = f.cross(Vector((0, 0, 1))).normalized()
    u = r.cross(f)
    d = Vector(p) - cam
    z = d.dot(f)
    t = math.tan(math.atan(hc['sensor'] / 2 / hc['lens']))
    w, h = hc['res']
    ndc_x = d.dot(r) / z / (t * w / h)
    ndc_y = d.dot(u) / z / t
    return (w / 2 * (1 + ndc_x), h / 2 * (1 + ndc_y))


cx, cy = project(S.ORIGIN_WORLD)
print('TP27 anchor at hero pixel (from top-left)', round(cx), round(2160 - cy))
for suffix in ('_rings', ''):
    path = os.path.join(OUT, f'tp27v2_hero_day{suffix}.png')
    if not os.path.exists(path):
        continue
    a, _ = load(path)
    x0 = int(min(max(cx - 960, 0), 3840 - 1920))
    y0 = int(min(max(cy - 540, 0), 2160 - 1080))
    save(a[y0:y0 + 1080, x0:x0 + 1920], os.path.join(OUT, f'tp27v2_hero_station_crop{suffix}.png'))
path = os.path.join(OUT, 'tp27v2_hero_day.png')
if REF and os.path.exists(REF) and os.path.exists(path):
    a, _ = load(path)
    ref, rimg = load(REF)
    rh, rw = ref.shape[:2]
    ys = (np.arange(rh) * a.shape[0] / rh).astype(int)
    xs = (np.arange(rw) * a.shape[1] / rw).astype(int)
    small = a[ys][:, xs]
    save(small * .5 + ref * .5, os.path.join(OUT, 'tp27v2_hero_overlay_hero-a.png'))

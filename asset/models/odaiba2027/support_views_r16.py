"""Round 16: side / under views for support_r16 findings (input for look_r16.py). Plain Python.

python support_views_r16.py <support.json> <views.json> [kind=gap|floating] [max=40] [--bbox x0,y0,x1,y1 ...]
Per finding: a level side view from the south and from the east (eye 0.4 m above the part's bottom, at 3x its size,
>= 6 m), and a view from below-side, each with the part outlined in red (look_r16 'frame').
"""
import json
import math
import sys

a = sys.argv[1:]
rep = json.load(open(a[0], encoding='utf-8'))
kind = a[2] if len(a) > 2 else 'gap'
mx = int(a[3]) if len(a) > 3 else 40
items = rep['gap'] if kind == 'gap' else rep['floating']
views = []
seen = []
for it in items:
    x0, y0, z0, x1, y1, z1 = it['bbox']
    c = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    if any(math.dist(c, s) < 3.0 for s in seen):      # one set of views per cluster
        continue
    seen.append(c)
    size = max(x1 - x0, y1 - y0, z1 - z0)
    d = max(6.0, 3.0 * size)
    tag = f"{it['obj'].replace('Z27_A_', '').replace('Z27_B_', '')}_{c[0]:.0f}_{c[1]:.0f}_{c[2]:.0f}"
    cap = f"{it['kind']} {it['obj']} {it['mats'][:2]} gap {it.get('gap_min')}-{it.get('gap_max')} m under {it.get('under', [])[:2]}"
    fr = [[x0 - .05, y0 - .05, z0 - .05, x1 + .05, y1 + .05, z1 + .05]]
    sets = (('S', 0, -1, .0), ('E', 1, 0, .0), ('low', -.7, -.7, -.35)) if kind == 'gap' else (('SW', -.75, -.75, .8),)
    for nm, dx, dy, dz in sets:
        eye = [c[0] + dx * d, c[1] + dy * d, z0 + .4 + dz * d * .3]
        at = [c[0], c[1], z0 + .1]
        views.append(dict(name=f'{kind}_{tag}_{nm}', eye=eye, at=at, lens=35, frame=fr, frame_t=max(.01, size * .006),
                          caption=cap + f'  view {nm}', clip=max(.1, d - size * 1.5)))
    if len(seen) >= mx:
        break
json.dump(views, open(a[1], 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print('views', len(views))

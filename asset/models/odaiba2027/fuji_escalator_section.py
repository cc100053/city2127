"""Long section of Fuji TV's outdoor escalator, before / after, with dimensions (round 3).

python -I asset/models/odaiba2027/fuji_escalator_section.py <esc_before.json> <esc_after.json> <city_report.json> <out.svg>

Draws the meshes cut on the escalator centre line (Y -1.075) that fuji_escalator_check.py exported, marks where the old
escalator's cut overlaps the 7F terrace slab (scanline overlap of the two cut outlines), and dimensions the new one:
levels, combs, incline, slab opening, headroom under the slab and in the tube, run-off spaces. Plain SVG, no libraries.
"""
import json
import math
import sys

bj, aj, rj, out = sys.argv[1:5]
B, A = json.load(open(bj, encoding='utf-8')), json.load(open(aj, encoding='utf-8'))
R = json.load(open(rj, encoding='utf-8'))['fuji_escalator']
X0, X1, Z0, Z1 = 44.0, 142.0, -3.0, 37.0
S = 18.5                   # px per metre
PW, PH = (X1 - X0) * S, (Z1 - Z0) * S
ML, MT = 70, 90
W = int(PW + ML + 60)
H = int(2 * (PH + MT) + 200)
COL = {'FUJI27_escalator': '#c62828', 'FUJI27_podium': '#37474f', 'FUJI27_towers': '#78909c', 'FUJI27_frame': '#90a4ae'}


def colour(name, after):
    if name == 'FUJI27_escalator':
        return '#1565c0' if after else '#c62828'
    if name.startswith('Z27_A_ground') or name.startswith('Z27_A_roads'):
        return '#4e8c3a'
    return COL.get(name, '#9e9e9e')


def px(x, z, oy):
    return ML + (x - X0) * S, oy + (Z1 - z) * S


def scan(segs, x):
    zs = sorted(z0 + (z1 - z0) * (x - x0) / (x1 - x0) for x0, z0, x1, z1 in segs if (x0 - x) * (x1 - x) < 0 and abs(x1 - x0) > 1e-6)
    return [(zs[i], zs[i + 1]) for i in range(0, len(zs) - 1, 2)]


def span(segs, x):
    """The escalator's cut need not be closed (round 2's tube was open below): take it as one band, lowest to highest
    crossing at x (frame / truss bottom to tube roof)."""
    zs = [z0 + (z1 - z0) * (x - x0) / (x1 - x0) for x0, z0, x1, z1 in segs if (x0 - x) * (x1 - x) < 0 and abs(x1 - x0) > 1e-6]
    return [(min(zs), max(zs))] if len(zs) >= 2 else []


def overlap(sa, sb, step=.1):
    """X / Z extent where the escalator's band (a) and the inside of cut b overlap (scanlines)."""
    hits = []
    x = X0
    while x < X1:
        for a0, a1 in span(sa, x):
            for b0, b1 in scan(sb, x):
                lo, hi = max(a0, b0), min(a1, b1)
                if hi - lo > .02:
                    hits.append((x, lo, hi))
        x += step
    return hits


svg = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" '
       'font-family="Microsoft JhengHei, Noto Sans CJK TC, sans-serif">', f'<rect width="{W}" height="{H}" fill="white"/>']


def text(x, y, s, size=15, col='#212121', anchor='start', weight='normal'):
    svg.append(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{col}" text-anchor="{anchor}" font-weight="{weight}">{s}</text>')


def line(x0, y0, x1, y1, col='#212121', w=1.0, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ''
    svg.append(f'<line x1="{x0:.1f}" y1="{y0:.1f}" x2="{x1:.1f}" y2="{y1:.1f}" stroke="{col}" stroke-width="{w}"{d}/>')


def dim_h(xa, xb, z, oy, label, col='#212121', off=0):
    (pa, qa), (pb, _) = px(xa, z, oy), px(xb, z, oy)
    q = qa - off
    line(pa, q, pb, q, col, 1.2)
    for p in (pa, pb):
        line(p, q - 6, p, q + 6, col, 1.2)
    text((pa + pb) / 2, q - 6, label, 14, col, 'middle')


def dim_v(x, za, zb, oy, label, col='#212121', right=True):
    (p, qa), (_, qb) = px(x, za, oy), px(x, zb, oy)
    line(p, qa, p, qb, col, 1.4)
    for q in (qa, qb):
        line(p - 6, q, p + 6, q, col, 1.4)
    text(p + (8 if right else -8), (qa + qb) / 2 + 5, label, 14, col, 'start' if right else 'end')


def panel(data, oy, after, title):
    text(ML, oy - 50, title, 22, '#000', weight='bold')
    svg.append(f'<rect x="{ML}" y="{oy}" width="{PW:.0f}" height="{PH:.0f}" fill="#fafafa" stroke="#bdbdbd"/>')
    svg.append(f'<clipPath id="c{int(oy)}"><rect x="{ML}" y="{oy}" width="{PW:.0f}" height="{PH:.0f}"/></clipPath><g clip-path="url(#c{int(oy)})">')
    for z in range(0, 37, 5):                                  # level grid
        p, q = px(X0, z, oy)
        line(ML, q, ML + PW, q, '#eeeeee', 1)
        text(ML - 8, q + 5, f'{z}', 12, '#757575', 'end')
    for x in range(50, 142, 10):
        p, q = px(x, Z0, oy)
        line(p, oy, p, oy + PH, '#f0f0f0', 1)
        text(p, oy + PH + 18, f'X {x}', 12, '#757575', 'middle')
    for name, segs in sorted(data['section'].items(), key=lambda kv: kv[0] == 'FUJI27_escalator'):
        c = colour(name, after)
        w = 1.6 if name.startswith('FUJI27_') else 1.0
        for x0, z0, x1, z1 in segs:
            if max(x0, x1) < X0 or min(x0, x1) > X1:
                continue
            (a, b), (cc, d) = px(x0, z0, oy), px(x1, z1, oy)
            line(a, b, cc, d, c, w)
    svg.append('</g>')
    return data['section'].get('FUJI27_escalator', []), data['section'].get('FUJI27_podium', [])


# ---- before
oy = MT + 20
es, ps = panel(B, oy, False, '修改前：扶梯縱剖面（中心線 Y −1.075）── 紅＝舊扶梯外罩，深灰＝7F 露臺與基座，綠＝地面')
hits = overlap(es, ps)
if hits:
    xs = [h[0] for h in hits]
    zlo, zhi = min(h[1] for h in hits), max(h[2] for h in hits)
    for x, lo, hi in hits:
        (p, q0), (_, q1) = px(x, lo, oy), px(x, hi, oy)
        line(p, q0, p, q1, '#ff1744', 2.2)
    p, q = px(min(xs) + 2.0, 21.0, oy)
    text(p, q - 30, f'相交：舊外罩穿過 7F 露臺樓板（板底 27.00／板面 28.35）', 16, '#d50000', weight='bold')
    text(p, q - 10, f'X {min(xs):.1f}–{max(xs):.1f} m，Z {zlo:.2f}–{zhi:.2f} m；扶梯上端在 X 51.8 從板面冒出，花台也壓在扶梯上', 15, '#d50000')
inter_b = B['intersections'].get('FUJI27_podium', {})
p, q = px(X0 + 1, 33, oy)
text(p, q, f'舊扶梯：19° 斜管，下端 X 132.8 接廣場，上端 X 51.8 在露臺板中；與露臺／花台三角面相交 {inter_b.get("pairs", 0)} 對，'
     f'乘客空間被樓板侵入 {B["riders_envelope_intruders"].get("FUJI27_podium", 0)} 處', 15, '#424242')

# ---- after
oy2 = oy + PH + MT + 80
panel(A, oy2, True, '修改後：30° 電扶梯從樓板開口上到 7F 露臺 ── 藍＝新扶梯（踏階、桁架、玻璃罩），深灰＝露臺樓板')
zt, zs, zl = 28.35, 27.0, -0.15
xb, xtop = R['comb_low_x'], R['comb_top_x']
x_ib = xb - 2.4
x_it = x_ib - R['risers'] * R['tread_m']
ox1 = R['slab_opening_x'][1]
for z, lab in ((zt, '露臺板面 28.35'), (zs, '板底 27.00'), (zl, '下端落客板 −0.15（廣場鋪面 −0.19）')):
    p, q = px(X0, z, oy2)
    line(ML, q, ML + PW, q, '#90a4ae', 1, '6 4')
    text(ML + 6, q - 4, lab, 13, '#455a64')
dim_h(xtop, ox1, zt + 1.6, oy2, f'樓板開口 X {xtop:.2f}–{ox1:.2f}（{ox1 - xtop:.2f} m），寬 1.90 m', '#1565c0', 0)
dim_h(xtop - 2.5, xtop, zt + 3.4, oy2, '上端出口淨空 2.5 m → 續接步道至東塔入口', '#2e7d32', 0)
dim_h(xb + .75, xb + 4.75, zl + 3.4, oy2, '下端出口淨空 4.0 m（廣場）', '#2e7d32', 0)
dim_h(x_it, x_ib, 8.0, oy2, f'斜段 {x_ib - x_it:.2f} m：{R["risers"]} 級 × 級高 {R["riser_m"] * 1000:.0f} mm／級深 {R["tread_m"] * 1000:.0f} mm，30°', '#1565c0', 0)
dim_h(x_ib, xb, zl - 1.6, oy2, '水平踏板 2.4 m', '#1565c0', -26)
dim_h(xtop, x_it, zt - 3.2, oy2, '水平踏板 2.4 m', '#1565c0', 0)
dim_v(xb + 6.5, zl, zt, oy2, f'揚程 {R["rise_m"]:.2f} m', '#1565c0')
hd = A['headroom']
xh = hd['under_slab_x'][-1] if hd['under_slab_x'] else ox1
z_nose = zl + (x_ib - xh) * math.tan(math.radians(30)) if x_it < xh < x_ib else zt
dim_v(xh, z_nose, zs, oy2, f'板下淨高 {hd["under_slab_min_vertical"]:.2f} m（垂直）／{hd["under_slab_min_vertical"] * math.cos(math.radians(30)):.2f} m（垂直於坡面）', '#e65100')
xm = hd['at_x']
zm = zl + (x_ib - xm) * math.tan(math.radians(30))
dim_v(xm, zm, zm + hd['min_vertical'], oy2, f'玻璃罩內最小淨高 {hd["min_vertical"]:.2f} m／{hd["min_perpendicular"]:.2f} m', '#e65100')
p, q = px(xtop, zt, oy2)
text(p - 4, q + 22, f'上端梳齒 X {xtop:.2f}', 13, '#1565c0', 'end')
p, q = px(xb, zl, oy2)
text(p + 4, q + 34, f'下端梳齒 X {xb:.2f}', 13, '#1565c0')
ai = A['intersections']
env = A['envelopes']
lines = [f'修正後：扶梯與露臺樓板／花台／欄杆的地面以上相交 {ai.get("FUJI27_podium", {}).get("above_ground", 0)} 處（只剩上端地板與步道鋪面相接的 2 mm 縫）；乘客空間（踏階上 1.0 × 2.1 m）侵入 {len(A["riders_envelope_intruders"])} 件',
         '通行淨空檢查（高 2.3 m）：' + '，'.join(f'{k} {"通過" if not v["intruders"] else "侵入 " + ",".join(v["intruders"])}' for k, v in env.items()),
         '地面以下的接觸（柱腳、低端基座、機坑埋入廣場鋪面）屬於刻意的基礎，不計入相交']
p, q = px(X0 + 1, 35, oy2)
for i, s in enumerate(lines):
    text(p, q + i * 20, s, 14, '#263238')
svg.append('</svg>')
open(out, 'w', encoding='utf-8').write('\n'.join(svg))
print('SECTION', out, 'overlap columns before:', len(hits))

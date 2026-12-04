"""Procedural textures and sign artwork for the 2027 Tokyo Teleport station builder.

Pattern textures are numpy arrays (sRGB values, row 0 at the bottom) written with bpy images. Sign artwork is
laid out in metres and rendered with Workbench (flat material colour, Standard view transform) from a temporary
scene, so text is real Japanese type from a system font. Colours follow the 2019-2022 site photos listed in
DIMENSIONS.md; logos are not reproduced, only station names, line names, exit letters and directions.
"""
import math
import os

import bpy
import numpy as np

FONT_CANDIDATES = [
    'C:/Windows/Fonts/BIZ-UDGothicB.ttc', 'C:/Windows/Fonts/meiryob.ttc', 'C:/Windows/Fonts/YuGothB.ttc',
    '/System/Library/Fonts/ヒラギノ角ゴシック W6.ttc', '/System/Library/Fonts/Hiragino Sans GB.ttc',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',
]


def _rng(seed):
    return np.random.default_rng(seed)


def save(name, arr, out_dir, alpha=False):
    """Write an HxWx3/4 float array (sRGB, row 0 bottom) as JPEG (or PNG with alpha) and return the packed image."""
    h, w = arr.shape[:2]
    if arr.shape[2] == 3:
        arr = np.concatenate([arr, np.ones((h, w, 1))], axis=2)
    arr = np.clip(arr, 0, 1).astype(np.float32)
    img = bpy.data.images.new(name, w, h, alpha=alpha)
    img.pixels.foreach_set(arr.ravel())
    ext = 'png' if alpha else 'jpg'
    path = os.path.join(out_dir, f'{name}.{ext}')
    img.filepath_raw = path
    img.file_format = 'PNG' if alpha else 'JPEG'
    try:
        img.save(filepath=path, quality=90)
    except TypeError:
        img.save()
    img.reload()
    img.pack()
    return img


def _noise(rng, h, w, scale, amp):
    """Value noise: coarse random grid upsampled bilinearly (tileable by wrapping)."""
    gh, gw = max(2, h // scale), max(2, w // scale)
    g = rng.random((gh, gw))
    ys = np.linspace(0, gh, h, endpoint=False)
    xs = np.linspace(0, gw, w, endpoint=False)
    y0 = np.floor(ys).astype(int) % gh
    x0 = np.floor(xs).astype(int) % gw
    y1, x1 = (y0 + 1) % gh, (x0 + 1) % gw
    fy = (ys - np.floor(ys))[:, None]
    fx = (xs - np.floor(xs))[None, :]
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    a = g[y0][:, x0] * (1 - fx) + g[y0][:, x1] * fx
    b = g[y1][:, x0] * (1 - fx) + g[y1][:, x1] * fx
    return (a * (1 - fy) + b * fy - .5) * 2 * amp


def bricks(name, out_dir, size_px=1024, tile_m=4.0, bw=.2, bh=.1, palette=None, weights=None, joint=(.30, .29, .27),
           joint_m=.005, seed=1, bond=.5, grime=.05):
    """Running-bond pavers (bw along U, bh along V), random tone per brick, thin dark joints."""
    rng = _rng(seed)
    px = size_px / tile_m
    yy, xx = np.mgrid[0:size_px, 0:size_px].astype(float)
    row = np.floor(yy / (bh * px)).astype(int)
    xs = xx / (bw * px) + (row % 2) * bond
    col = np.floor(xs).astype(int)
    nrow, ncol = int(round(tile_m / bh)), int(round(tile_m / bw)) + 1
    pal = np.array(palette)
    w = np.array(weights if weights else [1] * len(palette), float)
    pick = rng.choice(len(pal), size=(nrow + 1, ncol + 1), p=w / w.sum())
    tone = rng.normal(0, .025, size=(nrow + 1, ncol + 1))
    r = row % nrow
    c = col % ncol
    base = pal[pick[r, c]] + tone[r, c][..., None]
    fy = yy / (bh * px) - np.floor(yy / (bh * px))
    fx = xs - np.floor(xs)
    jm = joint_m / bh
    jn = joint_m / bw
    edge = (fy < jm) | (fy > 1 - jm) | (fx < jn) | (fx > 1 - jn)
    base[edge] = joint
    base += _noise(rng, size_px, size_px, 4, .02)[..., None]
    base += _noise(rng, size_px, size_px, 96, grime)[..., None]
    return save(name, base, out_dir)


def speckle(name, out_dir, base_rgb, size_px=512, dark=.25, light=.15, amount=.08, seed=3, grain=1):
    rng = _rng(seed)
    a = np.ones((size_px, size_px, 3)) * np.array(base_rgb)
    n = rng.random((size_px, size_px))
    a[n < amount] *= (1 - dark)
    a[n > 1 - amount * .6] += light
    a += _noise(rng, size_px, size_px, 32, .03)[..., None]
    a += rng.normal(0, .015 * grain, size=(size_px, size_px, 1))
    return save(name, a, out_dir)


def asphalt(name, out_dir, seed=5):
    rng = _rng(seed)
    s = 1024
    a = np.ones((s, s, 3)) * np.array([.25, .25, .255])
    a += rng.normal(0, .035, size=(s, s, 1))
    a += _noise(rng, s, s, 128, .05)[..., None]
    a += _noise(rng, s, s, 16, .02)[..., None]
    n = rng.random((s, s))
    a[n > .985] += .12
    return save(name, a, out_dir)


def tactile(name, out_dir, kind='line', seed=7):
    """One 300 mm JIS tactile tile (yellow): 'line' = four raised bars along U, 'dot' = 5 x 5 domes."""
    s = 256
    yy, xx = np.mgrid[0:s, 0:s].astype(float) / s
    a = np.ones((s, s, 3)) * np.array([.93, .70, .10])
    if kind == 'line':
        for k in range(4):
            cy = (k + .5) / 4
            d = np.abs(yy - cy)
            bar = (d < .055) & (xx > .05) & (xx < .95)
            a[bar] = [.98, .80, .22]
            a[(d >= .055) & (d < .07) & (xx > .05) & (xx < .95) & (yy < cy)] = [.68, .48, .05]
    else:
        for i in range(5):
            for j in range(5):
                cx, cy = (i + .5) / 5, (j + .5) / 5
                d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
                a[d < .065] = [.99, .82, .25]
                a[(d >= .065) & (d < .08) & (yy < cy)] = [.68, .48, .05]
    edge = (xx < .012) | (xx > .988) | (yy < .012) | (yy > .988)
    a[edge] = [.55, .42, .08]
    a += _noise(_rng(seed), s, s, 32, .025)[..., None]
    return save(name, a, out_dir)


def grate(name, out_dir):
    s = 256
    yy, xx = np.mgrid[0:s, 0:s].astype(float) / s
    a = np.ones((s, s, 3)) * .08
    bars = ((xx * 12) % 1 < .38)
    a[bars] = [.36, .37, .38]
    a[(yy < .05) | (yy > .95)] = [.40, .41, .42]
    a += _noise(_rng(9), s, s, 16, .03)[..., None]
    return save(name, a, out_dir)


def wall_tile(name, out_dir, rgb=(.80, .77, .71), tw=.6, th=.3, tile_m=2.4, seed=11):
    return bricks(name, out_dir, size_px=512, tile_m=tile_m, bw=tw, bh=th, palette=[rgb, tuple(c * .97 for c in rgb)],
                  joint=tuple(c * .78 for c in rgb), joint_m=.004, seed=seed, bond=0.0, grime=.015)


def step_ribs(name, out_dir):
    """Escalator step tread: dark aluminium with fine grooves along the travel."""
    s = 256
    yy, xx = np.mgrid[0:s, 0:s].astype(float) / s
    a = np.ones((s, s, 3)) * .17
    a[(xx * 64) % 1 < .45] = [.32, .32, .33]
    a[yy > .93] = [.95, .78, .10]  # yellow demarcation at the step nose
    return save(name, a, out_dir)


def stain(name, out_dir, kind='soft', seed=13):
    """Alpha decal: dark water / grime. 'soft' round blob, 'streak' long drip band, 'wear' polished path."""
    rng = _rng(seed)
    s = 256
    yy, xx = np.mgrid[0:s, 0:s].astype(float) / s
    if kind == 'streak':
        d = np.abs(yy - .5) * 2
        al = np.clip(1 - d, 0, 1) ** 1.5 * (.55 + _noise(rng, s, s, 24, .45))
        rgb = [.10, .10, .09]
    elif kind == 'wear':
        d = np.sqrt((xx - .5) ** 2 + (yy - .5) ** 2) * 2
        al = np.clip(1 - d, 0, 1) ** 1.2 * (.5 + _noise(rng, s, s, 20, .35))
        rgb = [.12, .11, .10]
    else:
        d = np.sqrt((xx - .5) ** 2 + (yy - .5) ** 2) * 2
        al = np.clip(1 - d, 0, 1) ** .9 * (.6 + _noise(rng, s, s, 20, .4))
        rgb = [.09, .09, .08]
    a = np.zeros((s, s, 4))
    a[..., :3] = rgb
    a[..., 3] = np.clip(al, 0, 1)
    return save(name, a, out_dir, alpha=True)


def stripes(name, out_dir):
    """Yellow/black hazard sleeve for canopy posts (diagonal)."""
    s = 128
    yy, xx = np.mgrid[0:s, 0:s].astype(float) / s
    a = np.ones((s, s, 3)) * np.array([.95, .78, .08])
    a[((xx + yy) * 4) % 1 < .5] = [.06, .06, .06]
    return save(name, a, out_dir)


def foliage(name, out_dir, base=(.16, .33, .12), seed=17):
    rng = _rng(seed)
    s = 512
    a = np.ones((s, s, 3)) * np.array(base)
    a += _noise(rng, s, s, 6, .07)[..., None] * np.array([.6, 1, .5])
    a += _noise(rng, s, s, 24, .05)[..., None]
    n = rng.random((s, s))
    a[n > .93] *= .55
    a[n < .04] += np.array([.08, .12, .04])
    return save(name, a, out_dir)


def soil(name, out_dir, seed=19):
    rng = _rng(seed)
    s = 512
    a = np.ones((s, s, 3)) * np.array([.24, .19, .14])
    a += rng.normal(0, .03, size=(s, s, 1)) + _noise(rng, s, s, 32, .04)[..., None]
    return save(name, a, out_dir)


def louver(name, out_dir):
    s = 256
    yy = np.mgrid[0:s, 0:s][0].astype(float) / s
    a = np.ones((s, s, 3)) * .55
    a[(yy * 8) % 1 < .35] = [.25, .26, .27]
    return save(name, a, out_dir)


def vending(name, out_dir, seed=23):
    """Generic drinks machine front (no brands): lit display rows of coloured cans, buttons, a dark pick-up slot."""
    rng = _rng(seed)
    w, h = 256, 468
    a = np.ones((h, w, 3)) * np.array([.92, .93, .94])
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    win = (yy > h * .48) & (yy < h * .95) & (xx > w * .06) & (xx < w * .94)
    a[win] = [.86, .90, .95]
    cols = [[.85, .15, .12], [.15, .35, .75], [.95, .65, .10], [.20, .60, .30], [.90, .90, .90], [.55, .20, .55], [.10, .10, .12]]
    for r in range(4):
        y0 = h * (.50 + r * .11)
        for c in range(8):
            x0 = w * (.09 + c * .105)
            col = cols[rng.integers(len(cols))]
            m = (yy > y0) & (yy < y0 + h * .07) & (xx > x0) & (xx < x0 + w * .07)
            a[m] = col
            a[(yy > y0 - h * .012) & (yy < y0 - h * .002) & (xx > x0) & (xx < x0 + w * .07)] = [.25, .8, .35]
    a[(yy > h * .05) & (yy < h * .14) & (xx > w * .2) & (xx < w * .8)] = [.12, .12, .13]
    a[(yy > h * .30) & (yy < h * .40) & (xx > w * .70) & (xx < w * .90)] = [.20, .22, .25]
    return save(name, a, out_dir)


# ---------------------------------------------------------------- sign artwork (Workbench render)

class SignCanvas:
    """Lay out a sign in metres (origin bottom-left) and render it to a packed image."""

    def __init__(self, name, w_m, h_m, px_per_m, bg):
        self.name, self.w, self.h, self.ppm, self.bg = name, w_m, h_m, px_per_m, bg
        self.items = []

    def rect(self, x0, y0, x1, y1, col, r=0.0, z=0.001):
        self.items.append(('rect', (x0, y0, x1, y1, col, r, z)))

    def circle(self, cx, cy, r, col, z=0.002):
        self.items.append(('circ', (cx, cy, r, col, z)))

    def text(self, x, y, s, size, col, align='LEFT', z=0.003, bold=True):
        self.items.append(('text', (x, y, s, size, col, align, z)))

    def render(self, out_dir, font):
        scn = bpy.data.scenes.new('SIGN_' + self.name)
        objs = []
        mats = {}

        def mat(col):
            key = tuple(round(c, 4) for c in col)
            if key not in mats:
                m = bpy.data.materials.new('sign_tmp')
                m.diffuse_color = (*col, 1)
                mats[key] = m
            return mats[key]

        def add_mesh(verts, col, z):
            me = bpy.data.meshes.new('sm')
            me.from_pydata([(x, y, z) for x, y in verts], [], [list(range(len(verts)))])
            me.materials.append(mat(col))
            ob = bpy.data.objects.new('sm', me)
            scn.collection.objects.link(ob)
            objs.append(ob)

        add_mesh([(0, 0), (self.w, 0), (self.w, self.h), (0, self.h)], self.bg, 0)
        for kind, a in self.items:
            if kind == 'rect':
                x0, y0, x1, y1, col, r, z = a
                if r > 0:
                    pts = []
                    for cx, cy, a0 in [(x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)]:
                        for k in range(9):
                            t = math.radians(a0 + 90 * k / 8)
                            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
                else:
                    pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
                add_mesh(pts, col, z)
            elif kind == 'circ':
                cx, cy, r, col, z = a
                add_mesh([(cx + r * math.cos(2 * math.pi * k / 40), cy + r * math.sin(2 * math.pi * k / 40)) for k in range(40)], col, z)
            else:
                x, y, s, size, col, align, z = a
                cu = bpy.data.curves.new('st', 'FONT')
                if font:
                    cu.font = font
                cu.body = s
                cu.size = size
                cu.align_x = align
                cu.align_y = 'BOTTOM_BASELINE'
                ob = bpy.data.objects.new('st', cu)
                ob.location = (x, y, z)
                ob.data.materials.append(mat(col))
                scn.collection.objects.link(ob)
                objs.append(ob)
        cam_d = bpy.data.cameras.new('sc')
        cam_d.type = 'ORTHO'
        cam_d.ortho_scale = max(self.w, self.h)
        cam = bpy.data.objects.new('sc', cam_d)
        cam.location = (self.w / 2, self.h / 2, 5)
        scn.collection.objects.link(cam)
        scn.camera = cam
        r = scn.render
        r.engine = 'BLENDER_WORKBENCH'
        r.resolution_x = int(round(self.w * self.ppm))
        r.resolution_y = int(round(self.h * self.ppm))
        r.resolution_percentage = 100
        r.film_transparent = False
        r.image_settings.file_format = 'PNG'
        scn.display.shading.light = 'FLAT'
        scn.display.shading.color_type = 'MATERIAL'
        scn.display.render_aa = '16'
        scn.view_settings.view_transform = 'Standard'
        scn.view_settings.look = 'None'
        path = os.path.join(out_dir, f'{self.name}.png')
        r.filepath = path
        win_scene = bpy.context.window.scene if bpy.context.window else None
        bpy.ops.render.render(write_still=True, scene=scn.name)
        if win_scene:
            bpy.context.window.scene = win_scene
        for ob in objs + [cam]:
            data = ob.data
            bpy.data.objects.remove(ob)
            if isinstance(data, bpy.types.Mesh):
                bpy.data.meshes.remove(data)
            elif isinstance(data, bpy.types.Curve):
                bpy.data.curves.remove(data)
            elif isinstance(data, bpy.types.Camera):
                bpy.data.cameras.remove(data)
        for m in mats.values():
            bpy.data.materials.remove(m)
        bpy.data.scenes.remove(scn)
        img = bpy.data.images.load(path)
        img.name = self.name
        img.pack()
        return img


def load_font():
    for p in FONT_CANDIDATES:
        if os.path.exists(p):
            try:
                return bpy.data.fonts.load(p), p
            except RuntimeError:
                continue
    return None, 'Blender built-in (no Japanese glyphs)'


NAVY = (.10, .16, .40)
NAVY_D = (.07, .11, .28)
TEAL = (.10, .62, .70)
WHITE = (1, 1, 1)
YELLOW = (.98, .80, .08)
BLACK = (.05, .05, .06)
GREY = (.55, .57, .60)


def sign_band(letter, w_m):
    """Hood fascia: navy band, white station-name pill with a teal line mark, through-service panel, exit letter."""
    c = SignCanvas(f'sign_band_{letter}', w_m, 1.05, 160, NAVY)
    c.rect(0, .0, w_m, .05, (.70, .72, .75))
    c.rect(0, 1.0, w_m, 1.05, (.70, .72, .75))
    x0 = w_m * .14
    c.rect(x0, .22, x0 + 4.6, .86, WHITE, r=.32)
    c.rect(x0 + 4.25, .22, x0 + 4.6, .86, TEAL, r=.0)
    c.circle(x0 + .45, .54, .23, TEAL)
    c.circle(x0 + .45, .54, .17, WHITE)
    c.text(x0 + .45, .47, 'R04', .14, NAVY, align='CENTER')
    c.text(x0 + .82, .48, '東京テレポート駅', .34, NAVY_D)
    c.text(x0 + .84, .29, 'Tokyo Teleport Station    りんかい線 Rinkai Line', .10, NAVY_D)
    x1 = x0 + 5.0
    c.rect(x1, .22, x1 + 3.2, .86, NAVY_D)
    c.text(x1 + 1.6, .60, 'JR埼京線直通（渋谷・新宿方面）', .17, WHITE, align='CENTER')
    c.text(x1 + 1.6, .35, 'JR Saikyo Line  Shibuya, Shinjuku', .12, WHITE, align='CENTER')
    c.rect(.30, .20, .95, .88, YELLOW, r=.05)
    c.text(.625, .36, letter, .50, BLACK, align='CENTER')
    c.text(1.10, .56, f'{letter}出口', .24, WHITE)
    c.text(1.10, .32, f'Exit {letter}', .14, WHITE)
    return c


def rinkai_pylon():
    c = SignCanvas('sign_rinkai_pylon', 1.0, 1.25, 400, WHITE)
    c.rect(0, .93, 1.0, 1.25, NAVY)
    c.text(.5, 1.05, 'りんかい線', .15, WHITE, align='CENTER')
    c.text(.5, .955, 'Rinkai Line', .07, WHITE, align='CENTER')
    c.rect(.06, .90, .94, .925, TEAL)
    # train pictogram (front view)
    c.rect(.28, .20, .72, .82, NAVY, r=.08)
    c.rect(.33, .52, .67, .76, WHITE, r=.03)
    c.rect(.34, .30, .42, .38, WHITE, r=.02)
    c.rect(.58, .30, .66, .38, WHITE, r=.02)
    c.rect(.30, .08, .38, .20, NAVY)
    c.rect(.62, .08, .70, .20, NAVY)
    c.rect(.22, .03, .78, .07, NAVY)
    return c


def bus_panel():
    c = SignCanvas('sign_bus_panel', .45, 1.30, 400, WHITE)
    c.rect(0, 1.02, .45, 1.17, NAVY)
    c.text(.225, 1.06, '東京テレポート駅', .055, WHITE, align='CENTER')
    c.text(.225, .985, 'Tokyo Teleport Sta.', .03, NAVY, align='CENTER')
    c.text(.225, .86, 'のりば', .07, BLACK, align='CENTER')
    for k in range(9):
        y = .30 + k * .055
        c.rect(.05, y, .40, y + .03, (.80, .82, .86))
    c.rect(.05, .05, .40, .25, (.92, .93, .96))
    c.text(.225, .12, '時刻表 Timetable', .03, NAVY, align='CENTER')
    return c


def map_board():
    c = SignCanvas('sign_map_board', 1.8, 1.2, 300, (.95, .95, .93))
    c.rect(0, 1.02, 1.8, 1.2, NAVY)
    c.text(.08, 1.07, '周辺案内図  Area Map', .09, WHITE)
    c.rect(.08, .08, 1.72, .98, (.86, .90, .84))
    blocks = [(.12, .60, .55, .94, (.78, .78, .80)), (.62, .62, .98, .94, (.80, .80, .82)), (1.06, .56, 1.68, .94, (.75, .80, .86)),
              (.12, .12, .48, .46, (.78, .80, .78)), (1.10, .12, 1.68, .44, (.70, .84, .68))]
    for x0, y0, x1, y1, col in blocks:
        c.rect(x0, y0, x1, y1, col)
    c.rect(.08, .50, 1.72, .55, (.97, .97, .97))
    c.rect(.95, .08, 1.0, .98, (.97, .97, .97))
    c.text(.14, .84, 'ダイバーシティ東京', .045, BLACK)
    c.text(.64, .84, '東京テレポート駅', .045, BLACK)
    c.text(1.08, .84, 'テレポートブリッジ → 台場', .042, BLACK)
    c.text(1.12, .30, 'センタープロムナード', .042, BLACK)
    c.text(.14, .30, 'バスのりば Bus', .045, BLACK)
    c.circle(.80, .58, .045, (.85, .10, .10))
    c.text(.86, .57, '現在地 You are here', .04, (.85, .10, .10))
    return c


def bridge_sign():
    c = SignCanvas('sign_bridge', 6.0, .70, 200, NAVY)
    c.text(.25, .36, '↑ テレポートブリッジ', .22, WHITE)
    c.text(.30, .12, 'Teleport Bridge', .13, WHITE)
    c.text(5.75, .36, '台場・フジテレビ・アクアシティ方面', .17, WHITE, align='RIGHT')
    c.text(5.75, .12, 'Daiba, Fuji TV, Aqua City', .12, WHITE, align='RIGHT')
    return c


def elevator_sign():
    c = SignCanvas('sign_elevator', .40, .80, 400, (.12, .38, .78))
    c.rect(.06, .44, .34, .74, WHITE, r=.02)
    c.rect(.10, .48, .30, .70, (.12, .38, .78))
    c.text(.20, .55, '▲▼', .09, WHITE, align='CENTER')
    c.text(.20, .32, 'エレベーター', .045, WHITE, align='CENTER')
    c.text(.20, .22, 'Elevator', .04, WHITE, align='CENTER')
    c.text(.20, .08, '改札階 B1', .04, WHITE, align='CENTER')
    return c


def bus_guide():
    c = SignCanvas('sign_bus_guide', 3.0, .55, 220, NAVY)
    c.text(.15, .28, 'バスのりば  Bus Stops', .16, WHITE)
    c.text(.15, .08, '都営バス・高速バス  Toei / Highway Bus', .09, WHITE)
    c.rect(2.05, .10, 2.85, .45, YELLOW, r=.04)
    c.text(2.45, .20, '1 – 6', .15, BLACK, align='CENTER')
    return c

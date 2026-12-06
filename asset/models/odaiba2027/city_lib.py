"""Odaiba 2027 whole-city scene: constants and helpers shared by build_city.py, city_check.py and city_render.py.

World = odaiba-masterplan metres (Fuji TV control point = 0, Blender +X east, +Y north, +Z up; three.js (x, y, z) =
Blender (X, Z, -Y)). Lots, hero camera and base map follow branch pivot/2027-2127 (src/layout.ts LOTS after the
src/lotPlacement.ts moves, src/heroCamera.ts, odaiba_masterplan_v01_phase03d.blend).
"""
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.dirname(HERE)
REPO = os.path.dirname(os.path.dirname(MODELS))
MASTER = os.path.join(MODELS, 'odaiba-masterplan', 'odaiba_masterplan_v01_phase03d.blend')
OUT_BLEND = os.path.join(HERE, 'odaiba2027.blend')
OUT_GLB = {k: os.path.join(HERE, f'odaiba2027_{k}.glb') for k in ('fuji', 'core', 'mid')}
EVIDENCE = os.path.join(os.path.expanduser('~'), 'city2127-evidence', 'odaiba2027-city')

# 13 lots, Blender (X, Y, diameter), evaluated from pivot/2027-2127 src/layout.ts LOTS (7736c0a7). Two differ from the
# 12/4 spec table: Q01 (-445, 90) (spec (-445, 110): the shared quay centre sits 20 m from the move's anchor) and Q08
# (577.2, 250.9) (spec (560, 330): moved onto the street grid 2026-12-05). Q06C is 290 x 0.55.
LOTS = {'Q01': (-445.0, 90.0, 150.0), 'Q02A': (-375.0, 170.0, 66.0), 'Q02B': (-175.0, 480.0, 128.0),
        'Q02C': (310.0, 390.0, 170.0), 'Q03': (-104.0, -77.0, 50.0), 'Q04': (-410.0, -175.0, 86.0),
        'Q05': (-210.0, 135.0, 48.0), 'Q06A': (-408.0, -272.0, 104.0), 'Q06B': (-230.0, 245.0, 94.0),
        'Q06C': (-355.0, 270.0, 159.5), 'Q07': (295.0, 109.0, 62.0), 'Q08': (577.2, 250.9, 188.0),
        'Q09': (43.0, 300.0, 60.0)}
SEA_LOTS = ('Q02A', 'Q02B', 'Q06B', 'Q06C')
SHORE_LOTS = ('Q01',)
LAND_LOTS = tuple(k for k in LOTS if k not in SEA_LOTS)
SEA_CLEAR, LAND_BUFFER, LOT_MAX_H, SIGHT_MAX_H = 15.0, 20.0, 30.0, 25.0

HERO = dict(loc=(-660.0, 600.0, 230.0), target=(3.0, 1.0, 55.0), sensor=24.0, lens=31.26, res=(3840, 2160))
HAL223 = (-51.0, -59.8, 143.0)
ZONE_A = (-650.0, 700.0, -600.0, 550.0)

# Fuji TV (2127 civic frame, src/layout.ts CIVIC): civicCore local metres (three.js axes) scaled k about local
# (-75, 0, -12), which lands at three.js (x, 0, z).
CIVIC_K, CIVIC_X, CIVIC_Z = 1.35, -63.0, 22.0


def civic(x, y, z):
    """civicCore local (three.js axes, metres before scale) -> Blender world."""
    return (CIVIC_X + (x + 75.0) * CIVIC_K, -(CIVIC_Z + (z + 12.0) * CIVIC_K), y * CIVIC_K)


def zone_of(x, y):
    x0, x1, y0, y1 = ZONE_A
    return 'A' if x0 <= x <= x1 and y0 <= y <= y1 else 'B'


def lot_at(x, y, pad=0.0, kinds=None):
    for k, (lx, ly, d) in LOTS.items():
        if kinds is not None and k not in kinds:
            continue
        if math.hypot(x - lx, y - ly) <= d / 2 + pad:
            return k
    return None


def lin(c):
    return tuple(((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in c)


def srgb(c):
    return tuple(1.055 * x ** (1 / 2.4) - .055 if x > .0031308 else 12.92 * x for x in c)


def project_hero(p, res=None):
    """Pixel (x from left, y from top) and depth of world point p in the hero frame."""
    cam, tgt = HERO['loc'], HERO['target']
    sub = lambda a, b: [x - y for x, y in zip(a, b)]
    dot = lambda a, b: sum(x * y for x, y in zip(a, b))
    nrm = lambda a: [x / math.sqrt(dot(a, a)) for x in a]
    f = nrm(sub(tgt, cam))
    r = nrm([f[1], -f[0], 0.0])
    u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    d = sub(p, cam)
    z = dot(d, f)
    t = HERO['sensor'] / 2 / HERO['lens']
    w, h = res or HERO['res']
    return (w / 2 * (1 + dot(d, r) / z / (t * w / h)), h / 2 * (1 - dot(d, u) / z / t), z)


# masterplan objects -> output group (named buildings come from their PLACEMENT parent)
GROUPS = {
    'ground': ('TERRAIN_LOW_DENSITY', 'LAND_MAIN', 'BUILDING_PADS', 'COAST_REVETMENT', 'WATERFRONT_PROMENADE', 'PHASE03C_PLAZA',
               'PRIMARY_PLAZA_ACCENTS', 'PHASE03C_SERVICE_AREA', 'PHASE03C_LANDSCAPE'),
    'roads': ('ROAD_ACCESS', 'ROAD_MAJOR', 'ROAD_SECONDARY', 'SIDEWALK_NETWORK', 'MAJOR_ROAD_MARKINGS', 'SERVICE_BAY_MARKINGS'),
    'transit': ('YURIKAMOME_GUIDEWAY', 'YURIKAMOME_PIERS', 'YURIKAMOME_PHASE03C_REFINEMENT', 'STATIONS', 'PUBLIC_LINK_BRIDGES',
                'PHASE03D_GUARDRAILS'),
    'furniture': ('PUBLIC_BENCHES', 'PUBLIC_PLANTERS'),
}
PLACEMENT = {'PLACEMENT_aqua': 'aquacity', 'PLACEMENT_decks': 'decks', 'PLACEMENT_divercity': 'divercity',
             'PLACEMENT_divercity-office': 'divercity_office', 'PLACEMENT_hilton': 'hilton', 'PLACEMENT_nikko': 'nikko',
             'COORDINATE_ADAPTER_nikko': 'nikko', 'PLACEMENT_telecom': 'telecom', 'PLACEMENT_fuji': 'fuji'}
LAYOUT_ID = {'aquacity': 'aqua-city-odaiba', 'decks': 'decks-tokyo-beach', 'divercity': 'divercity-tokyo-plaza',
             'divercity_office': 'divercity-office-tower', 'hilton': 'hilton-tokyo-odaiba', 'nikko': 'grand-nikko-tokyo-daiba',
             'telecom': 'telecom-center', 'fuji': 'fuji-tv'}
INSTANCE_MESHES = ('ROADSIDE_TREE_INSTANCES', 'STREETLIGHT_INSTANCES', 'LANDSCAPE_TREE_GROUPS', 'PUBLIC_LIGHTING')
GROUND_ORDER = ('TERRAIN_LOW_DENSITY', 'LAND_MAIN', 'BUILDING_PADS', 'PHASE03C_LANDSCAPE', 'PHASE03C_SERVICE_AREA', 'PHASE03C_PLAZA',
                'WATERFRONT_PROMENADE', 'COAST_REVETMENT', 'SIDEWALK_NETWORK', 'ROAD_ACCESS', 'ROAD_SECONDARY', 'ROAD_MAJOR',
                'PRIMARY_PLAZA_ACCENTS', 'SERVICE_BAY_MARKINGS', 'MAJOR_ROAD_MARKINGS')
MARKINGS = ('MAJOR_ROAD_MARKINGS', 'SERVICE_BAY_MARKINGS', 'PRIMARY_PLAZA_ACCENTS')

# the four finished 2027 sites (origin/main 359a1990), in the order they are appended
SITES = [
    dict(key='teleport', folder='odaiba2027-teleport-station', blend='odaiba2027_teleport_v2.blend', glb='odaiba2027_core_teleport.glb',
         cfg=None, name='東京 Teleport 站 (V2)'),
    dict(key='arena', folder='odaiba2027-toyota-arena', blend='odaiba2027_toyota_arena.blend', glb='odaiba2027_mid_arena.glb',
         cfg='arena_site.py', name='TOYOTA ARENA TOKYO'),
    dict(key='marine', folder='odaiba2027-marine-park', blend='odaiba2027_marine_park.blend', glb='odaiba2027_core_marinepark.glb',
         cfg='marine_site.py', name='台場海濱公園與自由女神像'),
    dict(key='daiba', folder='odaiba2027-daiba-station', blend='odaiba2027_daiba_station.blend', glb='odaiba2027_core_daiba_station.glb',
         cfg='daiba_site.py', name='百合海鷗線台場站與高架步道'),
]

BUDGET = dict(tris=1_000_000, fuji_tris=150_000, mb=60.0, meshes=400, materials=48, textures=40, tex_px=2048)

# facade textures: one repeat = 24 m x 24 m (8 bays of 3 m x 6 floors of 4 m)
FACADE_M = 24.0


def convex_hull(pts):
    pts = sorted(set((round(p[0], 4), round(p[1], 4)) for p in pts))
    if len(pts) < 3:
        return pts
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, hi = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(hi) >= 2 and cross(hi[-2], hi[-1], p) <= 0:
            hi.pop()
        hi.append(p)
    return lo[:-1] + hi[:-1]


def night_light(scn, ramp, bg, sun):
    """Round 5 night: R4's warm horizon at strength .35 plus exposure .6 lit the pale walls as if at dusk (the white
    blocks out-shone their windows). Now a deep blue sky with a faint warm horizon, half the ambient, exposure .25:
    walls fall to a dim grey-blue, windows / walk lights / entrance bands carry the picture. Shared with
    city_compare.py --night (both call it from here), so R4 / R5 night pairs use one light."""
    ramp.elements[0].color = (.10, .07, .07, 1)
    ramp.elements[1].color = (.004, .008, .028, 1)
    ramp.elements[1].position = .22
    bg.inputs['Strength'].default_value = .16
    sun.data.energy = .08
    sun.data.color = (.62, .70, 1.0)
    sun.rotation_euler = (math.radians(70), 0, math.radians(120))
    scn.view_settings.exposure = .25

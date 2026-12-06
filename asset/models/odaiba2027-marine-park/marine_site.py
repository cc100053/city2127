"""Odaiba Marine Park (お台場海浜公園) around the Statue of Liberty (自由の女神像), 2027: site constants for build,
check, render and overlap. World = odaiba-masterplan metres (Fuji TV = 0, +X east, +Y north); no site grid
rotation (plans are drawn straight in world X, Y). Sources and estimates: DIMENSIONS.md.
"""
import math

TAG = 'MP27'
PREFIX = 'mp27'
NAME_PREFIX = 'Z27_A_marinepark'
MAT_PREFIX = 'mp27_'
ZONE = 'A'
GLB = 'odaiba2027_core_marinepark.glb'
BLEND = 'odaiba2027_marine_park.blend'
EVIDENCE = 'odaiba2027-sites/marine-park'

STATUE_C = (-216.6, 122.6)          # OSM way 1360709259 (Statue of Liberty, height=11.5) centroid
TERRAIN_Z = -0.34                   # masterplan TERRAIN_LOW_DENSITY around the statue
PROM_Z = -0.19                      # masterplan WATERFRONT_PROMENADE
PLAZA_Z = -0.10                     # statue plaza paving (one low step above the terrain)
PLAZA_R = 14.0
PED_H = 6.7                         # stone pedestal, round 8 (liberty27.PEDESTAL; 暫估: photo ratio to the 11 m figure)
STATUE_H = 11.0                     # heel to torch tip (東京都港湾局: 像の高さ約11m)
FACE = math.radians(6.0)            # round 9: she faces E (compass ~84 deg): geotagged back view from the W (006) and front view from the E (010)
DECK = 7.5                          # elevated walkways (OSM layer 1) and the ring deck (暫估 from 38 + 12 steps)
RISE = .155                         # stair riser (暫估): 38 risers deck -> landing, 12 landing -> lower coastal path
LAND_Z = DECK - 38 * RISE           # 1.61: mid landing of the stair to the lower west coastal walk
RING_C = (-255.3, 95.0)             # ring deck centre (OSM pedestrian area 1126962304 / footway 1126962305)
RING_R0, RING_R1 = 10.5, 16.0
LOT = 'Q05'                         # (-210, 135), d 48: the statue stands inside this land lot
LOT_C, LOT_R = (-210.0, 135.0), 24.0

ANCHOR = (STATUE_C[0], STATUE_C[1], PLAZA_Z)
ANCHOR_DESC = 'statue plaza paving centre at the foot of the pedestal (viewing platform joint)'

# world polygons
SITE_POLY = [(-312.0, 48.0), (-222.0, 44.0), (-188.0, 100.0), (-186.0, 156.0), (-260.0, 158.0), (-300.0, 116.0)]
FOOTPRINT = SITE_POLY
CUTS = [
    # masterplan ground replaced by the statue plaza and the court / stair landings (paths keep the masterplan)
    {'name': 'statue_plaza', 'poly': [(STATUE_C[0] + (PLAZA_R + 1.5) * math.cos(a * math.pi / 12), STATUE_C[1] + (PLAZA_R + 1.5) * math.sin(a * math.pi / 12)) for a in range(24)],
     'z': (-2.0, 1.5), 'objects': None, 'islands': []},
    {'name': 'ring_court', 'poly': [(RING_C[0] + (RING_R1 + 1.0) * math.cos(a * math.pi / 12), RING_C[1] + (RING_R1 + 1.0) * math.sin(a * math.pi / 12)) for a in range(24)],
     'z': (-2.0, 1.5), 'objects': None, 'islands': []},
]
# x: coastal-walk link end (-299 - 1.5) .. lookout stair foot pad; y: bridge abutment (50.44 - 2.2) .. plaza lawn ring (122.6 + 15.6)
EXPECT_BBOX = (-300.5, -191.5, 48.24, 138.2, -1.0, PLAZA_Z + PED_H + STATUE_H, 1.0)


STAIR_A = 200.0                     # ring bearing (deg) of the stair down to the lower west coastal walk
SKYWALK = [(-240.5, 94.6), (-234.5, 93.3), (-226.0, 96.0), (-218.5, 101.5)]   # OSM footbridge 198117000 (south part)
LOOKOUT_C, LOOKOUT_R = (-213.0, 106.0), 4.0                                     # statue lookout at the skywalk head
BRIDGE_S = [(-225.45, 50.44)]                                                    # West Promenade bridge 682445873 south end


def _ring(r, a):
    return (RING_C[0] + r * math.cos(math.radians(a)), RING_C[1] + r * math.sin(math.radians(a)))


PROBES = {
    'statue plaza paving (anchor)': (STATUE_C[0] + 9.0, STATUE_C[1] - 6.0, PLAZA_Z, PLAZA_Z + 3.0),
    'pedestal top (in front of the statue foot)': (STATUE_C[0] + 1.75 * math.cos(FACE), STATUE_C[1] + 1.75 * math.sin(FACE), PLAZA_Z + PED_H, PLAZA_Z + PED_H + .8),
    'ring deck boards (west)': (*_ring(13.2, 180), DECK, DECK + 3.0),
    'ring deck boards (north, LOT edge side)': (*_ring(13.2, 60), DECK, DECK + 3.0),
    'skywalk to the statue (deck boards)': (-214.38, 107.45, DECK, DECK + 3.0),
    'stair mid landing (to the lower coastal walk)': (*_ring(RING_R1 + 38 * .3 + 1.5, STAIR_A), LAND_Z, LAND_Z + 3.0),
}
NORTH_CHECK = {'ring deck lies south of the coast': ((RING_C[0], RING_C[1]), (-250.0, 168.0))}
BUDGET = dict(tris=70_000, mb=4.0, meshes=14, materials=12, textures=8, tex_px=2048)
LOT_OBJECTS = ['LOT27_Q05']
# owner 2026-12-06: hiding Q05 (statue + pedestal) must leave the park paving whole, so the plaza, its benches, lamps
# and planting stay outside LOT27_Q05 (z27_check: low park ground allowed in the lot, <= 6 m)
LOT_KEEP = {'Q05': 'plaza paving, benches, lamps and planting stay when the statue is swapped (owner 2026-12-06)'}
LOT_KEEP_H = 6.0
SHOTS = {
    'hero': [('CAM_HERO', 'hero', (3840, 2160))],
    'flyin': [(f'CAM_FLYIN_{k}', f'flyin_{k}', (1920, 1080)) for k in (1, 2, 3)],
    'aerial': [('CAM_MP_AERIAL', 'aerial', (1920, 1080))],
    'eye': [('CAM_MP_EYE', 'eye', (3840, 2160))],
    'deck': [('CAM_MP_DECK', 'deck', (1920, 1080))],
    'shore': [('CAM_MP_SHORE', 'shore', (1920, 1080))],
}
EVENING_WIDE = ()

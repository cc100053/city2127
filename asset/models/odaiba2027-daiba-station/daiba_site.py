"""Yurikamome Daiba station (ゆりかもめ 台場駅, U-07), 2027: site constants for build, check, render and overlap.
World = odaiba-masterplan metres (Fuji TV = 0, +X east, +Y north). Site grid: u along the guideway (34 deg, toward
Aomi / east), v across (north +), origin on the axis between the two tracks at the station centre.
Measured from the masterplan first (guideway strips, piers, STATIONS box), then OSM (station, platform, stairs).
Sources and estimates: DIMENSIONS.md.
"""
import math

TAG = 'DB27'
PREFIX = 'db27'
NAME_PREFIX = 'Z27_A_daiba'
MAT_PREFIX = 'db27_'
ZONE = 'A'
GLB = 'odaiba2027_core_daiba_station.glb'
BLEND = 'odaiba2027_daiba_station.blend'
EVIDENCE = 'odaiba2027-sites/daiba-station'

GRID_DEG = 34.0
GRID_ORIGIN = (-254.669, -95.398)   # on the measured mid-line between the two tracks (spacing 9.34 m)
_C, _S = math.cos(math.radians(GRID_DEG)), math.sin(math.radians(GRID_DEG))


def W(u, v):
    return (GRID_ORIGIN[0] + u * _C - v * _S, GRID_ORIGIN[1] + u * _S + v * _C)


def UV(x, y):
    dx, dy = x - GRID_ORIGIN[0], y - GRID_ORIGIN[1]
    return (dx * _C + dy * _S, -dx * _S + dy * _C)


# track centrelines: OSM 4848751 (north) / 820112777 (south) = masterplan YURIKAMOME_GUIDEWAY strips (2.4 m)
_N = [(-282.09, -108.17), (-260.22, -93.62), (-232.81, -75.0)]
_SO = [(-254.51, -101.02), (-229.53, -83.98)]
V_N = sum(UV(*p)[1] for p in _N) / len(_N)          # ~ +4.7
V_S = sum(UV(*p)[1] for p in _SO) / len(_SO)        # ~ -4.7
TRACKS = (V_N, V_S)
G0 = 0.20                 # street / median level under the station (masterplan terrain 0.15, road 0.2, walk 0.27)
Z_RAIL = 14.20            # masterplan guideway top = running surface
Z_GIRDER_BOT = 12.60      # 1.6 m box girder (暫估)
Z_PL = 15.20              # platform floor = running surface + 1.0 (暫估, AGT car floor)
Z_CC = 7.00               # concourse / pedestrian deck (masterplan PUBLIC_LINK_BRIDGES 7.0)
Z_ROOF = 19.50            # roof crown (masterplan STATIONS roof 19.5; OSM building height 19)
PL_U = (-27.5, 27.5)      # island platform 275929286 (~55 m)
PL_V = (V_N - V_S) / 2 - 1.29     # platform edge 3.38: track - car half width 1.235 - gap 0.055 (暫估)
CC_U, CC_V = (-24.0, 31.0), 9.0
CC_VN = 6.2               # north face held inside the girder line: masterplan Hilton chapel glass reaches v 6.5 at u -18..-16
DECK_U = 41.8             # deck walkway 363197685 (runs across the axis, v -34.5 .. 33.5)
CAR_HALF, CAR_H = 1.27, 3.70     # train envelope: car half width 1.235 + 35 mm / height above running surface (暫估)
PIERS_MP = [(-30.3, 4.4), (-2.6, -4.5), (30.1, 4.4)]     # masterplan YURIKAMOME_PIERS inside the station (grid)
# station piers (median, v 0), at the masterplan u where it had one. Round 16 (stairs_r16.py): the pier at u 13.5 stood
# in the middle of the platform stair (u 6.7 .. 20.8, OPEN), its cap beam 11.4 - 12.6 right over treads 21 - 27 (0.01 m
# headroom): dropped, the girders span -2.6 -> 30.1 (32.7 m, the masterplan's own span there)
PIERS = [-30.2, -16.0, -2.6, 30.1]

ANCHOR = (*W(31.0, 0.3), Z_CC)
ANCHOR_DESC = 'concourse east entrance (OSM footway 1557633576 start) on the deck level, where bridge 670067341 lands'


def _rect(u0, u1, v0, v1):
    return [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)]


FOOTPRINT = _rect(-34.0, 48.0, -44.0, 31.0)
CUTS = [
    {'name': 'guideway_in_station', 'poly': _rect(-34.0, 34.0, -8.0, 8.0), 'z': (11.0, 21.0),
     'objects': ['YURIKAMOME_GUIDEWAY', 'YURIKAMOME_PHASE03C_REFINEMENT', 'PHASE03D_GUARDRAILS'], 'islands': []},
    {'name': 'piers_in_station', 'poly': _rect(-34.0, 34.0, -8.0, 8.0), 'z': None, 'objects': [],
     'islands': ['YURIKAMOME_PIERS', 'YURIKAMOME_PHASE03C_REFINEMENT']},
    # masterplan Hilton chapel glass reaches under the north girder (v 5.4 .. 6.5, z 8.4 .. 10.8): trim it to the concourse face
    {'name': 'hilton_chapel_trim', 'poly': _rect(-24.0, 31.0, -9.0, CC_VN + .3), 'z': (6.0, 13.0),
     'objects': ['Curved_Glass_Chapel | Light railing and window frames', 'Curved_Glass_Chapel | Limited glass pavilion glazing',
                 'Curved_Glass_Chapel | Pale balcony slab and crown', 'Curved_Glass_Chapel | Gray roof metal'], 'islands': []},
    {'name': 'stations_box', 'poly': _rect(-90.0, 40.0, -6.0, 26.0), 'z': None, 'objects': [], 'islands': ['STATIONS']},
]
# measured on the first clean build: west = guideway girders at u -34 (north track), east = deck walkway at u 44.8,
# south = street stair foot pad (v -44), north = deck walkway end (v +30); bottom = pier footings, top = roof crown
EXPECT_BBOX = (-286.47, -193.75, -119.77, -45.48, -0.30, Z_ROOF + .02, 1.0)


def _w3(u, v, z0, z1):
    x, y = W(u, v)
    return (x, y, z0, z1)


PROBES = {
    'platform floor (island, west half)': _w3(-22.0, 1.8, Z_PL, Z_PL + 2.0),
    'platform floor (east end)': _w3(25.0, -1.8, Z_PL, Z_PL + 2.0),
    'concourse floor': _w3(26.0, -5.0, Z_CC, Z_CC + 2.5),
    'deck walkway (to Aqua City / Hilton)': _w3(DECK_U, -20.0, Z_CC, Z_CC + 2.5),
    'bridge 670067341 deck': _w3(36.0, 0.3, Z_CC, Z_CC + 2.5),
    'west link to masterplan bridge (PUBLIC_LINK_BRIDGES)': _w3(-22.2, 10.2, Z_CC, Z_CC + 1.5),
}
PROBES['running surface north track'] = _w3(-12.0, V_N - .8, Z_RAIL, Z_RAIL + 2.0)
PROBES['running surface south track'] = _w3(12.0, V_S + .8, Z_RAIL, Z_RAIL + 2.0)
NORTH_CHECK = {'north track lies north of the south track': (W(0, V_S), W(0, V_N))}
BUDGET = dict(tris=90_000, mb=5.0, meshes=14, materials=12, textures=8, tex_px=2048)
LOT_OBJECTS = []
SHOTS = {
    'hero': [('CAM_HERO', 'hero', (3840, 2160))],
    'flyin': [(f'CAM_FLYIN_{k}', f'flyin_{k}', (1920, 1080)) for k in (1, 2, 3)],
    'aerial': [('CAM_DB_AERIAL', 'aerial', (1920, 1080))],
    'street': [('CAM_DB_STREET', 'street', (3840, 2160))],
    'walk': [('CAM_DB_WALK', 'walk', (1920, 1080))],
    'platform': [('CAM_DB_PLATFORM', 'platform', (1920, 1080))],
    'track': [('CAM_DB_TRACK', 'track', (1920, 1080))],
}
EVENING_WIDE = ()

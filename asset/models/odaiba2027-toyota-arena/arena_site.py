"""TOYOTA ARENA TOKYO (トヨタアリーナ東京), 2027: site constants shared by build, check, render and overlap.

World = odaiba-masterplan metres (Fuji TV control point = 0, +X east, +Y north). The site grid (u, v) is the OSM
parcel's own axis: u along its north-west edge (33.7 deg anticlockwise from +X), v toward the north-west, origin at
the parcel's west corner. See DIMENSIONS.md for sources and estimates.
"""
import math

TAG = 'AR27'
PREFIX = 'ar27'
NAME_PREFIX = 'Z27_B_arena'          # zone B (mid): the arena lies east of zone A's X 700 edge
MAT_PREFIX = 'ar27_'
ZONE = 'B'
GLB = 'odaiba2027_mid_arena.glb'
BLEND = 'odaiba2027_toyota_arena.blend'
EVIDENCE = 'odaiba2027-sites/arena'

GRID_DEG = 33.7
GRID_ORIGIN = (649.08, -10.21)       # OSM way 328162164 (sports_centre parcel), west corner
_C, _S = math.cos(math.radians(GRID_DEG)), math.sin(math.radians(GRID_DEG))


def W(u, v):
    return (GRID_ORIGIN[0] + u * _C - v * _S, GRID_ORIGIN[1] + u * _S + v * _C)


# parcel (OSM 328162164) in grid metres: u 0..177, v -146..0 (east corner cut)
PARCEL_UV = [(0.0, 0.0), (176.7, 0.0), (172.0, -10.0), (167.0, -146.2), (-0.3, -146.5)]
G0 = 0.80                           # arena plaza level (masterplan ground at the X 675 edge reads 0.4 .. 1.0)
DECK = G0 + 8.0                     # podium deck / concourse level (estimated from the MAIN GATE photo)
BOWL_C = (92.0, -58.0)              # main bowl ellipse centre (grid)
BOWL_A, BOWL_B = 62.0, 50.0         # semi-axes along u, v (drum face)
DRUM_TOP = DECK + 19.0              # eave soffit springing
GATE_T = math.radians(-135.0)       # ellipse parameter of the MAIN GATE axis (faces the south corner plaza)
GATE_HALF = math.radians(15.0)


def ell(t, d=0.0):
    """Grid point on the bowl ellipse offset by d metres (approximate offset: both semi-axes grow by d)."""
    return (BOWL_C[0] + (BOWL_A + d) * math.cos(t), BOWL_C[1] + (BOWL_B + d) * math.sin(t))


GATE_UV = ell(GATE_T, 5.0)          # main gate threshold centre (glass line)
ANCHOR = (*W(*GATE_UV), G0)
ANCHOR_DESC = 'MAIN GATE threshold centre at the ground-floor glass line, plaza level'

# masterplan cut: the parcel and its south-east street strip (masterplan ground ends at X ~700, so only the parcel's
# west corner overlaps anything)
SITE_UV = [(-12.0, 12.0), (190.0, 12.0), (190.0, -175.0), (-12.0, -175.0)]
CUT_POLY = [W(u, v) for u, v in SITE_UV]
FOOTPRINT = CUT_POLY
CUTS = [{'name': 'arena_site', 'poly': CUT_POLY, 'z': None, 'objects': None,
         'islands': ['CTX_north_east_unknown', 'CTX_north_office_commercial']}]

_xs = [p[0] for p in CUT_POLY]
_ys = [p[1] for p in CUT_POLY]
EXPECT_BBOX = (min(_xs), max(_xs), min(_ys), max(_ys), -1.0, DRUM_TOP + 6.6, 3.0)


def _p(u, v, z, zf=None):
    x, y = W(u, v)
    return (x, y, z, zf if zf is not None else z + 3.0)


PROBES = {
    'plaza south corner (slabs)': _p(18.0, -132.0, G0),
    'plaza at the gate (8 m out)': (*W(*ell(GATE_T, 13.0)), G0, G0 + 3.0),
    'podium deck west': (*W(*ell(math.radians(160), 4.5)), DECK, DECK + 3.0),
    'grand stair top landing': (*W(*ell(math.radians(-112), 7.0)), DECK, DECK + 3.0),
    'street asphalt': _p(60.0, -163.0, G0 - .15),
    'roof crown': (*W(*BOWL_C), DRUM_TOP + 6.5, DRUM_TOP + 20.0),
}
NORTH_CHECK = {'parcel north corner lies north of the south corner': (W(-0.3, -146.5), W(176.7, 0.0))}
BUDGET = dict(tris=70_000, mb=4.0, meshes=14, materials=12, textures=8, tex_px=2048)
LOT_OBJECTS = []
SHOTS = {
    'hero': [('CAM_HERO', 'hero', (3840, 2160))],
    'flyin': [(f'CAM_FLYIN_{k}', f'flyin_{k}', (1920, 1080)) for k in (1, 2, 3)],
    'aerial': [('CAM_AR_AERIAL', 'aerial', (1920, 1080))],
    'plaza': [('CAM_AR_PLAZA', 'plaza', (3840, 2160))],
    'walk': [('CAM_AR_WALK', 'walk', (1920, 1080))],
    'eye': [('CAM_AR_EYE', 'eye', (1920, 1080))],
}
EVENING_WIDE = ()

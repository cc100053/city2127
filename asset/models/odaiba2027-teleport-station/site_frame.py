"""Site frame and plan data for the 2027 Tokyo Teleport station and forecourt.

Coordinates are the station grid (u, v) in metres, see tp_geom.P. Source tags used in comments and DIMENSIONS.md:
  [OSM]   OpenStreetMap ways/nodes (api.openstreetmap.org, downloaded 2026-12-04), projected with the masterplan's
          own Web Mercator frame (generator ORIGIN_LON 139.774251, ORIGIN_LAT 35.6267596) and turned into the grid.
  [TWR]   Tokyo Waterfront Area Rapid Transit station page and premises map (fig_floor_teleport2026.jpg).
  [PHOTO] Wikimedia Commons photos 2019-01-01 and 2022-01-01 (exit A, exit B, concourse, escalators), scaled from
          a 1.7 m person, escalator steps and pavers.
  [EST]   Estimate where no source gives the value; listed in DIMENSIONS.md as 暫估.
"""

# Anchor: centre of the exit A forecourt paving, 3 m in front of the hood ([OSM] entrance node A
# 2031661344 at masterplan (470.6, 57.4) pushed out along the hood axis). Z = 0 is the forecourt paving, which
# sits at masterplan Z +0.25 ([EST] the masterplan terrain there reads +0.17 to +0.29).
# v2 (2027 scene spec): the builder works in this local frame, then bakes ORIGIN_WORLD into every vertex, so the
# GLB sits at its world position (Fuji TV control point = 0, Blender +X east, +Y north) with identity node
# transforms. The 33.5° grid turn is already in the vertices (tp_geom.P). Load the GLB at identity: no offset, no turn.
# Check 2026-12-05: the masterplan's CTX_north_east_unknown blocks (same OSM footprints) land on BUILDINGS and on
# both hoods to within 0.2 m in this frame, so translation and turn agree with odaiba-masterplan.
ORIGIN_WORLD = (472.3, 54.9, 0.25)

# Site rectangle in the grid (u0, u1, v0, v1). Everything modelled lies inside, except the bridge deck which
# runs on north over Route 357 to V_BRIDGE_END, and the OSM footprints of BUILDINGS that cross the edge.
SITE = (-125.0, 42.0, -100.0, 66.0)
APRON = 2.0           # outer band that meets the masterplan heights
# v2: the masterplan's Route 357 (ROAD_MAJOR / SIDEWALK_NETWORK bands) spans v 78..170 on the bridge axis, so the r1
# cut at v 112 hung over the carriageway. The deck now crosses it and lands by a stair on the north kerb. [EST]
V_BRIDGE_END = 172.0
NORTH_STAIR_FOOT_Z = -0.40   # landing plinth 7-12 cm proud of the masterplan ground (-0.52..-0.47 local at v 195-200)
BRIDGE_PIERS_NORTH = (100.0, 126.0, 150.0, 170.0)   # on the Route 357 medians and kerbs (masterplan sidewalk bands)
# Masterplan ground replaced by this asset (grid rectangles u0, u1, v0, v1): the site. The deck crosses Route 357 in
# the air and its piers and north stair stand on the masterplan ground, which stays.
CUT_RECTS = [(SITE[0], SITE[1], SITE[2], SITE[3])]

ROAD_Z = -0.15        # asphalt below paving; kerb face 150 mm [EST, typical Tokyo kerb]

# Bus loop asphalt: the hole of the [OSM] pedestrian area 332617478, with the west access road to the site edge.
BUS_LOOP = [
    (2.4, -53.1), (-16.2, 8.9), (-18.0, 12.3), (-21.4, 15.2), (-25.1, 17.0), (-28.9, 17.4), (-96.0, 17.7),
    (-98.1, 17.2), (-100.2, 16.1), (-101.4, 14.4), (-102.4, 12.1), (-102.6, -44.5), (-103.4, -49.5), (-106.0, -53.5),
    (-110.5, -56.0), (-126.0, -56.3), (-126.0, -68.8), (-105.4, -68.8), (-74.1, -64.8), (-61.4, -63.1),
    (-57.7, -67.0), (-10.1, -66.3), (-6.9, -65.8), (-3.1, -63.8), (-0.2, -60.5), (1.4, -57.3),
]

# Raised bus islands inside the loop: [OSM] barrier=kerb ways 881246160-165 (simplified outlines).
ISLANDS = {
    'I1': [(-18.8, -46.8), (-14.8, -45.7), (-13.1, -43.3), (-13.2, -41.1), (-17.9, -24.8), (-18.6, -24.8)],
    'I2': [(-37.8, -46.0), (-37.2, -47.4), (-36.1, -47.8), (-34.5, -47.5), (-33.3, -45.9), (-33.2, 1.9), (-34.4, 3.0), (-36.5, 3.3), (-37.8, 1.8)],
    'I3': [(-50.4, 1.8), (-50.0, -47.0), (-49.2, -48.3), (-48.1, -48.4), (-46.6, -47.3), (-45.8, -46.1), (-45.7, 1.1), (-46.1, 2.3), (-47.3, 3.4), (-49.5, 3.3)],
    'I4': [(-57.9, -45.1), (-57.9, 2.1), (-59.3, 3.8), (-61.7, 4.1), (-62.3, 2.1), (-62.4, -45.0), (-62.0, -46.9), (-60.3, -48.0), (-58.9, -47.3)],
    'I5': [(-71.0, -48.3), (-69.4, -44.8), (-70.1, -2.8), (-71.3, -2.8)],
    'I6': [(-89.5, 0.8), (-89.6, -37.5), (-87.8, -39.2), (-86.0, -38.9), (-84.6, -37.8), (-83.9, -36.3), (-84.1, -34.6), (-87.7, -32.0), (-88.6, -29.7), (-88.8, 0.7)],
    'I7': [(-89.3, -43.5), (-89.3, -51.5), (-87.9, -53.2), (-84.6, -52.9), (-81.4, -48.3), (-80.1, -45.9), (-79.6, -40.0), (-82.1, -42.1), (-85.0, -43.5)],
    'I7b': [(-79.6, -36.7), (-78.9, -38.0), (-78.9, 0.7), (-79.5, 0.6)],
}

# Exit hoods: footprint [OSM] building 149124419 (A) and 149124451 (B); direction from the [OSM] indoor
# escalator ways 1574714377 (A) and 1574714373 (B). front = (u, v) of the front centre, axis into the hood.
EXIT_A = dict(letter='A', front=(0.4, 3.0), axis=(0.0, 1.0), width=11.8, length=16.6, escalators=4, stair_left=True,
              stair_w=3.0)
EXIT_B = dict(letter='B', front=(-93.5, 38.2), axis=(1.0, 0.0), width=12.6, length=16.9, escalators=3, stair_left=True,
              stair_w=3.4)

# Teleport Bridge and its station landing ([OSM] 167055442 bridge, 332617475 / 1039922662-3 steps and escalators,
# 207807408 long stair, 332617476-7 / 1040052553 decks).
BRIDGE_U = 23.4
DECK_Z = 6.6          # [EST] two storeys; the bridge clears Route 357 which runs in a cutting
DECK_W = 5.0          # [EST] from photos (4 m walking width + parapets)
ESC_HALL = dict(u0=10.5, u1=18.4, v0=0.8, v_top=15.4)
CROSS_DECK = (10.5, 25.9, 15.2, 22.8)            # u0, u1, v0, v1
ELEV_BRANCH = [(12.6, 23.6), (6.6, 33.0), (2.7, 39.2), (-2.5, 39.1), (-2.6, 41.6)]
LONG_STAIR = dict(v_top=-35.2, v_bot=-71.9)
PYLON = dict(legs=((19.0, 26.0), (27.8, 26.0)), join_z=16.0, top=(23.4, 35.0, 55.0))   # [EST] from photos

# Elevators: [OSM] 332617474 (A-side drum, B1/1F/2F) and building 1574714379 (B-side, 1F/B1).
ELEV_A = dict(c=(-2.9, 45.1), r=3.3)
ELEV_B = dict(c=(-43.0, 30.0), r=1.75)

# Context buildings [OSM]; heights [EST]; use not confirmed. v2: full OSM footprints, identical to the masterplan's
# CTX_north_east_unknown blocks, which the integration removes (masterplan_overlap.json); facility_nw_3 is new.
BUILDINGS = {
    'station_facility_north': ([(-76.9, 53.6), (13.7, 53.9), (13.7, 63.9), (-76.9, 63.6)], 5.5),
    'facility_l_north': ([(-66.7, 44.2), (-66.4, 34.0), (-61.0, 34.1), (-61.2, 37.3), (-51.9, 37.4), (-51.9, 36.0), (-46.5, 36.2), (-46.3, 44.1)], 4.5),
    'facility_nw_1': ([(-93.3, 53.6), (-83.6, 53.7), (-83.6, 61.3), (-93.3, 61.3)], 4.0),
    'facility_nw_2': ([(-111.2, 45.5), (-99.2, 45.4), (-99.5, 71.3), (-111.8, 71.2)], 4.0),
    'facility_nw_3': ([(-127.3, 45.8), (-113.6, 45.9), (-113.8, 70.2), (-127.5, 70.1)], 4.0),
    'promenade_kiosk': ([(-52.2, -86.0), (-42.2, -86.2), (-42.4, -97.2), (-52.0, -97.0)], 4.2),
}

# Planting beds (soil + hedge rims), [OSM] landuse forest 1120945141/131 and hedges, the rest [EST] from photos.
BEDS = {
    'sw_strip': [(-126.0, -76.0), (-70.7, -76.0), (-70.7, -72.6), (-126.0, -72.6)],
    'sw_wood': [(-126.0, -101.0), (-69.6, -101.0), (-69.6, -81.0), (-126.0, -81.0)],
    'sw_wood2': [(-65.0, -101.0), (-58.2, -101.0), (-58.2, -81.0), (-65.0, -81.0)],
    'east_strip': [(27.2, -70.5), (43.0, -70.5), (43.0, -6.0), (27.2, -6.0)],
    'north_mid': [(-76.0, 39.2), (-67.4, 39.2), (-67.4, 52.6), (-76.0, 52.6)],
    'north_mid2': [(-45.6, 34.0), (-11.0, 34.0), (-11.0, 52.6), (-45.6, 52.6)],
    'north_e': [(11.0, 41.0), (18.0, 41.0), (18.0, 52.6), (11.0, 52.6)],
    'b_south': [(-113.0, 22.5), (-104.0, 22.5), (-104.0, 30.5), (-113.0, 30.5)],
}

# Covered walkways [OSM] roof 332617473 (B, west) and footway 1040052551 (A-B link, [EST] cover).
CANOPY_B = [(-93.6, 39.2), (-105.0, 39.1), (-117.0, 42.5), (-126.5, 42.5)]
CANOPY_A = [(-62.0, 24.9), (-13.1, 24.9), (-7.9, -0.4)]
BUS_SHELTERS = [('I2', -35.5), ('I3', -48.0), ('I4', -60.1)]

# Bus stop poles [OSM] public_transport platforms 1-6, X (alighting), a (building shuttle).
BUS_STOPS = {'1': (-53.0, 19.0), '2': (-28.0, 19.0), '3': (-9.2, -12.3), '4': (-3.6, -30.2), '5': (2.0, -49.0),
             '6': (-32.7, -67.6), 'X': (-104.2, -35.9), 'a': (-75.0, 19.2)}

# ---------------------------------------------------------------- 2027 scene spec (rex, 2026-12-04; pivot/2027-2127)
# Blender world (X, Y) centre and diameter of the 13 lots; the station is in zone A (X -650..700, Y -600..550).
LOTS = {'Q01': (-445, 110, 150), 'Q02A': (-375, 170, 66), 'Q02B': (-175, 480, 128), 'Q02C': (310, 390, 170),
        'Q03': (-104, -77, 50), 'Q04': (-410, -175, 86), 'Q05': (-210, 135, 48), 'Q06A': (-408, -272, 104),
        'Q06B': (-230, 245, 94), 'Q06C': (-355, 270, 160), 'Q07': (295, 109, 62), 'Q08': (560, 330, 188),
        'Q09': (43, 300, 60)}
SEA_LOTS = {'Q02A', 'Q02B', 'Q06B', 'Q06C'}
LOT_BUFFER = 20.0
HERO_CAM = dict(loc=(-660.0, 600.0, 230.0), target=(3.0, 1.0, 55.0), sensor=24.0, lens=31.26, res=(3840, 2160))
HAL223 = (-51.0, -59.8, 143.0)
NAME_PREFIX = 'Z27_A_teleport'   # Z27_<zone>_<name>; trees TREE27_<kind>, lamps LAMP27_<kind> (Empties)

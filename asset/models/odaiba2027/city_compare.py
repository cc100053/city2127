"""Before / after comparison from the exported GLBs (also the re-import check at the same angles).

Blender -b --factory-startup -P asset/models/odaiba2027/city_compare.py -- --glb=<folder with the three GLBs> --tag=before|after [--fast]

An empty scene, the three city GLBs imported, the kit's preview sky / sun and a sea plane at -0.8, one fixed light
(day: sun 42 deg high from azimuth 200, window emission 0.12). Three cameras, identical for every run:
  hero     the exhibition hero camera (-660, 600, 230) -> (3, 1, 55), vFOV 42, 3840 x 2160;
  sea      a low bay-side oblique over DECKS / AQUA CiTY and the shore, 2560 x 1440;
  entrance eye height (1.6 m) on the seaside sidewalk in front of DECKS bay entrance A, the whole walk to the door.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'odaiba2027-kit'))
import city_lib as C  # noqa: E402
import z27_kit as K  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
GLB = next(a.split('=', 1)[1] for a in argv if a.startswith('--glb='))
TAG = next(a.split('=', 1)[1] for a in argv if a.startswith('--tag='))
FAST = '--fast' in argv
OUT = os.path.join(os.path.expanduser('~'), 'city2127-evidence', 'odaiba2027-city-r2', 'compare')
os.makedirs(OUT, exist_ok=True)

# DECKS frame (33.5 deg, centre 149.96 / 255.17): eye on the sidewalk 16 m out, 9 m to the side of entrance A (u -38)
A = math.radians(33.5)
U = Vector((math.cos(A), math.sin(A), 0))
V = Vector((-math.sin(A), math.cos(A), 0))
DC = Vector((149.96, 255.17, 0))


def dp(u, v, z):
    p = DC + U * u + V * v
    return (p.x, p.y, z)


SHOTS = {
    'hero': (None, None, None, (3840, 2160)),
    'sea': ((-170.0, 560.0, 75.0), (90.0, 200.0, 0.0), 28.0, (2560, 1440)),
    'entrance': (dp(-47.0, 61.5, 1.75), dp(-37.0, 46.5, 2.3), 22.0, (2560, 1440)),
}
# --set=fuji (round 3): Fuji TV's outdoor escalator, 7F terrace and tower roofs
#   fuji_sea   bay-side oblique on the escalator and the terrace (low, from the north-west over the plaza)
#   fuji_top   eye height (1.6 m) on the terrace's bay walk beside the escalator head, looking at comb, walk and door
#   fuji_roofs high, nearly plan view over the 7F terrace and both tower roofs
if '--set=fuji' in argv:
    OUT = os.path.join(os.path.expanduser('~'), 'city2127-evidence', 'odaiba2027-fuji-r3', 'compare')
    os.makedirs(OUT, exist_ok=True)
    SHOTS = {
        'fuji_sea': ((10.0, 175.0, 62.0), (100.0, -6.0, 16.0), 32.0, (2560, 1440)),
        'fuji_top': ((74.6, 1.3, 28.35 + 1.6), (88.0, -1.6, 26.4), 22.0, (2560, 1440)),
        'fuji_roofs': ((45.0, 125.0, 410.0), (45.0, -80.0, 80.0), 30.0, (2560, 1440)),
    }

# --set=r4 (round 4, roofs and windows): the hero at 4K, the sea-side roof oblique over DECKS / AQUA CiTY, the street at
# eye height, a mall ground-floor close-up (DECKS bay shop fronts) and two hotel facade close-ups (Hilton, Grand Nikko)
if '--set=r4' in argv:
    OUT = os.path.join(os.path.expanduser('~'), 'city2127-evidence', 'odaiba2027-roofs-r4', 'compare')
    os.makedirs(OUT, exist_ok=True)
    SHOTS = {
        'hero': (None, None, None, (3840, 2160)),
        'r4_sea_roofs': ((10.0, 540.0, 265.0), (35.0, 185.0, 10.0), 26.0, (2560, 1440)),
        'r4_roof_detail': ((30.0, 330.0, 105.0), (40.0, 215.0, 30.0), 30.0, (2560, 1440)),
        'r4_street': (dp(-47.0, 61.5, 1.75), dp(-37.0, 46.5, 2.3), 22.0, (2560, 1440)),
        'r4_mall_ground': (dp(-18.0, 66.0, 2.2), dp(-32.0, 42.0, 5.5), 26.0, (2560, 1440)),
        'r4_hilton': ((-235.0, 70.0, 32.0), (-305.0, -60.0, 32.0), 34.0, (2560, 1440)),
        'r4_nikko': ((-130.0, -70.0, 28.0), (-215.0, -150.0, 50.0), 26.0, (2560, 1440)),
    }
# --set=r5 (round 5, Fuji garden / walking links / DECKS deck): hero at 1920 (the acceptance size) and 4K, day or --night
# (one light for R4 and R5: city_lib.night_light); the route plan (orthographic, 0.35 m/px), eye height on the DECKS 3F
# wood deck looking at the mall entrance, an oblique over the Fuji garden, the seaside bridge and the AQUA <-> DECKS bridge
if '--set=r5' in argv:
    OUT = os.path.join(os.path.expanduser('~'), 'city2127-evidence', 'odaiba2027-r5', 'compare')
    os.makedirs(OUT, exist_ok=True)
    SHOTS = {
        'hero': (None, None, None, (1920, 1080)),
        'hero4k': (None, None, None, (3840, 2160)),
        'r5_route_top': ((-30.0, 170.0, 900.0), (-30.0, 170.0, 0.0), ('ortho', 900.0), (2560, 1440)),
        'r5_decks_top': ((150.0, 262.0, 600.0), (150.0, 262.0, 0.0), ('ortho', 250.0), (2560, 1440)),
        'r5_decks_eye': (dp(31.4, 30.0, 10.22 + 1.6), dp(30.2, -7.0, 12.2), 26.0, (2560, 1440)),
        'r5_garden': ((22.0, 60.0, 230.0), (22.0, -88.0, 28.0), 30.0, (2560, 1440)),
        'r5_seaside': ((60.0, 390.0, 38.0), (130.0, 300.0, 8.0), 28.0, (2560, 1440)),
        'r5_bridge_ab': ((-20.0, 280.0, 30.0), (30.0, 220.0, 9.0), 28.0, (2560, 1440)),
        'r5_station_aqua': ((-300.0, 60.0, 60.0), (-200.0, -10.0, 6.0), 26.0, (2560, 1440)),
    }
# --set=r6 (round 6, Fuji TV look): the exhibition hero (1920 and 4K) and four Fuji cameras, identical for R5 and R6:
#   r6_ref_aerial   the Kikukawa aerial's direction (high, from the south-east over the roofs, sphere right of centre)
#   r6_ref_below    the JPX p.19 direction (from the bay-side plaza, looking up at the sphere past the west tower)
#   r6_sphere       sphere close-up from the north-north-west, level with it, outside the frame
#   r6_ribbon       the observation ribbon and square windows, 45 m off the ball
if '--set=r6' in argv:
    OUT = os.path.join(os.path.expanduser('~'), 'city2127-evidence', 'odaiba2027-r6', 'compare')
    os.makedirs(OUT, exist_ok=True)
    SC = (13.95, -69.25, 135.0)
    SHOTS = {
        'hero': (None, None, None, (1920, 1080)),
        'hero4k': (None, None, None, (3840, 2160)),
        'r6_ref_aerial': ((110.0, -175.0, 300.0), (-18.0, -92.0, 108.0), 50.0, (1600, 1525)),
        'r6_ref_below': ((85.0, 150.0, 22.0), (5.0, -66.0, 138.0), 45.0, (1500, 1016)),
        'r6_sphere': ((-33.0, 62.0, 158.0), SC, 35.0, (2560, 1440)),
        'r6_ribbon': ((-12.0, 20.0, 162.0), (-1.9, -41.8, 150.0), 45.0, (2560, 1440)),
    }
# --set=r7 (round 7, per-building photo match): the 4K hero and every solved reference camera of ref_cams.json (refcam.py),
# photo size; the cameras are the photos' own (position, yaw, focal length, principal-point shift), not hand framed
REFCAMS = {}
if '--set=r7' in argv:
    import refcam as RC  # noqa: E402
    OUT = os.path.join(os.path.expanduser('~'), 'city2127-evidence', 'odaiba2027-r7', 'compare')
    os.makedirs(OUT, exist_ok=True)
    REFCAMS = {k: dict(v, name=k) for k, v in RC.load().items() if v.get('residual_px') or v.get('eye_match')}
    SHOTS = {'hero4k': (None, None, None, (3840, 2160))}
    SHOTS.update({k: ('ref', None, None, (v['w'], v['h'])) for k, v in REFCAMS.items()})
NIGHT = '--night' in argv
ONLY = next((a.split('=', 1)[1].split(',') for a in argv if a.startswith('--only=')), None)
if ONLY:
    SHOTS = {k: v for k, v in SHOTS.items() if k in ONLY}

scn = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
for key in ('fuji', 'core', 'mid'):
    bpy.ops.import_scene.gltf(filepath=os.path.join(GLB, os.path.basename(C.OUT_GLB[key])))
coll = bpy.data.collections.new('PREVIEW')
scn.collection.children.link(coll)
K.world(scn, 'CMP')
K.preview_rig(coll, 'CMP')
bm = bmesh.new()
bm.faces.new([bm.verts.new(p) for p in ((-4000, -4000, -.8), (4000, -4000, -.8), (4000, 4000, -.8), (-4000, 4000, -.8))])
me = bpy.data.meshes.new('sea')
bm.to_mesh(me)
m = bpy.data.materials.new('sea')
m.use_nodes = True
pb = m.node_tree.nodes['Principled BSDF']
pb.inputs['Base Color'].default_value = (.05, .12, .18, 1)
pb.inputs['Roughness'].default_value = .12
me.materials.append(m)
coll.objects.link(bpy.data.objects.new('sea', me))

# one light for every run (the day setup of city_render.py)
ramp = scn.world.node_tree.nodes['SKY_RAMP'].color_ramp
ramp.elements[0].color = (.62, .70, .80, 1)
ramp.elements[1].color = (.12, .28, .62, 1)
ramp.elements[1].position = .35
scn.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
sun = bpy.data.objects['Z27_SUN']
sun.data.energy = 4.2
sun.data.color = (1, .97, .92)
sun.rotation_euler = (math.radians(42), 0, math.radians(200))
if NIGHT:
    C.night_light(scn, ramp, scn.world.node_tree.nodes['Background'], sun)
for mt in bpy.data.materials:
    if mt.name.split('.')[0].endswith('_WIN') and mt.use_nodes and mt.node_tree.nodes.get('Principled BSDF'):
        bsdf = mt.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Emission Strength'].default_value *= 5.0 if NIGHT else .12
r = scn.render
r.engine = 'BLENDER_EEVEE'
for attr, val in (('taa_render_samples', 16 if FAST else 48), ('use_shadows', True), ('use_raytracing', True)):
    if hasattr(scn.eevee, attr):
        setattr(scn.eevee, attr, val)
scn.view_settings.view_transform = 'AgX'
looks = [i.identifier for i in scn.view_settings.bl_rna.properties['look'].enum_items]
scn.view_settings.look = 'AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in looks else 'None'

for name, (loc, tgt, lens, res) in SHOTS.items():
    if loc == 'ref':
        cam = RC.camera(REFCAMS[name], coll)
    elif loc is None:
        cam = bpy.data.objects['CAM_HERO']
    else:
        d = bpy.data.cameras.new('CAM_' + name)
        if isinstance(lens, tuple):
            d.type, d.ortho_scale = 'ORTHO', lens[1]
        else:
            d.lens = lens
        d.sensor_width = 36.0
        d.clip_start, d.clip_end = .3, 8000.0
        cam = bpy.data.objects.new('CAM_' + name, d)
        coll.objects.link(cam)
        cam.location = loc
        cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scn.camera = cam
    r.resolution_x, r.resolution_y = (res[0] // 2, res[1] // 2) if FAST else res
    r.resolution_percentage = 100
    r.filepath = os.path.join(OUT, f'{name}{"_night" if NIGHT else ""}_{TAG}.png')
    bpy.ops.render.render(write_still=True)
    print('COMPARE', r.filepath, flush=True)

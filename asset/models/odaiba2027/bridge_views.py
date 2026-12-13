"""Bridge material pass (2026-12-12): fixed day cameras on every bridge / deck / viaduct of the 2027 scene, rendered
with city_render's day light and EEVEE settings, so before / after pairs share one camera and one light.

Blender -b <odaiba2027.blend | before copy> --factory-startup -P asset/models/odaiba2027/bridge_views.py -- <out_dir>
    [--only=name,name] [--fast] [--res=1600x900]
"""
import math
import os
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0]
ONLY = next((a.split('=', 1)[1].split(',') for a in argv if a.startswith('--only=')), None)
FAST = '--fast' in argv
TREES = '--no-trees' not in argv
EXPOSURE = next((float(a.split('=', 1)[1]) for a in argv if a.startswith('--exposure=')), -1.8)
SKY = 2.4         # at -1.8 EV a strength-1 sky rendered slate grey (r1b); 2.4 is a clear-day blue, ~20 % fill in shade
RES = next((tuple(int(v) for v in a.split('=', 1)[1].split('x')) for a in argv if a.startswith('--res=')), (1600, 900))
os.makedirs(OUT, exist_ok=True)
scn = bpy.context.scene

# name: (eye, target, lens). Round 1 = photo-direction views, round 2 = close-ups, round 3 = city views.
VIEWS = {
    # Yurikamome viaduct
    'yk_daiba_curve': ((-150.0, -200.0, 45.0), (-270.0, -100.0, 15.0), 28.0),
    'yk_aqua_street': ((-20.0, 0.0, 32.0), (-60.0, 40.0, 14.0), 26.0),
    'yk_teleport_run': ((330.0, 245.0, 36.0), (385.0, 330.0, 14.0), 26.0),
    'yk_south_loop': ((280.0, -1000.0, 60.0), (300.0, -1090.0, 14.0), 26.0),
    'b1_top': ((20.0, 290.0, 35.0), (38.0, 228.0, 9.0), 28.0),
    'yk_close_pier': ((118.0, 122.0, 4.0), (100.0, 143.0, 12.0), 22.0),
    # Daiba station decks A1-A4 and West Promenade W1, marine park bridge P1
    'deck_a_station': ((-190.0, -60.0, 12.0), (-232.0, -30.0, 7.0), 26.0),
    'deck_a4_aqua': ((-185.0, 45.0, 10.0), (-160.0, 25.0, 9.0), 26.0),
    'deck_w1_over': ((-40.0, -160.0, 45.0), (-150.0, -40.0, 8.0), 30.0),
    'deck_w1_walk': ((-150.0, -70.0, 11.0), (-200.0, 0.0, 9.0), 22.0),
    'deck_p1_marine': ((-180.0, 60.0, 15.0), (-215.0, 30.0, 8.0), 24.0),
    'deck_under': ((-180.0, -30.0, 1.6), (-200.0, -10.0, 6.0), 20.0),
    # AQUA <-> DECKS (B1), DECKS seaside bridge + stair (C1-C3)
    'b1_street': ((0.0, 180.0, 15.0), (40.0, 228.0, 9.0), 26.0),
    'b1_side': ((-10.0, 260.0, 12.0), (40.0, 225.0, 9.0), 28.0),
    'c1_seaside': ((160.0, 350.0, 12.0), (137.0, 320.0, 9.0), 26.0),
    # Teleport Bridge (site)
    'tp_bridge': ((470.0, 260.0, 18.0), (420.0, 150.0, 6.0), 28.0),
    'tp_bridge_low': ((380.0, 170.0, 1.7), (430.0, 150.0, 6.0), 24.0),
    # Marine park ring deck / promenade bridge
    'mp_ring': ((-300.0, 40.0, 25.0), (-240.0, 85.0, 7.0), 30.0),
    # round 1 photo directions (BRIDGES.md lists the photo per view; aqua_station is ref_cams.json's solved camera)
    'p_yk_fcg': ((-205.0, 45.0, 9.0), (-20.0, -60.0, 50.0), 22.0),
    'p_db4_station': ((-150.0, -130.0, 40.0), (-300.0, -60.0, 10.0), 30.0),
    'p_aq2_deck': ('ref', 'aqua_station'),
    'p_dk1_b1': ((40.0, 205.0, 1.7), (45.0, 235.0, 9.0), 22.0),
    # city overviews
    'city_west': ((-520.0, -330.0, 140.0), (-120.0, 0.0, 10.0), 32.0),
    'city_north': ((-100.0, 520.0, 160.0), (0.0, 100.0, 10.0), 30.0),
    'city_east': ((620.0, 300.0, 120.0), (300.0, 50.0, 10.0), 30.0),
    # ground pass (2026-12-13): plans (orthographic, negative lens = width in m), close-ups, a high oblique
    'plan_north': ((-60.0, 110.0, 1500.0), (-60.0, 110.1, 0.0), -900.0),
    'plan_south': ((120.0, -720.0, 1500.0), (120.0, -719.9, 0.0), -1000.0),
    'plan_fuji': ((-60.0, -60.0, 1500.0), (-60.0, -59.9, 0.0), -380.0),
    # environment pass 2: the GSI z18 tile block 232846-232860 x 103270-103280 (15 x 11 tiles, 1863.9 m wide);
    # render at 3840x2816 to lie pixel for pixel on the orthophoto mosaic
    'plan_gsi': ((123.85, -17.25, 1500.0), (123.85, -17.15, 0.0), -1863.9),
    'gd_fuji_front': ((-150.0, -110.0, 10.5), (-40.0, -60.0, 14.0), 24.0),
    'gd_fuji_street': ((-40.0, 30.0, 1.7), (-140.0, -20.0, 3.0), 24.0),
    'gd_nikko': ((-110.0, -210.0, 18.0), (-240.0, -170.0, 12.0), 26.0),
    'gd_hilton': ((-200.0, 70.0, 14.0), (-310.0, -30.0, 10.0), 26.0),
    'gd_arterial': ((-90.0, -250.0, 5.0), (-180.0, -180.0, 1.0), 24.0),
    'gd_crossing': ((-60.0, -150.0, 3.0), (-80.0, -125.0, 0.0), 24.0),
    'gd_major': ((-55.0, -215.0, 9.0), (-150.0, -270.0, 0.0), 24.0),
    'gd_aerial':((-1100.0, -1000.0, 750.0), (0.0, -100.0, 0.0), 30.0),
    'gd_aerial_s': ((900.0, -1500.0, 600.0), (150.0, -500.0, 0.0), 30.0),
    # environment pass 2 (2026-12-14): the brief's deliverable views 01-10, plus junction / lot diagnosis obliques
    'ev01_plan': ((60.0, -120.0, 2600.0), (60.0, -119.9, 0.0), -1500.0),
    'ev02_fuji_front': ((-330.0, 170.0, 150.0), (-40.0, -70.0, 25.0), 26.0),
    'ev03_fuji_back': ((190.0, -330.0, 150.0), (-30.0, -50.0, 25.0), 26.0),
    'ev04_daiba_stn': ((-90.0, -170.0, 75.0), (-235.0, -30.0, 5.0), 26.0),
    'ev05_nikko_road': ((-120.0, -265.0, 14.0), (-235.0, -165.0, 4.0), 24.0),
    'ev06_hilton': ((-160.0, -230.0, 85.0), (-320.0, -60.0, 5.0), 26.0),
    'ev07_crossing': ((-20.0, -200.0, 9.0), (-75.0, -135.0, 0.0), 22.0),
    'ev08_parking': ((-60.0, -420.0, 35.0), (0.0, -540.0, 0.0), 24.0),
    'ev09_walk': ((-40.0, 30.0, 1.7), (-140.0, -20.0, 2.5), 22.0),
    'ev10_coast': ((-560.0, -330.0, 45.0), (-430.0, 0.0, 0.0), 26.0),
    'ev11_aerial': ((-900.0, -1150.0, 650.0), (60.0, -80.0, 0.0), 30.0),
    'ex_east': ((520.0, -260.0, 140.0), (330.0, -60.0, 0.0), 30.0),
    'ex_south': ((260.0, -720.0, 160.0), (90.0, -430.0, 0.0), 30.0),
    'ex_west': ((-640.0, -560.0, 160.0), (-400.0, -260.0, 0.0), 30.0),
    'ex_major': ((-20.0, -380.0, 90.0), (-160.0, -220.0, 0.0), 28.0),
    # road pass 3 (2026-12-12): A plan, B Fuji front, C Nikko front, D Hilton, E main junction, F ramps, G 1.7 m
    'rd_a_plan': ((60.0, -120.0, 2600.0), (60.0, -119.9, 0.0), -1500.0),
    'rd_a_core': ((-120.0, -120.0, 1500.0), (-120.0, -119.9, 0.0), -600.0),
    'rd_b_fuji': ((-20.0, -230.0, 60.0), (-80.0, -110.0, 0.0), 26.0),
    'rd_c_nikko': ((-120.0, -265.0, 14.0), (-235.0, -165.0, 2.0), 24.0),
    'rd_d_hilton': ((-160.0, -230.0, 85.0), (-320.0, -60.0, 5.0), 26.0),
    'rd_e_junction': ((-30.0, -230.0, 40.0), (-75.0, -150.0, 0.0), 26.0),
    'rd_f_ramps': ((800.0, -640.0, 170.0), (570.0, -320.0, 0.0), 28.0),   # the east loop / ramp to the Ariake side
    'rd_g_walk': ((-100.0, -240.0, 1.7), (-200.0, -170.0, 1.2), 22.0),
    # detail pass 4 (2026-12-13): close range 5-30 m. dt01 = the owner's screenshot (viewer, 2026-12-13 01:14)
    'dt01_user': ((-182.0, -58.0, 21.0), (-110.0, -4.0, 6.0), 20.0),
    'dt02_track_top': ((-160.0, -30.0, 17.4), (-95.0, 12.0, 14.0), 22.0),
    'dt03_pier_under': ((-146.0, -40.0, 1.7), (-153.5, -26.5, 10.5), 18.0),
    'dt04_deck_walk': ((-196.0, -26.0, 9.4), (-150.0, -40.0, 8.6), 22.0),
    'dt05_deck_close': ((-176.0, -45.0, 10.2), (-170.0, -40.0, 8.3), 26.0),
    'dt06_mall_entry': ((-152.0, 16.0, 10.6), (-146.4, 33.8, 10.0), 22.0),
    'dt07_facade': ((-178.0, 18.0, 10.4), (-142.0, 38.5, 15.0), 24.0),
    'dt08_tree': ((-140.0, 6.0, 2.2), (-148.2, 12.8, 4.0), 24.0),
    'dt09_road': ((-138.0, -6.0, 1.7), (-110.0, 12.0, 0.5), 22.0),
    'dt10_aerial': ((-420.0, -330.0, 260.0), (-120.0, -20.0, 5.0), 26.0),
    # pass 5 (2026-12-13): conflicts, roads around Fuji TV, the Daiba station / hotel quarter
    'p5_01_plan': ((-120.0, -100.0, 2600.0), (-120.0, -99.9, 0.0), -760.0),
    'p5_02_clash': ((-120.0, -100.0, 2600.0), (-120.0, -99.9, 0.0), -760.0),
    'p5_03_fuji_roads': ((-260.0, -330.0, 210.0), (-10.0, -40.0, 0.0), 26.0),
    'p5_04_fuji_edge': ((-38.0, -174.0, 5.0), (-6.0, -150.0, 1.5), 24.0),
    'p5_05_track_plan': ((-230.0, -80.0, 1500.0), (-230.0, -79.9, 0.0), -300.0),
    'p5_06_track_side': ((-330.0, -230.0, 30.0), (-220.0, -90.0, 14.0), 24.0),
    'p5_07_platform': ((-214.0, -78.0, 17.5), (-190.0, -50.0, 16.0), 20.0),
    'p5_08_hilton_plan': ((-325.0, -60.0, 1500.0), (-325.0, -59.9, 0.0), -230.0),
    'p5_09_hilton_entry': ((-305.0, -73.0, 1.7), (-326.0, -26.0, 5.0), 22.0),
    'p5_10_nikko_entry': ((-275.0, -136.0, 1.7), (-262.0, -155.0, 3.5), 22.0),
    'p5_11_plaza': ((-300.0, -190.0, 45.0), (-262.0, -140.0, 3.0), 24.0),
    'p5_12_roads_only': ((-120.0, -100.0, 2600.0), (-120.0, -99.9, 0.0), -760.0),
    'p5_clash_city': ((200.0, -350.0, 2600.0), (200.0, -349.9, 0.0), -1700.0),
    'p5_clash_station': ((-150.0, -230.0, 120.0), (-260.0, -95.0, 8.0), 24.0),
}
# --cam=name:ex,ey,ez,tx,ty,tz,lens (repeatable): ad-hoc views for diagnosis (lens < 0 = orthographic width)
for a in argv:
    if a.startswith('--cam='):
        nm, vals = a[6:].split(':')
        v = [float(x) for x in vals.split(',')]
        VIEWS[nm] = (tuple(v[0:3]), tuple(v[3:6]), v[6])
        ONLY = (ONLY or []) + [nm]
LOD0 = '--lod1' not in argv     # detail pass 4: the detail layer (D27_*) replaces the LOD1 viaduct (Z27_*_viaduct)
ROADS = '--roads' in argv      # road check mode: only the road layers, over a red base that shows every gap


def ref_view(name):
    """A solved photo camera of ref_cams.json (refcam.py convention: compass yaw, pitch up, f in photo px)."""
    import json
    c = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ref_cams.json'), encoding='utf-8'))[name]
    y, p = math.radians(c['yaw']), math.radians(c['pitch'])
    eye = Vector(c['loc'])
    fw = Vector((math.sin(y) * math.cos(p), math.cos(y) * math.cos(p), math.sin(p)))
    return tuple(eye), tuple(eye + fw * 50.0), c['f'] / c['w'] * 36.0


def setup_day():
    ramp = scn.world.node_tree.nodes['SKY_RAMP'].color_ramp
    bg = scn.world.node_tree.nodes['Background']
    sun = bpy.data.objects['Z27_SUN']
    ramp.elements[0].color = (.62, .70, .80, 1)
    ramp.elements[1].color = (.12, .28, .62, 1)
    ramp.elements[1].position = .35
    bg.inputs['Strength'].default_value = SKY       # ground pass: sky radiance in step with the metered exposure
    sun.data.energy = 4.2
    sun.data.color = (1, .97, .92)
    # ground pass (2026-12-13): a Tokyo sun. The old (42, 0, 200) lit the island from the north-north-west, which the sun
    # never does at 35.6 N; now from the south-south-west (compass 200), 45 deg up: early afternoon of a clear day
    sun.rotation_euler = (math.radians(45), 0, math.radians(340))
    for m in bpy.data.materials:
        if m.name.endswith('_WIN') and m.use_nodes:
            b = m.node_tree.nodes.get('Principled BSDF')
            b.inputs['Emission Strength'].default_value *= .12
    # ground pass (2026-12-13): exposure from the light, not 0. Sun 4.2 at 48 deg elevation (cos 42 = .74 on the ground)
    # plus the sky give ~3.6x the albedo on sunlit ground; at exposure 0 a .26-albedo brick rendered .78 sRGB and white
    # roofs clipped (measured, r1). -1.8 EV brings sunlit 18 % grey to AgX mid-grey, as a camera metering a clear day.
    scn.view_settings.exposure = EXPOSURE
    r = scn.render
    r.engine = 'BLENDER_EEVEE'
    ee = scn.eevee
    for attr, val in (('taa_render_samples', 16 if FAST else 48), ('use_shadows', True), ('use_raytracing', True),
                      ('shadow_resolution_scale', 1.0)):
        if hasattr(ee, attr):
            setattr(ee, attr, val)
    scn.view_settings.view_transform = 'AgX'
    looks = [i.identifier for i in scn.view_settings.bl_rna.properties['look'].enum_items]
    scn.view_settings.look = 'AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in looks else 'None'


def main():
    for o in scn.objects:
        if o.name.startswith('REF') or (o.name.startswith('CITY27_PROXY') and not TREES):
            o.hide_render = True        # ground pass: the species trees / lamps render (--no-trees: the old look)
    has_detail = any(o.name.startswith('D27_') for o in scn.objects)
    for o in scn.objects:
        if has_detail and LOD0 and o.name.startswith(('Z27_A_viaduct', 'Z27_B_viaduct')):
            o.hide_render = True
        if o.name.startswith('D27_') and not LOD0:
            o.hide_render = True
    if ROADS:
        for o in scn.objects:
            if o.type in ('MESH', 'EMPTY') and not (o.type == 'MESH' and o.name.endswith('_roads')):
                o.hide_render = True
        me = bpy.data.meshes.new('ROADCHECK_base')
        me.from_pydata([(-3000, -3000, -1.5), (3000, -3000, -1.5), (3000, 3000, -1.5), (-3000, 3000, -1.5)], [], [(0, 1, 2, 3)])
        mt = bpy.data.materials.new('ROADCHECK_red')
        mt.use_nodes = True
        bs = mt.node_tree.nodes.get('Principled BSDF')
        bs.inputs['Base Color'].default_value = (.75, .02, .02, 1)
        me.materials.append(mt)
        base = bpy.data.objects.new('ROADCHECK_base', me)
        scn.collection.objects.link(base)
    setup_day()
    cd = bpy.data.cameras.new('BV')
    cam = bpy.data.objects.new('BV', cd)
    scn.collection.objects.link(cam)
    scn.camera = cam
    scn.render.resolution_x, scn.render.resolution_y = RES
    for name, view in VIEWS.items():
        if ONLY and name not in ONLY:
            continue
        eye, at, lens = view if view[0] != 'ref' else ref_view(view[1])
        cam.location = Vector(eye)
        cam.rotation_euler = (Vector(at) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
        if lens < 0:                       # plan views: orthographic, -lens = width covered (m)
            cd.type, cd.ortho_scale = 'ORTHO', -lens
        else:
            cd.type, cd.lens = 'PERSP', lens
        cd.clip_start, cd.clip_end = .3, 6000
        # pass 5: the red conflict markers (city_clash.py) only in the *clash* views; *roads_only*: the road layers alone
        # over the ground (buildings, viaduct, detail, trees and furniture hidden), the whole network at a glance
        saved = {o.name: o.hide_render for o in scn.objects}
        for o in scn.objects:
            if o.name.startswith('CLASH27'):
                o.hide_render = 'clash' not in name
            if name.endswith('roads_only') and o.type in ('MESH', 'EMPTY') and not o.name.endswith(('_roads', '_ground')) \
                    and o.get('z27_group') != 'roads' \
                    and not o.name.startswith(('PREVIEW', 'D27_granite')):
                o.hide_render = True
        scn.render.filepath = os.path.join(OUT, name + '.png')
        bpy.ops.render.render(write_still=True)
        for o in scn.objects:
            o.hide_render = saved.get(o.name, o.hide_render)
        print('VIEW', name, flush=True)


main()

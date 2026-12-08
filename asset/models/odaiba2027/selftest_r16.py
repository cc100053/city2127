"""Round 16 counterexample self-test for stairs_r16.py and support_r16.py, in a throw-away scene (never the city).

Blender -b --factory-startup --python-exit-code 1 -P asset/models/odaiba2027/selftest_r16.py -- [<out dir>]

Builds, side by side:
  A  a 14-riser stair (rise 0.17, going 0.3, 2 m wide) from a ground slab up to a landing slab, the floor over it open
     -> stairs_r16 must pass it;
  B  the same stair with the upper floor slab carried over its last 7 treads (the stair runs into the floor: the
     Fuji R11 fault) -> stairs_r16 must say 通道被擋;
  C  a roof slab with an air-handling unit sitting on it -> support_r16 must not report it;
  D  the same unit lifted 0.2 m off its roof (the R15 fault) -> support_r16 must say 底部有間隙.
Writes sections of A / B and side views of C / D into <out dir> when given. Exit 1 if any expectation fails.
"""
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import stairs_r16 as ST  # noqa: E402
import support_r16 as SU  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else None
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
scn = bpy.context.scene


def box_mesh(name, boxes):
    vs, fs = [], []
    for (x0, y0, z0, x1, y1, z1) in boxes:
        i = len(vs)
        vs += [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        fs += [(i, i + 3, i + 2, i + 1), (i + 4, i + 5, i + 6, i + 7), (i, i + 1, i + 5, i + 4), (i + 1, i + 2, i + 6, i + 5),
               (i + 2, i + 3, i + 7, i + 6), (i + 3, i, i + 4, i + 7)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(vs, [], fs)
    ob = bpy.data.objects.new(name, me)
    scn.collection.objects.link(ob)
    return ob


N, RISE, GO, W = 14, .17, .3, 2.0


def stair_case(x0, sealed):
    """Stair along +Y from y 0; ground slab y < 0, landing slab beyond the top."""
    top = N * RISE
    yb = N * GO
    boxes = [(x0 - 3, -6, -.3, x0 + 3, 0, 0)]                                 # ground slab
    for k in range(N):                                                      # solid steps
        boxes.append((x0 - W / 2, k * GO, 0, x0 + W / 2, (k + 1) * GO, (k + 1) * RISE))
    boxes.append((x0 - 3, yb, top - .3, x0 + 3, yb + 6, top))               # landing / upper floor
    # floor over the stair one storey up: open over the flight (A) or carried over its last 7 treads (B)
    y_open = yb if not sealed else (N - 7) * GO
    boxes.append((x0 - 3, -6, top + 2.6, x0 + 3, y_open, top + 2.9))
    if sealed:          # the upper floor slab laid at the landing level over the last treads: the stair runs into it
        boxes.append((x0 - 3, (N - 7) * GO, top - .3, x0 + 3, yb, top))
    return box_mesh('TEST_stair_' + ('B_sealed' if sealed else 'A_open'), boxes)


def roof_case(x0, lift):
    boxes = [(x0 - 6, -6, 9.7, x0 + 6, 6, 10.0),                           # roof slab
             (x0 - 6, -6, 0.0, x0 - 5.6, -5.6, 9.7), (x0 + 5.6, 5.6, 0.0, x0 + 6, 6, 9.7)]   # two columns
    roof = box_mesh('TEST_roof_' + ('D' if lift else 'C'), boxes)
    unit = box_mesh('TEST_ahu_' + ('D_lifted' if lift else 'C_seated'), [(x0 - 1.5, -1, 10.0 + lift, x0 + 1.5, 1, 11.6 + lift)])
    return roof, unit


A = stair_case(0.0, False)
B = stair_case(20.0, True)
C_roof, C_unit = roof_case(40.0, 0.0)
D_roof, D_unit = roof_case(60.0, 0.2)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()

fails, report = [], {}
flights = ST.find_flights([A, B])
by_obj = {}
for fl in flights:
    by_obj.setdefault(fl['obj'], []).append(fl)
for ob, want_block in ((A, False), (B, True)):
    fls = by_obj.get(ob.name, [])
    if not fls:
        fails.append(f'{ob.name}: no flight found')
        continue
    fl = max(fls, key=lambda f: f['n'])
    r = ST.check_flight(scn, dg, fl)
    blocked = any('通道被擋' in p for p in r['problems'])
    report[ob.name] = dict(treads=fl['n'], headroom_min=r['headroom_min'], problems=r['problems'], blocked=blocked)
    print('SELFTEST stair', ob.name, 'treads', fl['n'], 'headroom_min', r['headroom_min'], '通道被擋' if blocked else 'clear',
          '|', ' | '.join(r['problems'])[:200], flush=True)
    if blocked != want_block:
        fails.append(f'{ob.name}: expected {"通道被擋" if want_block else "no 通道被擋"}, got {r["problems"]}')
    if OUT:
        os.makedirs(OUT, exist_ok=True)
        ST.setup_workbench(scn)
        ST.section(scn, fl, r, OUT, 'SELFTEST_' + ob.name)

found = SU.check([C_roof, C_unit, D_roof, D_unit], scn, dg, log=lambda *a: None)
for unit, want in ((C_unit, None), (D_unit, '底部有間隙')):
    hits = [f for f in found if f['obj'] == unit.name]
    kinds = sorted({f['kind'] for f in hits})
    report[unit.name] = dict(found=hits)
    print('SELFTEST support', unit.name, kinds or 'clean', [(f.get('gap_min'), f.get('gap_max')) for f in hits], flush=True)
    if want is None and hits:
        fails.append(f'{unit.name}: expected clean, got {kinds}')
    if want and want not in kinds:
        fails.append(f'{unit.name}: expected {want}, got {kinds or "clean"}')

if OUT:
    import json
    cd = bpy.data.cameras.new('ST_CAM')
    cd.lens = 35
    cam = bpy.data.objects.new('ST_CAM', cd)
    scn.collection.objects.link(cam)
    scn.camera = cam
    scn.render.resolution_x, scn.render.resolution_y = 1600, 1000
    for nm, x0 in (('C_seated', 40.0), ('D_lifted', 60.0)):
        cam.location = Vector((x0 + 1.0, -7.0, 10.12))          # eye just over the roof: the joint shows
        cam.rotation_euler = (Vector((x0, 0, 10.5)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        scn.render.filepath = os.path.join(OUT, f'SELFTEST_roof_unit_{nm}_side.png')
        bpy.ops.render.render(write_still=True)
    json.dump(dict(fails=fails, report=report), open(os.path.join(OUT, 'selftest_r16.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1, default=str)

print('SELFTEST', 'FAIL' if fails else 'PASS', fails, flush=True)
sys.exit(1 if fails else 0)

# Review renders for the Q12-B boat round. Scale figures live in Q12B_review_scale (review only, never exported).
import bpy, math, os
from mathutils import Vector

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '')
OUT = os.path.join(os.environ.get('CITY2127_EVIDENCE_ROOT', os.path.expanduser('~/city2127-evidence')), 'q12-stations', 'q12b', '')
os.makedirs(OUT, exist_ok=True)
G = {'__name__': 'lib', '__file__': HERE + 'build_q12b_boat.py'}
exec(compile(open(HERE + 'build_q12b_boat.py').read(), HERE + 'build_q12b_boat.py', 'exec'), G)
mat = G['mat']

def person(coll, name, x, y, z, m):
    """1.7 m standing template (people-as-templates)."""
    for kind, loc in (('body', (x, y, z + 0.725)), ('head', (x, y, z + 1.58))):
        if kind == 'body':
            bpy.ops.mesh.primitive_cylinder_add(radius=0.2, depth=1.45, location=loc, vertices=16)
        else:
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12, location=loc, segments=16, ring_count=8)
        o = bpy.context.active_object
        o.name = f'{name}_{kind}'
        o.data.materials.clear()
        o.data.materials.append(m)
        for c in list(o.users_collection):
            c.objects.unlink(o)
        coll.objects.link(o)

def scale_figures(show=True):
    coll = bpy.data.collections.get('Q12B_review_scale') or bpy.data.collections.new('Q12B_review_scale')
    if coll.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(coll)
    for o in list(coll.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    m = mat('q12b_review_person', '#C47A5A', 0.8)
    person(coll, 'scale_B1', -10.2, -19.0, -1.2, m)        # on the -X quay beside the docked boat
    person(coll, 'scale_B2', 10.2, -15.5, -1.2, m)         # on the +X quay just past the B2 bow
    coll.hide_render = coll.hide_viewport = not show
    return coll

def render(camname, out):
    sc = bpy.context.scene
    sc.camera = bpy.data.objects[camname]
    sc.render.filepath = OUT + out
    bpy.ops.render.render(write_still=True)

def cam(name, loc, tgt, vfov):
    c = bpy.data.objects.get(name)
    if c is None:
        c = bpy.data.objects.new(name, bpy.data.cameras.new(name))
        bpy.data.collections['Q12B_stage'].objects.link(c)
    c.location = loc
    c.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    c.data.sensor_fit = 'VERTICAL'
    c.data.angle = math.radians(vfov)
    c.data.clip_end = 2000
    return c

if __name__ == '__main__':
    scale_figures(True)
    arrive = bpy.data.objects['q12b_boat_arrive']
    wake = bpy.data.objects['q12b_wake']
    keep = arrive.location.copy()
    cam('CAM_boat', (-13.0, 36.0, 1.0), (2.0, 26.5, -1.4), 38)   # the reference moment, side-front, low
    render('CAM_boat', 'r3_boat_ref.png')
    for o in (arrive, wake):                                 # close-up A is at about 4.5 s: centre Y +12.6, foilborne
        o.location.y = 12.6
    render('CAM_closeA', 'r3_boat_closeA.png')
    for o in (arrive, wake):                                 # 6.5 s: last foilborne moment, wake over the canal water
        o.location.y = 2.25
    cam('CAM_wake', (-7.5, -14.0, 7.0), (2.0, 10.0, -2.6), 50)
    render('CAM_wake', 'r3_boat_wake.png')
    arrive.location = (6.75, -8.0, G['HULL_Z'])              # the arrival's end (13 s): hull-borne at B2
    wake.hide_render = True
    render('CAM_closeB', 'r3_boat_closeB_docked.png')
    arrive.location = keep
    wake.location.y = keep.y
    wake.hide_render = False
    scale_figures(False)
    render('CAM_main', 'r3_boat_main.png')
    bpy.context.scene.camera = bpy.data.objects['CAM_main']

# Review renders for the city-pod round (Q12-A). Review-only scale figures live in Q12A_review_scale (never exported).
import bpy, math, os
from mathutils import Vector

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '')
OUT = os.path.join(os.environ.get('CITY2127_EVIDENCE_ROOT', os.path.expanduser('~/city2127-evidence')), 'q12-stations', 'q12a', '')
os.makedirs(OUT, exist_ok=True)
G = {'__name__': 'lib', '__file__': HERE + 'build_q12a_citypod.py'}
exec(compile(open(HERE + 'build_q12a_citypod.py').read(), HERE + 'build_q12a_citypod.py', 'exec'), G)
A = G['A']
fpt, LN, srgb, mat = A['fpt'], A['LN'], A['srgb'], A['mat']

def person(coll, name, p, z, m):
    """1.7 m standing template: body cylinder and head (people-as-templates)."""
    bpy.ops.mesh.primitive_cylinder_add(radius=0.2, depth=1.45, location=(p.x, p.y, z + 0.725), vertices=16)
    b = bpy.context.active_object
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12, location=(p.x, p.y, z + 1.58), segments=16, ring_count=8)
    h = bpy.context.active_object
    for o, nm in ((b, name + '_body'), (h, name + '_head')):
        o.name = nm
        o.data.materials.clear()
        o.data.materials.append(m)
        for c in list(o.users_collection):
            c.objects.unlink(o)
        coll.objects.link(o)

def scale_figures():
    coll = bpy.data.collections.get('Q12A_review_scale') or bpy.data.collections.new('Q12A_review_scale')
    if coll.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(coll)
    for o in list(coll.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    m = mat('q12a_review_person', srgb('#C47A5A'), 0.8)
    for n, face in ((6, 'F2'), (8, 'F1')):
        person(coll, f'scale_person_{face}_L{n:02d}', fpt(face, -5.3, 2.6), LN(n), m)
    return coll

def cam(name, loc, tgt, vfov):
    c = bpy.data.objects.get(name)
    if c is None:
        c = bpy.data.objects.new(name, bpy.data.cameras.new(name))
        bpy.data.collections['Q12A_stage'].objects.link(c)
    c.location = loc
    c.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    c.data.sensor_fit = 'VERTICAL'
    c.data.angle = math.radians(vfov)
    c.data.clip_end = 2000
    return c

def render(camname, out):
    sc = bpy.context.scene
    sc.camera = bpy.data.objects[camname]
    sc.render.filepath = OUT + out
    bpy.ops.render.render(write_still=True)


def lineup():
    """Plain-background line-up at x 300: person, the city pod as is (A), the station pod with the taller body (B)."""
    coll = bpy.data.collections.get('Q12A_review_lineup') or bpy.data.collections.new('Q12A_review_lineup')
    if coll.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(coll)
    for o in list(coll.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    person(coll, 'lineup_person', Vector((299.4, 0.0, 0)), 0.0, bpy.data.materials['q12a_review_person'])
    city = G['pod_mesh'](G['materials'](), 4.0, 'q12a_citypod_cityheight')
    for nm, me, x in (('lineup_A', city, 303.6), ('lineup_B', bpy.data.meshes[G['MESH']], 310.0)):
        o = bpy.data.objects.new(nm, me)
        coll.objects.link(o)
        o.location = (x, 0.0, 0.0)
        o.rotation_euler = (0, 0, math.radians(-90))     # nose to +X
    cam('CAM_lineup', (306.0, -22.0, 4.0), (306.0, 0.0, 1.0), 28)
    return coll

if __name__ == '__main__':
    scale_figures()
    lineup()
    for n in ('Q12A_review_scale', 'Q12A_review_lineup'):
        bpy.data.collections[n].hide_render = bpy.data.collections[n].hide_viewport = False
    render('CAM_lineup', 'r4_citypod_lineup.png')
    uc = (-4.698 + 2.022) / 2
    p0, p1 = fpt('F2', uc - 7.0, -13.0), fpt('F2', uc - 1.0, 2.0)
    cam('CAM_dockF2L06', (p0.x, p0.y, LN(6) + 2.5), (p1.x, p1.y, LN(6) + 0.6), 34)
    render('CAM_closeA', 'r4_citypod_closeA.png')
    render('CAM_dockF2L06', 'r4_citypod_dock.png')
    # skid on rail and cradle, docked pod F1-L08: from the berth's wall-side margin, under the rotor rings
    d0 = LN(8) - A['DECK_DROP']
    ucf = (-4.698 + 2.022) / 2
    c0, c1 = fpt('F1', ucf + 3.25, 4.4), fpt('F1', ucf + 0.6, 3.3)
    cam('CAM_skid', (c0.x, c0.y, d0 + 0.45), (c1.x, c1.y, d0 + 0.08), 40)
    render('CAM_skid', 'r5_citypod_skid.png')
    # section across the berth at depth 3.0: ortho from the wall-side margin, the pod's near half clipped away
    s0, s1 = fpt('F1', ucf + 3.0, 3.0), fpt('F1', ucf, 3.0)
    sec = cam('CAM_skid_section', (s0.x, s0.y, d0 + 0.25), (s1.x, s1.y, d0 + 0.25), 30)
    sec.data.type, sec.data.ortho_scale, sec.data.clip_start = 'ORTHO', 2.4, 3.0 - 0.85
    render('CAM_skid_section', 'r5_citypod_skid_section.png')
    for n in ('Q12A_review_scale', 'Q12A_review_lineup'):      # review-only figures stay out of other renders
        bpy.data.collections[n].hide_render = bpy.data.collections[n].hide_viewport = True
    render('CAM_main', 'r4_citypod_main.png')
    bpy.context.scene.camera = bpy.data.objects['CAM_main']

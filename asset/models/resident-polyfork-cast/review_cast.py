# Lineup of the exported cast GLBs (read back, not the build scene): Idle frame 1, front and three-quarter, plus a Walk contact strip.
# Blender -b --factory-startup -P review_cast.py -- <glb_dir> <out_dir>
import bpy, sys, os, glob, math
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = a[0], a[1]
os.makedirs(OUT, exist_ok=True)
ORDER = ['resident-gen-polyfork', 'resident-itsuki-polyfork', 'resident-shino-polyfork', 'kid-gen-polyfork', 'kid-itsuki-a-polyfork',
         'kid-itsuki-b-polyfork', 'kid-haru-polyfork']
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x, scene.render.resolution_y = 2400, 900
scene.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.82, .83, .85, 1); world.node_tree.nodes['Background'].inputs[1].default_value = 1.0
figs = []
for i, name in enumerate(ORDER):
    path = os.path.join(SRC, name + '.glb')
    before, acts0 = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    own = [x for x in bpy.data.actions if x not in acts0]
    arm = next(o for o in new if o.type == 'ARMATURE')
    root = next(o for o in new if o.parent is None)
    root.location.x = i * .9
    figs.append((name, arm, own))
    print('READBACK', name, 'bones', len(arm.data.bones), 'tris', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in new if o.type == 'MESH'), 'clips', [(x.name, round((x.frame_range[1] - x.frame_range[0]) / 24, 3)) for x in own],
          'bytes', os.path.getsize(path))
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.5; so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so); so.rotation_euler = (math.radians(50), 0, math.radians(-30))
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 6.6; co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co); scene.camera = co


def pose(action_name, frame):
    for _, arm, own in figs:
        arm.animation_data_create()
        arm.animation_data.action = next(x for x in own if x.name.startswith(action_name))
    scene.frame_set(frame)


cx = (len(ORDER) - 1) * .9 / 2
pose('Idle', 1)
for view, ang in (('front', 0), ('three', 35)):
    r = 8; th = math.radians(ang)
    co.location = (cx + r * math.sin(th), -r * math.cos(th), .95); co.rotation_euler = (math.radians(90), 0, th)
    scene.render.filepath = os.path.join(OUT, f'lineup_{view}.png'); bpy.ops.render.render(write_still=True)
co.location = (cx + 8 * math.sin(math.radians(90)), 0, .95); co.rotation_euler = (math.radians(90), 0, math.radians(90))
for k, f in enumerate((1, 9, 17, 25)):
    pose('Walk', f)
    scene.render.filepath = os.path.join(OUT, f'walk_{k}.png'); bpy.ops.render.render(write_still=True)

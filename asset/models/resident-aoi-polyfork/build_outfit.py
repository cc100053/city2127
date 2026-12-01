# Aoi's outfit + gear on the original Polyfork Parrilla Cook (CC BY 4.0, see CHANGES.txt). Body, face, skeleton and clips untouched.
# Blender -b --factory-startup -P build_outfit.py -- <parrilla-cook-255918.glb> <out.glb> [--no-scarf]
import bpy, sys
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; src, out = a[0], a[1]; NO_SCARF = '--no-scarf' in a
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for n in ('Cube', 'Icosphere', 'Camera', 'Light'):
    o = bpy.data.objects.get(n)
    if o: bpy.data.objects.remove(o)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); mw = arm.matrix_world
B = {b.name: mw @ b.head_local for b in arm.data.bones}
FRONT = -1  # Polyfork faces -Y: the coat's apron reaches y -0.21, the hair bun y +0.21

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
def dist(p, q): return sum((x - y) ** 2 for x, y in zip(p, q))
def world(o): return [o.matrix_world @ v.co for v in o.data.vertices]

# ---- recolour: every vertex colour moves to the target of its nearest source colour (Polyfork: vertex colours, one material)
def remap(name, pairs):
    o = bpy.data.objects[name]; d = o.data.color_attributes[0].data
    src = [(lin(s), lin(t)) for s, t in pairs.items()]
    for e in d:
        tgt = min(src, key=lambda st: dist(st[0], e.color[:3]))[1]
        e.color = (*tgt, 1)
# Aoi's accepted palette (resident-aoi/build_aoi.py): jacket 465478, trousers 454958, trim c0b58a, hair 392a2b, shoes aaa7a1
remap('attach-top-mesh', {'82542f': '465478', '323848': '3b4767', '8c7b72': 'c0b58a'})   # striped shirt -> blue work jacket, tonal stripe, khaki cuffs
remap('attach-coat-mesh', {'f0eee8': 'c0b58a', '8a6a50': '4c4237', 'b4b4b6': 'b4b4b6'})  # white apron -> khaki apron, dark belt
remap('attach-bottom-mesh', {'43403e': '454958'})
remap('attach-feet-mesh', {'8b6f55': 'aaa7a1', '5a4636': '6e6b67'})                      # leather boots -> grey garden boots
remap('attach-hair-mesh', {'2b2a2a': '392a2b'})
if NO_SCARF:
    bpy.data.objects.remove(bpy.data.objects['attach-hat-mesh'])
else:
    remap('attach-hat-mesh', {'d0605a': '8fa58a', '9e2a2a': '5f7560'})                    # red headscarf -> sage gardening scarf
bpy.data.objects.remove(bpy.data.objects['attach-lefthand-mesh'])                       # grill fork out: her hands sow seeds

# ---- gear: small parts, each weighted 100 % to one bone
def mat(name, hexc, emit=0.0, rough=.6):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*lin(hexc), 1); p.inputs['Roughness'].default_value = rough
    if emit: p.inputs['Emission Color'].default_value = (*lin(hexc), 1); p.inputs['Emission Strength'].default_value = emit
    return m
CANVAS = mat('gear_canvas', '8a7d5c'); FLAP = mat('gear_flap', '6f6449'); GLOW = mat('gear_glow', '5fe3f2', emit=2.0, rough=.3)
def part(name, center, size, bone, material, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center); o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        md = o.modifiers.new('bv', 'BEVEL'); md.width = bevel; md.segments = 2; md.limit_method = 'NONE'
        bpy.ops.object.modifier_apply(modifier='bv')
    o.data.materials.append(material)
    vg = o.vertex_groups.new(name=bone); vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    m = o.matrix_world.copy(); o.parent = arm; o.matrix_world = m
    md = o.modifiers.new('Armature', 'ARMATURE'); md.object = arm
    return o

# seed pouch on the belt at her right hip (right = -X), hung from Hips so it never spans the hip joint
coat = bpy.data.objects['attach-coat-mesh']; cd = coat.data.color_attributes[0].data
belt = lin('4c4237'); belt_v = {coat.data.loops[i].vertex_index for i, e in enumerate(cd) if dist(e.color[:3], belt) < 1e-4}
bz = sum((coat.matrix_world @ coat.data.vertices[i].co).z for i in belt_v) / len(belt_v)
P = [p for p in world(coat) + world(bpy.data.objects['attach-bottom-mesh']) if abs(p.z - (bz - .06)) < .05]
side = min(p.x for p in P)
pc = Vector((side - .03, -.02, bz - .055))
part('gear_seed_pouch', pc, (.05, .10, .10), 'Hips', CANVAS, bevel=.012)
part('gear_seed_flap', pc + Vector((-.001, 0, .04)), (.054, .104, .03), 'Hips', FLAP, bevel=.006)
part('gear_seed_seal', pc + Vector((-.027, 0, .0)), (.004, .07, .012), 'Hips', GLOW)   # archive seal: the seeds' record in the weather library
# weather-library tag on the apron bib, left chest
top = [p for p in world(coat) if abs(p.z - (B['Spine2'].z + .1)) < .03 and .06 < p.x < .14]
fy = min(p.y for p in top)
part('gear_library_tag', Vector((.1, fy - .006, B['Spine2'].z + .1)), (.045, .008, .028), 'Spine2', GLOW, bevel=.003)
print('INFO belt_z', round(bz, 3), 'pouch', [round(x, 3) for x in pc], 'tag_y', round(fy, 3))

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_animations=True,
    export_animation_mode='ACTIONS', export_force_sampling=False, export_skins=True, export_vertex_color='ACTIVE',
    export_copyright='Based on "Parrilla Cook" by Polyfork (https://polyfork.dev/asset/parrilla-cook-255918), CC BY 4.0. '
                     'Modified for city2127 (resident Aoi): outfit recoloured, grill fork removed, seed pouch and library tag added.')
print('EXPORTED', out)

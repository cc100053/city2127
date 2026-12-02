# The Q05 residents and their children on found Polyfork models (CC BY 4.0, see CHANGES.txt): outfit and gear only.
# Body, face, skeleton and clips stay as downloaded (export_force_sampling=False keeps the clip lengths).
# Blender -b --factory-startup -P build_cast.py -- <download_dir> <out_dir> [name ...]
# <download_dir> holds the source GLBs from https://polyfork.dev/cdn/<slug>.glb (slugs in CAST below).
import bpy, sys, os
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
SRC_DIR, OUT_DIR, ONLY = a[0], a[1], set(a[2:])


def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
def dist(p, q): return sum((x - y) ** 2 for x, y in zip(p, q))


def remap(name, pairs, band=None):
    """Every vertex colour of mesh `name` moves to the target of its nearest source colour. `band` = (z0, z1, pairs2): corners whose
    vertex lies between z0 and z1 (world) take pairs2 instead (a stripe, or the upper half of a dress)."""
    o = bpy.data.objects[name]; d = o.data.color_attributes[0].data
    src = [(lin(s), lin(t)) for s, t in pairs.items()]
    alt = [(lin(s), lin(t)) for s, t in band[2].items()] if band else None
    zs = [(o.matrix_world @ v.co).z for v in o.data.vertices]
    for i, e in enumerate(d):
        z = zs[o.data.loops[i].vertex_index]
        table = alt if band and band[0] <= z <= band[1] else src
        e.color = (*min(table, key=lambda st: dist(st[0], e.color[:3]))[1], 1)


def drop(*names):
    for n in names: bpy.data.objects.remove(bpy.data.objects[n])


def mat(name, hexc, emit=0.0, rough=.6):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*lin(hexc), 1); p.inputs['Roughness'].default_value = rough
    if emit: p.inputs['Emission Color'].default_value = (*lin(hexc), 1); p.inputs['Emission Strength'].default_value = emit
    return m


def part(arm, name, center, size, bone, material, bevel=0.0):
    """A small box weighted 100 % to one bone (gear never spans a joint)."""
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


def front_y(names, z, dz=.03, xr=(-.2, .2)):
    """The most forward (Polyfork faces -Y) surface of the given meshes at height z."""
    ys = [(o.matrix_world @ v.co).y for n in names for o in [bpy.data.objects[n]] for v in o.data.vertices
          if abs((o.matrix_world @ v.co).z - z) < dz and xr[0] < (o.matrix_world @ v.co).x < xr[1]]
    return min(ys)


def side_x(names, z, dz=.04):
    xs = [(o.matrix_world @ v.co).x for n in names for o in [bpy.data.objects[n]] for v in o.data.vertices if abs((o.matrix_world @ v.co).z - z) < dz]
    return min(xs), max(xs)


# ---------------------------------------------------------------- residents
def gen(arm, B):
    """源, 66: Polyfork Professor (grey hair kept). Brown overcoat -> navy work coat with an ice-blue chest stripe, grey work trousers,
    dark boots, white towel round the neck. Satchel and spectacles removed (his own props come from the scene)."""
    drop('attach-back-mesh', 'attach-eyes-mesh')
    z = B['Spine2'].z + .02
    remap('attach-coat-mesh', {'7e573e': '46557a', '84614b': '4d5c82', '8a6347': '52618a'}, band=(z - .016, z + .016, {'7e573e': '9fdcec', '84614b': '9fdcec', '8a6347': '9fdcec'}))
    remap('attach-top-mesh', {'d8c2a0': 'c9ccc8'})
    remap('attach-bottom-mesh', {'664933': '7c7f83'})
    remap('attach-feet-mesh', {'4a3628': '3b3c39', '7e5a43': '4a4a46', '523f34': '33342f'})
    remap('attach-hair-mesh', {'bdb5a8': 'b9b7b2', 'd08a2e': 'a8a6a1'})
    towel = mat('gear_towel', 'f1efe8', rough=.9)
    nz = B['Neck'].z
    fy = front_y(['attach-coat-mesh', 'attach-top-mesh'], nz - .07, xr=(-.12, .12))
    for s in (1, -1):  # two ends hanging down the chest either side of the collar
        part(arm, f'gear_towel_{"L" if s > 0 else "R"}', Vector((s * .075, fy - .012, nz - .1)), (.055, .022, .16), 'Spine2', towel, bevel=.008)
    part(arm, 'gear_towel_back', Vector((0, fy + .1, nz - .005)), (.2, .05, .045), 'Spine2', towel, bevel=.012)


def itsuki(arm, B):
    """樹, 29: Polyfork Barista. Brown apron removed; the shirt becomes her sage work shirt, trousers khaki, boots sage, hair near-black;
    a belt at the waist with a small tool pouch."""
    drop('attach-coat-mesh')
    remap('attach-top-mesh', {'d8c49a': '9cb397', 'c8b184': '879f84'})
    remap('attach-bottom-mesh', {'3a2a20': 'c9b78f', '30221a': 'b3a17c'})
    remap('attach-feet-mesh', {'2e2018': '8aa487', '241914': '6f876d'})
    remap('attach-hair-mesh', {'5a3a24': '2f2a28'})
    belt, pouch = mat('gear_belt', '8a6f57', rough=.7), mat('gear_pouch', 'd8d2c2', rough=.8)
    zb = B['Hips'].z + .07
    x0, x1 = side_x(['attach-bottom-mesh', 'attach-top-mesh'], zb)
    fy = front_y(['attach-bottom-mesh', 'attach-top-mesh'], zb)
    part(arm, 'gear_belt', Vector(((x0 + x1) / 2, fy + .085, zb)), (x1 - x0 + .012, .19, .035), 'Hips', belt)
    part(arm, 'gear_belt_pouch', Vector((x0 + .015, fy + .06, zb - .045)), (.04, .07, .08), 'Hips', pouch, bevel=.008)


def shino(arm, B):
    """志乃, 81: Polyfork Grandmother in a Rebozo (white hair kept). Shawl and flowers removed; the dress becomes a lavender top over a
    slate skirt; a small cross-body bag at the right hip. Her straw hat comes from the scene."""
    drop('attach-neck-mesh', 'attach-lefthand-mesh')
    zw = B['Hips'].z + .05
    lav = {'1f3f74': 'c3b2da', 'cdc2a6': 'd2c5e4', 'cdc2a7': 'd2c5e4', '7a5335': 'a594c4', '7a5336': 'a594c4'}
    remap('attach-coat-mesh', {'1f3f74': '5b6173', 'cdc2a6': '666c7e', 'cdc2a7': '666c7e', '7a5335': '4e5363', '7a5336': '4e5363'}, band=(zw, 9, lav))
    remap('attach-hair-mesh', {'7d7568': 'dcdad5', 'dad6cd': 'f2f0eb', '8f2235': 'b4a3cf'})
    remap('attach-feet-mesh', {'56504b': '7a7976', '7a5337': '64635f'})
    bag = mat('gear_bag', 'dccaa0', rough=.8)
    x0, _ = side_x(['attach-coat-mesh'], zw - .08)
    part(arm, 'gear_bag', Vector((x0 - .025, -.02, zw - .1)), (.05, .12, .1), 'Hips', bag, bevel=.012)
    part(arm, 'gear_bag_flap', Vector((x0 - .052, -.02, zw - .07)), (.006, .1, .04), 'Hips', mat('gear_bag_flap', 'b4a3cf', rough=.7))


def kid_gen(arm, B):
    """The pinwheel child at Gen's tower: Neighbourhood Child, coral T-shirt -> pink-and-mint tie-dye read (two tones by height)."""
    zc = B['Spine1'].z
    remap('attach-top-mesh', {'d38069': 'e8a2c4'}, band=(zc, 9, {'d38069': '9edcc8'}))
    remap('attach-bottom-mesh', {'3d4857': '4b5d7a'})
    remap('attach-hair-mesh', {'553924': '2a2422'})


def kid_a(arm, B):
    """Itsuki's first child: Neighbourhood Child, yellow T-shirt, navy shorts."""
    remap('attach-top-mesh', {'d38069': 'f0c85a'})
    remap('attach-hair-mesh', {'553924': '2a2422'})


def kid_b(arm, B):
    """Itsuki's second child: School Kid without the backpack, coral jacket, dark hair."""
    drop('attach-back-mesh')
    remap('attach-coat-mesh', {'6a9a60': 'e48a76', '54698a': 'f2eee4', 'b8524c': 'e48a76', '7a726c': '8c8580'})
    remap('attach-hair-mesh', {'e0be88': '2b2522'})


def haru(arm, B):
    """志乃's grandson Haru: School Kid without the backpack, sky-blue jacket for the snow, dark hair."""
    drop('attach-back-mesh')
    remap('attach-coat-mesh', {'6a9a60': '79aee0', '54698a': '2f4466', 'b8524c': 'f2c94c', '7a726c': '8c8580'})
    remap('attach-hair-mesh', {'e0be88': '2b2522'})


CAST = {  # out name: (Polyfork slug, title, restyle)
    'resident-gen-polyfork': ('professor-14dc4d', 'Professor', gen),
    'resident-itsuki-polyfork': ('barista-505240', 'Barista', itsuki),
    'resident-shino-polyfork': ('grandmother-in-a-rebozo-4d5190', 'Grandmother in a Rebozo', shino),
    'kid-gen-polyfork': ('neighborhood-child-8cc5ac', 'Neighborhood Child', kid_gen),
    'kid-itsuki-a-polyfork': ('neighborhood-child-8cc5ac', 'Neighborhood Child', kid_a),
    'kid-itsuki-b-polyfork': ('schoolkid-da94c1', 'Schoolkid', kid_b),
    'kid-haru-polyfork': ('schoolkid-da94c1', 'Schoolkid', haru),
}

for out, (slug, title, restyle) in CAST.items():
    if ONLY and out not in ONLY: continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC_DIR, slug + '.glb'))
    for n in ('Cube', 'Icosphere', 'Camera', 'Light'):
        o = bpy.data.objects.get(n)
        if o: bpy.data.objects.remove(o)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    B = {b.name: arm.matrix_world @ b.head_local for b in arm.data.bones}
    restyle(arm, B)
    bpy.ops.object.select_all(action='SELECT')
    path = os.path.join(OUT_DIR, out + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_animations=True,
        export_animation_mode='ACTIONS', export_force_sampling=False, export_skins=True, export_vertex_color='ACTIVE',
        export_copyright=f'Based on "{title}" by Polyfork (https://polyfork.dev/asset/{slug}), CC BY 4.0. '
                         f'Modified for city2127 ({out}): outfit recoloured, props removed or added (CHANGES.txt).')
    print('EXPORTED', path)

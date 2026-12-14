"""Assemble the R8 review files. Run in background Blender with -- <output directory>."""
from pathlib import Path
import sys

import bpy
from mathutils import Vector

folder = Path(__file__).resolve().parent
out = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
out.mkdir(exist_ok=True, parents=True)


def add_entrance():
    bpy.ops.import_scene.gltf(filepath=str(folder / 'ring-gate-2127.glb'))
    # As in the city loader, remove the whole barrier, including both child meshes.
    rail = bpy.data.objects['Ring_LandingRail']
    for obj in [*rail.children_recursive, rail]:
        bpy.data.objects.remove(obj, do_unlink=True)
    assert not any('LandingRail' in obj.name for obj in bpy.context.scene.objects)


def sun(loc, energy, color):
    bpy.ops.object.light_add(type='SUN', location=loc)
    ob = bpy.context.object
    ob.rotation_euler = (-ob.location).to_track_quat('-Z', 'Y').to_euler()
    ob.data.energy = energy
    ob.data.angle = .14
    ob.data.color = color


# Round-trip the batched city GLB before creating the standalone assembly.
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(folder / 'orbital-r8.glb'))
add_entrance()
bpy.ops.export_scene.gltf(filepath=str(out / 'Giant-Ring-R8.glb'), export_animations=False)

# Preserve editable, unbatched groups and UVs for the Blender version.
bpy.ops.wm.open_mainfile(filepath=str(folder / 'orbital-r8.blend'))
add_entrance()
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.render.resolution_percentage = 100
scene.render.resolution_x = scene.render.resolution_y = 1400
scene.cycles.samples = 16
scene.cycles.max_bounces = 4
scene.cycles.use_denoising = False
scene.world = bpy.data.worlds.new('Tokyo Bay')
scene.world.color = (.49, .72, 1.0)
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
sun((-120, -145, 235), 3.6, (1, .88, .735))
sun((120, 110, 160), 1.64, (.87, .95, 1))
for name, pos, target in (
        ('Front', (-221, -416, 155), (-6, 0, 98)),
        ('Rear', (-233, 410, 164), (-6, 0, 98)),
        ('Terraces', (-79, -46, 155), (-66, -19, 153)),
        ('Garden', (-117, -90, 97), (-94, -15, 88))):
    bpy.ops.object.camera_add(location=pos)
    cam = bpy.context.object
    cam.name = name
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 61
    cam.data.clip_end = 1800
scene.camera = bpy.data.objects['Front']
scene.render.filepath = '//Front.png'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(out / 'Giant-Ring-R8.blend'), compress=True)

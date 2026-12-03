"""Q03-A drawer housing: split the two projecting vehicle drawers into moving groups (rotation motion, 2026-12-03).

The model has no builder; this edits the saved .blend in place and re-exports the GLB, so it is idempotent:
  /Applications/Blender.app/Contents/MacOS/Blender -b drawer-housing-2127.blend --factory-startup --python-exit-code 1 -P split_drawers.py

Each drawer becomes an empty q03a_drawer_<k> (k 0 = the -X drawer at level 2, 1 = the +X drawer at level 4) at the bottom
centre of its front (Blender X centre, Y -11.65, Z bottom), holding the drawer shell, its overhead telescoping rails, slide
shoes, encoders and mounts; inside it q03a_car_<k> (at the car's wheel contact, Y centre of the deck) holds the egg pod in
that drawer. The masts and encoder strips on the facade stay static. The runtime (src/rotationMotion.ts) lowers each drawer
down its masts to the street and rolls the car out onto the forecourt and back.

Re-export: asset collection only (the presentation collection is excluded), Y up, modifiers applied, no texture coordinates
(the model has no textures). The first re-export (2026-12-03) has the same nodes, meshes, materials and triangles as the
2026-11 GLB; a few curve-derived meshes (posts, balusters, headlamps) carry fewer split-normal seam vertices.
"""
import os

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(bpy.data.filepath))
ROOT = 'Q03_A_Drawer_Car_Housing'
ASSET_COLLECTION = 'Q03-A • Drawer Car Housing'


def world_box(ob):
    pts = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    return Vector(min(p[i] for p in pts) for i in range(3)), Vector(max(p[i] for p in pts) for i in range(3))


def belongs(ob):
    """Drawer parts by name; egg pods only the two parked inside a drawer (in front of the facade, Y < -9.5)."""
    if ob.name.startswith(('Projecting drawer', 'Drawer overhead')):
        return 'drawer'
    if ob.name.startswith('Egg pod') and world_box(ob)[1].y < -9.5:
        return 'car'
    return None


def empty(name, parent, location, col):
    ob = bpy.data.objects.get(name) or bpy.data.objects.new(name, None)
    if ob.name not in col.objects:
        col.objects.link(ob)
    ob.parent = parent
    ob.matrix_parent_inverse = Matrix.Identity(4)
    ob.matrix_world = Matrix.Translation(location)
    ob.empty_display_size = 1.5
    return ob


def reparent(ob, parent):
    world = ob.matrix_world.copy()
    ob.parent = parent
    ob.matrix_parent_inverse = Matrix.Identity(4)
    ob.matrix_world = world


def main():
    root = bpy.data.objects[ROOT]
    assert root.matrix_world == Matrix.Identity(4), 'root must stay at the origin'
    col = bpy.data.collections[ASSET_COLLECTION]
    groups = {0: {'drawer': [], 'car': []}, 1: {'drawer': [], 'car': []}}
    for ob in list(col.all_objects):
        kind = belongs(ob)
        if kind:
            lo, hi = world_box(ob)
            groups[0 if (lo.x + hi.x) / 2 < 0 else 1][kind].append(ob)
    for k, g in groups.items():
        shell = [world_box(ob) for ob in g['drawer'] if ob.name.startswith('Projecting drawer • silver housing')]
        assert len(shell) == 1 and len(g['car']) >= 5, (k, len(shell), len(g['car']))
        lo, hi = shell[0]
        drawer = empty('q03a_drawer_%d' % k, root, Vector(((lo.x + hi.x) / 2, -11.65, lo.z)), col)
        car_lo = Vector(min(world_box(ob)[0][i] for ob in g['car']) for i in range(3))
        car_hi = Vector(max(world_box(ob)[1][i] for ob in g['car']) for i in range(3))
        car = empty('q03a_car_%d' % k, drawer, Vector(((car_lo.x + car_hi.x) / 2, (car_lo.y + car_hi.y) / 2, car_lo.z)), col)
        for ob in g['drawer']:
            reparent(ob, drawer)
        for ob in g['car']:
            reparent(ob, car)
        print('q03a_drawer_%d' % k, len(g['drawer']), 'parts, car', len(g['car']), 'parts, drawer origin', tuple(round(v, 2) for v in drawer.location))
    bpy.ops.wm.save_mainfile()
    bpy.ops.object.select_all(action='DESELECT')
    for ob in col.all_objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, 'drawer-housing-2127.glb'), export_format='GLB', use_selection=True,
                              export_yup=True, export_apply=True, export_texcoords=False, export_extras=False)


main()

"""Review renders and GLB check for the Q06-C strata tower (EEVEE, one sun, fixed cameras, building only).

  Blender -b --factory-startup --python-exit-code 1 -P review_strata_tower.py -- <out_dir> [--cams main,closeA,...]
      renders main / closeA / closeB / joint (lift at rest, mid-descent), top (plan, lift hidden) and the four lift states on the main
      camera: state_approach, state_descend, state_landing (locator lights on), state_gone, plus the 2 x 2 states.png.
  Blender -b --factory-startup --python-exit-code 1 -P review_strata_tower.py -- --check
      imports the GLB into an empty scene and prints bounds, plan size, materials, runtime nodes, rotor pivots, tris, bytes.

A plain world colour and the sun are staging only, not in the GLB; no ground plane (owner 2026-11-30).
In a live Blender (MCP) session: stage(), then set_state(name) and use_cam(name).
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
BLEND = os.path.join(HERE, 'q06c-strata-tower-2127.blend')
GLB = os.path.join(HERE, 'q06c-strata-tower-2127.glb')
# Blender coordinates (x, y = -three z, z up): (location, look-at, lens mm; 0 = orthographic).
CAMERAS = {
    'main': ((50, -118, 46), (0, 0, 41), 34),             # target angle: front and +X side, slightly above
    'closeA': ((-9, -31, 2.6), (1, -11, 4.6), 22),
    'closeB': ((30, -34, 27), (14, -13, 47), 24),
    'joint': ((38, -36, 30), (15, -12, 40), 28),
    'top': ((0, 0, 200), (0, 0, 0), 0),
}
RES = {'main': (1448, 1086), 'closeA': (1448, 1086), 'closeB': (1448, 1086), 'joint': (1448, 1086), 'top': (1400, 1100)}
STATES = {  # lift location (slab bottom centre), lift shown, slab locator lights
    'approach': ((0, 30, 77), True, False),
    'descend': ((0, 0, 70), True, False),
    'landing': ((0, 0, 66.0), True, True),
    'gone': ((0, 0, 70), False, False),
}


def _world(sc):
    world = bpy.data.worlds.new('q06c_review_world')
    sc.world = world
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (.62, .68, .74, 1)
    bg.inputs['Strength'].default_value = .45


def _glare(sc):
    """Compositor bloom on emissive lights only (threshold above sunlit white)."""
    try:
        ng = bpy.data.node_groups.get('q06c_review_comp') or bpy.data.node_groups.new('q06c_review_comp', 'CompositorNodeTree')
        ng.nodes.clear()
        if not ng.interface.items_tree:
            ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
        rl, go = ng.nodes.new('CompositorNodeRLayers'), ng.nodes.new('NodeGroupOutput')
        gl = ng.nodes.new('CompositorNodeGlare')
        gl.inputs['Type'].default_value = 'Bloom'
        gl.inputs['Highlights Threshold'].default_value = 3.0
        gl.inputs['Strength'].default_value = .8
        gl.inputs['Size'].default_value = .5
        ng.links.new(rl.outputs['Image'], gl.inputs['Image'])
        ng.links.new(gl.outputs['Image'], go.inputs[0])
        sc.compositing_node_group = ng
    except Exception as e:                                                     # other compositor API: no bloom
        print('glare skipped:', e)


def stage():
    """Sun, plain world, bloom and a camera. Idempotent."""
    sc = bpy.context.scene
    for ob in list(bpy.data.objects):
        if ob.name.startswith('review_'):
            bpy.data.objects.remove(ob, do_unlink=True)
    try:
        sc.render.engine = 'BLENDER_EEVEE'
    except TypeError:
        sc.render.engine = 'BLENDER_EEVEE_NEXT'
    sc.view_settings.view_transform = 'AgX'
    looks = [i.identifier for i in sc.view_settings.bl_rna.properties['look'].enum_items]
    sc.view_settings.look = next((k for k in looks if 'Medium High' in k), 'None')
    _world(sc)
    _glare(sc)
    sun = bpy.data.objects.new('review_sun', bpy.data.lights.new('review_sun', 'SUN'))
    sun.data.energy = 5.0
    sun.data.angle = math.radians(1.5)
    sun.rotation_euler = Vector((.35, .8, -.6)).to_track_quat('-Z', 'Y').to_euler()   # from the land side, upper left
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('review_cam', bpy.data.cameras.new('review_cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    use_cam('main')
    set_state('descend')


def use_cam(name):
    sc = bpy.context.scene
    cam = sc.camera
    pos, tgt, lens = CAMERAS[name]
    cam.location = pos
    cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.clip_end = 3000
    if lens:
        cam.data.type = 'PERSP'
        cam.data.lens = lens
    else:
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = 70
    sc.render.resolution_x, sc.render.resolution_y = RES[name]


def _show(ob, on):
    for o in [ob, *ob.children_recursive]:
        o.hide_render = o.hide_viewport = not on


def set_state(name):
    loc, shown, glow = STATES[name]
    lift = bpy.data.objects.get('q06c_lift')
    if not lift:
        return
    lift.location = loc
    _show(lift, shown)
    g = bpy.data.objects.get('q06c_slab_glow')
    if g:
        g.hide_render = g.hide_viewport = not (shown and glow)


def panel(paths, out):
    """2 x 2 sheet of the four state renders (numpy inside Blender)."""
    import numpy as np
    ims = []
    for p in paths:
        im = bpy.data.images.load(p)
        w, h = im.size
        ims.append(np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4))
        bpy.data.images.remove(im)
    h, w = ims[0].shape[:2]
    pad = 8
    sheet = np.ones((2 * h + pad, 2 * w + pad, 4), dtype=np.float32)
    for i, a in enumerate(ims):                                                # images are stored bottom row first
        r, c = 1 - i // 2, i % 2
        sheet[r * (h + pad):r * (h + pad) + h, c * (w + pad):c * (w + pad) + w] = a
    img = bpy.data.images.new('q06c_states', 2 * w + pad, 2 * h + pad, alpha=True)
    img.pixels[:] = sheet.ravel()
    img.filepath_raw = out
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)
    return out


def render(out, name, cam, state):
    sc = bpy.context.scene
    use_cam(cam)
    set_state(state)
    sc.render.filepath = os.path.join(out, name + '.png')
    bpy.ops.render.render(write_still=True)
    return sc.render.filepath


def check():
    """Reimport the GLB into an empty scene and report what the city loader will get."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    obs = [o for o in bpy.data.objects if o.type == 'MESH']
    lift = bpy.data.objects.get('q06c_lift')
    lift_set = set(lift.children_recursive) if lift else set()
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    blo, bhi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    tris = 0
    for o in obs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo, hi = Vector(map(min, lo, w)), Vector(map(max, hi, w))
            if o not in lift_set:
                blo, bhi = Vector(map(min, blo, w)), Vector(map(max, bhi, w))
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
    rotors = sorted((o for o in bpy.data.objects if o.name.startswith('q06c_rotor_')), key=lambda o: o.name)
    pivot_err = 0.0
    for o in rotors:                                                           # pivot on the axis: verts centred round 0
        xs = [v.co.x for v in o.data.vertices]
        ys = [v.co.y for v in o.data.vertices]
        pivot_err = max(pivot_err, abs((max(xs) + min(xs)) / 2), abs((max(ys) + min(ys)) / 2))
    emis = {}
    for name in ('q06c_navlight', 'q06c_slab_glow'):
        o = bpy.data.objects.get(name)
        if o and o.data.materials:
            b = next(n for n in o.data.materials[0].node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
            emis[name] = tuple(round(v, 3) for v in b.inputs['Emission Color'].default_value[:3])
    size = bhi - blo
    print('@@CHECK@@', {
        'glb_bytes': os.path.getsize(GLB), 'meshes': len(obs), 'materials': len(bpy.data.materials), 'tris': tris,
        'bounds_building_blender': [tuple(round(v, 2) for v in blo), tuple(round(v, 2) for v in bhi)],
        'building_size_xyz': tuple(round(v, 2) for v in size),
        'plan_within_56x38': size.x <= 56 and size.y <= 38,
        'bounds_with_lift_blender': [tuple(round(v, 2) for v in lo), tuple(round(v, 2) for v in hi)],
        'lift': (tuple(round(v, 2) for v in lift.location) if lift else None,
                 lift.parent.name if lift and lift.parent else None),
        'lift_children': len(lift_set),
        'rotors': len(rotors), 'rotor_parent': rotors[0].parent.name if rotors else None,
        'rotor_pivot_max_offset_m': round(pivot_err, 4),
        'navlight': bpy.data.objects.get('q06c_navlight') is not None,
        'slab_glow': bpy.data.objects.get('q06c_slab_glow') is not None,
        'emission_linear': emis,
        'roots': [o.name for o in bpy.data.objects if o.parent is None],
    })


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if '--check' in argv:
        check()
        return
    out = argv[0] if argv else os.path.join(HERE, 'review')
    cams = argv[argv.index('--cams') + 1].split(',') if '--cams' in argv else ['main', 'closeA', 'closeB', 'joint', 'top']
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    stage()
    os.makedirs(out, exist_ok=True)
    for cam in cams:
        render(out, cam, cam, 'gone' if cam == 'top' else 'descend')                 # plan view without the lift
    if '--no-states' not in argv:
        paths = [render(out, 'state_' + s, 'main', s) for s in STATES]
        paths.append(panel(paths, os.path.join(out, 'states.png')))
        print('@@STATES@@', paths)


if __name__ == '__main__':
    main()

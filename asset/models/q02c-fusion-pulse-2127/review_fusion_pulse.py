"""Review renders and GLB check for the Q02-C fusion pulse plant (EEVEE, one sun, fixed cameras).

  Blender -b --factory-startup --python-exit-code 1 -P review_fusion_pulse.py -- <out_dir> [--cams main,closeA,...]
      renders main / closeA / closeB / joint / top (static: gaps dark) and the four runtime states into <out_dir>:
      state_rest, state_pulse, state_flash, state_current (main camera), the 2 x 2 sheet states.png, and
      state_current_closeB (the current strips seen close).
  Blender -b --factory-startup --python-exit-code 1 -P review_fusion_pulse.py -- --check
      imports the GLB into an empty scene and prints bounds, materials, runtime nodes, emissive colours, tris, bytes.

A plain world colour, one neutral ground plane (for contact shadows) and the sun are staging only (not in the GLB);
the model is the building alone, no site or background. In a live Blender (MCP) session: stage(), then
set_state(name) and point the scene camera with use_cam(name).
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
BLEND = os.path.join(HERE, 'q02c-fusion-pulse-2127.blend')
GLB = os.path.join(HERE, 'q02c-fusion-pulse-2127.glb')
# Blender coordinates (x, y = -three z, z up): (location, look-at, lens mm).
CAMERAS = {
    'main': ((0, -152, 52), (0, 0, 9), 31),             # target.png angle (~16 deg down), whole length in
    'closeA': ((-13, -19.5, 1.25), (2, 0, 15.5), 16),
    'closeB': ((104, -60, 16), (66, -6, 17), 30),
    'joint': ((30, -22, 6), (22, 0, 14), 24),
    'top': ((0, -.5, 260), (0, -.5, 0), 0),
}
RES = {'main': (1600, 900), 'closeA': (1448, 1086), 'closeB': (1448, 1086), 'joint': (1448, 1086), 'top': (1600, 900)}
STATES = {  # pulse X (+-), gap glow centre X (+-) or None, chamber seams lit, flash, current
    'rest': (57.0, None, False, False, False),
    'pulse': (32.0, 32.0, False, False, False),
    'flash': (3.0, 3.0, True, True, False),
    'current': (57.0, None, False, False, True),
}


def _sky(sc):
    """Plain neutral world (building-only review: no sky, sea or skyline)."""
    world = bpy.data.worlds.new('q02c_review_world')
    sc.world = world
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (.62, .68, .74, 1)
    bg.inputs['Strength'].default_value = .45


def _glare(sc):
    """Compositor bloom on the glow only (threshold above sunlit white), so pulses, flash and current read as light."""
    try:
        ng = bpy.data.node_groups.get('q02c_review_comp') or bpy.data.node_groups.new('q02c_review_comp', 'CompositorNodeTree')
        ng.nodes.clear()
        if not ng.interface.items_tree:
            ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
        gi, go = ng.nodes.new('CompositorNodeRLayers'), ng.nodes.new('NodeGroupOutput')
        gl = ng.nodes.new('CompositorNodeGlare')
        gl.inputs['Type'].default_value = 'Bloom'
        gl.inputs['Highlights Threshold'].default_value = 3.0
        gl.inputs['Strength'].default_value = .9
        gl.inputs['Size'].default_value = .6
        ng.links.new(gi.outputs['Image'], gl.inputs['Image'])
        ng.links.new(gl.outputs['Image'], go.inputs[0])
        sc.compositing_node_group = ng
    except Exception as e:                                                     # older/newer compositor API: no bloom
        print('glare skipped:', e)


def _mat(name, rgba, rough=.5, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = rgba
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit:
        bsdf.inputs['Emission Color'].default_value = emit
        bsdf.inputs['Emission Strength'].default_value = strength
    m.diffuse_color = rgba
    return m


def _plane(name, x0, x1, y0, y1, z, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [], [(0, 1, 2, 3)])
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def stage():
    """Sun, plain world, a neutral shadow plane and a camera. Idempotent (old staging objects are replaced)."""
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
    sc.view_settings.exposure = 0.0
    try:
        sc.eevee.use_shadows = True
    except AttributeError:
        pass
    _sky(sc)
    _glare(sc)
    sun = bpy.data.objects.new('review_sun', bpy.data.lights.new('review_sun', 'SUN'))
    sun.data.energy = 5.0
    sun.data.angle = math.radians(1.5)
    sun.rotation_euler = Vector((.45, .75, -.62)).to_track_quat('-Z', 'Y').to_euler()   # from the land side, upper left
    sc.collection.objects.link(sun)
    _plane('review_ground', -400, 400, -400, 400, -.01, _mat('review_ground', (.34, .35, .35, 1), rough=.85))
    cam = bpy.data.objects.new('review_cam', bpy.data.cameras.new('review_cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    use_cam('main')
    set_state('rest')


def use_cam(name):
    sc = bpy.context.scene
    cam = sc.camera
    pos, tgt, lens = CAMERAS[name]
    cam.location = pos
    cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.clip_end = 5000
    if lens:
        cam.data.type = 'PERSP'
        cam.data.lens = lens
    else:
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = 190
    sc.render.resolution_x, sc.render.resolution_y = RES[name]


def _gap_material(centre, seams):
    """Review-only gap glow: lit within 3 m of the pulse on each side (UV u), chamber seams (UV v) when seams."""
    m = bpy.data.materials.new('review_gaps')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (.521, .745, 1.0, 1)
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mix = nt.nodes.new('ShaderNodeMixShader')
    uv = nt.nodes.new('ShaderNodeUVMap')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(uv.outputs['UV'], sep.inputs[0])

    def m_(op, a, b=None, clamp=False):
        n = nt.nodes.new('ShaderNodeMath')
        n.operation = op
        n.use_clamp = clamp
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                nt.links.new(v, n.inputs[i])
        return n.outputs[0]
    x = m_('SUBTRACT', m_('MULTIPLY', sep.outputs['X'], 154.0), 77.0)          # gap X back from u
    near = m_('SUBTRACT', 1.0, m_('DIVIDE', m_('ABSOLUTE', m_('SUBTRACT', m_('ABSOLUTE', x), centre if centre else 999.0)),
                                  4.0), clamp=True)
    tube = m_('SUBTRACT', 1.0, sep.outputs['Y'])
    lit = m_('MAXIMUM', m_('MULTIPLY', near, tube), m_('MULTIPLY', sep.outputs['Y'], 1.0 if seams else 0.0))
    em.inputs['Strength'].default_value = 1.0
    strength = m_('MULTIPLY', lit, 14.0)
    nt.links.new(strength, em.inputs['Strength'])
    nt.links.new(lit, mix.inputs['Fac'])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    m.surface_render_method = 'BLENDED'
    return m


def set_state(name):
    px, gap_c, seams, fl, cur = STATES[name]
    objs = bpy.data.objects
    for role, s in (('q02c_pulse_w', -1), ('q02c_pulse_e', 1)):
        if role in objs:
            objs[role].location.x = s * px
            objs[role].hide_render = objs[role].hide_viewport = name not in ('pulse', 'flash')
    g = objs.get('q02c_gaps')
    if g:
        old = bpy.data.materials.get('review_gaps')
        if old:
            bpy.data.materials.remove(old)
        on = gap_c is not None or seams
        g.hide_render = g.hide_viewport = not on
        if on:
            g.data.materials[0] = _gap_material(gap_c, seams)
    for role, on in (('q02c_flash', fl), ('q02c_current', cur)):
        if role in objs:
            objs[role].hide_render = objs[role].hide_viewport = not on


def panel(paths, out):
    """2 x 2 sheet of the four state renders (numpy inside Blender; no Pillow needed)."""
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
    img = bpy.data.images.new('q02c_states', 2 * w + pad, 2 * h + pad, alpha=True)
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
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    body_lo, body_hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    tris = 0
    for o in obs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo, hi = Vector(map(min, lo, w)), Vector(map(max, hi, w))
            if not o.name.startswith('q02c_flash'):
                body_lo, body_hi = Vector(map(min, body_lo, w)), Vector(map(max, body_hi, w))
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
    runtime = ['q02c_pulse_w', 'q02c_pulse_e', 'q02c_gaps', 'q02c_flash', 'q02c_current']
    emis = {}
    for name in runtime:
        o = bpy.data.objects.get(name)
        if o and o.data.materials:
            b = next(n for n in o.data.materials[0].node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
            emis[name] = tuple(round(v, 3) for v in b.inputs['Emission Color'].default_value[:3])
    print('@@CHECK@@', {
        'glb_bytes': os.path.getsize(GLB), 'meshes': len(obs), 'materials': len(bpy.data.materials), 'tris': tris,
        'bounds_with_flash_blender': [tuple(round(v, 2) for v in lo), tuple(round(v, 2) for v in hi)],
        'bounds_without_flash_blender': [tuple(round(v, 2) for v in body_lo), tuple(round(v, 2) for v in body_hi)],
        'runtime_nodes': {n: (n in bpy.data.objects, tuple(round(v, 2) for v in bpy.data.objects[n].location)
                              if n in bpy.data.objects else None) for n in runtime},
        'runtime_uv': {n: bool(bpy.data.objects[n].data.uv_layers) for n in runtime if n in bpy.data.objects},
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
        render(out, cam, cam, 'rest')
    if '--no-states' not in argv:
        paths = [render(out, 'state_' + s, 'main', s) for s in STATES]
        paths.append(panel(paths, os.path.join(out, 'states.png')))
        paths.append(render(out, 'state_current_closeB', 'closeB', 'current'))
        print('@@STATES@@', paths)


if __name__ == '__main__':
    main()

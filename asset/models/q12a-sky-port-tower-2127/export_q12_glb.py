# Export a Q12 station GLB from named collections only (building and its vehicles; no cameras, lights, cutters or
# review figures), then inspect the written file. Run inside Blender:
#   G = {'__name__': 'lib'}; exec(compile(open(p).read(), p, 'exec'), G); G['export'](['Q12A_sky_port_tower', 'Q12A_pods'], out)
import bpy, json, os, struct

TMP = 'Q12_export_tmp'

def export(collections, out):
    sc = bpy.context.scene
    tmp = bpy.data.collections.get(TMP) or bpy.data.collections.new(TMP)
    if tmp.name not in sc.collection.children:
        sc.collection.children.link(tmp)
    for name in collections:                        # objects only: child collections (Boolean cutters) stay out
        for o in bpy.data.collections[name].objects:
            if o.name not in tmp.objects:
                tmp.objects.link(o)
    vl = bpy.context.view_layer
    def find(lc):
        if lc.collection == tmp:
            return lc
        for ch in lc.children:
            r = find(ch)
            if r:
                return r
    prev = vl.active_layer_collection
    vl.active_layer_collection = find(vl.layer_collection)
    try:
        bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_active_collection=True,
                                  use_active_collection_with_nested=False, use_visible=False, use_renderable=False,
                                  export_apply=True, export_cameras=False, export_lights=False, export_animations=False,
                                  export_yup=True)
    finally:
        vl.active_layer_collection = prev
        for o in list(tmp.objects):                 # the objects stay in their own collections
            tmp.objects.unlink(o)
        bpy.data.collections.remove(tmp)
    return inspect(out)

def inspect(path):
    """Read the GLB JSON chunk: nodes, meshes, materials, triangles, vertex colours, alpha modes, emissive."""
    with open(path, 'rb') as f:
        magic, ver, length = struct.unpack('<III', f.read(12))
        clen, ctype = struct.unpack('<II', f.read(8))
        g = json.loads(f.read(clen))
    acc = g['accessors']
    tris = 0
    vcol = []
    for m in g['meshes']:
        for p in m['primitives']:
            tris += acc[p['indices']]['count'] // 3 if 'indices' in p else acc[p['attributes']['POSITION']]['count'] // 3
            if 'COLOR_0' in p['attributes']:
                vcol.append(m['name'])
    mats = {m['name']: (m.get('alphaMode', 'OPAQUE'), m.get('emissiveFactor'), m.get('extensions', {}).get('KHR_materials_emissive_strength'))
            for m in g.get('materials', [])}
    return dict(path=path, bytes=os.path.getsize(path), magic=hex(magic), nodes=len(g['nodes']),
                node_names=sorted(n['name'] for n in g['nodes']), meshes=len(g['meshes']), tris=tris,
                cameras=len(g.get('cameras', [])), lights=len(g.get('extensions', {}).get('KHR_lights_punctual', {}).get('lights', [])),
                vertex_colour_meshes=vcol, materials=mats)

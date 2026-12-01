# 2127 outfit + gear on the original Polyfork Delivery Courier (CC BY 4.0, see CHANGES.txt). Body, face, skeleton and clips untouched.
import bpy, sys, bmesh
from mathutils import Vector
from collections import Counter
a=sys.argv[sys.argv.index('--')+1:]; src,out=a[0],a[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for n in ('Cube','Icosphere','Camera','Light'):
    o=bpy.data.objects.get(n)
    if o: bpy.data.objects.remove(o)
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE'); mw=arm.matrix_world
B={b.name:(mw@b.head_local, mw@b.tail_local) for b in arm.data.bones}
def lin(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return [x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c]
def lum(c): return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]
def world_verts(o): return [o.matrix_world@v.co for v in o.data.vertices]
def bbox(o):
    P=world_verts(o); return Vector([min(p[i] for p in P) for i in range(3)]),Vector([max(p[i] for p in P) for i in range(3)])
# which way is front? backpack sits behind the spine
bmin,bmax=bbox(bpy.data.objects['attach-back-mesh']); back_y=(bmin.y+bmax.y)/2
FRONT=-1 if back_y>B['Spine2'][0].y else 1
# ---- recolour existing meshes by colour rank (keeps their shading ratios)
def recolour(name, ranks, default=None, clamp=(0.5,1.15)):
    o=bpy.data.objects[name]; d=o.data.color_attributes[0].data
    cnt=Counter(tuple(round(x,3) for x in e.color[:3]) for e in d); ranked=[c for c,_ in cnt.most_common()]
    L0=max(lum(ranked[0]),1e-4)
    for e in d:
        k=tuple(round(x,3) for x in e.color[:3]); i=ranked.index(k)
        tgt=ranks.get(i,default)
        if tgt is None: continue
        r=1.0 if i in ranks and i>0 else min(clamp[1],max(clamp[0],lum(e.color[:3])/L0))
        e.color=(*[min(1,x*r) for x in tgt],1)
    return ranked
info={}
info['coat']=recolour('attach-coat-mesh',{0:lin('DDE3E6'),1:lin('3A4A5C')},default=lin('3A4A5C'))
info['bottom']=recolour('attach-bottom-mesh',{0:lin('2F3A48')},default=lin('2F3A48'))
info['feet']=recolour('attach-feet-mesh',{0:lin('E9ECEE'),1:lin('41C8DA')},default=lin('B9C2C8'))
info['hat']=recolour('attach-hat-mesh',{0:lin('3A4A5C')},default=lin('2B3644'))
# backpack: orange box -> white delivery shell, its panel -> cyan screen, straps stay dark
bk=bpy.data.objects['attach-back-mesh']; d=bk.data.color_attributes[0].data
cnt=Counter(tuple(round(x,3) for x in e.color[:3]) for e in d)
for e in d:
    c=e.color[:3]; r,g,b=c
    if r>g*1.8 and r>0.2: e.color=(*lin('E6EAED'),1)          # orange shell
    elif lum(c)>0.08: e.color=(*lin('41C8DA'),1)                # display panel
info['back']=cnt.most_common(4)
# ---- new parts
def mat(name,hexc,emit=0.0,rough=.45):
    m=bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes=True
    p=m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(*lin(hexc),1); p.inputs['Roughness'].default_value=rough
    if emit: p.inputs['Emission Color'].default_value=(*lin(hexc),1); p.inputs['Emission Strength'].default_value=emit
    return m
WHITE=mat('gear_white','E6EAED'); DARK=mat('gear_dark','26303B',rough=.6); GLOW=mat('gear_glow','5FE3F2',emit=2.0); VISOR=mat('gear_visor','7FE6F5',emit=0.6,rough=.15)
def part(name,center,size,bone,material,bevel=0.0,seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1,location=center); o=bpy.context.object; o.name=name; o.scale=size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        md=o.modifiers.new('bv','BEVEL'); md.width=bevel; md.segments=seg; md.limit_method='NONE'
        bpy.ops.object.modifier_apply(modifier='bv')
    o.data.materials.append(material)
    vg=o.vertex_groups.new(name=bone); vg.add(list(range(len(o.data.vertices))),1.0,'REPLACE')
    mwo=o.matrix_world.copy(); o.parent=arm; o.matrix_world=mwo
    md=o.modifiers.new('Armature','ARMATURE'); md.object=arm
    return o
# parcel pod replaces the paper bag (same hand, same place)
bmin,bmax=bbox(bpy.data.objects['attach-lefthand-mesh']); c=(bmin+bmax)/2; s=bmax-bmin
bpy.data.objects.remove(bpy.data.objects['attach-lefthand-mesh'])
pod=Vector((s.x*0.62,s.y*0.62,s.z*0.62))
part('gear_parcel',c,pod,'LeftHand',WHITE,bevel=0.035,seg=3)
part('gear_parcel_band',c,(pod.x*1.02,pod.y*1.04,0.018),'LeftHand',GLOW)
# backpack status light strip on its outer face
bmin,bmax=bbox(bk); bc=(bmin+bmax)/2; outer=bmax.y if FRONT<0 else bmin.y
part('gear_pack_light',Vector((bc.x,outer-FRONT*0.004,bc.z+ (bmax.z-bmin.z)*0.32)),((bmax.x-bmin.x)*0.7,0.012,0.022),'Spine2',GLOW)
# AR visor across the eyes
body=next(o for o in bpy.data.objects if o.type=='MESH' and o.name not in ('attach-hair-mesh','attach-hat-mesh') and not o.name.startswith(('attach-','gear_')))
eye=(B['Face_EyeL'][0]+B['Face_EyeR'][0])/2
P=[p for p in world_verts(body) if abs(p.z-eye.z)<0.05 and abs(p.x)<0.12]
facefront=(min(p.y for p in P) if FRONT<0 else max(p.y for p in P))
headw=max(p.x for p in P)-min(p.x for p in P)
part('gear_visor',Vector((0,facefront+FRONT*0.012,eye.z+0.004)),(headw*1.04,0.012,0.04),'Head',VISOR,bevel=0.005)
part('gear_visor_arm_L',Vector((headw*0.52,facefront-FRONT*0.05,eye.z+0.004)),(0.012,0.11,0.014),'Head',DARK)
part('gear_visor_arm_R',Vector((-headw*0.52,facefront-FRONT*0.05,eye.z+0.004)),(0.012,0.11,0.014),'Head',DARK)
# wrist terminal on the right forearm (left hand carries the parcel)
wh,wt=B['RightHand']; fh,ft=B['RightForeArm']; u=(wh-fh).normalized(); wc=wh-u*0.07
coat=bpy.data.objects['attach-coat-mesh']; bodyP=world_verts(body)+world_verts(coat)
R=[p for p in bodyP if abs((p-wc).dot(u))<0.03 and ((p-wc)-u*(p-wc).dot(u)).length<0.12]
ry=max(abs(p.y-wc.y) for p in R) if R else 0.05; rz=max(abs(p.z-wc.z) for p in R) if R else 0.05
part('gear_wrist',wc,(0.055,ry*2+0.016,rz*2+0.016),'RightForeArm',DARK,bevel=0.008)
part('gear_wrist_screen',wc+Vector((0,0,rz+0.009)),(0.045,ry*1.3,0.006),'RightForeArm',GLOW)
# knee braces dropped (R4: weights sheared between the legs)
print('INFO',FRONT,{k:(v[:3] if isinstance(v,list) else v) for k,v in info.items()})
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_animations=True,
    export_animation_mode='ACTIONS', export_skins=True, export_vertex_color='ACTIVE',
    export_copyright='Based on "Delivery Courier" by Polyfork (https://polyfork.dev/asset/delivery-courier-327e30), CC BY 4.0. Modified for city2127: 2127 outfit colours, parcel pod, AR visor, wrist terminal.')
print('EXPORTED',out)

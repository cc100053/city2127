"""Orbital Metropolis R1. blender -b -t 4 -P build_orbital.py
Ring-local metres, front +Z. The existing portal is loaded separately by the city.
"""
from math import asin, cos, pi, sin, sqrt
from pathlib import Path
from random import Random
import sys

import bpy

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
from geo_helpers import Acc, bullnose, cyl, finish_mesh, material, obox, rrect_pts, sweep
from build_ring_body import gate_cutter, transfer_cut
from build_ring_transfer import build_transfer
from build_kit import Prop, tree

rng = Random(2127)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
root = bpy.data.collections.new('Orbital')
scene.collection.children.link(root)
palette = {
    'ivory': (.89, .865, .79, 1), 'ledge': (.72, .704, .64, 1),
    'windows': (.083, .138, .175, 1), 'bronze': (.35, .245, .15, 1),
    'metal': (.31, .41, .47, 1), 'crystal': (.38, .72, .88, .26),
    'field': (.49, .87, 1, 1), 'grove': (.099, .223, .047, 1),
    'lime': (.235, .39, .09, 1),
}
mats = {k: material('orbital_' + k, v, .24 if k in ('crystal', 'windows') else .46,
                    v if k == 'field' else None, 2) for k, v in palette.items()}
parts = {k: Acc() for k in mats}


def flush(label):
    for k, acc in parts.items():
        if acc.v:
            root.objects.link(finish_mesh(label + '_' + k, acc, mats[k]))
            parts[k] = Acc()


def base():
    # Keep the pilot's skewed road and transfer hall cuts up to the new residential datum.
    # The lowest five storeys wrap the existing lobby and track tunnel.
    for level in range(5):
        y = level*4.6
        for key, start, end, d in (('ledge', y, y+.72, 21), ('windows', y+.72, y+4.6, 18.5)):
            for side in (-1,1):
                rows = []
                for j in range(13):
                    h = start+(end-start)*j/12
                    inner = sqrt(max(0, 73.09**2-(90-h)**2))
                    outer = sqrt(104**2-(90-h)**2)
                    rows.append([(side*x,h,z) for x,z in ((inner,-d),(outer,-d),(outer,d),(inner,d))])
                loft(key,rows)
    for side in (-1,1):
        rim(side,101,4,-.15,23.035,22.41)
    for i, key in enumerate(('ivory','ledge','windows')):
        obj = finish_mesh('Foot_'+key, parts[key], mats[key])
        parts[key] = Acc()
        root.objects.link(obj)
        gate = gate_cutter(key, i * .06)
        scene.collection.objects.link(gate)
        recess = transfer_cut('ceramic')
        bpy.context.view_layer.objects.active = obj
        for cutter in (gate, recess):
            mod = obj.modifiers.new('Trim', 'BOOLEAN')
            mod.operation, mod.object, mod.use_self = 'DIFFERENCE', cutter, True
            bpy.ops.object.modifier_apply(modifier=mod.name)
        for cutter in (gate, recess):
            bpy.data.objects.remove(cutter, do_unlink=True)
    build_transfer(root)


def loft(key, rows):
    n = len(rows[0])
    end = n * (len(rows) - 1)
    faces = [(i+j, i+(j+1)%n, i+n+(j+1)%n, i+n+j)
             for i in range(0, end, n) for j in range(n)]
    parts[key].solid([v for row in rows for v in row],
                     faces + [tuple(reversed(range(n))), tuple(range(end, end+n))])


def rim(side, radius, width, y0, y1, depth, key='ivory'):
    # Chamfered extrusions terminate on the horizontal cuts at each connector.
    a, b = (asin((y-90)/radius) for y in (y0, y1))
    rows = []
    for i in range(65):
        t = a + (b-a-asin(9/radius))*i/64
        row = []
        for dr, z in ((0,-depth+.55), (.55,-depth), (width-.55,-depth), (width,-depth+.55),
                      (width,depth-.55), (width-.55,depth), (.55,depth), (0,depth-.55)):
            r = radius + dr
            h = r*sin(t)
            if y0 < 90:
                h = (y0-90) + (y1-y0)*i/64
            elif i == 0:
                h = y0-90
            elif i == 64:
                h = sqrt(r*r-8.6**2)
            row.append((side*sqrt(max(0, r*r-h*h)), 90+h, z))
        rows.append(row)
    loft(key, rows)


def residence(side, bottom, top, outer, upper):
    # Slice the crescent on level storey planes. Floors narrow at the shoulders.
    def span(y):
        return sqrt(max(0, 74**2-(y-90)**2)), sqrt(max(0, (outer-1)**2-(y-90)**2))

    def slice_band(key, low, high, d):
        rows = []
        for j in range(5):
            y = low + (high-low)*j/4
            l, r = span(y)
            l = max(9.1 if upper else 0, l)
            rows.append([(side*x, y, z) for x,z in ((l,-d),(r,-d),(r,d),(l,d))])
        loft(key, rows)

    count = round((top-bottom)/4.2)
    step = (top-bottom)/count
    for i in range(count):
        y = bottom + step*i
        slice_band('ledge', y, y+.63, 21)
        slice_band('windows', y+.63, y+step, 17.6)
        l, r = span(y+step/2)
        for face in (-1, 1):
            for x in range(int(max(l+2, 10)), int(r-1), 3):
                obox(parts['bronze'], (side*x, y+step/2, face*17.68), (.18, step-.1, .26))
            for x in range(int(max(span(y)[0]+3, 13)), int(span(y)[1]-3), 7):
                if rng.random() < .56:
                    obox(parts[rng.choice(('grove','lime'))], (side*x, y+1, face*20), (4.2,.78,1.35))
    slice_band('ivory', top-.01, top+.73, 21.2)
    if upper:
        obox(parts['ivory'], (side*9, (top+163)/2, 0), (1.1,top-162,42.8))
    rim(side, 73, 2.8, bottom-.21 if upper else 22.955, 163 if upper else top+.91, 22.5)
    rim(side, outer-4, 4, bottom-.19 if upper else 23.035, 90+outer-4 if upper else top+.84, 22.5)
    if upper:
        # Recessed soffit track with a pair of field guides on the inner radius.
        start = asin((bottom-90)/73)
        for z, half, r, key in ((0, 9, 72.91, 'metal'), (-8,.28,72.8,'field'), (8,.28,72.8,'field')):
            edge = .002 if key == 'field' else 0
            back = 73.25 if key == 'metal' else 73.12
            angles = [start+edge + (1.45-start-2*edge)*i/48 for i in range(49)]
            loft(key, [[(side*rr*cos(a), 90+rr*sin(a), depth)
                        for rr, depth in ((r,z-half),(r,z+half),(back,z+half),(back,z-half))]
                       for a in angles])
    else:
        # Projecting lounge on the lower arc, clear of the central arrival bridge.
        x = side*48 if side < 0 else 78
        h = 19.8 if side < 0 else 40.6
        drum('ivory',x,22,10,h,h+.85)
        drum('windows',x,22,9,h+.82,h+4.6)
        drum('ledge',x,22,10,h+4.56,h+5.4)
    flush(('Upper' if upper else 'Lower') + ('West' if side < 0 else 'East'))


def drum(key, x, z, r, low, high, shift=0):
    acc = Acc()
    cyl(acc, x, z, r, low, high, 48)
    parts[key]._push([(a+shift*(y-low)/(high-low), b, y) for a,b,y in acc.v], acc.f)


def connector(x, low, high, shift):
    drum('crystal', x, 0, 10, low, high, shift)
    for i in range(12):
        t = i*pi/6
        drum('metal', x+8.6*cos(t), 8.6*sin(t), .27, low+.03, high-.03, shift)
    for y, dx in ((low,0),(high,shift)):
        drum('metal', x+dx, 0, 11, y-.47, y+.47)
        drum('field', x+dx, 0, 11.2, y-.16, y+.16)


def pavilion(side, floor, levels, half):
    x = side*(73+half)
    def plate(key, y, h, inset):
        sweep(parts[key], lambda k: rrect_pts(x, 0, half-inset, 22-inset, (8,)*4, 8, k),
              bullnose(y, y+h, min(.36,h*.35), 2))

    for i in range(levels+1):
        y = floor + 5.2*i
        plate('ivory', y, 1.1, .15*(i%2))
        if i < levels:
            plate('windows', y+1.02, 4.24, 3)
        for face in (-1,1):
            for dx in (-half*.5,half*.5):
                obox(parts['grove'], (x+dx,y+1.46,face*20), (half*.63,.75,1.75))
    if side < 0:
        for a,b in ((1,2),(3,2)):
            loft('ivory', [[(x+dx, floor+5.2*k+h, z + (.16 if a==1 else 0)) for h,z in ((0,20),(0,23),(1,23),(1,20))]
                           for dx,k in ((-17,a),(17 if a==1 else 16,b))])
    for j in range(9):
        p = Prop('Garden')
        tree(rng.uniform(1.05,1.85), 5)(p)
        for key, acc in p.acc.items():
            dst = {'kit_leaf_a':'grove','kit_leaf_b':'lime','kit_bark':'bronze'}[key]
            parts[dst]._push([(a+x+(j%5-2)*half*.33,b+(14 if j<5 else -14),c+y+1.1)
                              for a,b,c in acc.v], acc.f)
    for h, dx, z in ((floor+10.4, side*12, 25), (137, side*89-x, 24)):
        drum('ivory', x+dx,z,10,h-1.25,h+.08)
        drum('metal', x+dx,z,8.8,h+.02,h+.23)
        drum('field', x+dx,z,6.7,h+.21,h+.33)
    flush('GardenWest' if side < 0 else 'GardenEast')


base()
for s, low, high, floor, levels, half, radius in (
        (-1,59,121,76,4,25,105), (1,69,115,86,2,20,98)):
    residence(s,23,low,105,False)
    residence(s,high,90+radius-2,radius,True)
    pavilion(s,floor,levels,half)
    connector(s*86,low+.73,floor,s*5)
    connector(s*91,floor+levels*5.2+1.1,high,-s*5)
    drum('metal',s*78,-22,3.3,41.1,145.9)
    drum('crystal',s*78,-22,4,41,146)
    for y in range(43,146,5):
        drum('ivory',s*78,-22,4.1,y+.12,y+.52)
    flush('LinkWest' if s < 0 else 'LinkEast')
# A rounded glass gallery joins the two different roof heights.
for key, r, a, b in (('crystal', 0, -9.4, 9.4), ('metal', .16, -8, -7.5),
                     ('metal', .16, 7.5, 8), ('field', .23, -.24, .24)):
    profile = rrect_pts(0, 172, 22+r, 9+r, (7,)*4, 10)
    loft(key, [[(x,y,z) for z,y in profile] for x in (a,b)])
obox(parts['ivory'], (0,163.5,0), (18.7,.68,36))
flush('Crown')
# Unwrap by mesh so each section can take a dedicated finish in later rounds.
bpy.ops.object.select_all(action='DESELECT')
for obj in root.objects:
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=.002)
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.select_set(False)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'orbital-r1.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=str(HERE/'orbital-r1.glb'), collection='Orbital',
                          export_format='GLB', export_yup=True, export_apply=True)

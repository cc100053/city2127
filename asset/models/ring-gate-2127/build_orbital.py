"""Orbital Metropolis R8. blender -b -t 4 -P build_orbital.py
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
from modules import Ctx, ROLES, facet_blob, facet_tree, kit_prop, leaf_card, limb

rng = Random(2127)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
root = bpy.data.collections.new('Orbital')
scene.collection.children.link(root)
palette = {
    'ivory': (.89, .865, .79, 1), 'ledge': (.72, .704, .64, 1),
    'windows': (.083, .138, .175, 1), 'bronze': (.64, .48, .29, 1),
    'metal': (.175, .30, .365, 1), 'crystal': (.38, .72, .88, .26),
    'field': (.49, .87, 1, 1), 'beacon': (.51,.87,1,1), 'grove': (.035, .164, .058, 1),
    'maple': (.63, .108, .042, 1), 'sage': (.147, .353, .13, 1),
    'timber': (.52, .252, .111, 1), 'home': (.23, .354, .395, 1),
    'glass': (.38, .69, .77, .36), 'pearl': (.83, .805, .724, 1),
    'lime': (.31, .515, .078, 1),
}
mats = {k: material('orbital_' + k, v, .24 if k in ('crystal', 'windows') else .46,
                    v if k in ('field','beacon') else None, .48) for k, v in palette.items()}
parts = {k: Acc() for k in mats}


def flush(label):
    for k, acc in parts.items():
        if acc.v:
            root.objects.link(finish_mesh(label + '_' + k, acc, mats[k]))
            parts[k] = Acc()


def setback(x, y, z):
    # DECKS cuts obliquely across the west foot. Its highest roof is below 46 m.
    # Keep front elevations intact and taper back to the full section above it.
    if z >= 0 or y>=48:
        return z
    plane = 13.8 if y>=23 and x<0 else -4.2-.276*x
    return max(z, plane - max(0,y-46)*26)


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
                    inner = sqrt(max(.000025, 73.09**2-(90-h)**2))
                    outer = sqrt(104**2-(90-h)**2)
                    edge = setback(side*inner,h,-d)+(.12 if key=='windows' else 0)
                    if side>0:
                        # Return to constant depth ahead of the skew tunnel cutter.
                        bend = max(inner+.15,30.08)
                        outline = ((inner,edge),(bend,setback(bend,h,-d)),(30.23,-d),
                                   (outer,-d),(outer,d),(inner,d))
                    else:
                        outline = ((-inner,edge),(-outer,setback(-outer,h,-d)+(.12 if key=='windows' else 0)),
                                   (-outer,d),(-inner,d))
                    rows.append([(x,h,z) for x,z in outline])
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
    # Balcony gardens flank the bridge. Keep its approach and skew road gate clear.
    for x in (-4,3):
        box('ivory',x,8.48,19,1,16.91,3)
    for i in range(4):
        y = i*4.6+.72
        for x in (-44,-36,-28,-20,-12,13,21):
            for dx in (-3.75,0,3.75):
                box('bronze',x+dx,y+1.94,18.57,.11,3.88,.18)
            box('pearl',x,y+3.61,18.68,7.95,.17,.35)
            if (i+x)%3:
                box('home',x,y+1.85,18.53,6.93,2.76,.09)
            bed(x,y,20,6.9,1,(x+i)%3==0)
    flush('Arrival')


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
            x = side*sqrt(max(0, r*r-h*h))
            rear = setback(x,90+h+.43 if 44<h+90<48 else 90+h,-depth)-.29
            row.append((x, 90+h, rear+z+depth if z<0 else z))
        rows.append(row)
    loft(key, rows)
    # The stabilisers feed a narrow guide along both rims, interrupted at each gap.
    if y1>24:
        for face, a, b in ((1,6,5),(-1,1,2)):
            seam = []
            for row in rows:
                left,right = row[a],row[b]
                seam.append([(left[0]+(right[0]-left[0])*f,
                              left[1]+(right[1]-left[1])*f,left[2]+face*t)
                             for f,t in ((.26,-.09),(.46,-.09),(.46,.06),(.26,.06))])
            for i,adj in ((0,1),(-1,-2)):
                seam[i] = [tuple(a+.035*(b-a) for a,b in zip(u,v))
                           for u,v in zip(seam[i],seam[adj])]
            loft('field',seam)


def box(key, x, y, z, w, h, d):
    obox(parts[key], (x,y,z), (w,h,d))


def garden_kit():
    roles = dict.fromkeys(ROLES, parts['pearl']) | parts
    roles.update(wood=parts['timber'], slate=parts['metal'], white=parts['pearl'], green=parts['sage'])
    return Ctx(roles, rng)


def cafe(x, y, z):
    kit_prop(garden_kit(),'cafe_set',x,y,z)
    for side in (-1,1):
        box('metal',x+.8*side,y+.423,z,.392,.047,.392)
        box('metal',x+.98*side,y+.48,z,.03,.075,.38)


def bed(x, y, z, width, face, pine=False):
    box('pearl',x,y+.305,z,width,.61,1.13)
    box('grove',x,y+.586,z,width-.24,.081,.73)
    count = max(2,round(width/.95))
    for i in range(count):
        bx = x+width*((i+.5)/count-.5)
        h = rng.uniform(.28,.67)
        role = rng.choices(['grove','sage','lime','maple'],[29,42,26,3])[0]
        shape = Random(rng.random())
        # Preserve the original six-sided kit clump's 14 draws per planting position.
        for _ in range(13):
            rng.random()
        facet_blob(parts[role],(bx,y+.59+h*.46,z),(.73,h*1.15,.57),shape,7,3)
        if i%3==0:
            for j in range(5):
                leaf_card(parts['lime'],(bx,y+.615,z+.38*face),
                          ((j-2)*.35,1,.26*face),rng.uniform(.47,.89),.14)
    if rng.random()<.36:
        for i in range(3):
            # The petioles follow the same straight, leaning stem as the leaf roots.
            length = rng.uniform(.94,2.03)
            sway = rng.uniform(-.25,.25)
            def point(t):
                return (x+.32*i+t*sway, y+.76-length*t, z+face*(.53+.52*t))
            limb(parts['sage'],[point(0),point(1)],.033,.025,5)
            n = max(2,int(length/.22))
            for j in range(n):
                direction = ((-1)**j*rng.uniform(.5,1),-1,face*rng.uniform(.3,.8))
                size = rng.uniform(.22,.33)
                leaf_card(parts['sage'],point((j+.5)/n),direction,size,.52*size,.12,(0,0,face))
    if pine:
        # Windswept, layered crown kept under the next soffit.
        limb(parts['timber'],[(x,y+.6,z),(x-.21,y+1.45,z),(x+.34,y+2.69,z)],.105,.054,6)
        for dx,h,w in ((-.56,1.63,.8),(.67,2.02,.87),(.04,2.43,.61),(.36,2.75,.74)):
            facet_blob(parts['grove' if h<2.4 else 'sage'],(x+dx,y+h,z),(w,.32,.61),rng)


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
            rows.append([(side*x, y, setback(side*x,y,z)+(.17 if key=='windows' and z<0 else 0)) for x,z in ((l,-d),(r,-d),(r,d),(l,d))])
        loft(key, rows)

    count = round((top-bottom)/4.2)
    step = (top-bottom)/count
    for i in range(count):
        y = bottom + step*i
        depth = 21.85 if upper else 22.1 + 2.8*(1-i/count)
        slice_band('ivory', y, y+.58, depth)
        slice_band('windows', y+.58, y+step, 16.55)
        # Recessed sliders and open loggias, fitted to the narrower end of the storey.
        left = max(9.55, *(sqrt(max(0, 75.7**2-(h-90)**2)) for h in (y+.58,y+step)))
        right = min(sqrt(max(0,(outer-3.7)**2-(h-90)**2)) for h in (y+.58,y+step))
        if right-left < 2:
            continue
        bays = max(1, round((right-left)/7.8))
        width = (right-left)/bays
        for face in (-1, 1):
            if face<0 and y<48 and side<0:
                continue
            dock = upper and face==1 and i==(4 if side<0 else 5)
            center = side*(left+right)/2
            box('timber', center,y+step-.08,face*18.95,right-left,.16,4.84)
            runs = [(left,73.4),(78.6,right)] if dock else [(left,right)]
            for a,b in runs:
                if b>a:
                    box('glass',side*(a+b)/2,y+1.16,face*(depth-.19),b-a,1.13,.085)
                    box('bronze',side*(a+b)/2,y+1.75,face*(depth-.19),b-a-.05,.09,.12)
            for end in (left, right):
                box('glass',side*end,y+1.14,face*(depth+16.4)/2,.085,1.15,depth-16.78)
            box('bronze',center,y+step-.24,face*16.75,right-left,.14,.22)
            for j in range(bays):
                x = side*(left+(j+.5)*width)
                h = step-.74
                mid = y+.58+h/2
                box('timber', x-side*(width/2-.14),mid,face*18.1,.18,h-.015,2.32 if dock else 3.24)
                box('home' if rng.random()<.43 else 'metal',x,mid,face*16.61,width-.4,h-.12,.14)
                for u in (-.46,-.12,.19,.46):
                    box('bronze',x+side*width*u,mid,face*16.75,.09,h-.045,.14)
                if not dock and width>4 and rng.random()<(.69 if upper else .84):
                    bed(x,y+.58,face*(depth-.87),width*.7,face,rng.random()<.27)
                if width>6 and not dock and rng.random()<.24:
                    kit_prop(garden_kit(),rng.choice(('bench','potted_plant')),x+side*width*.235,
                             y+.58,face*18.84,pi if face<0 else 0)
    slice_band('ivory', top-.01, top+.56, 21.95)
    if upper:
        obox(parts['ivory'], (side*9, (top+163)/2, 0), (1.1,top-161.95,43.95))
    rim(side, 73, 2.8, bottom-.21 if upper else 22.955, 163 if upper else top+.91, 23.65)
    rim(side, outer-4, 4, bottom-.19 if upper else 23.035, 90+outer-4 if upper else top+.84, 23.65)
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
    cyl(acc, x, z, r, low, high, 12 if r < .5 else 36)
    parts[key]._push([(a+shift*(y-low)/(high-low), b, y) for a,b,y in acc.v], acc.f)


def hoop(key, x, z, radius, width, y, height):
    sweep(parts[key], lambda k: [(x+(radius-k)*cos(j*pi/18),z+(radius-k)*sin(j*pi/18))
                                for j in range(36)],
          [(0,y),(0,y+height),(width,y+height),(width,y)], (False,False), True)


def connector(x, low, high, shift):
    drum('crystal', x, 0, 10, low, high, shift)
    for i in range(12):
        t = i*pi/6
        drum('metal', x+8.6*cos(t), 8.6*sin(t), .27, low+.03, high-.03, shift)
    for t in (.21,.79):
        y = low + (high-low)*t
        hoop('ivory',x+shift*t,0,10.65,1.22,y-.32,.64)
        hoop('field',x+shift*t,0,10.76,.16,y-.08,.16)
    drum('field',x,0,1.25,low+.11,high-.11,shift)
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
            plate('windows', y+1.02, 4.24, 5.8)
            # A glazed winter garden projects from the café. Let the terrace read through it.
            plate('timber', y+5.02, .2, 1.05)
            for face in (-1,1):
                for dx in range(-8,9,4):
                    box('metal' if (dx//4+i)%4==0 else 'home',x+dx,y+3.02,face*16.24,3.9,3.91,.13)
                    box('bronze',x+dx+1.96,y+3.07,face*17.83,.1,3.94,.13)
                    if dx:
                        box('crystal',x+dx,y+3.045,face*17.81,3.91,3.91,.055)
                        box('timber',x+dx,y+1.57,face*16.85,3.55,.93,.78)
                        box('pearl',x+dx,y+2.06,face*16.85,3.65,.082,.87)
                        box('bronze',x+dx,y+4.57,face*17.02,.045,1.03,.045)
                        drum('home',x+dx,face*17.02,.32,y+3.91,y+4.1)
                        for j in range(3):
                            box('timber',x+dx-1.67+j*.19,y+3.535,face*16.75,.093,3.01,.61)
                box('bronze',x-9.96,y+3.07,face*17.83,.1,3.94,.13)
                box('pearl',x,y+4.79,face*17.79,19.98,.14,.18)
                for dx in (-half+2,half-2):
                    drum('ivory',x+dx,face*10,.43,y+.95,y+5.26)
        # A continuous glass perimeter. Leave the two promenade thresholds open.
        for face in (-1,1):
            span = 20 if side<0 and face==1 and i in (1,2) else 2*half-15
            if face == 1 and i == levels:
                span = 11
            if i < levels:
                for j in range(-3,4):
                    box('timber',x+face*(half-5.81),y+3.05,j*2.65,.42,3.95,.17)
            box('glass',x-(side*5 if i==levels and face==1 else 0),y+1.65,face*21.63,span,1.1,.09)
            box('bronze',x-(side*5 if i==levels and face==1 else 0),y+2.21,face*21.63,span-.08,.08,.14)
            box('glass',x+face*(half-.5),y+1.65,0,.1,1.1,27)
    if side < 0:
        # Two independent 2.4 m walks cross in elevation, separated in plan.
        for a,b,z in ((1,2,23.55),(2,1,26.65)):
            for key,h0,h1,w,d in (('ivory',-.55,0,2.7,0),('timber',-.62,-.54,2.3,0),
                                   ('glass',0,1.1,.08,-1.24),('glass',0,1.1,.08,1.24),
                                   ('bronze',1.095,1.18,.12,-1.24),('bronze',1.095,1.18,.12,1.24)):
                loft(key, [[(x+dx,floor+5.2*k+1.1+h,z+d+t)
                            for h,t in ((h0,-w/2),(h0,w/2),(h1,w/2),(h1,-w/2))]
                           for dx,k in ((-11.02 if key=='bronze' else -11,a),(11.02 if key=='bronze' else 11,b))])
            for dx,k in ((-12.5,a),(12.5,b)):
                h = floor+5.2*k+1.1
                end = z+1.35
                box('ivory',x+dx,h-.325,(end+20)/2,2.994,.64,end-20)
                box('glass',x+dx,h+.55,end-.05,2.95,1.1,.1)
                box('bronze',x+dx,h+1.12,end-.05,2.99,.08,.15)
                box('bronze',x+dx*1.116,h+1.118,(end+21)/2,.14,.078,end-21.03)
                box('glass',x+dx*1.116,h+.548,(end+21)/2,.1,1.087,end-21.05)
    for i in range(levels):
        h = floor+5.2*i+1.1
        for face in (-1,1):
            for dx in (-6.8,6.8):
                cafe(x+dx,h,face*18.58)
                bed(x+dx*1.16,h,face*20.91,3.87,face,i%2==0)
            cafe(x-2.84,h,face*19.35)
            # Cantilevered louvres follow the recessed café frontage.
            for dx in (-8,8):
                box('bronze',x+dx,h+3.72,face*18,.14,.33,2.54)
            for j in range(3):
                box('timber',x,h+3.56,face*(18.09+j*.37),18,.14,.28)
            kit_prop(garden_kit(),'potted_plant',x+2.55,h,face*18.53)
            for dz in (-8.6,0,8.6):
                kit_prop(garden_kit(),'bench',x+face*(half-3),h,dz,face*pi/2)
    roof = floor+5.2*levels+1.1
    for face in (-1,1):
        for dx in (-11,0,11):
            z = face*14.25
            bed(x+dx,roof,z,8.6,face)
            for j in (-2,2):
                h = rng.uniform(3.4,5.6)
                facet_tree(garden_kit(),(x+dx+j,roof+.58,z),h,h*.365,'timber',
                           ('grove','sage') if dx or j<0 else ('maple','maple'),6)
    # Rooftop and upper landing. Back the upper spur into the residential slab.
    upper = 121 if side<0 else 115
    step = (90+(105 if side<0 else 98)-2-upper)/17
    level = upper+step*(4 if side<0 else 5)+.58
    for h,cx in ((floor+levels*5.2+1.1,x+side*8),(level,side*76)):
        z = 30
        box('ivory',cx,h-.45,22.8,5.4,.88,6.4)
        for sign in (-1,1):
            box('glass',cx+sign*2.55,h+.51,22.6,.14,1.1,2.25)
        drum('ivory',cx,z,7.8,h-1.1,h-.09)
        drum('metal',cx,z,7.43,h-.12,h)
        drum('metal',cx,z,5.9,h-1.63,h-1)
        hoop('field',cx,z,7.86,.11,h-.71,.21)
        hoop('beacon',cx,z,5,.24,h-.015,.13)
        hoop('pearl',cx,z,5.42,.12,h-.02,.06)
        for j in range(12):
            a = pi*j/6
            box('pearl',cx+6.3*cos(a),h+.035,z+6.3*sin(a),.28,.07,.28)
    flush('GardenWest' if side < 0 else 'GardenEast')


base()
for s, low, high, floor, levels, half, radius in (
        (-1,59,121,76,4,17.25,105), (1,69,115,86,2,20,98)):
    residence(s,23,low,105,False)
    residence(s,high,90+radius-2,radius,True)
    pavilion(s,floor,levels,half)
    connector(s*86,low+.73,floor,s*5)
    connector(s*91,floor+levels*5.2+1.1,high,-s*5)
    shaft = s*77
    drum('crystal',shaft,-26,2.7,48.06,141.49)
    for sign in (-1,1):
        box('metal',shaft+sign*2.54,94.8,-26,.44,93.8,.85)
        box('field',shaft+sign*2.54,94.8,-26.46,.12,93.6,.1)
    stops = [floor+5.2*i+1.1 for i in range(levels+1)]
    for a,b in ((23,low),(high,90+radius-2)):
        n = round((b-a)/4.2)
        stops.extend(a+(b-a)*i/n+.58 for i in range(n) if 48<a+(b-a)*i/n<139)
    for h in stops:
        hoop('ivory',shaft,-26,2.95,.59,h-.42,.406)
        box('ivory',shaft,h-.29,-22,4,.51,4.4)
    for h in (48,141.5):
        drum('metal',shaft,-26,2.96,h-.36,h+.34)
    flush('LinkWest' if s < 0 else 'LinkEast')
    start = min(stops)
    drum('home',shaft,-26,1.93,start,start+3)
    for h in (start,start+3):
        drum('field',shaft,-26,2.04,h-.12,h+.12)
    flush('CarWest' if s<0 else 'CarEast')
# A rounded glass gallery joins the two different roof heights.
profile = rrect_pts(0,172,22,9,(7,)*4,10)
loft('crystal', [[(x,y,z) for z,y in profile] for x in (-9.4,9.4)])
for x in (-8,-4,0,4,8):
    # Only the shell of each transverse frame, keeping views through the gallery.
    for j,(z,y) in enumerate(profile):
        z2,y2 = profile[(j+1)%len(profile)]
        loft('field' if x==0 else 'ivory',
             [[(x+dx,172+(h-172)*scale,d*scale) for dx,scale in
               ((-.14,.98),(.14,.98),(.14,1.012),(-.14,1.012))]
              for h,d in ((y,z),(y2,z2))])
for face in (-1,1):
    for j in (-6,-2,2,6):
        box('bronze',j,172,face*22,.13,4,.22)
for h in (163.6,168.1,172.6,177.1):
    box('ivory',0,h,0,18.7,.5,36 if h<177 else 32)
    for face in (-1,1):
        box('timber',0,h+.44,face*16,17,.42,1)
flush('Crown')
# Keep UVs in the editable source for later finishes. No texture data in the city.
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
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'orbital-r8.blend'), compress=True)
# Batch opaque detail by finish on the export copy. Preserve edit groups in the blend,
# principal contours for inspection, transparent sorting and the moving mechanisms.
for key in ('metal','bronze','timber','pearl','lime','maple','sage','grove','windows','home','field','ledge'):
    batch = [o for o in root.objects if o.active_material == mats[key] and not o.name.startswith('Car')]
    if len(batch)>1:
        for obj in batch:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = batch[0]
        bpy.ops.object.join()
        batch[0].name = 'District_'+key
        batch[0].select_set(False)
bpy.ops.export_scene.gltf(filepath=str(HERE/'orbital-r8.glb'), collection='Orbital',
                          export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_texcoords=False)

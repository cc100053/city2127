"""Window depth where the camera comes close (round 4): the hotel facade close-ups and the hotel lobbies.

Far away the shared z27_glazing_WIN / z27_block_WIN textures carry floors and window bands (city_mats.GRID); geometry
is added only here, on faces read off the masterplan:
  guest panes  every single modelled window pane of the Hilton guest wings (glazing face, vertical, 0.8 .. 16 m2, facing
               out): a reveal surround 0.15 m deep (head, jambs) so the glass reads set back, a projecting sill with its
               drip, and a centre mullion on panes wider than 1.8 m;
  lobbies      the ground-floor glass of the Hilton and Grand Nikko lobbies (glazing face, bottom below 3 m, top below
               15 m, larger than 4 m2): a 0.2 m-deep mullion every 1.8 m, a transom at door head height, a dark kick
               plate and a head band.
The Grand Nikko tower's own panes already sit in modelled reveals (masterplan 'Window reveals and dark metal'), the
Hilton main block behind its balconies; neither gets more.
"""
import math

import bpy
from mathutils import Vector

import z27_geom as G
import z27_kit as K

PANE_GROUPS = {'hilton': ('Guest glazing', 'guest glazing')}
LOBBY_GROUPS = ('hilton', 'nikko')
SKIP_OBJ = ('Main_Curved_Hotel',)
FW, FD = .09, .15            # surround width / depth


def faces(o, mat='z27_glazing_WIN'):
    me = o.data
    names = [m.name if m else '' for m in me.materials]
    vs = me.vertices
    cx = sum(v.co.x for v in vs) / max(1, len(vs))
    cy = sum(v.co.y for v in vs) / max(1, len(vs))
    for p in me.polygons:
        if names[p.material_index] != mat or abs(p.normal.z) > .2:
            continue
        n = Vector((p.normal.x, p.normal.y, 0))
        if n.length < .5:
            continue
        n.normalize()
        c = Vector(p.center)
        if n.dot(Vector((c.x - cx, c.y - cy, 0))) < 0:      # faces into the wing: a pane's back or inner side
            continue
        t = Vector((-n.y, n.x, 0))
        pts = [vs[i].co for i in p.vertices]
        us = [(q - c).dot(t) for q in pts]
        zs = [q.z for q in pts]
        yield dict(c=c, n=n, t=t, u0=min(us), u1=max(us), z0=min(zs), z1=max(zs), area=p.area)


def at(f, u, d, z):
    return tuple(f['c'] + f['t'] * u + f['n'] * d) [:2] + (z,)


def pane(b, g, f):
    rev, sill, mul = b.a(g, 'panel_warm'), b.a(g, 'panel_white'), b.a(g, 'alu_frame')
    t, n = f['t'], f['n']
    w, h = f['u1'] - f['u0'], f['z1'] - f['z0']
    um, zm = (f['u0'] + f['u1']) / 2, (f['z0'] + f['z1']) / 2
    for u in (f['u0'] - FW / 2, f['u1'] + FW / 2):
        G.box(rev, at(f, u, FD / 2, zm + FW / 2), tuple(t * (FW / 2)), tuple(n * (FD / 2)), (0, 0, h / 2 + FW / 2), faces={'+y', '+x', '-x'})
    G.box(rev, at(f, um, FD / 2, f['z1'] + FW / 2), tuple(t * (w / 2)), tuple(n * (FD / 2)), (0, 0, FW / 2), faces={'+y', '-z'})
    G.box(sill, at(f, um, FD / 2 + .05, f['z0'] - .04), tuple(t * (w / 2 + FW + .05)), tuple(n * (FD / 2 + .05)), (0, 0, .04),
          faces={'+y', '+z', '-z', '+x', '-x'})
    if w > 1.8:
        G.box(mul, at(f, um, .03, zm), tuple(t * .03), tuple(n * .03), (0, 0, h / 2), faces={'+y', '+x', '-x'})
        return 2
    return 1


def lobby(b, g, f):
    fr, dark = b.a(g, 'alu_frame'), b.a(g, 'alu_dark')
    t, n = f['t'], f['n']
    w, h = f['u1'] - f['u0'], f['z1'] - f['z0']
    um = (f['u0'] + f['u1']) / 2
    k = max(1, round(w / 1.8))
    for i in range(k + 1):
        u = f['u0'] + w * i / k
        G.box(fr, at(f, u, .1, f['z0'] + h / 2), tuple(t * .05), tuple(n * .1), (0, 0, h / 2), faces={'+y', '+x', '-x'})
    zt = f['z0'] + min(3.0, h * .6)
    G.box(fr, at(f, um, .08, zt), tuple(t * (w / 2)), tuple(n * .08), (0, 0, .07), faces={'+y', '+z', '-z'})
    G.box(dark, at(f, um, .06, f['z0'] + .18), tuple(t * (w / 2)), tuple(n * .06), (0, 0, .18), faces={'+y', '+z'})
    G.box(fr, at(f, um, .12, f['z1'] - .1), tuple(t * (w / 2 + .05)), tuple(n * .12), (0, 0, .1), faces={'+y', '-z', '+z'})
    return k + 1


def build(M, coll):
    rep = {}
    obs = []
    for grp in set(PANE_GROUPS) | set(LOBBY_GROUPS):
        b = K.B(M)
        g = f'WIN27_{grp}'
        n_p = n_l = n_m = 0
        for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.get('z27_group') == grp]:
            if o.name.startswith(('ENTRY27_', 'FACADE27_', 'WALK27_', 'ROOF27_', 'WIN27_')):
                continue
            guest = grp in PANE_GROUPS and any(k in o.name for k in PANE_GROUPS[grp]) and not o.name.startswith(SKIP_OBJ)
            for f in faces(o):
                if grp in LOBBY_GROUPS and f['z0'] < 3.0 and f['z1'] < 15.0 and f['area'] > 4.0:
                    n_m += lobby(b, g, f)
                    n_l += 1
                elif guest and .8 <= f['area'] <= 16.0 and f['z0'] >= 3.0:
                    pane(b, g, f)
                    n_p += 1
        parts = [(gg, ro, a) for (gg, ro), a in b.parts.items() if a.f]
        tris = 0
        if parts:
            ob = K.merged_mesh(g, parts, M, coll, None)
            ob['z27_group'] = grp
            obs.append(ob)
            tris = sum(a.count_tris() for _, _, a in parts)
        rep[grp] = dict(guest_panes_framed=n_p, lobby_faces=n_l, lobby_mullions=n_m, tris=tris)
    return obs, rep

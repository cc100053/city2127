"""Load a 2027 site's site.py (its constants for check/render/overlap) and the masterplan cut rules.

site.py contract (each site folder): TAG, NAME_PREFIX, ZONE, GLB, BLEND, ANCHOR, ANCHOR_DESC, EXPECT_BBOX
(x0, x1, y0, y1, z0, z1, tol), PROBES {name: (x, y, z_expected, z_from)}, BUDGET, CUTS (see below), LOT_OBJECTS,
SHOTS {key: [(camera, stem, (w, h))]}, EVIDENCE (folder name under ~/city2127-evidence), REPLACE_NOTES.

A cut is {'name', 'poly': [(x, y), ...] world, 'z': (zmin, zmax) or None, 'objects': [names] or None,
'islands': [names]} - masterplan faces whose centre lies inside the polygon (and z range, and object list) go;
objects named in 'islands' lose whole connected islands whose centre lies inside.
"""
import importlib.util
import os


def load(path):
    spec = importlib.util.spec_from_file_location('z27_site_cfg', path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    mod.HERE = os.path.dirname(os.path.abspath(path))
    return mod


def point_in_poly(p, poly):
    x, y = p[0], p[1]
    inside = False
    n = len(poly)
    for i in range(n):
        x0, y0 = poly[i]
        x1, y1 = poly[(i + 1) % n]
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0 + 1e-12) + x0:
            inside = not inside
    return inside


def face_cut(cut, obname, c):
    """Does masterplan face centre c (x, y, z) of object obname fall under this cut?"""
    if cut.get('objects') is not None and obname not in cut['objects']:
        return False
    if obname in cut.get('islands', []):
        return False
    z = cut.get('z')
    if z is not None and not (z[0] <= c[2] <= z[1]):
        return False
    return point_in_poly(c, cut['poly'])

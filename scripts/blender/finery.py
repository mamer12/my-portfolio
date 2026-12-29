"""Cap, shawl, jewellery, sandals and the ringlets of the beard. Everything is fitted to the body it is given."""
import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import cloth

TAU = 2 * math.pi


def tube(path, radius, sides=8, closed=False, twist=0.0, lobes=0, depth=0.0, repeat=1.0):
    """A cord along `path`. `radius(t)`; `lobes` and `twist` make it a twisted rope."""
    verts, faces, uvs = [], [], []
    count = len(path)
    for i, p in enumerate(path):
        ahead = path[(i + 1) % count] if closed or i < count - 1 else path[i]
        behind = path[i - 1] if closed or i > 0 else path[i]
        along = (ahead - behind).normalized()
        a = along.cross(Vector((0.31, 0.95, 0.05))).normalized()
        b = along.cross(a)
        t = i / max(1, count - 1)
        for s in range(sides + 1):
            turn = s / sides * TAU
            r = radius(t) * (1 + depth * math.cos(lobes * turn + twist * t))
            verts.append(p + a * math.cos(turn) * r + b * math.sin(turn) * r)
            uvs.append((s / sides, t * repeat))
    for i in range(count if closed else count - 1):
        for s in range(sides):
            c, d = i * (sides + 1) + s, ((i + 1) % count) * (sides + 1) + s
            faces.append((c, c + 1, d + 1, d))
    return verts, faces, uvs


def gather(name, pieces):
    verts, faces, uvs = [], [], []
    for v, f, u in pieces:
        shift = len(verts)
        verts += v
        uvs += u
        faces += [tuple(i + shift for i in face) for face in f]
    return cloth.sheet(name, verts, faces, uvs)


def crown_of(skin, eye):
    """How far the skull reaches in each direction, its middle and its top."""
    points = np.array([v.co for v in skin.data.vertices])
    level = points[(points[:, 2] > eye + 0.03) & (np.abs(points[:, 0]) < 0.078)]
    centre = np.array([0.0, (level[:, 1].min() + level[:, 1].max()) / 2])
    return centre, (lambda a: np.max((level[:, :2] - centre) @ np.array([math.sin(a), -math.cos(a)]))), points[:, 2].max()


def headband(skin, eye):
    centre, reach, _ = crown_of(skin, eye)
    rows = []
    for row in range(3):
        path = []
        for k in range(56):
            a = k / 56 * TAU
            d = reach(a) + 0.009
            path.append(Vector((centre[0] + math.sin(a) * d, centre[1] - math.cos(a) * d, eye + 0.05 + row * 0.008 + 0.012 * math.cos(a))))
        rows.append(tube(path, lambda t: 0.005, sides=6, closed=True, repeat=6))
    return gather("headband", rows)


def turban(skin, eye):
    """A long cloth wound round and round a cap: each turn is a soft roll, crossing the last over the brow."""
    centre, reach, top = crown_of(skin, eye)
    pieces = []
    turns = 9
    for i in range(turns):
        t = i / (turns - 1)
        path = []
        cross = 0.02 * (1 if i % 2 else -1) * (1 - t * 0.6)
        for k in range(60):
            a = k / 60 * TAU
            swell = 0.012 + 0.03 * math.sin(math.pi * min(1, 0.18 + t * 0.72))
            d = (reach(a) + swell) * (1 - 0.62 * t**2.6)
            z = eye + 0.046 + (top - eye - 0.03) * t + cross * math.sin(a) - 0.018 * (1 - math.cos(a)) * (1 - t)
            path.append(Vector((centre[0] + math.sin(a) * d, centre[1] - math.cos(a) * d, z)))
        pieces.append(tube(path, lambda _, t=t: 0.0165 - 0.003 * t, sides=10, closed=True, twist=TAU * 3, lobes=5, depth=0.09, repeat=5))
    # the cap that closes the top
    cap_verts, cap_faces, cap_uvs = ball(Vector((centre[0], centre[1] + 0.006, top - 0.028)), 0.075, 8, 28, 0.72)
    pieces.append((cap_verts, cap_faces, cap_uvs))
    # the loose end, hanging behind the shoulder
    tail = []
    back = centre[1] + reach(math.pi)
    for r in range(15):
        t = r / 14
        for k in range(7):
            across = (k / 6 - 0.5) * (0.05 + 0.03 * t)
            tail.append(Vector((0.028 + across, back + 0.03 + 0.012 * math.sin(k * 1.6) * (0.4 + t) + 0.03 * math.sin(t * 2.2), eye + 0.05 - 0.27 * t)))
    faces = [(r * 7 + k, r * 7 + k + 1, r * 7 + k + 8, r * 7 + k + 7) for r in range(14) for k in range(6)]
    pieces.append((tail, faces, [(k / 6, r / 14 * 3) for r in range(15) for k in range(7)]))
    return gather("turban", pieces)


def slice_of(thing, point, normal, near=0.12):
    """The outline of the body where a plane cuts it, as (point, outward) in order, close to `point`."""
    mesh = bmesh.new()
    mesh.from_mesh(thing.data)
    far = [f for f in mesh.faces if (f.calc_center_median() - point).length > near * 1.6]
    bmesh.ops.delete(mesh, geom=far, context="FACES")
    cut = bmesh.ops.bisect_plane(mesh, geom=mesh.verts[:] + mesh.edges[:] + mesh.faces[:], plane_co=point, plane_no=normal)["geom_cut"]
    spots = [g.co.copy() for g in cut if isinstance(g, bmesh.types.BMVert) and (g.co - point).length < near]
    mesh.free()
    middle = sum(spots, Vector()) / len(spots)
    a = normal.cross(Vector((0.2, 0.9, 0.3))).normalized()
    b = normal.cross(a).normalized()
    spots.sort(key=lambda p: math.atan2((p - middle).dot(b), (p - middle).dot(a)))
    return [(p, (p - middle).normalized()) for p in spots]


def ring(outline, radius, lift):
    return tube([p + n * lift for p, n in outline], lambda t: radius, sides=6, closed=True)


def bracelets(skin, bones):
    """A broad gold cuff on each wrist and a band above each elbow."""
    pieces = []
    for side in ("l", "r"):
        elbow, wrist, shoulder = bones[f"lowerarm_{side}"], bones[f"hand_{side}"], bones[f"upperarm_{side}"]
        for a, b, spots in ((elbow, wrist, (0.72, 0.755, 0.79, 0.825, 0.86)),):
            way = (b - a).normalized()
            for i, t in enumerate(spots):
                outline = slice_of(skin, a.lerp(b, t), way, 0.06)
                pieces.append(ring(outline, 0.0062 if i in (0, 4) else 0.0048, 0.0035))
    return gather("bracelets", pieces)


def sandals(skin, bones, laced=True):
    """Straps over the foot and up the shin, and a sole."""
    straps, soles = [], []
    for side in ("l", "r"):
        ankle, ball, knee = bones[f"foot_{side}"], bones[f"ball_{side}"], bones[f"calf_{side}"]
        shin = (knee - ankle).normalized()
        for i, up in enumerate((0.03, 0.085, 0.14, 0.195, 0.25) if laced else (0.03,)):
            tilt = Vector((0, 0.42 * (-1) ** i, 0))
            for sign in (1, -1) if 0 < i < 4 else (1,):
                straps.append(ring(slice_of(skin, ankle + shin * up, (shin + tilt * sign * (0 < i < 4)).normalized(), 0.085), 0.0036, 0.0022))
        forward = Vector((ball.x - ankle.x, ball.y - ankle.y, 0)).normalized()
        for at, lean in ((0.35, 0.5), (0.8, 0.15), (1.05, 0.0)):
            spot = ankle.lerp(ball, at)
            straps.append(ring(slice_of(skin, spot, (forward + Vector((0, 0, lean))).normalized(), 0.09), 0.004, 0.0022))
        under = np.array([v.co for v in skin.data.vertices if v.co.z < 0.03 and v.co.x * ankle.x > 0])
        middle = Vector((*under[:, :2].mean(0), 0))
        across = Vector((forward.y, -forward.x, 0))
        rim = []
        for k in range(36):
            way = forward * math.cos(k / 36 * TAU) + across * math.sin(k / 36 * TAU)
            reach = max((under[:, 0] - middle.x) * way.x + (under[:, 1] - middle.y) * way.y)
            rim.append(middle + way * reach)
        # the outline by support is convex; the waist of the foot is drawn in a little
        verts = [Vector((p.x, p.y, z)) for z in (0.004, -0.007, 0.004, -0.007) for p in rim] + [middle + Vector((0, 0, 0.004)), middle + Vector((0, 0, -0.007))]
        faces = [(k, (k + 1) % 36, 36 + (k + 1) % 36, 36 + k) for k in range(36)] + [(144, 72 + (k + 1) % 36, 72 + k) for k in range(36)] + [(145, 108 + k, 108 + (k + 1) % 36) for k in range(36)]
        soles.append((verts, faces, [(v.x * 4, v.y * 4) for v in verts]))
    return gather("sandals", straps + soles)


def earrings(skin, eye):
    pieces = []
    points = [v.co for v in skin.data.vertices if -0.075 < v.co.z - eye < 0.03]
    for side in (1, -1):
        edge = max(p.x * side for p in points)
        lobe = min((p for p in points if p.x * side > edge - 0.012), key=lambda p: p.z)
        hang = lobe + Vector((side * 0.002, 0, -0.011))
        pieces.append(tube([hang + Vector((0, math.sin(k / 18 * TAU) * 0.0125, math.cos(k / 18 * TAU) * 0.0125)) for k in range(18)], lambda t: 0.0024, 6, closed=True))
        for k in range(-2, 3):
            bead = hang + Vector((0, math.sin(k * 0.45) * 0.0155, -math.cos(k * 0.45) * 0.0155))
            pieces.append(ball(bead, 0.0032))
    return gather("earrings", pieces)


def ball(centre, r, rows=5, columns=8, squash=1.0):
    verts, faces, uvs = [], [], []
    for i in range(rows + 1):
        for k in range(columns + 1):
            u, v = k / columns * TAU, i / rows * math.pi
            verts.append(centre + Vector((math.sin(v) * math.cos(u), math.sin(v) * math.sin(u), math.cos(v) * squash)) * r)
            uvs.append((k / columns, i / rows))
    for i in range(rows):
        for k in range(columns):
            a = i * (columns + 1) + k
            faces.append((a, a + columns + 1, a + columns + 2, a + 1))
    return verts, faces, uvs


def cap(skin, eye, columns=168):
    """A domed cap with a thick rolled brim, worked in lozenges, like the one the kings of Babylon wore."""
    points = np.array([v.co for v in skin.data.vertices])
    crown = points[points[:, 2] > eye][:, 2].max()
    level = points[(points[:, 2] > eye + 0.03) & (np.abs(points[:, 0]) < 0.078)]
    centre = np.array([0.0, (level[:, 1].min() + level[:, 1].max()) / 2])

    def reach(a):
        return np.max((level[:, :2] - centre) @ np.array([math.sin(a), -math.cos(a)]))

    def place(a, d, z):
        # tipped back a little
        return Vector((centre[0] + math.sin(a) * d, centre[1] - math.cos(a) * d, z - 0.02 * (1 - math.cos(a))))

    low, high = eye + 0.043, eye + 0.099
    brim, dome = ([], [], []), ([], [], [])
    rows = 18
    for r in range(rows + 1):
        t = r / rows
        for c in range(columns + 1):
            a = c / columns * TAU
            bulge = 0.017 * math.sin(math.pi * t) ** 0.55
            u, v = c / columns * 14, t * 2 - 1
            lozenge = abs(abs((u % 1) - 0.5) * 2 - abs(v * 1.25))
            groove = -0.0042 * max(0, 1 - lozenge / 0.2) if 0.12 < t < 0.88 else 0.0012
            brim[0].append(place(a, reach(a) + 0.004 + bulge + groove, low + (high - low) * t))
            brim[2].append((c / columns * 4, t))
    rows2 = 12
    for r in range(rows2 + 1):
        t = r / rows2
        for c in range(columns + 1):
            a = c / columns * TAU
            d = (reach(a) + 0.006) * math.cos(t * math.pi / 2) ** 0.72
            dome[0].append(place(a, d, high - 0.012 + (crown + 0.03 - high + 0.012) * math.sin(t * math.pi / 2)) + Vector((0, 0.01 * t, 0.02 * (1 - math.cos(a)) * t)))
            dome[2].append((c / columns * 3, t))
    for verts, faces, _ in (brim, dome):
        for r in range(len(verts) // (columns + 1) - 1):
            for c in range(columns):
                i = r * (columns + 1) + c
                faces.append((i, i + 1, i + columns + 2, i + columns + 1))
    return gather("brim", [brim]), gather("dome", [dome])


def bezier(points, steps):
    a, b, c, d = points
    return [a * (1 - t) ** 3 + b * 3 * t * (1 - t) ** 2 + c * 3 * t * t * (1 - t) + d * t**3 for t in (k / steps for k in range(steps + 1))]


def lock(path, thick, curl, turns, phase, start=0.35):
    """One lock of hair: combed flat where it leaves the skin, winding into a curl toward its end."""
    out = []
    for i, p in enumerate(path):
        t = i / (len(path) - 1)
        along = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        a = along.cross(Vector((0, 1, 0.1))).normalized()
        b = along.cross(a)
        grown = max(0.0, min(1.0, (t - start * 0.4) / 0.4))
        turn = phase + turns * TAU * t
        out.append(p + (a * math.cos(turn) + b * math.sin(turn)) * curl * grown)
    shape = lambda t: thick * min(1, 0.35 + t * 3.2) * (1 - max(0, (t - 0.8) / 0.2) ** 2 * 0.75)
    return tube(out, shape, sides=6, twist=turns * 5, lobes=2, depth=0.16, repeat=2)


def scatter(rng, faces, gap, tree):
    """Points over some faces, however large those are, no two closer than `gap`."""
    spots = []
    tries = [(c, max(0.0015, math.sqrt(area) * 0.4)) for c, area in faces for _ in range(8)]
    rng.shuffle(tries)
    for c, wide in tries:
        p, n, *_ = tree.find_nearest(c + Vector((rng.gauss(0, wide), rng.gauss(0, wide), rng.gauss(0, wide))))
        if all((p - q).length > gap for q, _ in spots):
            spots.append((p, n))
    return spots


def beard(man, chest, full=1.0):
    """Locks grow from cheek, jaw and chin, fall together as one full beard, and curl at the ends. The moustache sweeps into it."""
    rng = random.Random(12)
    eye, head = man.eye, man.bones["head"]
    chest_tree = BVHTree.FromObject(chest, bpy.context.evaluated_depsgraph_get())
    skin_tree = BVHTree.FromObject(man.skin, bpy.context.evaluated_depsgraph_get())
    roots = []
    for _, c, n, area in man.head_faces():
        d, x = eye - c.z, abs(c.x)
        line = 0.03 + 1.15 * max(0, 0.082 - x) if 0.036 < x < 0.082 else 0.097 if x <= 0.036 else 0.0
        if c.y <= head.y + 0.012 and line < d < 0.165 and n.z < 0.75 and c.z > man.bones["neck_01"].z + (0.035 if c.y > head.y - 0.06 else -0.01):
            roots.append((c, area))
    # a shorter beard starts lower on the cheek
    roots = [(c, area) for c, area in roots if abs(c.x) < 0.036 or c.y < head.y - 0.05 or eye - c.z > (1 - full) * 0.05]
    front = min(c.y for c, _ in roots)
    middle = head.y - 0.012
    pieces = []
    for p, n in scatter(rng, roots, 0.0078, skin_tree):
        d = eye - p.z
        side = math.atan2(p.x, middle - p.y)
        chin = max(0.0, math.cos(side)) ** 0.75
        under = max(0.0, -n.z - 0.35) + max(0.0, d - 0.125) * 14  # beneath the jaw: the inner layers
        end = 0.15 + 0.105 * chin + rng.uniform(-0.012, 0.012) - 0.012 * under
        end = max(d + (end - d) * full, d + 0.02 + 0.012 * full)
        half = 0.062 - 0.008 * min(1, max(0, end - 0.12) / 0.13)
        deep = (middle - front) + 0.004 - 0.022 * under
        def shell(drop, out):
            a = side * 0.96
            q = Vector((math.sin(a) * (half + out) * (1 - 0.25 * under), middle - math.cos(a) * (deep + out), eye - drop))
            hit = chest_tree.ray_cast(Vector((q.x, -0.7, q.z)), Vector((0, 1, 0)))[0]
            if hit is not None:
                q.y = min(q.y, hit.y - 0.013 - 0.01 * (1 - under))
            return q
        path = bezier([p - n * 0.002, p + n * 0.011 + Vector((0, 0, -0.018)), shell((d + end) / 2, 0.008), shell(end, -0.004)], 17)
        for i, q in enumerate(path):  # never back inside the face
            near, normal, *_ = skin_tree.find_nearest(q)
            if near is not None and i > 1 and (q - near).dot(normal) < 0.004:
                path[i] = near + normal * 0.004
        length = sum((path[i + 1] - path[i]).length for i in range(17))
        pieces.append(lock(path, rng.uniform(0.0046, 0.0063), 0.0032, length / 0.034, rng.uniform(0, TAU)))
    # the moustache: combed from the middle outward, over the corner of the mouth, into the beard
    for side in (1, -1):
        for i in range(9):
            t = i / 8
            spots = []
            for x, drop in ((0.0025 + 0.012 * t, 0.0555 + 0.005 * (1 - t)), (0.017 + 0.007 * t, 0.0575 + 0.005 * (1 - t)), (0.031 + 0.004 * t, 0.066 + 0.007 * (1 - t)), (0.037 + 0.007 * t, 0.092 + 0.006 * (1 - t))):
                hit, normal, *_ = skin_tree.ray_cast(Vector((side * x, -0.7, eye - drop)), Vector((0, 1, 0)))
                spots.append(hit + normal * (0.0035 + 0.002 * math.sin(i * 2.1)))
            path = bezier([spots[0], spots[1] * 1.5 - spots[0] * 0.25 - spots[2] * 0.25, spots[2] * 1.5 - spots[1] * 0.25 - spots[3] * 0.25, spots[3]], 12)
            for k, q in enumerate(path):
                near, normal, *_ = skin_tree.find_nearest(q)
                if (q - near).dot(normal) < 0.0025:
                    path[k] = near + normal * 0.0025
            pieces.append(tube(path, lambda t: 0.0036 * (0.4 + 0.6 * math.sin(math.pi * min(1, 0.12 + t * 0.8))), sides=6, twist=7, lobes=2, depth=0.16, repeat=1.4))
    return gather("locks", pieces)


def mane(man, style="long", crown=False):
    """Curls below the cap, over the ears and down to the collar."""
    rng = random.Random(5)
    eye, head = man.eye, man.bones["head"]
    roots = []
    tree = BVHTree.FromObject(man.skin, bpy.context.evaluated_depsgraph_get())
    for _, c, n, area in man.head_faces():
        behind = c.y > head.y + 0.014
        temple = abs(c.x) > 0.055 and head.y - 0.03 < c.y <= head.y + 0.014
        if (crown and c.z - eye > 0.045 and c.y > head.y - 0.075 or behind and -0.075 < c.z - eye < 0.045 or temple and 0.012 < c.z - eye < 0.05) and abs(c.x) < 0.086 and (n.z > -0.5):
            roots.append((c, area))
    pieces = []
    for p, n in scatter(rng, roots, 0.0125, tree):
        behind = p.y > head.y + 0.014
        out = Vector((n.x, n.y + 0.001, max(0, n.z) * 0.5)).normalized()
        long = 0.045 if style == "short" or p.z - eye > 0.06 else (0.085 + 0.03 * rng.random()) if behind else 0.05
        end = max(p.z - long, eye - 0.15)
        path = bezier([p - n * 0.002, p + out * 0.014 + Vector((0, 0.004, -0.012)), Vector((p.x, p.y, (p.z + end) / 2)) + out * 0.018, Vector((p.x * 1.04, p.y + (0.004 if behind else 0.012), end)) + out * 0.013], 13)
        pieces.append(lock(path, rng.uniform(0.0066, 0.0084), 0.0042, long / 0.032, rng.uniform(0, TAU), start=0.1))
    return gather("mane", pieces)


def necklace(chest, neck, drop=0.0):
    """A collar of three rows: gold beads, lapis drops, gold beads."""
    surface = BVHTree.FromObject(chest, bpy.context.evaluated_depsgraph_get())
    gold, stones = [], []
    for row, (rx, rz, size, count) in enumerate(((0.092, 0.078, 0.0048, 46), (0.103, 0.1, 0.0062, 38), (0.115, 0.122, 0.005, 56))):
        for i in range(count):
            a = (i / (count - 1) - 0.5) * math.pi * 1.04
            x, z = math.sin(a) * rx, neck + 0.012 - math.cos(a) * rz
            hit, normal, *_ = surface.ray_cast(Vector((x, -0.7, z)), Vector((0, 1, 0)))
            if hit is None:
                continue
            bead = ball(hit - Vector((0, size * 0.8, 0)), size, 4, 6, 1.7 if row == 1 else 1)
            (stones if row == 1 and i % 2 else gold).append(bead)
    return gather("beads", gold), gather("stones", stones)


def shawl(tunic, kilt, waist, columns=110, rows=16):
    """Fringed cloth over the left shoulder, across the chest and under the right arm."""
    graph = bpy.context.evaluated_depsgraph_get()
    surfaces = [BVHTree.FromObject(o, graph) for o in (tunic, kilt)]
    points = np.array([v.co for v in tunic.data.vertices])
    shoulder = points[(points[:, 0] > 0.085) & (points[:, 0] < 0.15)][:, 2].max()
    middle = Vector((0, float(np.median(points[np.abs(points[:, 0]) < 0.1][:, 1])), 0))
    top, low = Vector((0.12, middle.y, shoulder)), Vector((-0.19, middle.y, waist + 0.02))
    centre = (top + low) / 2
    long, wide = (top - low).normalized(), Vector((0, -1, 0))
    axis = long.cross(wide).normalized()
    if axis.x > 0:
        axis = -axis  # across the band: toward the neck is the inner edge
    span = (top - low).length / 2
    grid = []
    for c in range(columns):
        a = c / columns * TAU
        out = long * math.cos(a) + wide * math.sin(a)
        line = []
        # narrow on the shoulder, spread over the chest and the hip
        breadth = 0.1 + 0.12 * (0.5 - 0.5 * math.cos(a))
        for r in range(rows):
            t = r / (rows - 1)
            origin = centre + axis * (0.035 + 0.02 - breadth * t) - Vector((0, 0, 0.0))
            best = None
            for tree in surfaces:
                hit = tree.ray_cast(origin + out * 0.001, out, 0.6)[0]
                while hit is not None and (hit - origin).length < 0.03:
                    hit = tree.ray_cast(hit + out * 0.002, out, 0.6)[0]
                if hit is not None and (best is None or (hit - origin).length > best):
                    best = (hit - origin).length
            line.append((origin, out, best))
        grid.append(line)
    reach = np.array([[cell[2] if cell[2] is not None else np.nan for cell in line] for line in grid])
    # a sleeve or a gap can give a stray distance: take the neighbours' instead
    for _ in range(2):
        around = np.nanmedian(np.stack([np.roll(reach, k, 0) for k in (-4, -3, -2, -1, 0, 1, 2, 3, 4)]), axis=0)
        reach = np.where(np.isnan(reach) | (np.abs(reach - around) > 0.02), around, reach)
    reach = np.where(np.isnan(reach), span, reach)
    for _ in range(5):
        smooth = (np.roll(reach, 1, 0) + 2 * reach + np.roll(reach, -1, 0)) / 4
        reach = np.maximum(smooth, reach - 0.001)
    verts, faces, uvs = [], [], []
    for c in range(columns + 1):
        a = c / columns * TAU
        for r in range(rows):
            t = r / (rows - 1)
            origin, out, _ = grid[c % columns][r]
            fold = 0.012 + 0.0075 * math.sin(t * 15 + 0.9 * math.sin(a * 2)) * math.sin(math.pi * min(1, t * 1.15)) + 0.008 * (t > 0.86)
            verts.append(origin + out * (reach[c % columns][r] + fold))
            uvs.append((c / columns * 3, 1 - t))
    for c in range(columns):
        for r in range(rows - 1):
            i = c * rows + r
            faces.append((i, i + 1, i + rows + 1, i + rows))
    return cloth.sheet("shawl", verts, faces, uvs)

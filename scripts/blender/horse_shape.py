"""Turns the downloaded cart horse into an Arabian: a lighter body, a high arched neck, a dished face, and new legs.
Metres, facing -Y, hooves on z = 0. "Rigged Horse" by Lyndon Daniels / ChadM, CC0."""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

TAU = 2 * math.pi
SCALE = 0.155
GROUND = 5.0083
#: Below this height the legs are new.
CUT = 0.72
#: Where the joints are: (y, z). The page works out every step from these.
FRONT = {"scapula": (-0.40, 1.40), "humerus": (-0.63, 1.04), "radius": (-0.455, 0.88), "cannon": (-0.475, 0.462), "pastern": (-0.476, 0.226), "hoof": (-0.549, 0.092)}
HIND = {"femur": (0.43, 1.16), "tibia": (0.34, 0.93), "cannon": (0.662, 0.60), "pastern": (0.664, 0.244), "hoof": (0.588, 0.094)}
SIDE = {"front": 0.158, "hind": 0.150}

# height, y of the middle, half breadth, reach in front, reach behind, tilt in degrees, pinch of the back edge
FORELEG = (
    (0.66, -0.470, 0.060, 0.064, 0.058, 0, 0.0), (0.60, -0.473, 0.051, 0.053, 0.049, 0, 0.0), (0.545, -0.475, 0.0425, 0.043, 0.043, 0, 0.0),
    (0.51, -0.475, 0.0445, 0.044, 0.044, 0, 0.0), (0.48, -0.475, 0.0465, 0.045, 0.052, 0, 0.25), (0.45, -0.475, 0.0455, 0.043, 0.055, 0, 0.35), (0.42, -0.475, 0.0385, 0.037, 0.046, 0, 0.3),
    (0.39, -0.475, 0.0285, 0.029, 0.040, 0, 0.2), (0.345, -0.475, 0.0238, 0.0255, 0.0385, 0, 0.15), (0.295, -0.475, 0.0238, 0.0255, 0.039, 0, 0.15), (0.26, -0.476, 0.0290, 0.029, 0.044, 3, 0.1),
    (0.228, -0.478, 0.0335, 0.0345, 0.047, 10, 0.1), (0.196, -0.488, 0.0305, 0.0325, 0.040, 24, 0.0), (0.162, -0.508, 0.0262, 0.0275, 0.0285, 35, 0.0), (0.130, -0.529, 0.0278, 0.029, 0.0305, 33, 0.0),
    (0.108, -0.543, 0.0345, 0.036, 0.038, 29, 0.0), (0.096, -0.550, 0.0425, 0.0435, 0.045, 26, 0.0), (0.087, -0.5535, 0.0455, 0.047, 0.0475, 24, 0.0), (0.060, -0.557, 0.0485, 0.056, 0.0495, 15, 0.0),
    (0.030, -0.561, 0.0525, 0.068, 0.052, 7, 0.0), (0.006, -0.565, 0.0560, 0.0785, 0.0545, 1, 0.0), (0.0, -0.565, 0.0545, 0.0765, 0.053, 0, 0.0),
)
HINDLEG = (
    (0.695, 0.572, 0.057, 0.079, 0.083, -8, 0.25), (0.664, 0.603, 0.0495, 0.064, 0.100, -14, 0.45), (0.632, 0.637, 0.0465, 0.052, 0.103, -12, 0.45), (0.602, 0.654, 0.0475, 0.050, 0.079, -7, 0.3), (0.565, 0.661, 0.0445, 0.047, 0.060, -2, 0.2),
    (0.525, 0.663, 0.0355, 0.038, 0.050, 0, 0.15), (0.475, 0.664, 0.0275, 0.0295, 0.043, 0, 0.15), (0.40, 0.665, 0.0252, 0.0275, 0.041, 0, 0.15), (0.33, 0.665, 0.0252, 0.0275, 0.041, 0, 0.15), (0.285, 0.665, 0.0300, 0.031, 0.045, 3, 0.1),
    (0.248, 0.663, 0.0345, 0.0355, 0.048, 10, 0.1), (0.213, 0.652, 0.0315, 0.0335, 0.0405, 24, 0.0), (0.175, 0.630, 0.0270, 0.0285, 0.0295, 36, 0.0), (0.138, 0.608, 0.0282, 0.0295, 0.0310, 33, 0.0),
    (0.112, 0.594, 0.0345, 0.036, 0.038, 29, 0.0), (0.099, 0.588, 0.0415, 0.043, 0.0445, 26, 0.0), (0.090, 0.585, 0.0445, 0.0465, 0.047, 24, 0.0), (0.062, 0.582, 0.0470, 0.0545, 0.0485, 15, 0.0),
    (0.031, 0.578, 0.0505, 0.0655, 0.051, 7, 0.0), (0.006, 0.574, 0.0535, 0.0745, 0.053, 1, 0.0), (0.0, 0.574, 0.052, 0.0725, 0.0515, 0, 0.0),
)


def smooth(value, low, high):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def bump(value, middle, wide):
    return np.exp(-(((value - middle) / wide) ** 2))


def body(points):
    """A lighter trunk: narrower, a filled back, a level croup, a tucked belly."""
    x, y, z = (points[:, 0] * 1.1, points[:, 1] * 1.1, points[:, 2] * 1.1 + 0.075)
    trunk = smooth(y, -0.75, -0.55)
    x = x * (1 - 0.13 * trunk)
    top = smooth(z, 1.1, 1.35)
    z = z + top * (0.028 * bump(y, -0.02, 0.26) + 0.045 * bump(y, 0.72, 0.16) - 0.012 * bump(y, 0.44, 0.16))
    low = 1 - smooth(z, 0.8, 1.05)
    z = z + low * (0.02 + 0.055 * smooth(y, -0.2, 0.25)) * smooth(z, CUT, CUT + 0.05)
    return np.stack([x, y, z], 1)


#: The middle of the neck before, from the chest to the jaw, and how far each part of it is lifted.
NECK_FROM, NECK_TO = np.array([-0.60, 1.295]), np.array([-1.02, 1.475])
STRETCH = 1.36


def lift_at(s):
    """Radians the neck turns up at `s`: most in the middle, none at the head, so it arches."""
    return math.radians(44) * smooth(s, 0.0, 0.42) * (1 - 0.92 * smooth(s, 0.42, 1.0))


def neck_curve(count=200):
    """The new middle line of the neck, and the turn along it."""
    along = np.linspace(0, 1, count)
    turn = lift_at(along)
    way = NECK_TO - NECK_FROM
    length = np.linalg.norm(way) * STRETCH
    # forward is -y, so turning up is clockwise in (y, z)
    angle = math.atan2(way[1], -way[0]) + turn
    steps = np.stack([-np.cos(angle), np.sin(angle)], 1) * length / (count - 1)
    return along, np.vstack([NECK_FROM, NECK_FROM + np.cumsum(steps[:-1], 0)]), turn


def neck(points):
    along, line, turns = neck_curve()
    way = NECK_TO - NECK_FROM
    raw = (points[:, 1:] - NECK_FROM) @ way / (way @ way)
    # it starts gently at the chest and ends gently at the jaw
    s = np.clip(raw, 0, 1)
    old = NECK_FROM + s[:, None] * way
    new = np.stack([np.interp(s, along, line[:, k]) for k in (0, 1)], 1)
    turn = np.interp(s, along, turns)
    off = points[:, 1:] - old
    slim = 1 - 0.10 * bump(s, 0.62, 0.4) * smooth(s, 0.02, 0.2)
    off = off * slim[:, None]
    c, d = np.cos(turn), np.sin(turn)
    out = points.copy()
    out[:, 0] *= 1 - 0.22 * smooth(s, 0.1, 0.5) * (1 - smooth(s, 0.8, 1))
    out[:, 1] = new[:, 0] + c * off[:, 0] + d * off[:, 1]
    out[:, 2] = new[:, 1] - d * off[:, 0] + c * off[:, 1]
    return out, raw


def head(points, raw, eye):
    """Shorter, finer toward the lips, hollow between eye and nostril."""
    _, line, _ = neck_curve()
    poll = np.array([line[-1][0], line[-1][1]])
    far = smooth(raw, 0.86, 1.06)
    small = 1 - 0.07 * far
    out = points.copy()
    out[:, 0] *= small
    out[:, 1:] = poll + (out[:, 1:] - poll) * small[:, None]
    eye = np.array([eye[0] * 0.93, *(poll + (eye[1:] - poll) * 0.93)])
    # along the face from the eye to the lips, and out from the bridge of the nose
    down = np.array([-0.50, -0.866])
    out_way = np.array([-0.866, 0.50])
    u = (out[:, 1:] - eye[1:]) @ down
    v = (out[:, 1:] - eye[1:]) @ out_way
    fine = smooth(u, 0.0, 0.3) * far
    out[:, 0] *= 1 - 0.17 * fine
    front = smooth(v, -0.03, 0.05) * far
    dish = -0.020 * bump(u, 0.135, 0.075) * front + 0.010 * bump(u, -0.045, 0.06) * front - 0.012 * smooth(u, 0.2, 0.34) * front
    chin = (1 - smooth(v, -0.12, -0.02)) * far * smooth(u, 0.12, 0.3) * 0.006
    out[:, 1:] += out_way * (dish + chin)[:, None]
    return out, eye


def ring(angles, station, x):
    z, y, a, front, behind, tilt, pinch = station
    t = math.radians(tilt)
    points = []
    for angle in angles:
        c, s = math.cos(angle), math.sin(angle)
        fore = s * (front if s > 0 else behind)
        side = c * a * (1 - pinch * max(0, -s) ** 1.5)
        points.append(Vector((x + side, y - fore * math.cos(t), z + fore * math.sin(t))))
    return points


def smooth_table(table, between=1):
    """More rings than were written down, on a curve through them, except where the hoof begins and ends."""
    rows = np.array(table)
    out = [rows[0]]
    for i in range(1, len(rows)):
        if rows[i - 1][0] - rows[i][0] > 0.028 and i > 1:
            before, a, b, after = rows[max(i - 2, 0)], rows[i - 1], rows[i], rows[min(i + 1, len(rows) - 1)]
            for k in range(1, between + 1):
                t = k / (between + 1)
                out.append(0.5 * (2 * a + (b - before) * t + (2 * before - 5 * a + 4 * b - after) * t**2 + (3 * a - before - 3 * b + after) * t**3))
        out.append(rows[i])
    return [tuple(row) for row in out]


def open_rings(mesh):
    """The cut edges, as closed rings of points in order."""
    left = {e for e in mesh.edges if e.is_boundary}
    rings = []
    while left:
        edge = left.pop()
        loop, at = [edge.verts[0]], edge.verts[1]
        while at is not loop[0]:
            loop.append(at)
            step = next(e for e in at.link_edges if e in left)
            left.discard(step)
            at = step.other_vert(at)
        rings.append(loop)
    return rings


def legs(mesh, uv):
    """Grows a new leg from each cut edge. Returns the faces of the new legs."""
    made = []
    for index, loop in enumerate(open_rings(mesh)):
        middle = sum((v.co for v in loop), Vector()) / len(loop)
        table = smooth_table(FORELEG if middle.y < 0 else HINDLEG)
        x_low = math.copysign(SIDE["front" if middle.y < 0 else "hind"], middle.x)
        angle_of = lambda v, middle=middle: math.atan2(-(v.co.y - middle.y), v.co.x - middle.x)
        loop.sort(key=angle_of)
        count = len(loop)
        begin = np.array([angle_of(v) for v in loop])
        even = begin.mean() + math.pi * (count - 1) / count * np.linspace(-1, 1, count)
        rows = [loop]
        for k, station in enumerate(table):
            t = min(1, (k + 1) / 3)
            x = middle.x + (x_low - middle.x) * float(smooth(CUT - station[0], 0, 0.22))
            points = ring(begin * (1 - t) + even * t, station, x)
            if k < 2:
                # leaves the cut with the shape the thigh has there
                centre = Vector((x, station[1], station[0]))
                points = [p.lerp(centre + Vector((v.co.x - middle.x, v.co.y - middle.y, 0)) * 0.95, (0.45, 0.12)[k]) for p, v in zip(points, loop)]
            rows.append([mesh.verts.new(p) for p in points])
        # the sole: a rim, then the hollow of the foot
        bottom = rows[-1]
        centre = sum((v.co for v in bottom), Vector()) / count
        for shrink, z in ((0.86, 0.0), (0.45, 0.008)):
            rows.append([mesh.verts.new(centre.lerp(v.co, shrink) + Vector((0, 0, z))) for v in bottom])
        heights = np.cumsum([0] + [max((a[0].co - b[0].co).length, 0.004) for a, b in zip(rows, rows[1:])])
        # each leg is unrolled in its own strip of the picture
        place = lambda i, k, index=index, heights=heights, count=count: (0.02 + 0.24 * index + 0.2 * i / count, -0.05 - 0.9 * heights[k] / heights[-1])
        for k, (a, b) in enumerate(zip(rows, rows[1:])):
            for i in range(count):
                j = (i + 1) % count
                face = mesh.faces.new((a[i], b[i], b[j], a[j]))
                for corner, (p, q) in zip(face.loops, ((i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k))):
                    corner[uv].uv = place(p, q)
                made.append(face)
        cap = mesh.verts.new(centre + Vector((0, 0, 0.012)))
        for i in range(count):
            face = mesh.faces.new((rows[-1][i], cap, rows[-1][(i + 1) % count]))
            for corner, p in zip(face.loops, (i, i + 0.5, i + 1)):
                corner[uv].uv = place(p, len(rows) - 1)
            made.append(face)
    return made


#: Where each leg meets the body, at the cut: (y of the middle, half breadth, half depth).
MEETS = {True: (-0.468, 0.070, 0.074), False: (0.548, 0.066, 0.092)}


def taper(points):
    """Draws forearm and thigh in toward the new legs."""
    out = points.copy()
    at_cut = np.abs(points[:, 2] - CUT) < 1e-3
    for front in (True, False):
        here = (points[:, 1] < 0) == front
        for side in (1, -1):
            mine = here & (points[:, 0] * side > 0)
            edge = points[mine & at_cut]
            x0, y0 = (edge[:, 0].min() + edge[:, 0].max()) / 2, (edge[:, 1].min() + edge[:, 1].max()) / 2
            y1, breadth, depth = MEETS[front]
            x1 = side * (SIDE["front"] + 0.012 if front else SIDE["hind"] + 0.004)
            wide = np.array([breadth / np.ptp(edge[:, 0]), depth / np.ptp(edge[:, 1])]) * 2
            high = 0.92 if front else 1.16
            pull = (1 - smooth(points[:, 2], CUT, high)) * mine * (np.abs(points[:, 0]) > 0.02)
            # the belly between the legs stays where it is
            pull = pull * (smooth(np.abs(points[:, 0]), 0.03, 0.09) if front else smooth(points[:, 1], 0.24, 0.40))
            for axis, (old, new, k) in enumerate(((x0, x1, wide[0]), (y0, y1, wide[1]))):
                out[:, axis] += pull * (new + (points[:, axis] - old) * k - points[:, axis])
    return out


#: Radius of the eyeball, and its middle beside the point the modeller gave.
EYEBALL = 0.0308
LID = math.radians(41)
EYE_SHIFT = np.array([0.0, -0.004, 0.002])


def open_eyes(points, eye):
    """The horse was asleep: rolls the upper lids back over the eyeballs, least at the corners."""
    out, share = points.copy(), np.zeros(len(points))
    for side in (1, -1):
        middle = (eye + EYE_SHIFT) * np.array([side, 1, 1])
        off = (points - middle) * np.array([side, 1, 1])
        slit = -0.0055 + 0.2 * off[:, 1]
        r = np.linalg.norm(off, axis=1)
        lid = (off[:, 0] > 0.006) & (r < 0.043) & (r > 0.016) & ((off[:, 2] > slit) | (off[:, 2] > slit - 0.007) & (r > 0.0272)) & (np.abs(off[:, 1]) < 0.024)
        up = np.arctan2(off[:, 2], off[:, 0])
        almond = np.clip(1 - (off[:, 1] / 0.024) ** 2, 0, 1) ** 0.7
        turn = LID * almond * (1 - smooth(up, math.radians(2), math.radians(62))) * lid
        share += turn / LID
        reach = np.hypot(off[:, 0], off[:, 2])
        out[:, 0] += side * reach * (np.cos(up + turn) - np.cos(up))
        out[:, 2] += reach * (np.sin(up + turn) - np.sin(up))
    return out, share


#: Where one muscle ends and the next begins, seen from the side: (y, z) from, to, depth, half breadth.
GROOVES = (
    ((-0.52, 1.40), (-0.68, 1.09), 0.007, 0.030), ((-0.285, 1.18), (-0.385, 0.93), 0.010, 0.030), ((-0.44, 1.36), (-0.55, 1.12), 0.004, 0.022), ((0.70, 1.12), (0.625, 0.84), 0.008, 0.026),
    ((0.24, 1.32), (0.21, 1.06), 0.008, 0.045), ((0.27, 1.00), (0.40, 0.84), 0.006, 0.030), ((0.44, 1.30), (0.55, 0.98), 0.0035, 0.035), ((-0.70, 1.27), (-0.94, 1.58), 0.007, 0.024),
)


def muscles(mesh):
    mesh.normal_update()
    for v in mesh.verts:
        if abs(v.co.x) < 0.03 or v.co.z < 0.78:
            continue
        p = np.array([v.co.y, v.co.z])
        sink = 0.0
        for a, b, deep, wide in GROOVES:
            a, way = np.array(a), np.array(b) - np.array(a)
            t = float((p - a) @ way / (way @ way))
            off = np.linalg.norm(p - a - way * min(max(t, 0), 1))
            sink += deep * math.exp(-((off / wide) ** 2))
        # ribs, barely
        sink += 0.0016 * math.sin(p[0] * TAU / 0.052) * float(bump(p[0], -0.02, 0.17) * bump(p[1], 1.08, 0.13))
        v.co -= v.normal * sink * float(smooth(abs(v.co.x), 0.03, 0.1))


#: The dock of the tail, carried high, then the hair falling from it: (y, z).
TAIL = ((0.735, 1.345), (0.835, 1.395), (0.930, 1.365), (0.990, 1.235), (1.010, 1.03), (1.000, 0.80), (0.975, 0.54))


def raise_dock(mesh):
    """The stump of the tail turns up and out, as an Arabian carries it."""
    base = np.array([0.725, 1.30])
    for v in mesh.verts:
        if abs(v.co.x) < 0.05 and v.co.y > 0.74 and v.co.z > 1.08:
            off = np.array([v.co.y, v.co.z]) - base
            turn = math.radians(62) * float(smooth(v.co.y - 0.18 * (1.30 - v.co.z), 0.755, 0.80))
            c, d = math.cos(turn), math.sin(turn)
            v.co.y, v.co.z = base[0] + c * off[0] - d * off[1], base[1] + d * off[0] + c * off[1]
            # short and thin: the hair hides it
            far = float(smooth(v.co.y, 0.79, 0.84))
            v.co.y = min(v.co.y, 0.835 + (v.co.y - 0.835) * 0.3)
            v.co.z += (1.385 - v.co.z) * 0.7 * far


def reshape(plane):
    """The whole change, in place. Returns where the left eye is."""
    data = plane.data
    mesh = bmesh.new()
    mesh.from_mesh(data)
    mesh.transform(Matrix.Translation((0, 0, GROUND * SCALE)) @ Matrix.Scale(SCALE, 4))
    bmesh.ops.subdivide_edges(mesh, edges=mesh.edges[:], cuts=1, use_grid_fill=True, smooth=0.85)
    for _ in range(2):
        soft = [v for v in mesh.verts if v.co.y > -0.8]
        bmesh.ops.smooth_vert(mesh, verts=soft, factor=0.4, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    old = (CUT - 0.075) / 1.1
    bmesh.ops.bisect_plane(mesh, geom=mesh.verts[:] + mesh.edges[:] + mesh.faces[:], plane_co=(0, 0, old), plane_no=(0, 0, 1), clear_inner=True)
    bmesh.ops.remove_doubles(mesh, verts=[v for v in mesh.verts if abs(v.co.z - old) < 1e-4], dist=0.006)
    mesh.verts.ensure_lookup_table()
    points = np.array([v.co for v in mesh.verts])
    eye = np.array([[0.0677, -7.175 * SCALE, (3.122 + GROUND) * SCALE]])
    both, raw = neck(body(np.vstack([points, eye])))
    points, eye = head(both, raw, both[-1])
    points, lids = open_eyes(points[:-1], eye)
    # how much of a blink each point takes part in
    blink = mesh.verts.layers.float.new("lid")
    for v, p, share in zip(mesh.verts, taper(points), lids):
        v.co = p
        v[blink] = share
    # no step where neck and withers meet, or where the thighs were drawn in
    for low, high, y0, y1, times in ((1.3, 1.75, -0.95, -0.42, 14), (0.98, 1.36, -0.95, -0.62, 8), (0.84, 1.22, 0.60, 0.85, 8), (CUT + 0.001, 0.98, -0.75, 0.8, 5)):
        soft = [v for v in mesh.verts if low < v.co.z < high and y0 < v.co.y < y1]
        for _ in range(times):
            bmesh.ops.smooth_vert(mesh, verts=soft, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    layer = mesh.faces.layers.int.new("newleg")
    made = legs(mesh, mesh.loops.layers.uv.active)
    for face in made:
        face[layer] = 1
    seam = [v for v in mesh.verts if 0.655 < v.co.z < 0.80 and abs(v.co.x) > 0.05]
    for _ in range(6):
        bmesh.ops.smooth_vert(mesh, verts=seam, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    # the crest runs into the withers without a dip
    for v in mesh.verts:
        if v.co.z > 1.3 and -0.9 < v.co.y < -0.3:
            v.co.z += 0.034 * float(bump(v.co.y, -0.56, 0.12)) * float(smooth(v.co.z, 1.38, 1.5)) * float(1 - smooth(abs(v.co.x), 0.02, 0.13))
    muscles(mesh)
    raise_dock(mesh)
    mesh.normal_update()
    bmesh.ops.recalc_face_normals(mesh, faces=mesh.faces[:])
    mesh.to_mesh(data)
    mesh.free()
    data.shade_smooth()
    return Vector(eye)

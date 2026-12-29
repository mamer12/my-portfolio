"""Saddle, cloth, girth, breast strap, bridle and stirrups, fitted to the horse by looking for its skin."""
import math

import numpy as np
from mathutils import Vector

import finery

TAU = 2 * math.pi
#: Where the cloth lies along the back, and where the rider sits.
CLOTH = (-0.300, 0.335)
SADDLE = (-0.285, 0.215)
SEAT_Y = -0.045
#: The stirrup hangs from here: (x, y, z) of the bar under the flap, and of the tread.
STIRRUP_BAR = (0.262, -0.150, 1.300)
STIRRUP_TREAD = (0.330, -0.165, 0.752)
BIT = (0.046, -1.262, 1.452)


def outward(tree, origin, way, far=1.2):
    """The farthest skin along a ray from inside."""
    origin, way = Vector(origin), Vector(way).normalized()
    best, start = None, origin
    for _ in range(6):
        hit = tree.ray_cast(start, way, far)[0]
        if hit is None:
            break
        best, start = hit, hit + way * 0.002
    return best


def lay(tree, y, columns, drop):
    """One line of cloth over the back: down the skin, then hanging free below its widest part. Returns points and the way out."""
    side = []
    for sign in (-1, 1):
        points, widest = [], 0
        for k in range(columns + 1):
            a = k / columns * math.radians(118)
            hit = outward(tree, (0, y, 1.13), (sign * math.sin(a), 0, math.cos(a)))
            x = max(widest, abs(hit.x))
            widest = x
            points.append(Vector((sign * x, y, hit.z)))
        side.append(points)
    # even steps along the cloth, down to the length asked for
    out = []
    for points in side:
        run = [0.0]
        for a, b in zip(points, points[1:]):
            run.append(run[-1] + (b - a).length)
        want = np.linspace(0, drop, columns + 1)
        got = [Vector([float(np.interp(w, run, [p[i] for p in points])) for i in range(3)]) + Vector((0, 0, -max(0, w - run[-1]))) for w in want]
        out.append(got)
    return out[0][:0:-1] + out[1]


def normals_of(line, y):
    out = []
    for i, p in enumerate(line):
        a, b = line[max(i - 1, 0)], line[min(i + 1, len(line) - 1)]
        way = (b - a).normalized()
        out.append(Vector((-way.z, 0, way.x)))
        if out[-1].dot(p - Vector((0, y, 1.13))) < 0:
            out[-1] = -out[-1]
    return out


def weave(grid, uv, closed=False):
    """A net of points as (verts, faces, uvs)."""
    rows, columns = len(grid), len(grid[0])
    verts = [p for row in grid for p in row]
    uvs = [uv(r / (rows - 1), c / (columns - 1)) for r in range(rows) for c in range(columns)]
    faces = [(r * columns + c, r * columns + c + 1, (r + 1) * columns + c + 1, (r + 1) * columns + c) for r in range(rows - 1) for c in range(columns - 1)]
    return verts, faces, uvs


def cloth(tree):
    """Down to below the rider's knee, with a soft wave at the hem and rounded back corners."""
    rows, columns = 34, 22
    grid = []
    for r in range(rows + 1):
        t = r / rows
        y = CLOTH[0] + (CLOTH[1] - CLOTH[0]) * t
        corner = max(0.0, (t - 0.82) / 0.18)
        drop = 0.545 - 0.09 * (1 - math.sqrt(max(0, 1 - corner**2)))
        line = lay(tree, y, columns, drop)
        ways = normals_of(line, y)
        row = []
        for c, (p, n) in enumerate(zip(line, ways)):
            low = max(0, abs(c / (2 * columns) * 2 - 1) - 0.55) / 0.45
            wave = 0.011 * low * math.sin(t * 17 + (1 if c > columns else 4))
            row.append(p + n * (0.013 + wave + 0.006 * low))
        grid.append(row)
    top = weave(grid, lambda r, c: (r, c))
    # the edge has a thickness: a hem that turns under
    rim = [grid[0], [p + Vector((0, 0.004, -0.007)) for p in grid[0]]]
    back = [grid[-1], [p + Vector((0, -0.004, -0.007)) for p in grid[-1]]]
    pieces = [top, weave(rim, lambda r, c: (0.004, c)), weave(back, lambda r, c: (0.996, c))]
    for side, edge in ((0, 0), (1, -1)):
        hem = [[row[edge] for row in grid], [row[edge] + Vector((0.008 if side == 0 else -0.008, 0, 0.002)) for row in grid]]
        pieces.append(weave(hem, lambda r, c, side=side: (c, 0.004 if side == 0 else 0.996)))
    return finery.gather("saddlecloth", pieces)


HIDE = lambda u, v: (0.55 + 0.4 * u, v)


def saddle(tree):
    """A light wooden saddle under leather: a tall pommel, a broad raised cantle, a deep seat between them."""
    rows, columns = 30, 12
    front, back = SADDLE
    grid = []
    for r in range(rows + 1):
        t = r / rows
        y = front + (back - front) * t
        rise = 0.052 + 0.118 * math.exp(-(((t - 0.045) / 0.075) ** 2)) + 0.115 * math.exp(-(((t - 0.955) / 0.11) ** 2)) - 0.012 * math.exp(-(((t - 0.5) / 0.22) ** 2))
        wide = 0.150 + 0.055 * max(0, (t - 0.45) / 0.55) ** 1.3 - 0.045 * math.exp(-(((t - 0.36) / 0.16) ** 2)) - 0.03 * math.exp(-(((t - 0.0) / 0.08) ** 2))
        # the ends curl over
        end = min(1, min(t, 1 - t) / 0.035)
        line = lay(tree, y, 24, 0.33)
        middle = len(line) // 2
        row = []
        for c in range(-columns, columns + 1):
            s = c / columns
            reach = abs(s) * (wide + 0.02)
            run = np.cumsum([0] + [(line[middle + i + 1] - line[middle + i]).length for i in range(24)])
            p = Vector([float(np.interp(reach, run, [q[i] for q in line[middle:]])) for i in range(3)])
            p.x *= 1 if s >= 0 else -1
            arch = (1 - abs(s) ** 2.6) ** 0.75 if abs(s) < 1 else 0
            lean = -0.030 * math.exp(-(((t - 0.0) / 0.09) ** 2)) + 0.040 * math.exp(-(((t - 1) / 0.11) ** 2))
            tall = 0.016 + rise * arch * (0.35 + 0.65 * end)
            row.append(p + Vector((0, lean * arch, tall)))
        grid.append(row)
    pieces = [weave(grid, lambda r, c: HIDE(r, c * 1.2))]
    # what closes the two ends, down to the cloth
    for r, way in ((0, 1), (-1, -1)):
        row = grid[r]
        pieces.append(weave([row, [Vector((p.x, p.y + way * 0.012, p.z * 0.5 + 0.5 * min(p.z, row[0].z + (0.09 if abs(i - columns) < columns * 0.7 else 0.03)))) for i, p in enumerate(row)], [Vector((p.x * 0.96, p.y + way * 0.03, min(p.z, row[0].z + 0.075 * (1 - (i / columns - 1) ** 2)))) for i, p in enumerate(row)]], lambda a, b: HIDE(a * 0.2, b)))
    # piping over the pommel and the cantle
    pieces += [finery.tube([p + Vector((0, 0, 0.002)) for p in grid[r]], lambda t: 0.0055, 6, repeat=4) for r in (0, -1)]
    # a flap on each side, under the rider's leg
    for sign in (1, -1):
        flap = []
        for r in range(15):
            t = r / 14
            y = -0.265 + 0.36 * t
            line = lay(tree, y, 24, 0.50)
            half = line[24:]
            run = np.cumsum([0] + [(b - a).length for a, b in zip(half, half[1:])])
            low = 0.40 * math.sin(math.pi * min(1, 0.18 + 0.72 * t)) ** 0.45
            row = []
            for k in range(11):
                reach = 0.085 + (low - 0.085) * k / 10
                p = Vector([float(np.interp(reach, run, [q[i] for q in half])) for i in range(3)])
                out = 0.026 - 0.004 * (k == 10)
                row.append(Vector((sign * (p.x + out), p.y, p.z + 0.012 * (1 - k / 10))))
            flap.append(row)
        pieces.append(weave(flap, lambda r, c: HIDE(r * 0.8, c * 0.9)))
    return finery.gather("saddle", pieces)


def strap(path, outs, wide, thick=0.004, repeat=0.16, tooled=True):
    """A flat band along `path`: outer face, and the two edges that turn in to the skin."""
    rows = []
    lengths = [0.0]
    for a, b in zip(path, path[1:]):
        lengths.append(lengths[-1] + (b - a).length)
    for i, (p, n) in enumerate(zip(path, outs)):
        way = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        across = way.cross(n).normalized() * wide / 2
        rows.append([p - across * 0.98 - n * 0.003, p - across + n * thick * 0.8, p + n * thick * 1.25, p + across + n * thick * 0.8, p + across * 0.98 - n * 0.003])
    left, right = (0.0, 0.5) if tooled else (0.55, 0.95)
    uv_across = (left, left + 0.02, (left + right) / 2, right - 0.02, right)
    verts, faces, _ = weave(rows, lambda r, c: (0, 0))
    uvs = [(uv_across[c], lengths[r] / repeat) for r in range(len(rows)) for c in range(5)]
    return verts, faces, uvs


def on_skin(tree, points, lift, steps=24, pull=1.0):
    """A smooth line through `points`, brought to the skin."""
    spread = []
    for i in range(len(points) - 1):
        a, b = Vector(points[i]), Vector(points[i + 1])
        before, after = Vector(points[max(i - 1, 0)]), Vector(points[min(i + 2, len(points) - 1)])
        for k in range(steps // (len(points) - 1)):
            t = k / (steps // (len(points) - 1))
            spread.append(0.5 * (2 * a + (b - before) * t + (2 * before - 5 * a + 4 * b - after) * t**2 + (3 * a - before - 3 * b + after) * t**3))
    spread.append(Vector(points[-1]))
    path, outs = [], []
    for p in spread:
        near, normal, *_ = tree.find_nearest(p)
        path.append(p.lerp(near + normal * lift, pull))
        outs.append(normal)
    for _ in range(3):
        path = [path[0]] + [(a + b * 2 + c) / 4 for a, b, c in zip(path, path[1:], path[2:])] + [path[-1]]
        outs = [outs[0]] + [((a + b * 2 + c) / 4).normalized() for a, b, c in zip(outs, outs[1:], outs[2:])] + [outs[-1]]
    return path, outs


def hoop(tree, centre, toward, across, lift, turns=(0, TAU), count=48, far=1.2):
    """Round the body in the plane of two directions, pulled tight: hollows are bridged."""
    centre, toward, across = Vector(centre), Vector(toward).normalized(), Vector(across).normalized()
    spots = []
    for k in range(count + 1):
        a = turns[0] + (turns[1] - turns[0]) * k / count
        way = toward * math.cos(a) + across * math.sin(a)
        hit = outward(tree, centre, way, far)
        spots.append((way, (hit - centre).length + lift if hit else 0.1))
    reach = np.array([r for _, r in spots])
    for _ in range(4):
        around = np.convolve(np.pad(reach, 1, mode="wrap" if turns[1] - turns[0] >= TAU else "edge"), (0.25, 0.5, 0.25), "valid")
        reach = np.maximum(reach, around)
    return [centre + way * r for (way, _), r in zip(spots, reach)], [way for way, _ in spots]


def tassel(top, long=0.085, thick=0.013, out=Vector((0, -1, 0))):
    """A gold cap and a skirt of threads. Returns (gold, wool)."""
    cap = finery.ball(top - Vector((0, 0, 0.006)), thick * 0.72, 6, 10, 1.2)
    path = [top - Vector((0, 0, 0.012 + long * t)) + out * 0.004 * t for t in np.linspace(0, 1, 7)]
    wool = finery.tube(path, lambda t: thick * (0.5 + 0.75 * t**0.7), sides=16, lobes=8, depth=0.13, repeat=1)
    return cap, wool


def buckle(at, normal, up, size=0.016, thick=0.0028):
    side = Vector(up).cross(Vector(normal)).normalized() * size
    up = Vector(up).normalized() * size * 1.15
    corners = [at + side * math.cos(a) + up * math.sin(a) + Vector(normal) * 0.007 for a in np.linspace(0, TAU, 16, endpoint=False)]
    return finery.tube(corners, lambda t: thick, 6, closed=True)


def stud(at, normal, r=0.009):
    return finery.ball(Vector(at) + Vector(normal) * 0.004, r, 5, 10, 1.0)


def harness(tree):
    """Everything strapped to the trunk."""
    leather, gold, wool = [], [], []
    girth, ways = hoop(tree, (0, -0.215, 1.10), (0, 0, 1), (1, 0, 0), 0.012, (math.radians(62), math.radians(298)), 60)
    leather.append(strap(girth, ways, 0.062))
    # from the saddle, round the front of the chest
    for lift, wide in ((0.010, 0.042),):
        chest, ways = hoop(tree, (0, -0.42, 1.175), (0, -1, -0.16), (1, 0, 0), lift, (math.radians(-118), math.radians(118)), 72)
        leather.append(strap(chest, ways, wide))
        for k in range(6, 67, 6):
            p, n = chest[k], ways[k]
            gold.append(stud(p, n, 0.0095))
            if k % 12 == 0:
                cap, threads = tassel(p + n * 0.012 - Vector((0, 0, 0.022)), out=n)
                gold.append(cap)
                wool.append(threads)
    # over the croup to the tail
    for sign in (1, -1):
        path, ways = on_skin(tree, [(sign * 0.085, 0.29, 1.47), (sign * 0.07, 0.45, 1.5), (sign * 0.045, 0.62, 1.47), (sign * 0.028, 0.742, 1.39)], 0.014, 24)
        leather.append(strap(path, ways, 0.026))
        # and down over the thigh, with a tassel at the end of each fall
        for y, length in ((0.42, 0.26), (0.56, 0.30)):
            fall, ways = on_skin(tree, [(sign * 0.07, y, 1.5), (sign * 0.20, y + 0.01, 1.40), (sign * 0.27, y + 0.02, 1.40 - length * 0.6), (sign * 0.28, y + 0.03, 1.40 - length)], 0.017, 21)
            leather.append(strap(fall, ways, 0.022))
            for k in (0, 7, 14):
                gold.append(stud(fall[k], ways[k], 0.008))
            cap, threads = tassel(fall[-1] + ways[-1] * 0.010 + Vector((0, 0, 0.01)), out=ways[-1])
            gold.append(cap)
            wool.append(threads)
    return leather, gold, wool


def bridle(tree, eye):
    """Crown, brow, cheeks, nose and throat, a ring at each corner of the mouth, and a tassel under the jaw."""
    leather, gold, wool = [], [], []
    down, out = Vector((0, -0.50, -0.866)), Vector((0, -0.866, 0.50))
    side = Vector((1, 0, 0))
    middle = lambda u, v: Vector((0, eye.y, eye.z)) + down * u + out * v
    quarter = math.pi / 2
    nose, ways = hoop(tree, middle(0.165, -0.055), out + down * 0.12, side, 0.005, count=44, far=0.16)
    leather.append(strap(nose, ways, 0.022, repeat=0.10))
    # over the poll behind the ears, across the brow, and under the throat, all meeting high on the cheek
    joint = middle(-0.055, -0.100)
    crown, ways = hoop(tree, joint, middle(-0.215, -0.120) - joint, side, 0.006, (-quarter, quarter), 40, 0.3)
    leather.append(strap(crown, ways, 0.022, repeat=0.10))
    throat, ways = hoop(tree, joint, middle(0.03, -0.20) - joint, side, 0.010, (-quarter, quarter), 36, 0.135)
    leather.append(strap(throat, ways, 0.014, tooled=False))
    brow, ways = hoop(tree, joint, out - down * 0.10, side, 0.006, (-quarter, quarter), 40, 0.3)
    leather.append(strap(brow, ways, 0.020, repeat=0.08))
    gold += [stud(brow[k], ways[k], 0.0055) for k in range(7, 35, 3)]
    for sign in (1, -1):
        bit = Vector((sign * BIT[0], BIT[1], BIT[2]))
        near, normal, *_ = tree.find_nearest(bit)
        bit = near + normal * 0.006
        top = crown[-1] if sign > 0 else crown[0]
        cheek, outs = on_skin(tree, [tuple(top), (sign * 0.10, *middle(0.05, -0.075)[1:]), (sign * 0.08, *middle(0.165, -0.060)[1:]), tuple(bit)], 0.005, 30)
        leather.append(strap(cheek, outs, 0.019, repeat=0.10))
        gold += [buckle(cheek[k], outs[k], down, 0.012) for k in (8, 20)]
        gold.append(finery.tube([bit + Vector((sign * 0.006, math.cos(a) * 0.021, math.sin(a) * 0.021 - 0.006)) for a in np.linspace(0, TAU, 18, endpoint=False)], lambda t: 0.0034, 6, closed=True))
        gold.append(stud(cheek[0], outs[1], 0.010))
        cap, threads = tassel(cheek[0] + side * sign * 0.012 - Vector((0, 0, 0.012)), 0.07, 0.009, side * sign)
        gold.append(cap)
        wool.append(threads)
    cap, threads = tassel(throat[18] - Vector((0, 0, 0.004)), 0.10, 0.012)
    gold.append(cap)
    wool.append(threads)
    return leather, gold, wool


def stirrup(tree, sign):
    """An iron with a flat tread on a leather that lies on the cloth. Returns (leather, gold)."""
    bar, tread = Vector(STIRRUP_BAR), Vector(STIRRUP_TREAD)
    bar.x, tread.x = bar.x * sign, tread.x * sign
    top = tread + Vector((0, 0, 0.145))
    half = lay(tree, bar.y, 24, 0.55)[24:]
    path = []
    for t in np.linspace(0, 1, 15):
        p = bar.lerp(top, t)
        cloth_x = float(np.interp(-p.z, [-q.z for q in half], [q.x for q in half])) + (0.042 if p.z > 1.06 else 0.030)
        p.x = sign * max(cloth_x if p.z > 0.86 else 0, abs(p.x) if t > 0.9 else 0)
        path.append(p)
    path = path[:1] + [(a + b * 2 + c) / 4 for a, b, c in zip(path, path[1:], path[2:])] + path[-1:]
    leathers = [strap(path, [Vector((sign, 0, 0))] * len(path), 0.026, 0.003, 0.12)]
    # the arch stands across the foot, which points forward
    arch = [tread + Vector((sign * math.cos(a) * 0.072, 0, 0.002 + math.sin(a) * 0.133 * (1 if math.sin(a) > 0 else 0))) for a in np.linspace(0, math.pi, 21)]
    gold = [finery.tube(arch, lambda t: 0.0055 + 0.002 * math.sin(math.pi * t), 8)]
    # the tread: a thick plate, broader in the middle, rounded at the ends
    plate = []
    for t in np.linspace(0, 1, 13):
        full = max(0.06, math.sin(math.pi * t)) ** 0.35
        plate.append([tread + Vector((sign * (t - 0.5) * 0.156, math.cos(a) * 0.036 * full, 0.008 * full * math.copysign(abs(math.sin(a)) ** 0.5, math.sin(a)))) for a in np.linspace(0, TAU * sign, 17)])
    gold.append(weave(plate, lambda r, c: (r, c)))
    gold.append(finery.ball(top - Vector((0, 0, 0.002)), 0.011, 6, 10))
    return leathers, gold

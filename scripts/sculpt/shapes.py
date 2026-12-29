"""Solid shapes and the tools to turn them into meshes with fine detail.

Space: f forward, y up, s towards the viewer's side. 1500 units is one person.
"""
import numpy as np
from scipy.ndimage import maximum_filter, zoom


def ell(p, c, r):
    q = [(p[i] - c[i]) / r[i] for i in range(3)]
    near = np.sqrt(sum(a * a for a in q)) + 1e-6
    return near * (near - 1) / (np.sqrt(sum((a / r[i]) ** 2 for i, a in enumerate(q))) + 1e-6)


def cone(p, a, b, ra, rb, flat=1.0):
    """A limb from a to b. flat < 1 squeezes it sideways."""
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    t = np.clip(sum((p[i] - a[i]) * d[i] for i in range(3)) / (d @ d), 0, 1)
    off = [p[i] - a[i] - t * d[i] for i in range(3)]
    return np.sqrt(off[0] ** 2 + off[1] ** 2 + (off[2] / flat) ** 2) - (ra + (rb - ra) * t)


def box(p, c, half, soft):
    q = [np.abs(p[i] - c[i]) - half[i] + soft for i in range(3)]
    return np.sqrt(sum(np.maximum(a, 0) ** 2 for a in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - soft


def join(k, *ds):
    out = ds[0]
    for d in ds[1:]:
        h = np.clip(0.5 + 0.5 * (d - out) / k, 0, 1)
        out = d + (out - d) * h - k * h * (1 - h)
    return out


def carve(a, b, k):
    return -join(k, -a, b)


def ramp(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mirror(p):
    return p[0], p[1], np.abs(p[2])


def cast(solid, start, end, axis, rows, cols, cap=(0.12, 0.12)):
    """Finds the form at an eighth of the detail, then settles every point onto it."""
    few = (max(rows // 8, 24), max(cols // 8, 24))
    rough = look_in(solid, start, end, axis, *few, np.full(few, 330.0), 60, cap)[2]
    # start just outside the nearest rough neighbour, so thin parts are not missed
    rough = zoom(maximum_filter(rough, 3, mode=("nearest", "wrap")), (rows / few[0], cols / few[1]), order=1)[:rows, :cols] + 3
    points, turn, _ = look_in(solid, start, end, axis, rows, cols, rough, 11, cap)
    return points, turn


def look_in(solid, start, end, axis, rows, cols, t, steps, cap):
    """Looks inward from all round a line, and notes where each look meets the solid.

    Returns points (rows, cols, 3). cap: share of the rows that close each end.
    """
    start, end = np.array(start, float), np.array(end, float)
    along = (end - start) / np.linalg.norm(end - start)
    front = np.array([1.0, 0, 0]) if axis == "y" else np.array([0, 1.0, 0])
    side = np.array([0, 0, 1.0])
    v = np.linspace(0, 1, rows)[:, None]
    turn = np.linspace(-np.pi, np.pi, cols)[None, :]
    low, high = cap
    tilt = np.where(v < low, -(1 - v / max(low, 1e-6)), np.where(v > 1 - high, (v - 1 + high) / max(high, 1e-6), 0)) * np.pi / 2
    mid = np.clip((v - low) / (1 - low - high), 0, 1)
    ring = np.cos(turn)[..., None] * front + np.sin(turn)[..., None] * side
    ray = np.cos(tilt)[..., None] * ring + np.sin(tilt)[..., None] * along
    origin = start + mid[..., None] * (end - start)
    t = t.astype(np.float32)
    origin, ray = origin.astype(np.float32), ray.astype(np.float32)
    # a few rows at a time stay in the processor's own memory, which is several times quicker
    for i in range(0, rows, 12):
        o, r, d = origin[i:i + 12], ray[i:i + 12], t[i:i + 12]
        for _ in range(steps):
            p = o + r * d[..., None]
            d = np.clip(d - solid((p[..., 0], p[..., 1], p[..., 2])) * 0.8, 0.5, 340).astype(np.float32)
        t[i:i + 12] = d
    return origin + ray * t[..., None], np.broadcast_to(turn, t.shape), t


def normals(points):
    du = np.empty_like(points)
    du[:, 1:-1] = points[:, 2:] - points[:, :-2]
    du[:, 0] = du[:, -1] = points[:, 1] - points[:, -2]
    dv = np.gradient(points, axis=0)
    n = np.cross(du, dv)
    n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    return n, du, dv


def curls(u, w, size):
    """Rows of tight curls. Returns height 0..1 and how close to a gap."""
    row = np.floor(w / size)
    x = (u / size + 0.5 * (row % 2)) % 1 - 0.5
    y = (w / size) % 1 - 0.5
    d = np.sqrt(x * x + y * y)
    swirl = 0.5 + 0.5 * np.sin(np.arctan2(y, x) + d * 22)
    return np.sqrt(np.clip(1 - (d / 0.56) ** 2, 0, 1)) * (0.72 + 0.28 * swirl), ramp(0.36, 0.55, d)

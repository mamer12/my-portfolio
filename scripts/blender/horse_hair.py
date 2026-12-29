"""Mane, forelock and tail: fine strips of painted strands that lie on the horse and hang from it."""
import math
import random

import bpy
import numpy as np
from mathutils import Vector

import hair
import horse_shape as shape


def strips(name, locks, mat):
    """One strip for each lock: (points, way out of the body, width, bones along it)."""
    rng = random.Random(8)
    verts, faces, uvs, shine, held = [], [], [], [], []
    for points, outs, width, bones in locks:
        column = rng.randrange(4)
        last = len(points) - 1
        for i, (p, out) in enumerate(zip(points, outs)):
            t = i / last
            along = (points[min(i + 1, last)] - points[max(i - 1, 0)]).normalized()
            across = along.cross(out).normalized()
            half = across * width * 0.5 * (0.72 + 0.5 * math.sin(math.pi * min(1, 0.15 + t)) - 0.25 * t)
            verts += [p - half, p + half]
            shine += [(out + across * side * 0.45).normalized() for side in (-1, 1)]
            uvs += [(column / 4 + 0.01, 1 - t), ((column + 1) / 4 - 0.01, 1 - t)]
            held += [bones[i], bones[i]]
            if i:
                a = len(verts) - 2
                faces.append((a - 2, a - 1, a + 1, a))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    layer = mesh.uv_layers.new(name="atlas")
    for loop in mesh.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    mesh.materials.append(mat)
    mesh.shade_smooth()
    mesh.normals_split_custom_set_from_vertices(shine)
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    for index, bones in enumerate(held):
        for bone, share in bones.items():
            if share > 0.002:
                group = thing.vertex_groups.get(bone) or thing.vertex_groups.new(name=bone)
                group.add([index], share, "REPLACE")
    return thing


def along_chain(names, at):
    """Shared between the two nearest of a row of bones; `at` counts bones."""
    at = min(max(at - 0.5, 0), len(names) - 1)
    low = min(int(at), len(names) - 2)
    t = at - low
    t = t * t * (3 - 2 * t)
    return {names[low]: 1 - t, names[low + 1]: t}


def crest(tree):
    """The top line of the neck from the poll to the withers, on the skin: (point, share of the way)."""
    along, line, _ = shape.neck_curve()
    out = []
    for s in np.linspace(1.03, -0.12, 60):
        inside = min(max(s, 0), 1)
        y, z = (np.interp(inside, along, line[:, k]) for k in (0, 1))
        i = int(inside * 198)
        way = line[i + 1] - line[i]
        way = way / np.linalg.norm(way)
        up = Vector((0, way[1], -way[0]))
        if up.z < 0:
            up = -up
        middle = Vector((0, y, z)) + Vector((0, *way)) * (s - inside) * 0.55
        hit = tree.ray_cast(middle + up * 0.6, -up)[0]
        out.append((hit, inside))
    return out


def mane(tree, mat):
    """It falls to the left, and a little of it to the right."""
    rng = random.Random(3)
    top = crest(tree)
    locks = []

    def lock(side, layer):
        k = rng.uniform(0, len(top) - 1.01)
        i = int(k)
        root = top[i][0].lerp(top[i + 1][0], k - i)
        s = top[i][1]
        length = (0.37 if side > 0 else 0.17) * (0.62 + 0.38 * math.sin(math.pi * min(1, 0.18 + (1 - s) * 0.95))) * rng.uniform(0.7, 1.12)
        steps = 8
        p = root + Vector((-side * 0.012 * layer, rng.uniform(-0.01, 0.01), -0.006))
        heading = Vector((side * 0.75, 0.10 + rng.gauss(0, 0.16), 0.62)).normalized()
        wave, phase = rng.uniform(0.003, 0.009), rng.uniform(0, 6)
        points, outs, bones = [], [], []
        for n in range(steps + 1):
            t = n / steps
            near, normal, *_ = tree.find_nearest(p)
            lift = 0.004 + 0.004 * layer + 0.010 * t * (1 - t) * 4
            off = (p - near).dot(normal)
            if off < lift:
                p = p + normal * (lift - off)
            elif off > lift + 0.022 and off > 0:
                p = p - normal * (off - lift - 0.022)
            points.append(p.copy())
            outs.append((normal + Vector((side * 0.35, 0, 0.25 - 0.3 * t))).normalized())
            keep = max(0.0, 1 - t * 1.25)
            on = along_chain(["neck_1", "neck_2", "neck_3"], s * 3)
            loose = along_chain(["mane_1", "mane_2", "mane_3"], s * 3) if side > 0 else on
            mixed = {}
            for group, share in ((on, keep), (loose, 1 - keep)):
                for bone, part in group.items():
                    mixed[bone] = mixed.get(bone, 0) + part * share
            bones.append(mixed)
            # combed over the crest, then straight down, a little backward
            pull = 0.55 if t < 0.35 else 0.8
            heading = (heading * (1 - pull) + Vector((side * 0.1, 0.16 + wave * 26 * math.sin(phase + t * 7), -1)) * pull).normalized()
            p = p + heading * (length / steps)
        locks.append((points, outs, rng.uniform(0.030, 0.050) if layer == 0 else rng.uniform(0.018, 0.032), bones))

    for _ in range(74):
        lock(1, 0)
    for _ in range(96):
        lock(1, rng.uniform(0.4, 1.4))
    for _ in range(46):
        lock(-1, rng.uniform(0, 1))
    return strips("mane", locks, mat)


def forelock(tree, tips, mat):
    """Between the ears, down over the forehead."""
    rng = random.Random(6)
    between = (tips["l"] + tips["r"]) / 2 + Vector((0, 0.025, 0))
    top = tree.ray_cast(between, Vector((0, 0, -1)))[0]
    locks = []
    for _ in range(34):
        p = top + Vector((rng.gauss(0, 0.012), rng.uniform(-0.03, 0.03), 0.004))
        heading = Vector((rng.gauss(0.05, 0.16), -0.9, 0.25)).normalized()
        length, steps = rng.uniform(0.17, 0.28), 7
        points, outs = [], []
        for n in range(steps + 1):
            near, normal, *_ = tree.find_nearest(p)
            off = (p - near).dot(normal)
            if off < 0.007:
                p = p + normal * (0.007 - off)
            points.append(p.copy())
            outs.append(normal)
            heading = (heading * 0.5 + Vector((heading.x * 0.6 + rng.gauss(0, 0.05), -0.45, -0.85)) * 0.5).normalized()
            p = p + heading * (length / steps)
        locks.append((points, outs, rng.uniform(0.018, 0.03), [{"head": 1.0}] * (steps + 1)))
    return strips("forelock", locks, mat)


def tail(mat):
    """Hair leaves the dock all the way along it and falls as one soft body, narrower toward the end."""
    rng = random.Random(9)
    line = [Vector((0, y, z)) for y, z in shape.TAIL]
    names = [f"tail_{i + 1}" for i in range(len(line) - 1)]
    count = len(names)

    def at(k):
        k = min(max(k, 0), count - 1e-4)
        i = int(k)
        before, a, b, after = line[max(i - 1, 0)], line[i], line[i + 1], line[min(i + 2, count)]
        t = k - i
        return 0.5 * (2 * a + (b - before) * t + (2 * before - 5 * a + 4 * b - after) * t**2 + (3 * a - before - 3 * b + after) * t**3)

    body = lambda k: 0.018 + 0.080 * math.sin(math.pi * min(1, 0.04 + k / count * 0.74)) ** 0.9
    locks = []
    for _ in range(230):
        start = rng.uniform(0.0, 1.0) ** 1.4 * 2.3 + 0.12
        end = min(count, rng.uniform(3.6, 6.9))
        turn = rng.uniform(0, 2 * math.pi)
        depth = math.sqrt(rng.uniform(0.15, 1))
        steps = 11
        points, outs, bones = [], [], []
        phase, wave = rng.uniform(0, 6), rng.uniform(0.006, 0.022)
        for i in range(steps + 1):
            t = i / steps
            k = start + (end - start) * t
            middle = at(k)
            way = (at(k + 0.05) - at(k - 0.05)).normalized()
            up = Vector((1, 0, 0)).cross(way).normalized()
            out = Vector((math.cos(turn), 0, 0)) + up * math.sin(turn)
            leave = min(1, t * 3)
            r = 0.014 * (1 - leave) + body(k) * depth * leave
            points.append(middle + Vector((out.x * r * 0.8, out.y * r, out.z * r)) + (up * 1.2 + Vector((1, 0, 0))) * wave * math.sin(phase + t * 6) * t)
            outs.append((out + Vector((0, 0.15, 0.1))).normalized())
            bones.append(along_chain(names, k))
        locks.append((points, outs, rng.uniform(0.022, 0.042), bones))
    return strips("tail", locks, mat)


def material():
    image = hair.strand_picture("horsehair", size=(512, 1024), seed=11, colour=(0.0090, 0.0080, 0.0080))
    mat = hair.material(image)
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = 0.58
    shader.inputs["Specular IOR Level"].default_value = 0.4
    return mat

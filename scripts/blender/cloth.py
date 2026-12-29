"""A Babylonian tunic: cut from the body, hung with cloth physics, held by a sash."""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Vector


def collider(body):
    """The body without MakeHuman's helper shapes, a little fatter, for the cloth to rest on."""
    twin = body.copy()
    twin.data = body.data.copy()
    twin.name = "collider"
    bpy.context.scene.collection.objects.link(twin)
    inside = {v.index for v in body.data.vertices if any(g.group == body.vertex_groups["body"].index and g.weight > 0.5 for g in v.groups)}
    mesh = bmesh.new()
    mesh.from_mesh(twin.data)
    mesh.verts.ensure_lookup_table()
    bmesh.ops.delete(mesh, geom=[v for v in mesh.verts if v.index not in inside], context="VERTS")
    mesh.to_mesh(twin.data)
    mesh.free()
    for modifier in list(twin.modifiers):
        twin.modifiers.remove(modifier)
    return twin


def cut_top(skin, waist, sleeve, neck, wrist=None):
    """The skin of the chest, back and upper arms, lifted off the body. `wrist(co)` is true past the end of a long sleeve."""
    top = skin.copy()
    top.data = skin.data.copy()
    top.name = "tunic"
    bpy.context.scene.collection.objects.link(top)
    mesh = bmesh.new()
    mesh.from_mesh(top.data)

    def keep(c):
        # lower in front than at the back; hands hang below the waist but are far from the middle
        collar = neck - (0.045 if c.y < -0.02 else 0.0) * max(0, 1 - abs(c.x) / 0.09)
        if wrist and wrist(c):
            return False
        return waist - 0.1 < c.z < collar and abs(c.x) < sleeve and not (abs(c.x) < 0.062 and c.z > neck - 0.012)

    bmesh.ops.delete(mesh, geom=[f for f in mesh.faces if not keep(f.calc_center_median())], context="FACES")
    for _ in range(22):
        bmesh.ops.smooth_vert(mesh, verts=[v for v in mesh.verts if not v.is_boundary], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    mesh.normal_update()
    for v in mesh.verts:
        arm = max(0, abs(v.co.x) - 0.2) / 0.12
        v.co += v.normal * (0.013 + 0.016 * min(1, arm))
    mesh.to_mesh(top.data)
    mesh.free()
    return top


def loops(thing):
    """The open edges of a mesh, as closed rings of points."""
    mesh = bmesh.new()
    mesh.from_mesh(thing.data)
    left = {e for e in mesh.edges if e.is_boundary}
    rings = []
    while left:
        edge = left.pop()
        ring, at = [edge.verts[0], edge.verts[1]], edge.verts[1]
        while True:
            step = next((e for e in at.link_edges if e in left), None)
            if step is None:
                break
            left.discard(step)
            at = step.other_vert(at)
            if at is ring[0]:
                break
            ring.append(at)
        rings.append([(v.co.copy(), v.normal.copy()) for v in ring])
    mesh.free()
    return rings


def ribbon(name, ring, down, height, lift=0.003, repeat=1.0, count=72):
    """A woven border laid over the edge of a garment. `down(point, normal)` is the way it hangs."""
    points = np.array([p for p, _ in ring])
    normals = np.array([n for _, n in ring])
    for _ in range(3):
        points = (np.roll(points, 1, 0) + 2 * points + np.roll(points, -1, 0)) / 4
        normals = (np.roll(normals, 1, 0) + 2 * normals + np.roll(normals, -1, 0)) / 4
    closed = np.vstack([points, points[:1]])
    along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(closed, axis=0), axis=1))])
    at = np.linspace(0, along[-1], count + 1)
    pick = lambda values: np.stack([np.interp(at, along, np.append(values[:, k], values[0, k])) for k in range(3)], 1)
    points, normals = pick(points), pick(normals)
    verts, faces, uvs = [], [], []
    rows = 3
    for p, n, s in zip(points, normals, at):
        n = Vector(n).normalized()
        way = Vector(down(Vector(p), n)).normalized()
        for r in range(rows):
            t = r / (rows - 1)
            verts.append(Vector(p) + way * height * (t - 0.85) + n * (lift + 0.002 * math.sin(math.pi * t)))
            uvs.append((s / along[-1] * repeat, 1 - t))
    for i in range(count):
        for r in range(rows - 1):
            a = i * rows + r
            faces.append((a, a + 1, a + rows + 1, a + rows))
    return sheet(name, verts, faces, uvs)


def sheet(name, verts, faces, uvs):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    layer = mesh.uv_layers.new(name="UVMap")
    for loop in mesh.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    mesh.shade_smooth()
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    return thing


def sash(under, waist, height=0.085, columns=96, rows=9, ends=True):
    """A folded band round the waist, over everything `under`, with two ends hanging at the side."""
    points = np.vstack([[v.co[:] for v in o.data.vertices] for o in under])
    points = points[(np.abs(points[:, 2] - waist) < height * 0.7) & (np.abs(points[:, 0]) < 0.24)]
    centre = np.array([0.0, (points[:, 1].min() + points[:, 1].max()) / 2])
    verts, faces, uvs = [], [], []
    for c in range(columns + 1):
        a = c / columns * 2 * math.pi
        way = np.array([math.sin(a), -math.cos(a)])
        for r in range(rows):
            t = r / (rows - 1)
            near = points[np.abs(points[:, 2] - (waist + height * (0.55 - t))) < 0.022]
            reach = np.max((near[:, :2] - centre) @ way) + 0.003
            fold = 0.0035 * abs(math.sin(t * math.pi * 3 + 0.5 * math.sin(a * 2))) + 0.003 * math.sin(math.pi * t)
            d = reach + fold
            verts.append((centre[0] + way[0] * d, centre[1] + way[1] * d, waist + height * (0.55 - t) + 0.008 * math.cos(a)))
            uvs.append((c / columns * 3, 1 - t))
    for c in range(columns):
        for r in range(rows - 1):
            i = c * rows + r
            faces.append((i, i + 1, i + rows + 1, i + rows))
    side = 0.62  # a little to the left of the middle
    way = np.array([math.sin(side), -math.cos(side)])
    reach = np.max((points[:, :2] - centre) @ way) + 0.02
    for end, (shift, long) in enumerate(((-0.018, 0.3), (0.02, 0.24)) if ends else ()):
        first = len(verts)
        for r in range(13):
            t = r / 12
            for k in range(5):
                across = (k / 4 - 0.5) * (0.045 + 0.025 * t)
                out = reach + 0.02 * t + 0.006 * math.sin(k * 2.4 + end) + 0.004 * end
                x = centre[0] + way[0] * out + math.cos(side) * (across + shift)
                y = centre[1] + way[1] * out + math.sin(side) * (across + shift)
                verts.append((x, y, waist + 0.01 - long * t))
                uvs.append((t * 0.9, k / 4))
        for r in range(12):
            for k in range(4):
                i = first + r * 5 + k
                faces.append((i, i + 5, i + 6, i + 1))
    return sheet("sash", verts, faces, uvs)


def skirt(skin, waist, hem, folds=30, columns=240, rows=34):
    """A pleated tube from the waist to the hem. More cloth than the body needs, so it falls in folds."""
    points = np.array([v.co for v in skin.data.vertices])
    band = points[(points[:, 2] < waist + 0.02) & (points[:, 2] > waist - 0.2) & (np.abs(points[:, 0]) < 0.25)]
    centre = np.array([0.0, (band[:, 1].min() + band[:, 1].max()) / 2])
    angles = np.linspace(0, 2 * math.pi, columns, endpoint=False)
    reach = lambda sample: np.array([np.max((sample[:, 0] - centre[0]) * math.sin(a) + (sample[:, 1] - centre[1]) * -math.cos(a)) for a in angles])
    waistline = reach(points[(np.abs(points[:, 2] - waist) < 0.03) & (np.abs(points[:, 0]) < 0.25)]) + 0.012
    hips = reach(band) + 0.02
    verts, faces, uvs = [], [], []
    for r in range(rows):
        t = r / (rows - 1)
        z = waist + 0.015 - t * (waist - hem)
        body = waistline + (hips - waistline) * min(1, t / 0.22) + 0.05 * t
        for c, a in enumerate(angles):
            pleat = math.sin(a * folds + 0.5 * math.sin(a * 3)) * (0.004 + 0.016 * min(1, t * 1.6))
            d = body[c] + pleat
            verts.append((centre[0] + math.sin(a) * d, centre[1] - math.cos(a) * d, z))
            uvs.append((c / columns, 1 - t))
    for r in range(rows - 1):
        for c in range(columns):
            n = (c + 1) % columns
            faces.append((r * columns + c, (r + 1) * columns + c, (r + 1) * columns + n, r * columns + n))
    mesh = bpy.data.meshes.new("skirt")
    mesh.from_pydata(verts, [], faces)
    layer = mesh.uv_layers.new(name="UVMap")
    for face in mesh.polygons:
        for loop in face.loop_indices:
            index = mesh.loops[loop].vertex_index
            u, v = uvs[index]
            if index % columns == 0 and face.index % columns == columns - 1:
                u = 1.0
            layer.data[loop].uv = (u, v)
    thing = bpy.data.objects.new("skirt", mesh)
    bpy.context.scene.collection.objects.link(thing)
    return thing


def drape(thing, skin, pinned, frames=45, stiffness=6.0):
    """Lets it hang. `pinned(co)` gives how firmly a point is held, 0 to 1."""
    group = thing.vertex_groups.new(name="pin")
    for v in thing.data.vertices:
        hold = pinned(v.co)
        if hold > 0:
            group.add([v.index], hold, "REPLACE")
    if "Collision" not in skin.modifiers:
        skin.modifiers.new("Collision", "COLLISION")
        skin.collision.thickness_outer = 0.006
        skin.collision.cloth_friction = 12
    cloth = thing.modifiers.new("Cloth", "CLOTH")
    cloth.settings.quality = 5
    cloth.settings.mass = 0.35
    cloth.settings.tension_stiffness = cloth.settings.compression_stiffness = 12
    cloth.settings.bending_stiffness = stiffness
    cloth.settings.vertex_group_mass = "pin"
    cloth.collision_settings.distance_min = 0.005
    cloth.point_cache.frame_end = frames
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end = 1, frames
    for frame in range(1, frames + 1):
        scene.frame_set(frame)
    settled = thing.evaluated_get(bpy.context.evaluated_depsgraph_get())
    done = bpy.data.meshes.new_from_object(settled)
    thing.modifiers.clear()
    thing.data = done
    thing.vertex_groups.remove(thing.vertex_groups["pin"])
    thing.data.shade_smooth()
    scene.frame_set(1)
    return thing

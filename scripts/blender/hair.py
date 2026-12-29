"""Hair and beard as strips of painted strands, grown from the skin."""
import math
import random

import bpy
import numpy as np
from mathutils import Vector


def strand_picture(name="strands", size=(512, 512), seed=3, colour=(0.035, 0.024, 0.018)):
    """Four locks side by side: fine wavy strands that thin out toward the tip. Alpha is the strands."""
    rng = np.random.default_rng(seed)
    w, h = size
    alpha, light = np.zeros((h, w)), np.zeros((h, w))
    rows = np.arange(h) / h  # 0 at the root
    columns = np.arange(w)
    for lock in range(4):
        middle = (lock + 0.5) * w / 4
        for _ in range(46):
            start = rng.normal(0, 0.17) * w / 4
            end = rng.uniform(0.45, 1.0)
            wave = rng.uniform(0.6, 1.6) * np.sin(rows * rng.uniform(12, 17) + rng.uniform(0, 1.2))
            x = np.clip(middle + start * (1 - 0.55 * rows**2) + wave * 3.4, (lock * w / 4) + 2, (lock + 1) * w / 4 - 3)
            width = 0.95 * np.clip((end - rows) / 0.3, 0, 1)
            ink = np.clip(width[:, None] + 0.5 - np.abs(columns[None] - x[:, None]), 0, 1) * ((rows < end) * np.clip((rows - rng.uniform(0, 0.12)) / 0.1, 0, 1))[:, None]
            tone = rng.uniform(0.55, 1.7)
            light = np.where(ink > alpha * 0.8, tone, light)
            alpha = np.maximum(alpha, ink)
    pixels = np.ones((h, w, 4), np.float32)
    pixels[..., :3] = np.array(colour) * np.where(light > 0, light, 1)[..., None]
    pixels[..., 3] = alpha
    image = bpy.data.images.new(name, w, h, alpha=True)
    image.pixels.foreach_set(pixels[::-1].ravel())  # Blender keeps the bottom row first
    image.pack()
    return image


def material(image):
    mat = bpy.data.materials.new("hair")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes["Principled BSDF"]
    picture = nodes.new("ShaderNodeTexImage")
    picture.image = image
    links.new(picture.outputs["Color"], shader.inputs["Base Color"])
    links.new(picture.outputs["Alpha"], shader.inputs["Alpha"])
    shader.inputs["Roughness"].default_value = 0.62
    shader.inputs["Specular IOR Level"].default_value = 0.25
    return mat


def grow(name, body, roots, mat, seed=1, steps=6):
    """`roots`: (point, normal, direction, length, width, curl). One strip each, in rest pose, following the head."""
    rng = random.Random(seed)
    verts, faces, uvs, shine = [], [], [], []
    for point, normal, direction, length, width, curl in roots:
        lock = rng.randrange(4)
        across = direction.cross(normal).normalized()
        phase = rng.uniform(0, 1.2)
        first = len(verts)
        where = Vector(point)
        heading = Vector(direction)
        for i in range(steps + 1):
            t = i / steps
            wave = math.sin(t * 9 + phase) * curl * t
            half = across * width * 0.5 * (1 - 0.35 * t)
            centre = where + normal * wave
            verts += [centre - half, centre + half]
            # lit as one soft mass, not as separate flat strips
            shine += [(normal + Vector((0, 0, 0.25 - 0.3 * t)) + across * side * 0.35).normalized() for side in (-1, 1)]
            uvs += [(lock / 4 + 0.01, 1 - t), ((lock + 1) / 4 - 0.01, 1 - t)]
            heading = (heading + Vector((0, 0, -0.22))).normalized()
            where += heading * (length / steps)
            if i:
                a = first + i * 2
                faces.append((a - 2, a - 1, a + 1, a))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    layer = mesh.uv_layers.new(name="UVMap")
    for loop in mesh.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    mesh.materials.append(mat)
    mesh.shade_smooth()
    mesh.normals_split_custom_set_from_vertices(shine)
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    thing.vertex_groups.new(name="head").add(range(len(verts)), 1, "REPLACE")
    return thing

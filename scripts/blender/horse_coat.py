"""The coat: black, brown where the sun has been at it, dark horn hooves. Painted on the mesh, then baked into pictures."""
import bpy
import numpy as np

import horse_shape as shape

SIZE = 2048
BLACK, SUN, SKIN, HORN, INNER = (np.array(c) for c in ((0.0105, 0.0088, 0.0085), (0.019, 0.0125, 0.0092), (0.021, 0.0185, 0.0185), (0.050, 0.041, 0.034), (0.024, 0.016, 0.013)))


def paint(thing, eye):
    """Two colours for each point: the coat, and (hoof, bare skin)."""
    mesh = thing.data
    at = np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get("co", at)
    at = at.reshape(-1, 3)
    x, y, z = np.abs(at[:, 0]), at[:, 1], at[:, 2]
    smooth, bump = shape.smooth, shape.bump
    # flank, elbow, the points of the thigh and the nose go brown first
    sun = np.clip(0.75 * bump(y, 0.24, 0.12) * bump(z, 0.98, 0.10) + 0.7 * bump(y, -0.36, 0.08) * bump(z, 0.92, 0.09) + 0.45 * bump(y, 0.72, 0.09) * bump(z, 1.0, 0.16), 0, 1)
    down = -((y - eye.y) * 0.50 + (z - eye.z) * 0.866)
    face = 1 - smooth(y, -1.12, -1.0)
    muzzle = smooth(down, 0.205, 0.30) * face
    lids = np.exp(-((np.linalg.norm(np.stack([x - eye.x, y - eye.y, z - eye.z], 1), axis=1) / 0.034) ** 4))
    ears = smooth(z, eye.z + 0.13, eye.z + 0.18) * face
    coat = BLACK + np.outer(sun, SUN - BLACK)
    coat = coat + np.outer(np.clip(muzzle * 0.8 + lids * 0.6, 0, 1), SKIN - BLACK) + np.outer(ears * 0.3, INNER - BLACK)
    # the edge of the hoof slopes: higher in front
    middle = np.where(y < 0, -0.553, 0.585)
    hoof = (z < 0.0905 - (y - middle) * 0.42) * (z < 0.13)
    coat = np.where(hoof[:, None], HORN, coat)
    marks = np.stack([hoof.astype(float), np.clip(muzzle + lids * 0.7, 0, 1), np.ones(len(x))], 1)
    for name, values in (("coat", coat), ("marks", marks)):
        layer = mesh.color_attributes.new(name, "FLOAT_COLOR", "POINT")
        layer.data.foreach_set("color", np.hstack([values, np.ones((len(values), 1))]).astype(np.float32).ravel())


def mend(relief):
    """The sculpted map has a few torn spots on the body: lays them flat. The head, at the left edge, is sound."""
    w, h = relief.size
    values = np.empty(w * h * 4, np.float32)
    relief.pixels.foreach_get(values)
    values = values.reshape(h, w, 4)
    torn = (values[..., 2] < 0.80).astype(np.float32)
    torn[:, : int(w * 0.24)] = 0
    for axis in (0, 1):
        reach = np.cumsum(torn, axis=axis)
        torn = np.clip(np.roll(reach, -9, axis) - np.roll(reach, 9, axis), 0, 1)
    for axis in (0, 1):
        torn = sum(np.roll(torn, k, axis) for k in range(-5, 6)) / 11
    values[..., :3] += (np.array((0.5, 0.5, 1.0), np.float32) - values[..., :3]) * torn[..., None]
    relief.pixels.foreach_set(values.ravel())
    relief.update()


class Nodes:
    def __init__(self, mat):
        mat.use_nodes = True
        self.tree = mat.node_tree
        self.shader = self.tree.nodes["Principled BSDF"]
        self.end = next(n for n in self.tree.nodes if n.type == "OUTPUT_MATERIAL")

    def new(self, kind, inputs=None, **settings):
        node = self.tree.nodes.new(kind)
        for key, value in settings.items():
            setattr(node, key, value)
        for key, value in (inputs or {}).items():
            if hasattr(value, "is_output"):
                self.tree.links.new(value, node.inputs[key])
            else:
                node.inputs[key].default_value = value
        return node

    def maths(self, way, a, b, c=0.0):
        return self.new("ShaderNodeMath", {0: a, 1: b, 2: c}, operation=way).outputs[0]


def surface(mat, relief):
    """What is baked: colour with single hairs in it, relief from the sculpted map and the lie of the hair, gloss."""
    n = Nodes(mat)
    place = n.new("ShaderNodeTexCoord").outputs["Object"]
    hoof, skin, _ = n.new("ShaderNodeSeparateColor", {0: n.new("ShaderNodeVertexColor", layer_name="marks").outputs["Color"]}).outputs[:3]
    coat = n.new("ShaderNodeVertexColor", layer_name="coat").outputs["Color"]
    grain = lambda scale, size: n.new("ShaderNodeTexNoise", {"Vector": n.new("ShaderNodeMapping", {"Vector": place, "Scale": scale}).outputs[0], "Scale": size, "Detail": 3.0}).outputs[0]
    hairs = grain((1.0, 0.13, 0.42), 330.0)
    clouds = grain((1.0, 0.8, 1.0), 6.0)
    # the horn grows downward in fine lines, with a few rings across
    lines = grain((1.0, 1.0, 0.06), 240.0)
    rings = grain((0.05, 0.05, 1.0), 120.0)
    tone_coat = n.maths("MULTIPLY", n.maths("MULTIPLY_ADD", hairs, 1.5, 0.12), n.maths("MULTIPLY_ADD", clouds, 0.9, 0.55))
    tone_hoof = n.maths("ADD", n.maths("MULTIPLY_ADD", lines, 0.9, 0.25), n.maths("MULTIPLY_ADD", rings, 0.7, -0.05))
    tone = n.new("ShaderNodeMix", {0: hoof, 2: tone_coat, 3: tone_hoof}).outputs[0]
    colour = n.new("ShaderNodeVectorMath", {0: coat, "Scale": tone}, operation="SCALE").outputs[0]
    # relief
    old = n.new("ShaderNodeTexImage", {"Vector": n.new("ShaderNodeUVMap", uv_map="UVTex").outputs[0]}, image=relief)
    height = n.new("ShaderNodeSeparateXYZ", {0: place}).outputs[2]
    known = n.maths("MULTIPLY", n.new("ShaderNodeMapRange", {0: height, 1: 0.80, 2: 0.95}).outputs[0], 0.62)
    lifted = n.new("ShaderNodeNormalMap", {"Color": old.outputs[0], "Strength": known}, uv_map="UVTex").outputs[0]
    deep = n.new("ShaderNodeMix", {0: hoof, 2: hairs, 3: n.maths("ADD", lines, rings)}).outputs[0]
    fur = n.new("ShaderNodeBump", {"Height": deep, "Normal": lifted, "Strength": 0.16, "Distance": 0.002}).outputs[0]
    n.tree.links.new(fur, n.shader.inputs["Normal"])
    # gloss: a groomed coat shines, the lips do not
    rough = n.maths("ADD", n.maths("MULTIPLY_ADD", hairs, 0.22, 0.27), n.maths("MULTIPLY", clouds, 0.10))
    rough = n.maths("ADD", rough, n.maths("MULTIPLY", skin, 0.12))
    return n, colour, rough


def use_card():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
    scene.cycles.device = "GPU"
    scene.render.bake.margin = 24
    scene.world = scene.world or bpy.data.worlds.new("world")
    scene.world.light_settings.distance = 0.45
    return scene


def bake(thing, relief, folder):
    """Colour, relief, and (shade, roughness, metal) in one picture."""
    scene = use_card()
    mat = bpy.data.materials.new("coat")
    thing.data.materials.clear()
    thing.data.materials.append(mat)
    nodes, colour, rough = surface(mat, relief)
    glow = nodes.new("ShaderNodeEmission")
    target = nodes.new("ShaderNodeTexImage")
    nodes.tree.nodes.active = target
    bpy.ops.object.select_all(action="DESELECT")
    thing.select_set(True)
    bpy.context.view_layer.objects.active = thing
    thing.data.uv_layers.active = thing.data.uv_layers["atlas"]
    thing.data.uv_layers["atlas"].active_render = True

    def run(name, kind, samples=8):
        image = bpy.data.images.new(name, SIZE, SIZE, alpha=False, float_buffer=True)
        image.colorspace_settings.name = "Non-Color"
        target.image = image
        scene.cycles.samples = samples
        bpy.ops.object.bake(type=kind)
        out = np.empty(SIZE * SIZE * 4, np.float32)
        image.pixels.foreach_get(out)
        return out.reshape(SIZE, SIZE, 4)

    relief_out = run("coat-n", "NORMAL", 16)
    dark = np.clip(run("coat-ao", "AO", 64)[..., 0], 0, 1)
    nodes.tree.links.new(glow.outputs[0], nodes.end.inputs[0])
    nodes.tree.links.new(colour, glow.inputs[0])
    paint_out = run("coat-c", "EMIT")
    nodes.tree.links.new(rough, glow.inputs[0])
    gloss = run("coat-r", "EMIT")
    # as screens store it: plain numbers above were light, these are paint
    paint_out[..., :3] = np.clip(paint_out[..., :3] * (0.45 + 0.55 * dark)[..., None], 0, 1)
    paint_out[..., :3] = np.where(paint_out[..., :3] < 0.0031308, paint_out[..., :3] * 12.92, 1.055 * np.maximum(paint_out[..., :3], 1e-6) ** (1 / 2.4) - 0.055)
    packed = np.ones_like(gloss)
    packed[..., 0], packed[..., 1], packed[..., 2] = dark, np.clip(gloss[..., 0], 0.05, 1), 0
    out = {}
    for name, values in (("horse-c", paint_out), ("horse-n", relief_out), ("horse-orm", packed)):
        image = bpy.data.images.new(name, SIZE, SIZE, alpha=False)
        values[..., 3] = 1
        image.pixels.foreach_set(values.ravel())
        image.filepath_raw, image.file_format = str(folder / f"{name}.png"), "PNG"
        image.save()
        if name != "horse-c":
            image.colorspace_settings.name = "Non-Color"
        out[name] = image
    return out


def dress(thing, pictures):
    """The finished material, in the form the exporter understands."""
    mat = bpy.data.materials.new("horse")
    thing.data.materials.clear()
    thing.data.materials.append(mat)
    n = Nodes(mat)
    where = n.new("ShaderNodeUVMap", uv_map="atlas").outputs[0]
    picture = lambda name: n.new("ShaderNodeTexImage", {"Vector": where}, image=pictures[name]).outputs[0]
    n.tree.links.new(picture("horse-c"), n.shader.inputs["Base Color"])
    parts = n.new("ShaderNodeSeparateColor", {0: picture("horse-orm")})
    n.tree.links.new(parts.outputs[1], n.shader.inputs["Roughness"])
    n.tree.links.new(parts.outputs[2], n.shader.inputs["Metallic"])
    n.tree.links.new(n.new("ShaderNodeNormalMap", {"Color": picture("horse-n")}, uv_map="atlas").outputs[0], n.shader.inputs["Normal"])
    group = bpy.data.node_groups.get("glTF Material Output") or bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
    if not group.interface.items_tree:
        group.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    extra = n.new("ShaderNodeGroup")
    extra.node_tree = group
    n.tree.links.new(parts.outputs[0], extra.inputs[0])

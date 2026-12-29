"""Builds al-Mutanabbi's horse: blender --disable-autoexec -b <riggedHorse.blend> --python horse.py -- <folder>. See horse.sh."""
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

sys.path.insert(0, str(Path(__file__).parent))
import finery  # noqa: E402
import horse_coat as coat  # noqa: E402
import horse_hair  # noqa: E402
import horse_shape as shape  # noqa: E402
import horse_tack as tack  # noqa: E402

WORK = Path(sys.argv[-1])
START = time.time()


def say(*words):
    print("HORSE", f"{time.time() - START:5.1f} s", *words)


def atlas(thing):
    """One picture for the old skin and the new legs, without overlaps."""
    mesh = thing.data
    spots = np.empty(len(mesh.loops) * 2)
    mesh.uv_layers["UVTex"].data.foreach_get("uv", spots)
    new = mesh.uv_layers.new(name="atlas")
    new.data.foreach_set("uv", spots)
    mesh.uv_layers.active = new
    bpy.context.view_layer.objects.active = thing
    thing.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=0.004, rotate=True)
    bpy.ops.object.mode_set(mode="OBJECT")


def bones(eye, tips):
    """Bones that move the skin: (name, parent, from, to). The page reads the joints from these."""
    _, line, _ = shape.neck_curve()
    neck = [Vector((0, *line[i])) for i in (0, 66, 132, 199)]
    lips = Vector((0, eye.y - 0.175, eye.z - 0.31))
    tail = [Vector((0, y, z)) for y, z in shape.TAIL]
    out = [
        ("root", None, (0, 0.10, 1.22), (0, -0.25, 1.22)), ("croup", "root", (0, 0.16, 1.28), (0, 0.62, 1.30)), ("chest", "root", (0, -0.28, 1.20), (0, -0.56, 1.22)),
        ("neck_1", "chest", neck[0], neck[1]), ("neck_2", "neck_1", neck[1], neck[2]), ("neck_3", "neck_2", neck[2], neck[3]), ("head", "neck_3", neck[3] + Vector((0, 0.01, 0.05)), lips),
    ]
    for i, (a, b) in enumerate(zip(tail, tail[1:])):
        out.append((f"tail_{i + 1}", "croup" if i == 0 else f"tail_{i}", a, b))
    for sign, s in ((1, "l"), (-1, "r")):
        out.append((f"ear_{s}", "head", tips[s] + Vector((-sign * 0.03, 0.035, -0.150)), tips[s]))
        for prefix, table, parent, side in (("f", shape.FRONT, "chest", shape.SIDE["front"]), ("h", shape.HIND, "croup", shape.SIDE["hind"])):
            names = list(table)
            spots = [Vector((sign * side * (0.72 if n == "scapula" else 1), *table[n])) for n in names]
            spots.append(Vector((spots[-1].x, spots[-1].y - 0.075, 0.012)))
            for i, n in enumerate(names):
                out.append((f"{prefix}_{n}_{s}", parent if i == 0 else f"{prefix}_{names[i - 1]}_{s}", spots[i], spots[i + 1]))
    return out, neck


def quiet_bones(eye, neck):
    """Bones that carry hair, tack and eyelids, and marks for the page."""
    out = [("seat", "root", Vector((0, tack.SEAT_Y, 1.47)), Vector((0, tack.SEAT_Y - 0.1, 1.47)))]
    for sign, s in ((1, "l"), (-1, "r")):
        mirror = lambda p, sign=sign: Vector((p[0] * sign, p[1], p[2]))
        out.append((f"stirrup_{s}", "root", mirror(tack.STIRRUP_BAR), mirror(tack.STIRRUP_TREAD)))
        middle = mirror(eye + Vector(shape.EYE_SHIFT))
        out.append((f"lid_{s}", "head", middle, middle + Vector((sign * 0.03, 0, 0))))
        out.append((f"bit_{s}", "head", mirror(tack.BIT), mirror(tack.BIT) + Vector((0, -0.03, 0))))
    for i in range(3):
        top = (neck[i] + neck[i + 1]) / 2 + Vector((0, 0.06, 0.11))
        out.append((f"mane_{i + 1}", f"neck_{i + 1}", top, top + Vector((0.05, 0, -0.2))))
    return out


def skeleton(eye, tips):
    data = bpy.data.armatures.new("rig")
    rig = bpy.data.objects.new("rig", data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    table, neck = bones(eye, tips)
    quiet = quiet_bones(eye, neck)
    for name, parent, a, b in table + quiet:
        bone = data.edit_bones.new(name)
        bone.head, bone.tail = a, b
        if parent:
            bone.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for name, *_ in quiet:
        data.bones[name].use_deform = False
    return rig


def bind(body, rig):
    """Heat from the bones gives the body its weights; the lids are added by hand."""
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    lids = body.data.attributes["lid"].data
    say("points without a bone", sum(1 for v in body.data.vertices if not v.groups), "of", len(body.data.vertices))
    for v in body.data.vertices:
        blink = lids[v.index].value
        if blink > 0.01:
            for g in list(v.groups):
                g.weight *= 1 - blink
            group = f"lid_{'l' if v.co.x > 0 else 'r'}"
            (body.vertex_groups.get(group) or body.vertex_groups.new(name=group)).add([v.index], blink, "REPLACE")
    for bone in rig.data.bones:
        bone.use_deform = True


def weights_near(body):
    tree = KDTree(len(body.data.vertices))
    names = {g.index: g.name for g in body.vertex_groups}
    known = []
    for v in body.data.vertices:
        tree.insert(v.co, v.index)
        known.append({names[g.group]: g.weight for g in v.groups if g.weight > 0.01})
    tree.balance()

    def at(co):
        out = {}
        for _, index, distance in tree.find_n(co, 5):
            for bone, share in known[index].items():
                out[bone] = out.get(bone, 0) + share / (distance + 0.01)
        best = sorted(out.items(), key=lambda item: -item[1])[:4]
        total = sum(share for _, share in best) or 1
        return {bone: share / total for bone, share in best}

    return at


def make(name, pieces, mat, rig, weights, rigid=False):
    """`weights(co)`; a rigid piece follows whatever its middle follows."""
    thing = finery.gather(name, pieces)
    thing.data.uv_layers[0].name = "atlas"
    thing.data.materials.append(mat)
    first = 0
    for verts, _, _ in pieces:
        whole = weights(sum(verts, Vector()) / len(verts)) if rigid else None
        for i, co in enumerate(verts):
            for bone, share in (whole or weights(co)).items():
                (thing.vertex_groups.get(bone) or thing.vertex_groups.new(name=bone)).add([first + i], share, "REPLACE")
        first += len(verts)
    hang(thing, rig)
    return thing


def hang(thing, rig):
    thing.parent = rig
    thing.modifiers.new("Armature", "ARMATURE").object = rig


def plain(name, colour, rough, metal=0.0, picture=None):
    mat = bpy.data.materials.new(name)
    n = coat.Nodes(mat)
    n.shader.inputs["Base Color"].default_value = (*colour, 1)
    n.shader.inputs["Roughness"].default_value = rough
    n.shader.inputs["Metallic"].default_value = metal
    if picture:
        n.tree.links.new(n.new("ShaderNodeTexImage", image=bpy.data.images.load(str(WORK / "tex" / picture))).outputs[0], n.shader.inputs["Base Color"])
    return mat


def eyes(eye, rig):
    pieces = []
    rows, columns = 9, 22
    for sign in (1, -1):
        middle = eye + Vector(shape.EYE_SHIFT)
        middle.x *= sign
        gaze = Vector((sign * 0.93, -0.36, 0.02)).normalized()
        side = gaze.cross(Vector((0, 0, 1))).normalized()
        up = side.cross(gaze)
        verts, uvs, faces = [], [], []
        for r in range(rows + 1):
            a, far = r / rows * 1.75, min(r / rows * 1.35, 0.99)
            for c in range(columns + 1):
                b = c / columns * tack.TAU
                verts.append(middle + (gaze * np.cos(a) + (side * np.cos(b) + up * np.sin(b)) * np.sin(a)) * shape.EYEBALL)
                uvs.append((0.5 + 0.5 * np.cos(b) * far, 0.5 + 0.5 * np.sin(b) * far))
        for r in range(rows):
            for c in range(columns):
                k = r * (columns + 1) + c
                # wound so the outside faces out
                faces.append((k, k + columns + 1, k + columns + 2, k + 1))
        pieces.append((verts, faces, uvs))
    return make("eyes", pieces, plain("eyes", (0.02, 0.01, 0.01), 0.08, picture="eye.png"), rig, lambda co: {"head": 1.0})


def export():
    """One mesh for each material."""
    scene = bpy.context.scene
    groups = {}
    for thing in [o for o in scene.objects if o.type == "MESH"]:
        for modifier in [m for m in thing.modifiers if m.type != "ARMATURE"]:
            thing.modifiers.remove(modifier)
        groups.setdefault(thing.data.materials[0].name.split(".")[0], []).append(thing)
    for name, things in groups.items():
        bpy.ops.object.select_all(action="DESELECT")
        for thing in things:
            thing.select_set(True)
        bpy.context.view_layer.objects.active = things[0]
        if len(things) > 1:
            bpy.ops.object.join()
        things[0].name = name
        data = things[0].data
        for layer in [x.name for x in data.uv_layers if x.name != "atlas"]:
            data.uv_layers.remove(data.uv_layers[layer])
        for layer in [x.name for x in data.color_attributes]:
            data.color_attributes.remove(data.color_attributes[layer])
    bpy.ops.export_scene.gltf(filepath=str(WORK / "horse.glb"), export_format="GLB", export_animations=False, export_yup=True, export_skins=True, export_all_influences=False, export_image_format="AUTO")
    say("faces", {o.name: len(o.data.polygons) for o in scene.objects if o.type == "MESH"})


def strap_on(body, tree, eye, rig):
    """Saddle, cloth, straps, bridle, stirrups."""
    near, on_head = weights_near(body), lambda co: {"head": 1.0}
    hide = plain("tack", (0.2, 0.08, 0.04), 0.5, picture="leather.png")
    gold = plain("gold", (0.83, 0.5, 0.16), 0.28, 1.0)
    wool = plain("wool", (0.24, 0.018, 0.022), 0.85)
    for thing, mat in ((tack.cloth(tree), plain("saddlecloth", (0.4, 0.05, 0.05), 0.82, picture="saddlecloth.png")), (tack.saddle(tree), hide)):
        thing.data.uv_layers[0].name = "atlas"
        thing.data.materials.append(mat)
        thing.vertex_groups.new(name="root").add(range(len(thing.data.vertices)), 1, "REPLACE")
        hang(thing, rig)
    leather, metal, threads = tack.harness(tree)
    make("harness", leather, hide, rig, near)
    make("studs", metal, gold, rig, near, rigid=True)
    make("tassels", threads, wool, rig, near, rigid=True)
    leather, metal, threads = tack.bridle(tree, eye)
    make("bridle", leather, hide, rig, on_head)
    make("rings", metal, gold, rig, on_head)
    make("drops", threads, wool, rig, on_head)
    for sign, s in ((1, "l"), (-1, "r")):
        leather, metal = tack.stirrup(tree, sign)
        swing = lambda co, s=s: {f"stirrup_{s}": 1.0}
        make(f"leathers_{s}", leather, hide, rig, swing)
        make(f"irons_{s}", metal, gold, rig, swing)


def main():
    body = bpy.data.objects["Plane"]
    relief = next(i for i in bpy.data.images if i.name.startswith("HorseMain4k00Norm"))
    relief.colorspace_settings.name = "Non-Color"
    coat.mend(relief)
    body.parent = None
    body.modifiers.clear()
    body.vertex_groups.clear()
    for thing in [o for o in bpy.data.objects if o is not body]:
        bpy.data.objects.remove(thing)
    body.matrix_world.identity()
    eye = shape.reshape(body)
    atlas(body)
    say("shape", len(body.data.vertices))
    tree = BVHTree.FromPolygons([v.co for v in body.data.vertices], [p.vertices for p in body.data.polygons])
    tips = {s: max((v.co.copy() for v in body.data.vertices if v.co.x * sign > 0 and v.co.y < -0.9), key=lambda p: p.z) for sign, s in ((1, "l"), (-1, "r"))}
    rig = skeleton(eye, tips)
    bind(body, rig)
    coat.paint(body, eye)
    coat.dress(body, coat.bake(body, relief, WORK / "tex"))
    say("coat")
    hair_mat = horse_hair.material()
    for thing in (horse_hair.mane(tree, hair_mat), horse_hair.forelock(tree, tips, hair_mat), horse_hair.tail(hair_mat)):
        hang(thing, rig)
    strap_on(body, tree, eye, rig)
    eyes(eye, rig)
    say("hair and tack")
    export()
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK / "horse.blend"))


main()

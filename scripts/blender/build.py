"""Builds one person in steps, so the slow ones can run side by side.
blender -b --python build.py -- <step> <folder>/<name in wardrobe.py>; steps: base, then skirt | top | hair, then finish."""
import json
import math
import random
import sys
import time
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).parent))
import cloth  # noqa: E402
import finery  # noqa: E402
import hair  # noqa: E402
import person  # noqa: E402
import riding  # noqa: E402
import wardrobe  # noqa: E402

STEP, WORK = sys.argv[-2], Path(sys.argv[-1])
LOOK = wardrobe.PEOPLE[WORK.name]
START = time.time()


def keep(thing):
    bpy.data.libraries.write(str(WORK / f"{thing.name}.blend"), {thing}, fake_user=True)
    print(f"{thing.name}: {len(thing.data.polygons)} faces, {time.time() - START:.1f} s")


def base():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    import addon_utils

    addon_utils.enable("bl_ext.user_default.mpfb")
    body = person.body(LOOK)
    rig = person.service("HumanService").add_builtin_rig(body, "game_engine")
    person.service("HumanService").set_character_skin(str(person.assets() / "skins/middleage_caucasian_male/middleage_caucasian_male.mhmat"), body, skin_type="GAMEENGINE")
    for kind, part in person.dress_head(body).items():
        part.name = f"part_{kind}"
    person.service("TargetService").bake_targets(body)
    body.name, rig.name = "body", "rig"
    cloth.collider(body)
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK / "base.blend"))


class Person:
    def __init__(self):
        bpy.ops.wm.open_mainfile(filepath=str(WORK / "base.blend"))
        things = bpy.data.objects
        self.body, self.rig, self.skin = things["body"], things["rig"], things["collider"]
        self.parts = {name: things[f"part_{name}"] for name in ("Eyes", "Eyebrows", "Eyelashes")}
        self.bones = {bone.name: bone.head_local.copy() for bone in self.rig.data.bones}
        self.waist = self.bones["pelvis"].z + 0.09
        eyes = self.parts["Eyes"].data.vertices
        self.eye = sum(v.co.z for v in eyes) / len(eyes)

    def head_faces(self):
        return [(f.index, f.center.copy(), f.normal.copy(), f.area) for f in self.skin.data.polygons if f.center.z > self.bones["neck_01"].z]


def skirt():
    man = Person()
    if LOOK["hem"] == "ride":
        for thing in riding.hang_all(man.body, man.skin, man.rig, man.waist):
            keep(thing)
        return
    long = LOOK["hem"] == "ankle"
    hem = man.bones["foot_l"].z + 0.03 if long else man.bones["calf_l"].z + 0.04
    thing = cloth.skirt(man.skin, man.waist, hem, folds=22 if long else 30, columns=160 if long else 180, rows=34 if long else 24)
    keep(cloth.drape(thing, man.skin, lambda c: float(c.z > man.waist - 0.004), frames=28))


def top():
    man = Person()
    thing = cloth.cut_top(man.skin, man.waist, 1 if LOOK["hem"] == "ride" else abs(man.bones["lowerarm_l"].x) * (1.0 if LOOK["hem"] == "ankle" else 0.8), man.bones["neck_01"].z + 0.012, riding.past_wrist(man.bones) if LOOK["hem"] == "ride" else None)
    cloth.drape(thing, man.skin, lambda c: float(c.z < man.waist), frames=24, stiffness=1.0)
    thing.data.materials.clear()
    keep(thing)


def hairs():
    man = Person()
    rng = random.Random(4)
    full = LOOK["beard"]
    head, eye, neck = man.bones["head"], man.eye, man.bones["neck_01"].z
    beard, shaded = [], set()
    spread = lambda x, y, z: Vector((rng.gauss(0, x), rng.gauss(0, y), rng.gauss(0, z)))
    for index, c, n, area in man.head_faces():
        d, x = eye - c.z, abs(c.x)
        side = 1 if c.x >= 0 else -1
        if c.y <= head.y + 0.02 and n.z < 0.75:
            if not full:
                pass
            elif x < 0.031 and d < 0.094:
                if 0.05 < d < 0.066 and n.y < -0.25:
                    shaded.add(index)
            elif d > (0.03 + 1.15 * max(0, 0.082 - x) if 0.03 < x < 0.082 else 0.03 if x <= 0.03 else -0.02) and d < 0.165 and c.z > neck + (0.03 if c.y > head.y - 0.06 else -0.01) and not (x > 0.066 and c.y > head.y - 0.004):
                shaded.add(index)
                low = min(1, max(0, (d - 0.03) / 0.085))
                chin = max(0, 1 - x / 0.06)
                for _ in range(max(1, round(area / 0.000018))):
                    way = Vector((n.x * 0.45 + rng.gauss(0, 0.22), n.y * 0.5 + rng.gauss(0, 0.08), -1 + rng.gauss(0, 0.1))).normalized()
                    beard.append((c + spread(0.0035, 0.002, 0.004) - n * 0.002, n, way, (0.01 + 0.02 * low) * rng.uniform(0.5, 1.2), rng.uniform(0.0065, 0.0105), 0.003 + 0.004 * low))
        # under the cap: the temples, over the ears and down to the collar
        behind = c.y > head.y + 0.016
        temple = x > 0.055 and -0.02 < c.z - eye < 0.06 and c.y > head.y - 0.035
        if (behind or temple) and -0.085 < c.z - eye < (0.004 if behind else 0.05) and x < 0.086 and n.z > -0.6:
            shaded.add(index)
    mat = hair.material(hair.strand_picture())
    keep(hair.grow("beard", man.body, beard, mat, steps=4))
    layer = man.skin.data.uv_layers.active.data
    faces = man.skin.data.polygons
    (WORK / "shadow.json").write_text(json.dumps([[tuple(layer[i].uv) for i in faces[f].loop_indices] for f in shaded]))


def painted(name, file, rough=0.8, cut=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader, picture = nodes["Principled BSDF"], nodes.new("ShaderNodeTexImage")
    picture.image = bpy.data.images.load(str(WORK / "tex" / file))
    mat.node_tree.links.new(picture.outputs["Color"], shader.inputs["Base Color"])
    if cut:
        mat.node_tree.links.new(picture.outputs["Alpha"], shader.inputs["Alpha"])
    shader.inputs["Roughness"].default_value = rough
    return mat


def plain(name, colour, rough, metal=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*colour, 1)
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    return mat


def wear(thing, mat):
    thing.data.materials.clear()
    thing.data.materials.append(mat)
    return thing


def follow(thing, weights, rig):
    """`weights(co)` gives {bone: share}, or a list has them already. The rest pose is the pose it was made in."""
    thing.vertex_groups.clear()
    groups = {}
    for v in thing.data.vertices:
        for bone, share in (weights[v.index] if isinstance(weights, list) else weights(v.co)).items():
            if share > 0.001:
                groups.setdefault(bone, thing.vertex_groups.new(name=bone) if bone not in groups else groups[bone]).add([v.index], share, "REPLACE")
    thing.parent = rig
    thing.modifiers.new("Armature", "ARMATURE").object = rig


def fetch(names):
    got = {}
    for name in names:
        with bpy.data.libraries.load(str(WORK / f"{name}.blend")) as (there, here):
            here.objects = [n for n in there.objects if n == name]
        got[name] = here.objects[0]
        bpy.context.scene.collection.objects.link(got[name])
    return got


def saddle_up(man, tunic, near):
    """The rider's own clothes: coat skirts, cloak, trousers, boots, woven bands on the arms."""
    got = fetch(("panel_l", "panel_r"))
    moves = riding.seat(man.rig)
    sat = riding.seated(man.skin, near, moves)
    lap = person.nearest_weights(man.body, sat)
    coat = painted("skirt", "coat.png", 0.78)
    # the cloak is hung over all of this
    under = [sat, riding.seated(tunic, riding.sleeve_weights(near), moves), *(got[f"panel_{side}"] for side in "lr")]
    cape = riding.hang_cloak(man.rig, under[1], under)
    before = set(bpy.data.objects)
    beneath = riding.dressed_seat(man.body, man.skin, man.rig, man.waist)
    for half in under[2:]:
        # flat enough to stay whole when the horse rears and his hips tilt
        riding.pressed(half, beneath, man.waist, rounds=44)
    for thing in (*under[:2], *(set(bpy.data.objects) - before)):
        bpy.data.objects.remove(thing)
    weights = riding.cloak_weights(near, man.bones["neck_01"])
    held = riding.smoothed(cape, [weights(v.co) for v in cape.data.vertices])
    follow(wear(cape, painted("cloak", "cloak.png", 0.86)), held, man.rig)
    for side in "lr":
        half = got[f"panel_{side}"]
        weights = riding.skirt_weights(lap, man.waist, side)
        held = riding.smoothed(half, [weights(v.co) for v in half.data.vertices], rounds=30)
        for v, own in zip(half.data.vertices, held):
            v.co = riding.blended(own, moves).inverted() @ v.co
        follow(wear(half, coat), held, man.rig)
    follow(wear(riding.placket(tunic, man.bones["neck_01"].z - 0.045, man.waist + 0.03), painted("tiraz", "tiraz.png", 0.5)), near, man.rig)
    riding.add_cloak_bones(man.rig)
    top = man.bones["calf_l"].z - 0.09
    follow(wear(riding.leg_cloth(man.skin, top - 0.12, man.waist + 0.03), painted("trousers", "trousers.png", 0.85)), near, man.rig)
    hide = painted("leather", "boots.png", 0.5)
    for boot in riding.boots(man.skin, man.bones, top):
        follow(wear(boot, hide), near, man.rig)
    gold = painted("tiraz", "tiraz.png", 0.5)
    for side in "lr":
        ring, way = riding.limb_ring(tunic, man.bones, side, 0.42)
        band = cloth.ribbon("tiraz", ring, lambda p, n, way=way: way, 0.055, lift=0.012, repeat=2.0)
        follow(wear(band, gold), near, man.rig)


def finish():
    man = Person()
    rides = LOOK["hem"] == "ride"
    got = fetch(("tunic", *([] if rides else ["skirt"]), *(["beard"] if LOOK["beard"] else [])))
    tunic, kilt = got["tunic"], got.get("skirt")
    layer = tunic.data.uv_layers.active or tunic.data.uv_layers.new()
    for loop in tunic.data.loops:
        c = tunic.data.vertices[loop.vertex_index].co
        layer.data[loop.index].uv = ((c.x + c.y) * 3, c.z * 3)
    wear(tunic, painted("linen", "linen.png"))
    if kilt:
        wear(kilt, painted("skirt", "skirt.png", cut=True))
    braid = painted("braid", "braid.png", 0.55)
    band = wear(cloth.sash([tunic, kilt] if kilt else [tunic], man.waist, ends=not rides), painted("sash", "sash.png", 0.6))
    gold = plain("gold", (0.83, 0.5, 0.16), 0.26, 1.0)
    curls = painted("ringlets", "ringlet.png", 0.72)
    on_head, on_skin = [], []
    if LOOK["hat"] == "cap":
        brim, dome = finery.cap(man.skin, man.eye)
        on_head += [wear(brim, gold), wear(dome, painted("dome", "dome.png", 0.5))]
    elif LOOK["hat"] == "turban":
        on_head.append(wear(finery.turban(man.skin, man.eye), painted("turban", "turban.png", 0.85)))
    else:
        on_head.append(wear(finery.headband(man.skin, man.eye), gold if LOOK["jewels"] else painted("band", "sash.png", 0.7)))
    if LOOK["hat"] == "band":
        # a close layer under the curls, so no scalp shows between them
        brim, under = finery.cap(man.skin, man.eye)
        bpy.data.objects.remove(brim)
        for v in under.data.vertices:
            v.co.z -= 0.006
        on_head.append(wear(under, curls))
    if LOOK["beard"]:
        on_head += [wear(finery.beard(man, tunic, LOOK["beard"]), curls), got["beard"]]
    if LOOK["hair"] != "none":
        on_head.append(wear(finery.mane(man, LOOK["hair"], LOOK["hat"] == "band"), curls))
    if LOOK["jewels"]:
        beads, stones = finery.necklace(tunic, man.bones["neck_01"].z)
        on_skin += [wear(beads, gold), wear(finery.bracelets(man.skin, man.bones), gold), wear(stones, plain("lapis", (0.012, 0.045, 0.3), 0.18))]
        on_head.append(wear(finery.earrings(man.skin, man.eye), gold))
    if not rides:
        on_skin.append(wear(finery.sandals(man.skin, man.bones, laced=LOOK["hem"] == "knee"), plain("leather", (0.13, 0.055, 0.022), 0.6)))
    if LOOK["shawl"]:
        on_skin.append(wear(finery.shawl(tunic, kilt, man.waist), painted("shawl", "shawl.png", 0.72, cut=True)))
    trims = []
    arm = man.bones["hand_l"] - man.bones["lowerarm_l"] if rides else man.bones["lowerarm_l"] - man.bones["upperarm_l"]
    for ring in cloth.loops(tunic):
        middle = sum((p for p, _ in ring), Vector()) / len(ring)
        if middle.z < man.waist:
            continue
        if abs(middle.x) > 0.1:
            way = Vector((math.copysign(arm.x, middle.x), arm.y, arm.z))
            trims.append(cloth.ribbon("cuff", ring, lambda p, n, way=way: way, 0.028, repeat=2.2))
        else:
            trims.append(cloth.ribbon("collar", ring, lambda p, n, m=middle: m - p + Vector((0, 0, 0.05)), 0.026, repeat=3.4))
    # weights: cloth over the chest follows the nearest skin
    tree_of = person.nearest_weights(man.body, man.skin)
    for thing in (tunic, *trims):
        wear(thing, braid if thing in trims else thing.data.materials[0])
        follow(thing, riding.sleeve_weights(tree_of) if rides else tree_of, man.rig)
    hip, knee = man.bones["thigh_l"].z, man.bones["calf_l"].z

    def swing(c):
        """The skirt leaves the hips and goes with whichever leg is nearer, evenly shared at the middle."""
        t = max(0.0, min(1.0, (hip + 0.02 - c.z) / (hip - knee))) ** 0.8 * 0.92
        left = 0.5 + 0.5 * math.tanh(c.x / 0.07)
        # below the knee a long robe goes with the shins, but never all the way: cloth lags
        low = max(0.0, min(1.0, (knee + 0.04 - c.z) / 0.16)) * 0.6
        return {"pelvis": 1 - t, "thigh_l": t * left * (1 - low), "thigh_r": t * (1 - left) * (1 - low), "calf_l": t * left * low, "calf_r": t * (1 - left) * low}

    if kilt:
        follow(kilt, swing, man.rig)
    else:
        saddle_up(man, tunic, tree_of)
    follow(band, lambda c: {"spine_01": 0.5, "pelvis": 0.5} if c.z > man.waist - 0.06 else swing(c), man.rig)
    for thing in on_skin:
        follow(thing, tree_of, man.rig)
    for thing in on_head:
        follow(thing, lambda c: {"head": 1.0}, man.rig)
    for mat in man.body.data.materials:
        for node in mat.node_tree.nodes:
            if node.type == "TEX_IMAGE" and node.image and "diffuse" in node.image.filepath.lower():
                node.image = bpy.data.images.load(str(WORK / "tex" / "skin.png"))
        # pores and wrinkles
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        shader = next((node for node in nodes if node.type == "BSDF_PRINCIPLED"), None)
        if shader:
            relief, lift = nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeNormalMap")
            relief.image = bpy.data.images.load(str(WORK / "tex" / "skin-n.png"))
            relief.image.colorspace_settings.name = "Non-Color"
            links.new(relief.outputs["Color"], lift.inputs["Color"])
            links.new(lift.outputs["Normal"], shader.inputs["Normal"])
            shader.inputs["Roughness"].default_value = 0.58
    bpy.data.objects.remove(man.skin)
    person.trim(man.body, tunic, man.waist, -1 if rides else man.bones["foot_l"].z + 0.13 if LOOK["hem"] == "ankle" else knee + 0.1)
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK / "person.blend"))
    export(man)
    print("faces", {o.name: len(o.data.polygons) for o in bpy.context.scene.objects if o.type == "MESH"})


def export(man):
    """One mesh per material, so the page draws him in few strokes."""
    scene = bpy.context.scene
    meshes = [o for o in scene.objects if o.type == "MESH"]
    for thing in meshes:
        for modifier in [m for m in thing.modifiers if m.type != "ARMATURE"]:
            thing.modifiers.remove(modifier)
        # what each mesh is, for the page: the exporter keeps material names
        if thing.name in ("part_Eyebrows", "part_Eyelashes", "part_Eyes", "body"):
            thing.data.materials[0].name = {"part_Eyebrows": "brows", "part_Eyelashes": "lashes", "part_Eyes": "eyes", "body": "skin"}[thing.name]
    groups = {}
    for thing in meshes:
        groups.setdefault(thing.data.materials[0].name.split(".")[0], []).append(thing)
    for name, things in groups.items():
        bpy.ops.object.select_all(action="DESELECT")
        for thing in things:
            thing.select_set(True)
        bpy.context.view_layer.objects.active = things[0]
        if len(things) > 1:
            bpy.ops.object.join()
        things[0].name = name
    bpy.ops.export_scene.gltf(filepath=str(WORK / "person.glb"), export_format="GLB", export_animations=False, export_yup=True, export_skins=True, export_all_influences=False, export_image_format="AUTO")


{"base": base, "skirt": skirt, "top": top, "hair": hairs, "finish": finish}[STEP]()

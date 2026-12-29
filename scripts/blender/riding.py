"""Clothes for a man on a horse: they are cut and hung with him already in the saddle, then carried back to the pose he was made in.
The page seats him with the same measures (figure.ts), so there the cloth lies exactly as it fell here."""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

import cloth
import finery
import person

#: He is a little smaller than the horse's measures.
SIZE = 0.955
#: Middle of the hips over the ground, and the ankle seen from there, on the horse: (out, back, up).
HIPS = 1.566
ANKLE = (0.312, 0.007, -0.742)
#: Skin of horse, cloth and saddle: heights along the back, and how wide it is lower down.
BACK = ((-0.34, 1.50), (-0.30, 1.618), (-0.25, 1.602), (-0.20, 1.515), (-0.15, 1.492), (-0.10, 1.483), (0.0, 1.486), (0.05, 1.495), (0.10, 1.511), (0.15, 1.561), (0.20, 1.618), (0.235, 1.60), (0.27, 1.49), (0.40, 1.475), (0.60, 1.465), (0.75, 1.39))
SIDES = ((0.05, -0.012), (0.10, -0.045), (0.145, -0.085), (0.262, 1.30), (0.288, 1.20), (0.288, 1.10), (0.282, 0.95), (0.25, 0.86))


def turn_to(a, b):
    return a.normalized().rotation_difference(b.normalized()).to_matrix()


def seat(rig):
    """How each bone is turned, and where it goes, when he rides: bone -> matrix from the pose he was made in."""
    at = {b.name: b.head_local.copy() for b in rig.data.bones}
    moves = {}
    hip = Vector((0, at["thigh_l"].y, at["thigh_l"].z))
    move = lambda bone, turn, to: moves.__setitem__(bone, Matrix.Translation(to) @ turn.to_4x4() @ Matrix.Translation(-at[bone]))
    for side, s in (("l", 1), ("r", -1)):
        thigh, calf, foot = at[f"thigh_{side}"], at[f"calf_{side}"], at[f"foot_{side}"]
        ankle = hip + Vector((ANKLE[0] * s, ANKLE[1], ANKLE[2])) / SIZE
        a, b = (calf - thigh).length, (foot - calf).length
        way = ankle - thigh
        far = way.length
        way.normalize()
        along = (a * a + far * far - b * b) / (2 * far)
        pole = Vector((0.45 * s, -1, 0))
        pole = (pole - way * pole.dot(way)).normalized()
        knee = thigh + way * along + pole * math.sqrt(max(0, a * a - along * along))
        move(f"thigh_{side}", turn_to(calf - thigh, knee - thigh), thigh)
        move(f"calf_{side}", turn_to(foot - calf, ankle - knee), knee)
        # the toe a little up and out, as in a stirrup
        level = Matrix.Rotation(s * 0.16, 3, "Z") @ Matrix.Rotation(-0.10, 3, "X")
        move(f"foot_{side}", level, ankle)
        moves[f"ball_{side}"] = moves[f"foot_{side}"]
        # the arms, roughly: elbows by the ribs, hands before the saddle
        shoulder, elbow, hand = at[f"upperarm_{side}"], at[f"lowerarm_{side}"], at[f"hand_{side}"]
        upper = Vector((0.30 * s, -0.12, -0.95)).normalized() * (elbow - shoulder).length
        fore = Vector((-0.05 * s, -0.95, -0.10)).normalized() * (hand - elbow).length
        move(f"upperarm_{side}", turn_to(elbow - shoulder, upper), shoulder)
        move(f"lowerarm_{side}", turn_to(hand - elbow, fore), shoulder + upper)
        turned = turn_to(hand - elbow, fore)
        for bone in rig.data.bones:
            if bone.name.endswith(f"_{side}") and bone.name.split("_")[0] in ("hand", "index", "middle", "ring", "pinky", "thumb"):
                moves[bone.name] = Matrix.Translation(shoulder + upper + fore) @ turned.to_4x4() @ Matrix.Translation(-hand)
    return moves


def blended(weights, moves):
    out = Matrix.Identity(4) * 0
    total = 0
    for bone, share in weights.items():
        out += moves.get(bone, Matrix.Identity(4)) * share
        total += share
    return out * (1 / total) if total else Matrix.Identity(4)


def seated(skin, weights_at, moves, name="seated"):
    """The body as it sits."""
    twin = skin.copy()
    twin.data = skin.data.copy()
    twin.name = name
    bpy.context.scene.collection.objects.link(twin)
    for v in twin.data.vertices:
        v.co = blended(weights_at(v.co), moves) @ v.co
    return twin


def undo(thing, weights_at, moves):
    """Back to the pose he was made in: the skeleton will carry it here again. Returns the weights of each point."""
    held = [weights_at(v.co) for v in thing.data.vertices]
    for v, weights in zip(thing.data.vertices, held):
        v.co = blended(weights, moves).inverted() @ v.co
    return held


def horse_back(rig):
    """The horse under him, as far as the cloth will notice, in his own measures."""
    hip = rig.data.bones["thigh_l"].head_local
    place = lambda x, y, z: Vector((x / SIZE, (y + 0.045) / SIZE + hip.y, (z - HIPS) / SIZE + hip.z))
    ys = np.linspace(BACK[0][0], BACK[-1][0], 40)
    grid = []
    for y in ys:
        top = float(np.interp(y, [p[0] for p in BACK], [p[1] for p in BACK]))
        half = [(0.0, top)] + [(x, top + z if z < 0 else z) for x, z in SIDES]
        grid.append([place(-x, y, z) for x, z in half[:0:-1]] + [place(x, y, z) for x, z in half])
    columns = len(grid[0])
    verts = [p for row in grid for p in row]
    faces = [(r * columns + c, r * columns + c + 1, (r + 1) * columns + c + 1, (r + 1) * columns + c) for r in range(len(grid) - 1) for c in range(columns - 1)]
    return cloth.sheet("horseback", verts, faces, [(0, 0)] * len(verts))


def merged(name, things):
    mesh = bmesh.new()
    for thing in things:
        mesh.from_mesh(thing.data)
    data = bpy.data.meshes.new(name)
    mesh.to_mesh(data)
    mesh.free()
    out = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(out)
    return out


def panel(waist_ring, waist, side, long=0.80, columns=46, rows=32):
    """Half of the coat's skirt, from the middle of the front round one side to the back. Starts spread over the thigh."""
    verts, uvs = [], []
    ring, centre = waist_ring
    first, last = math.radians(4), math.radians(158)
    for r in range(rows):
        t = r / (rows - 1)
        for c in range(columns):
            u = c / (columns - 1)
            a = first + (last - first) * u
            out = np.array([math.sin(a) * side, -math.cos(a)])
            reach = ring(a * side) + 0.012
            # over the thigh first, then down
            level = 0.88 - 0.25 * u
            run = min(t * long, 0.40)
            fall = max(0, t * long - 0.40)
            fan = 1 + 0.35 * t
            pleat = 0.011 * math.sin(u * 31) * min(1, t * 3)
            d = reach + run * level * fan + 0.05 * min(1, fall * 5) + pleat
            verts.append(Vector((centre[0] + out[0] * d, centre[1] + out[1] * d, waist + 0.03 - run * math.sqrt(1 - min(level, 0.99) ** 2) - fall)))
            uvs.append((u, 1 - t))
    faces = [(r * columns + c, (r + 1) * columns + c, (r + 1) * columns + c + 1, r * columns + c + 1) for r in range(rows - 1) for c in range(columns - 1)]
    if side < 0:
        faces = [f[::-1] for f in faces]
    return cloth.sheet(f"panel_{'l' if side > 0 else 'r'}", verts, faces, uvs)


def waistline(skin, waist):
    points = np.array([v.co for v in skin.data.vertices])
    near = points[(np.abs(points[:, 2] - waist) < 0.04) & (np.abs(points[:, 0]) < 0.24)]
    centre = np.array([0.0, (near[:, 1].min() + near[:, 1].max()) / 2])
    return (lambda a: float(np.max((near[:, :2] - centre) @ np.array([math.sin(a), -math.cos(a)])))), centre


def cloak(skin, rig, long=1.12, columns=58, rows=44):
    """A wool cloak lying on both shoulders and falling down his back over the horse."""
    points = np.array([v.co for v in skin.data.vertices])
    neck = rig.data.bones["neck_01"].head_local
    centre = np.array([0.0, neck.y + 0.012])
    verts, uvs = [], []
    for r in range(rows):
        t = r / (rows - 1)
        for c in range(columns):
            u = c / (columns - 1)
            # from the left collarbone round the back to the right one
            a = math.radians(58) + math.radians(244) * u
            out = np.array([math.sin(a), -math.cos(a)])
            run = t * long
            back = max(0.0, -math.cos(a))
            over = 0.075 + min(run, 0.22) * (1.0 - 0.35 * back)
            drop = max(0, run - 0.17)
            d = over + 0.12 * min(1, drop * 2) + 0.14 * t * back + 0.012 * math.sin(u * 44) * min(1, t * 3)
            x, y = centre[0] + out[0] * d, centre[1] + out[1] * d
            near = points[(np.abs(points[:, 0] - x) < 0.03) & (np.abs(points[:, 1] - y) < 0.03) & (points[:, 2] > neck.z - 0.35) & (points[:, 2] < neck.z + 0.05)]
            top = near[:, 2].max() + 0.02 if len(near) and drop == 0 else None
            z = neck.z + 0.012 - 0.42 * min(run, 0.17) - drop
            verts.append(Vector((x, y, max(z, top + 0.02) if top else z)))
            uvs.append((u, 1 - t))
    faces = [(r * columns + c, r * columns + c + 1, (r + 1) * columns + c + 1, (r + 1) * columns + c) for r in range(rows - 1) for c in range(columns - 1)]
    return cloth.sheet("cloak", verts, faces, uvs)


def leg_cloth(skin, low, high):
    """Loose trousers: the skin of the legs, let out and smoothed, gathered above the boot."""
    legs = skin.copy()
    legs.data = skin.data.copy()
    legs.name = "trousers"
    bpy.context.scene.collection.objects.link(legs)
    mesh = bmesh.new()
    mesh.from_mesh(legs.data)
    bmesh.ops.delete(mesh, geom=[f for f in mesh.faces if not (low < f.calc_center_median().z < high and abs(f.calc_center_median().x) < 0.30)], context="FACES")
    for _ in range(14):
        bmesh.ops.smooth_vert(mesh, verts=[v for v in mesh.verts if not v.is_boundary], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    mesh.normal_update()
    for v in mesh.verts:
        t = (v.co.z - low) / (high - low)
        full = 0.012 + 0.030 * math.sin(math.pi * min(1, max(0, t * 1.25))) ** 0.8
        crease = 0.005 * math.sin(v.co.z * 58 + 3 * math.sin(v.co.x * 24) + v.co.y * 20) * min(1, t * 4)
        v.co += v.normal * (full + crease)
    mesh.to_mesh(legs.data)
    mesh.free()
    legs.data.shade_smooth()
    layer = legs.data.uv_layers.active or legs.data.uv_layers.new()
    for loop in legs.data.loops:
        c = legs.data.vertices[loop.vertex_index].co
        layer.data[loop.index].uv = ((c.x + c.y) * 2.6, c.z * 2.6)
    return legs


def boots(skin, bones, high):
    """Soft leather boots: foot and shin wrapped as one, with a sole, a heel and a turned-down top."""
    out = []
    for side, s in (("l", 1), ("r", -1)):
        ankle, ball = bones[f"foot_{side}"], bones[f"ball_{side}"]
        foot = skin.copy()
        foot.data = skin.data.copy()
        foot.name = f"boot_{side}"
        bpy.context.scene.collection.objects.link(foot)
        mesh = bmesh.new()
        mesh.from_mesh(foot.data)
        bmesh.ops.delete(mesh, geom=[f for f in mesh.faces if not (f.calc_center_median().z < high and f.calc_center_median().x * s > 0 and abs(f.calc_center_median().x) < 0.34)], context="FACES")
        bmesh.ops.holes_fill(mesh, edges=[e for e in mesh.edges if e.is_boundary], sides=0)
        mesh.normal_update()
        for v in mesh.verts:
            v.co += v.normal * (0.0085 if v.co.z < 0.12 else 0.0125)
        mesh.to_mesh(foot.data)
        mesh.free()
        # one skin over all the toes
        bpy.context.view_layer.objects.active = foot
        remesh = foot.modifiers.new("one", "REMESH")
        remesh.mode, remesh.voxel_size, remesh.use_smooth_shade = "VOXEL", 0.0065, True
        soft = foot.modifiers.new("soft", "SMOOTH")
        soft.factor, soft.iterations = 0.6, 22
        less = foot.modifiers.new("less", "DECIMATE")
        less.ratio = 0.42
        data = bpy.data.meshes.new_from_object(foot.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        foot.modifiers.clear()
        foot.data = data
        toe = Vector((ball.x - ankle.x, ball.y - ankle.y, 0)).normalized()
        for v in data.vertices:
            ahead = (v.co - Vector((ankle.x, ankle.y, v.co.z))).dot(toe)
            if v.co.z < 0.10:
                # a long toe that turns up a little
                t = max(0.0, (ahead - 0.13) / 0.10)
                v.co += toe * 0.022 * t + Vector((0, 0, 0.012 * t * t))
            v.co.z = max(v.co.z, 0.0 if ahead > 0.05 or v.co.z > 0 else -0.002)
            if v.co.z > high - 0.035:
                v.co.x += (v.co.x - ankle.x) * 0.10
        layer = data.uv_layers.active or data.uv_layers.new(name="UVMap")
        for loop in data.loops:
            c = data.vertices[loop.vertex_index].co
            around = math.atan2(c.x - ankle.x, c.y - ankle.y) / math.tau
            layer.data[loop.index].uv = (0.55 + 0.4 * abs(around) * 2, c.z * 2.4 + (c.y - ankle.y) * 2)
        data.shade_smooth()
        out.append(foot)
    return out


def limb_ring(thing, bones, side, share):
    a, b = bones[f"upperarm_{side}"], bones[f"lowerarm_{side}"]
    way = (b - a).normalized()
    outline = finery.slice_of(thing, a.lerp(b, share), way, 0.12)
    return outline, way


def smoothed(thing, held, rounds=8):
    """Neighbouring points agree on which bones they follow."""
    beside = [[] for _ in thing.data.vertices]
    for edge in thing.data.edges:
        a, b = edge.vertices
        beside[a].append(b)
        beside[b].append(a)
    for _ in range(rounds):
        fresh = []
        for i, own in enumerate(held):
            total = dict(own)
            for j in beside[i]:
                for bone, share in held[j].items():
                    total[bone] = total.get(bone, 0) + share
            fresh.append({bone: share / (len(beside[i]) + 1) for bone, share in total.items()})
        held = fresh
    out = []
    for own in held:
        best = sorted(own.items(), key=lambda item: -item[1])[:4]
        total = sum(share for _, share in best)
        out.append({bone: share / total for bone, share in best})
    return out


def only(weights, allowed, otherwise):
    kept = {bone: share for bone, share in weights.items() if bone in allowed}
    total = sum(kept.values())
    return {bone: share / total for bone, share in kept.items()} if total > 0.05 else {otherwise: 1.0}


def past_wrist(bones):
    """True beyond the end of a long sleeve, measured along the forearm."""
    elbow, hand = bones["lowerarm_l"], bones["hand_l"]
    way = hand - elbow

    def past(c):
        t = (Vector((abs(c.x), c.y, c.z)) - elbow).dot(way) / way.length_squared
        return abs(c.x) > 0.3 and t > 0.90

    return past


def sleeve_weights(near):
    """A sleeve follows the arm, never the hand."""
    allowed = ("pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "clavicle_l", "clavicle_r", "upperarm_l", "upperarm_r", "lowerarm_l", "lowerarm_r")
    return lambda co: only(near(co), allowed, "lowerarm_l" if co.x > 0 else "lowerarm_r")


def dressed_seat(body, skin, rig, waist):
    """What the coat and the cloak lie on: the man in trousers and boots, seated, and the horse."""
    bones = {b.name: b.head_local.copy() for b in rig.data.bones}
    near = person.nearest_weights(body, skin)
    moves = seat(rig)
    top = bones["calf_l"].z - 0.09
    parts = [seated(skin, near, moves), seated(leg_cloth(skin, top - 0.12, waist + 0.03), near, moves, "seated_trousers")]
    parts += [seated(boot, near, moves, "seated_boot") for boot in boots(skin, bones, top)]
    return merged("lap", [*parts, horse_back(rig)])


def pressed(sheet, lap, waist, rounds=14):
    """Cloth folded over itself tears when it is bent again, so small folds are ironed out. It stays outside what it lies on."""
    tree = finery.BVHTree.FromObject(lap, bpy.context.evaluated_depsgraph_get())
    points = sheet.data.vertices
    beside = [[] for _ in points]
    for edge in sheet.data.edges:
        a, b = edge.vertices
        beside[a].append(b)
        beside[b].append(a)
    for _ in range(rounds):
        fresh = []
        for i, v in enumerate(points):
            # an edge only slides along itself, or the sheet would shrink
            near = beside[i] if len(beside[i]) == 4 else [j for j in beside[i] if len(beside[j]) < 4]
            middle = sum((points[j].co for j in near), Vector()) / len(near)
            fresh.append(v.co.lerp(middle, 0.5 * min(1, max(0, (waist - v.co.z) / 0.08))))
        for v, co in zip(points, fresh):
            v.co = co
        for v in points:
            hit, normal, *_ = tree.find_nearest(v.co, 0.05)
            if hit is not None and (v.co - hit).dot(normal) < 0.008:
                v.co = hit + normal * 0.008
    sheet.data.update()
    return sheet


def hang_all(body, skin, rig, waist):
    """The two halves of the skirt of his coat as they fall. In the pose he rides in."""
    lap = dressed_seat(body, skin, rig, waist)
    ring = waistline(skin, waist)
    return [cloth.drape(panel(ring, waist, side), lap, lambda c: float(c.z > waist - 0.002), frames=60, stiffness=2.5) for side in (1, -1)]


def hang_cloak(rig, top, under):
    """His cloak falls last, over the sleeves and the coat (`under`, all in the riding pose)."""
    horse = horse_back(rig)
    lap = merged("lap", [*under, horse])
    neck = rig.data.bones["neck_01"].head_local
    out = cloth.drape(cloak(top, rig), lap, lambda c: float((Vector((c.x, c.y - neck.y - 0.012, 0))).length < 0.105 and c.z > neck.z - 0.10), frames=60, stiffness=2.0)
    for thing in (lap, horse):
        bpy.data.objects.remove(thing)
    # a little room for the arms, which move
    out.data.update()
    loose = [v.co + v.normal * (0.018 if v.normal.dot(Vector((v.co.x, v.co.y - neck.y, 0))) > 0 else -0.018) * min(1, max(0, (neck.z - v.co.z) / 0.12)) * min(1, abs(v.co.x) / 0.15) for v in out.data.vertices]
    for v, co in zip(out.data.vertices, loose):
        v.co = co
    return out


def placket(coat, collar, waist, wide=0.05):
    """The woven edge where the coat closes, from the collar down to the belt."""
    tree = finery.BVHTree.FromObject(coat, bpy.context.evaluated_depsgraph_get())
    verts, uvs, faces = [], [], []
    rows = 26
    for r in range(rows):
        t = r / (rows - 1)
        for c in range(4):
            hit, normal, *_ = tree.ray_cast(Vector(((c / 3 - 0.5) * wide + 0.004, -0.7, collar + (waist - collar) * t)), Vector((0, 1, 0)))
            verts.append(hit + normal * (0.0045 if c in (1, 2) else 0.0025))
            uvs.append((t * 1.0, c / 3))
    for r in range(rows - 1):
        for c in range(3):
            k = r * 4 + c
            faces.append((k, k + 4, k + 5, k + 1))
    return cloth.sheet("placket", verts, faces, uvs)


#: Bones that let the cloak swing after him: head and tail, from the neck down.
CLOAK_BONES = (("cloak_1", "spine_03", 0.10, 0.42), ("cloak_2", "cloak_1", 0.42, 0.95))


def add_cloak_bones(rig):
    neck = rig.data.bones["neck_01"].head_local.copy()
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name, parent, a, b in CLOAK_BONES:
        bone = rig.data.edit_bones.new(name)
        bone.head, bone.tail = neck + Vector((0, 0.10, -a)), neck + Vector((0, 0.16, -b))
        bone.parent = rig.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")


def cloak_weights(near, neck):
    def at(co):
        drop = neck.z - co.z
        low = max(0.0, min(1.0, (drop - 0.10) / 0.35))
        lower = max(0.0, min(1.0, (drop - 0.45) / 0.40))
        out = {bone: share * (1 - low) for bone, share in only(near(co), ("spine_02", "spine_03", "clavicle_l", "clavicle_r"), "spine_03").items()}
        out["cloak_1"] = low * (1 - lower)
        out["cloak_2"] = low * lower
        return out

    return at


def skirt_weights(near, waist, side):
    allowed = ("pelvis", f"thigh_{side}", f"calf_{side}")

    def at(co):
        top = max(0.0, min(1.0, (co.z - waist + 0.08) / 0.09))
        out = {bone: share * (1 - top) for bone, share in only(near(co), allowed, "pelvis").items()}
        out["pelvis"] = out.get("pelvis", 0) + top
        return out

    return at

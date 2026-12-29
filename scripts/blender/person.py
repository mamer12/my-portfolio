"""A real human body from MakeHuman (CC0), dressed for Babylon. Shared by build.py and the preview renders."""
import importlib
from pathlib import Path

import bpy

MPFB = "bl_ext.user_default.mpfb"
def service(name):
    module = importlib.import_module(f"{MPFB}.services.{name.lower()}")
    return getattr(module, name)

def assets() -> Path:
    return Path(service("LocationService").get_user_data())

LOOK = {
    "gender": 1.0, "age": 0.74, "muscle": 0.68, "weight": 0.5, "proportions": 0.72, "height": 0.56,
    "cupsize": 0.5, "firmness": 0.5, "race": {"asian": 0.12, "caucasian": 0.76, "african": 0.12},
}
FACE = {
    # a strong hooked nose, heavy brow, high cheekbones over hollow cheeks, a broad jaw
    "nose/nose-hump-incr": 0.75, "nose/nose-scale-vert-incr": 0.3, "nose/nose-point-down": 0.45, "nose/nose-volume-incr": 0.35, "nose/nose-width2-incr": 0.3,
    "head/head-rectangular": 0.4, "head/head-age-incr": 0.35, "forehead/forehead-nubian-incr": 0.25,
    "eyebrows/eyebrows-trans-down": 0.55, "eyebrows/eyebrows-trans-forward": 0.6, "eyebrows/eyebrows-angle-down": 0.75,
    "chin/chin-width-incr": 0.4, "chin/chin-bones-incr": 0.35, "mouth/mouth-laugh-lines-in": 0.5, "mouth/mouth-angles-down": 0.08,
    **{f"cheek/{s}-cheek-{part}": value for s in "lr" for part, value in (("bones-incr", 0.6), ("volume-decr", 0.45), ("inner-decr", 0.3))},
    **{f"eyes/{s}-eye-{part}": value for s in "lr" for part, value in (("bag-incr", 0.55), ("eyefold-down", 0.15), ("height2-decr", 0.1), ("push1-in", 0.25))},
}

def body(look):
    human = service("HumanService").create_human(macro_detail_dict={**LOOK, "age": look["age"], "muscle": look.get("muscle", LOOK["muscle"])})
    # a young face keeps its shape but loses the lines
    soft = 0.35 if look.get("gentle") else 1.0
    face = {**{name: value * soft for name, value in FACE.items()}, **look.get("face", {})}
    targets = Path(service("LocationService").get_mpfb_data("targets"))
    for name, value in face.items():
        path = targets / f"{name}.target.gz"
        if path.exists():
            service("TargetService").load_target(human, str(path), weight=value, name=path.name.split(".")[0])
        else:
            print("NO TARGET", name)
    return human

def dress_head(human, beard=None):
    H = service("HumanService")
    parts = {"Eyes": "eyes/low-poly/low-poly.mhclo", "Eyebrows": "eyebrows/eyebrow009/eyebrow009.mhclo", "Eyelashes": "eyelashes/eyelashes01/eyelashes01.mhclo", "Clothes": beard}
    out = {}
    for kind, path in parts.items():
        if path is None:
            continue
        file = assets() / path
        if not file.exists():
            print("NO ASSET", path); continue
        out[kind] = H.add_mhclo_asset(str(file), human, asset_type=kind, subdiv_levels=0)
    return out


def nearest_weights(body, skin):
    """The body's own bone weights at the nearest point of its skin."""
    from mathutils.kdtree import KDTree

    names = {g.index: g.name for g in body.vertex_groups}
    bones = {b.name for b in bpy.data.objects["rig"].data.bones}
    tree = KDTree(len(skin.data.vertices))
    for v in skin.data.vertices:
        tree.insert(v.co, v.index)
    tree.balance()
    known = [{names[g.group]: g.weight for g in v.groups if names.get(g.group) in bones} for v in skin.data.vertices]

    def at(co):
        out = {}
        for _, index, distance in tree.find_n(co, 6):
            near = 1 / (distance + 0.004)
            for bone, share in known[index].items():
                out[bone] = out.get(bone, 0) + share * near
        total = sum(out.values()) or 1
        best = sorted(out.items(), key=lambda item: -item[1])[:4]
        total = sum(share for _, share in best) or 1
        return {bone: share / total for bone, share in best}

    return at


def trim(body, tunic, waist, knee):
    """Takes away the helper shapes and the skin that the clothes always hide."""
    import bmesh

    group = body.vertex_groups["body"].index
    mesh = bmesh.new()
    mesh.from_mesh(body.data)
    layer = mesh.verts.layers.deform.active
    collar = max(v.co.z for v in tunic.data.vertices) - 0.09
    sleeve = max(abs(v.co.x) for v in tunic.data.vertices) - 0.09
    helper = [v for v in mesh.verts if v[layer].get(group, 0) < 0.5]
    bmesh.ops.delete(mesh, geom=helper, context="VERTS")
    hidden = [f for f in mesh.faces if (knee < f.calc_center_median().z < collar) and abs(f.calc_center_median().x) < (sleeve if f.calc_center_median().z > waist + 0.12 else 0.26)]
    bmesh.ops.delete(mesh, geom=hidden, context="FACES")
    mesh.to_mesh(body.data)
    mesh.free()
    for modifier in [m for m in body.modifiers if m.type == "MASK"]:
        body.modifiers.remove(modifier)

"""Sculpts the people into public/art/person-<name>.{bin,webp} and person-<name>-n.webp.

uv run --with numpy --with scipy --with pillow python scripts/sculpt/build.py [names]
"""
import json
import struct
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

import people as P
from shapes import cast, normals

OUT = Path(__file__).resolve().parents[2] / "public" / "art"
SHEET = 1024 if "--draft" in sys.argv else 2048
# where each piece sits in the picture (x, y, w, h as shares), and its mesh (rows, columns)
PLAN = {
    "torso": ((0.0, 0.0, 0.5, 0.62), (84, 72)),
    "head": ((0.5, 0.0, 0.5, 0.5), (110, 96)),
    "arm": ((0.5, 0.5, 0.25, 0.5), (44, 28)),
    "thigh": ((0.0, 0.62, 0.16, 0.2), (18, 20)),
    "shin": ((0.16, 0.62, 0.17, 0.2), (24, 22)),
    "foot": ((0.33, 0.62, 0.17, 0.2), (30, 30)),
    "fist": ((0.75, 0.5, 0.25, 0.25), (34, 36)),
    "palm": ((0.75, 0.75, 0.25, 0.25), (44, 36)),
}


def pieces(look):
    hem = look["hem"]
    return {
        "torso": (P.torso(look), (0, hem, 0), (0, 1130, 0), "y", (0.0, 0.1), lambda x, t: P.dress(look, x, t)),
        "head": (P.head(look), (0, 1056 if look["beard"] else 1090, 0), (-8, 1375, 0), "y", (0.0, 0.2), lambda x, t: P.groom(look, x, t)),
        "arm": (P.arm(look), (0, -488, 0), (0, -12, 0), "y", (0.0, 0.14), lambda x, t: P.sleeve(look, x, t)),
        "thigh": (P.thigh, (0, -350, 0), (0, 0, 0), "y", (0.12, 0.12), P.flesh),
        "shin": (P.shin, (0, -350, 0), (0, 0, 0), "y", (0.08, 0.12), P.flesh),
        "foot": (P.foot, (-24, -34, 0), (100, -46, 0), "f", (0.2, 0.2), P.sandal),
        "fist": (P.fist, (0, -62, 2), (0, 8, 0), "y", (0.28, 0.1), P.flesh),
        "palm": (P.palm, (2, -150, 2), (0, 8, 0), "y", (0.12, 0.08), P.flesh),
    }


def build(name):
    look = P.LOOKS[name]
    colour = np.zeros((SHEET, SHEET, 3))
    bump = np.full((SHEET, SHEET, 3), 128.0)
    parts, blob = {}, b""
    for part, (solid, start, end, axis, cap, finish) in pieces(look).items():
        (px, py, pw, ph), (mr, mc) = PLAN[part]
        w, h = round(pw * SHEET), round(ph * SHEET)
        points, turn = cast(solid, start, end, axis, h, w, cap=cap)
        skin = finish(points, turn)
        n, _, _ = normals(points)
        fine = points + n * gaussian_filter(skin.lift, 0.8, mode=("nearest", "wrap"))[..., None]
        soft = np.stack([gaussian_filter(fine[..., i], (h / mr / 2.2, w / mc / 2.2), mode=("nearest", "wrap")) for i in range(3)], -1)
        soft[:, 0] = soft[:, -1] = (soft[:, 0] + soft[:, -1]) / 2
        hi, _, _ = normals(fine)
        base, du, dv = normals(soft)
        tangent = du - (du * base).sum(-1, keepdims=True) * base
        tangent /= np.linalg.norm(tangent, axis=-1, keepdims=True) + 1e-9
        up = dv - (dv * base).sum(-1, keepdims=True) * base
        up /= np.linalg.norm(up, axis=-1, keepdims=True) + 1e-9
        # hollows are darker, as if the glaze had pooled there
        low = np.stack([gaussian_filter(fine[..., i], (h / 60, w / 60), mode=("nearest", "wrap")) for i in range(3)], -1)
        hollow = ((low - fine) * hi).sum(-1)
        rgb = skin.rgb * np.clip(1 - np.clip(hollow, -3, 14)[..., None] * 0.032, 0.4, 1.1)
        slot = np.s_[round(py * SHEET):round(py * SHEET) + h, round(px * SHEET):round(px * SHEET) + w]
        colour[slot] = rgb[::-1]
        bump[slot] = np.stack([(hi * tangent).sum(-1) * 127 + 128, (hi * up).sum(-1) * 127 + 128, skin.gold * 255], -1)[::-1]
        ri = np.round(np.linspace(0, h - 1, mr)).astype(int)
        ci = np.round(np.linspace(0, w - 1, mc)).astype(int)
        mesh = soft[np.ix_(ri, ci)].copy()
        mesh[:, -1] = mesh[:, 0]
        if cap[1] > 0:
            mesh[-1] = mesh[-1].mean(0)
        if cap[0] > 0:
            mesh[0] = mesh[0].mean(0)
        out = np.round(np.stack([-mesh[..., 0], mesh[..., 1], mesh[..., 2]], -1) * 16).astype("<i2")
        parts[part] = dict(at=len(blob) // 2, rows=mr, columns=mc, box=[px, py, pw, ph])
        blob += out.tobytes()
    text = json.dumps(parts).encode()
    text += b" " * (-len(text) % 4)
    (OUT / f"person-{name}.bin").write_bytes(struct.pack("<I", len(text)) + text + blob)
    for data, tail in ((colour, ""), (bump, "-n")):
        picture = Image.fromarray(np.clip(data, 0, 255).astype("uint8"))
        for side, small in ((SHEET * 3 // 4, ""), (768, "-s")):
            picture.resize((side, side), Image.LANCZOS).save(OUT / f"person-{name}{tail}{small}.webp", quality=84, method=5)
    return name


if __name__ == "__main__":
    names = [a for a in sys.argv[1:] if a != "--draft"] or list(P.LOOKS)
    with ProcessPoolExecutor(7) as pool:
        for done in pool.map(build, names):
            print(done, [round((OUT / f"person-{done}{e}").stat().st_size / 1024) for e in (".bin", ".webp", "-n.webp")])

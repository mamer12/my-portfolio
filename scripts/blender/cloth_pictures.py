"""Paints the linen, the woven borders and the olive skin. Run with: uv run --with pillow --with numpy python cloth_pictures.py <middle-aged skin.png> <old skin.png> <out>"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from wardrobe import PEOPLE

GOLD, LAPIS, CREAM, RED = (196, 138, 48), (20, 38, 104), (232, 219, 188), (132, 30, 24)
out = Path(sys.argv[3])
LOOK = PEOPLE[out.parent.name]
LONG = LOOK["hem"] == "ankle"
rng = np.random.default_rng(5)


def linen(size, colour, strength=0.13):
    """Uneven threads both ways."""
    w, h = size
    across = np.repeat(rng.normal(0, 1, (h, max(2, w // 40))), 40, axis=1)[:, :w]
    across = np.pad(across, ((0, 0), (0, w - across.shape[1])), mode="edge")
    down = np.repeat(rng.normal(0, 1, (max(2, h // 40), w)), 40, axis=0)[:h]
    down = np.pad(down, ((0, h - down.shape[0]), (0, 0)), mode="edge")
    soft = Image.fromarray(np.uint8(rng.random((h // 64 + 2, w // 64 + 2)) * 255)).resize(size, Image.BICUBIC)
    tone = 1 + strength * 0.32 * (across + down) + 0.12 * (np.asarray(soft) / 255 - 0.5)
    return Image.fromarray(np.uint8(np.clip(np.array(colour) * tone[..., None], 0, 255)))


def rosette(draw, x, y, r):
    for i in range(12):
        a = i * math.pi / 6
        cx, cy = x + math.cos(a) * r * 0.62, y + math.sin(a) * r * 0.62
        draw.ellipse([cx - r * 0.2, cy - r * 0.2, cx + r * 0.2, cy + r * 0.2], fill=CREAM)
        draw.line([x, y, cx, cy], fill=CREAM, width=max(1, int(r * 0.3)))
    draw.ellipse([x - r * 0.26, y - r * 0.26, x + r * 0.26, y + r * 0.26], fill=GOLD)


def border(picture, top, height, count):
    """Gold cord, lapis with rosettes, gold cord, as on the glazed walls."""
    draw, w = ImageDraw.Draw(picture), picture.width
    cord = height * 0.12
    draw.rectangle([0, top, w, top + height], fill=LAPIS)
    for y in (top, top + height - cord):
        draw.rectangle([0, y, w, y + cord], fill=GOLD)
        for x in range(0, w, 7):
            draw.line([x, y + cord, x + 5, y], fill=(128, 82, 24), width=2)
    for i in range(count):
        rosette(draw, (i + 0.5) * w / count, top + height / 2, height * 0.34)
    return picture


def woven(picture, seed=2):
    """The threads show through whatever is painted on them."""
    noise = np.random.default_rng(seed).normal(1, 0.07, (picture.height, picture.width, 1))
    return Image.fromarray(np.uint8(np.clip(np.asarray(picture) * noise, 0, 255)))


# skirt: linen, border, then a fringe of tassels cut out by alpha
S = 4
w, h = 2048, 1024
skirt = linen((w, h), LOOK["cloth"])
# on a long robe the same border covers a smaller share of the cloth
deep = 0.075 if LONG else 0.13
band = border(Image.new("RGB", (w * 2, int(h * deep * 2))), 0, int(h * deep * 2), 64 if LONG else 44).resize((w, int(h * deep)), Image.LANCZOS)
line = int(h * (0.87 if LONG else 0.76))
skirt.paste(band, (0, line))
ImageDraw.Draw(skirt).rectangle([0, line - 14, w, line - 6], fill=RED)
skirt = woven(skirt)
fringe = line + band.height
pixels, alpha = np.asarray(skirt).copy(), np.full((h, w), 255, np.uint8)
xs = np.arange(w)
for y in range(fringe, h):
    t = (y - fringe) / (h - fringe)
    cycle = (xs % 16) / 16
    inside = np.abs(cycle - 0.5) < (0.46 if t < 0.2 else 0.36 + 0.06 * t)
    thread = 0.72 + 0.4 * np.abs(np.sin(xs * 2.1))
    pixels[y] = np.clip(np.array(GOLD if t < 0.12 else (206, 176, 118))[None] * thread[:, None], 0, 255)
    alpha[y] = np.where(inside, 255, 0)
Image.fromarray(np.dstack([pixels, alpha])).save(out / "skirt.png")
linen((512, 512), LOOK["cloth"]).save(out / "linen.png")
woven(border(Image.new("RGB", (2048, 256)), 0, 256, 16)).resize((1024, 128), Image.LANCZOS).save(out / "braid.png")
sash = linen((1024, 256), LOOK["sash"], 0.2)
draw = ImageDraw.Draw(sash)
for y in (6, 238):
    draw.rectangle([0, y, 1024, y + 12], fill=GOLD)
woven(sash).save(out / "sash.png")
# the dome of the cap: deep red felt, quilted, with small gold studs
dome = linen((1024, 512), (110, 24, 22), 0.2)
draw = ImageDraw.Draw(dome)
for row in range(5):
    for column in range(17):
        x, y = (column + (row % 2) / 2) * 64, 500 - row * 92
        draw.line([x, y, x + 32, y - 92, x + 64, y], fill=(78, 14, 14), width=4)
        draw.ellipse([x - 6, y - 6, x + 6, y + 6], fill=GOLD)
dome.save(out / "dome.png")

# the turban: fine cotton with a thin woven stripe
wrap = linen((512, 512), LOOK.get("turban", CREAM), 0.16)
draw = ImageDraw.Draw(wrap)
for x in (60, 300):
    draw.rectangle([x, 0, x + 7, 512], fill=GOLD)
woven(wrap).save(out / "turban.png")

# the shawl: crimson wool, sprigs of gold, a woven border, and a long fringe
w, h = 1024, 1024
wool = linen((w, h), LOOK["shawl"] or RED, 0.22)
draw = ImageDraw.Draw(wool)
for row in range(6):
    for column in range(9):
        rosette(draw, (column + (row % 2) / 2) * 128, 90 + row * 105, 17)
edge = border(Image.new("RGB", (w * 2, 260)), 0, 260, 14).resize((w, 130), Image.LANCZOS)
wool.paste(edge, (0, 690))
draw.rectangle([0, 0, w, 26], fill=GOLD)
wool = woven(wool)
pixels, alpha = np.asarray(wool).copy(), np.full((h, w), 255, np.uint8)
xs = np.arange(w)
for y in range(820, h):
    t = (y - 820) / (h - 820)
    lock = xs // 14
    lean = 5 * np.sin(lock * 2.3) * t * t
    cycle = ((xs - lean) % 14) / 14
    pixels[y] = np.clip(np.array(GOLD if t < 0.08 else (226, 200, 148))[None] * (0.6 + 0.5 * np.abs(np.sin((xs - lean) * 1.7)))[:, None], 0, 255)
    alpha[y] = np.where((np.abs(cycle - 0.5) < 0.47 - 0.2 * t) & (t < 0.86 + 0.13 * np.sin(lock * 5.1)), 255, 0)
Image.fromarray(np.dstack([pixels, alpha])).save(out / "shawl.png")

# a twisted lock: fine hairs running round it, a few of them grey
w, h = 128, 256
ys, xs = np.mgrid[0:h, 0:w]
flow = (xs + 0.5 * ys) / w
hairs = 0.5 + 0.25 * np.sin(flow * 2 * math.pi * 13) + 0.25 * np.sin(flow * 2 * math.pi * 29 + 1)
tone = np.array([15, 10, 8]) + hairs[..., None] * np.array([30, 22, 17])
grey = (np.sin(flow * 2 * math.pi * 7 + 2) > 0.93)[..., None]
Image.fromarray(np.uint8(np.where(grey, tone + 34, tone))).save(out / "ringlet.png")

# olive, sun-browned skin; the pink of the original is pulled back
# half middle-aged, half old: the painted lines round the eyes and brow come with it
def face(file):
    return np.asarray(Image.open(file).convert("RGB").resize((2048, 2048), Image.LANCZOS)).astype(float) / 255


skin = face(sys.argv[1]) * (1 - LOOK["old"]) + face(sys.argv[2]) * LOOK["old"]
tone = Image.fromarray(np.uint8(skin.mean(axis=2) * 255))
wide = np.asarray(tone.filter(ImageFilter.GaussianBlur(14))).astype(float)
fine = np.asarray(tone.filter(ImageFilter.GaussianBlur(1.2))).astype(float) - wide
slope_y, slope_x = np.gradient(np.clip(fine, -26, 12) / 15)
relief = np.dstack([-slope_x, slope_y, np.ones_like(slope_x)])
relief /= np.linalg.norm(relief, axis=2, keepdims=True)
Image.fromarray(np.uint8((relief * 0.5 + 0.5) * 255)).save(out / "skin-n.png")
skin = np.clip(skin + np.clip(fine, -26, 12)[..., None] / 255 * 0.35, 0, 1)
grey = skin.mean(axis=2, keepdims=True)
skin = grey + (skin - grey) * 1.02
skin = np.clip(skin, 0, 1) ** 1.12 * np.array([0.80, 0.665, 0.53])
skin = Image.fromarray(np.uint8(np.clip(skin, 0, 1) * 255))
# the shadow of the beard and hair on the skin beneath: polygons written by build.py
shadow = out.parent / "shadow.json"
if shadow.exists():
    mask = Image.new("L", skin.size, 0)
    for polygon in json.loads(shadow.read_text()):
        ImageDraw.Draw(mask).polygon([(u * 2048, (1 - v) * 2048) for u, v in polygon], fill=225, outline=225)
    skin.paste(Image.new("RGB", skin.size, (30, 21, 17)), mask=mask.filter(ImageFilter.GaussianBlur(7)))
skin.save(out / "skin.png")

if LOOK["hem"] == "ride":
    import riding_pictures

    riding_pictures.paint(out, LOOK, linen, border, woven, rosette)

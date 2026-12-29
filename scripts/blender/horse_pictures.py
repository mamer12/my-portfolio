"""Paints the saddle cloth, the leather and the horse's eye. uv run --with pillow --with numpy python horse_pictures.py <out>"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(7)
WINE, DEEP, GOLD, DARK_GOLD, CREAM, TEAL = (112, 20, 24), (74, 12, 18), (204, 146, 54), (122, 78, 24), (226, 208, 170), (16, 84, 88)


def woven(picture, strength=0.09):
    """Warp and weft show through whatever is painted."""
    w, h = picture.size
    ys, xs = np.mgrid[0:h, 0:w]
    thread = 0.5 * np.sin(xs * math.pi / 1.5) * np.sin(ys * math.pi / 1.5)
    noise = rng.normal(0, 0.5, (h, w))
    tone = 1 + strength * (thread + noise)
    return Image.fromarray(np.uint8(np.clip(np.asarray(picture.convert("RGB")) * tone[..., None], 0, 255)))


def star(draw, x, y, r, fill, points=8, inner=0.62, turn=0.0):
    corners = [(x + math.cos(turn + i * math.pi / points) * r * (1 if i % 2 == 0 else inner), y + math.sin(turn + i * math.pi / points) * r * (1 if i % 2 == 0 else inner)) for i in range(points * 2)]
    draw.polygon(corners, fill=fill)


def roundel(draw, x, y, r):
    """A ring of pearls round an eight-pointed star, as woven in Baghdad."""
    draw.ellipse([x - r, y - r, x + r, y + r], fill=GOLD)
    draw.ellipse([x - r * 0.93, y - r * 0.93, x + r * 0.93, y + r * 0.93], fill=TEAL)
    for i in range(20):
        a = i * math.pi / 10
        px, py, s = x + math.cos(a) * r * 0.81, y + math.sin(a) * r * 0.81, r * 0.075
        draw.ellipse([px - s, py - s, px + s, py + s], fill=CREAM)
    draw.ellipse([x - r * 0.68, y - r * 0.68, x + r * 0.68, y + r * 0.68], fill=GOLD)
    draw.ellipse([x - r * 0.63, y - r * 0.63, x + r * 0.63, y + r * 0.63], fill=DEEP)
    star(draw, x, y, r * 0.56, GOLD)
    star(draw, x, y, r * 0.40, WINE, turn=math.pi / 8)
    draw.ellipse([x - r * 0.13, y - r * 0.13, x + r * 0.13, y + r * 0.13], fill=CREAM)


def saddle_cloth():
    """u runs from front to back, v from the edge on one side, over the back, to the other."""
    k, w, h = 2, 1024, 1024
    picture = Image.new("RGB", (w * k, h * k), WINE)
    draw = ImageDraw.Draw(picture)
    step = 170 * k
    for row in range(-1, 8):
        for column in range(-1, 8):
            x, y = (column + (row % 2) / 2) * step, row * step * 0.87
            roundel(draw, x, y, step * 0.36)
            for sx, sy in ((0.5, 0), (0.25, 0.435)):
                star(draw, x + sx * step, y + sy * step, step * 0.10, GOLD, points=4, inner=0.35)
    edge = 118 * k
    for inset, wide, fill in ((0, edge, DEEP), (10 * k, 9 * k, GOLD), (edge - 12 * k, 10 * k, GOLD), (edge, 5 * k, CREAM)):
        for box in ((inset, inset, w * k - inset, inset + wide), (inset, h * k - inset - wide, w * k - inset, h * k - inset), (inset, inset, inset + wide, h * k - inset), (w * k - inset - wide, inset, w * k - inset, h * k - inset)):
            draw.rectangle(box, fill=fill)
    # a running vine between the gold lines
    for side in range(4):
        for i in range(17):
            t = (i + 0.5) / 17
            along, across = t * w * k, (62 + 9 * (-1) ** i) * k
            x, y = ((along, across), (along, h * k - across), (across, along), (w * k - across, along))[side]
            star(draw, x, y, 17 * k, CREAM if i % 2 else GOLD, points=6, inner=0.45)
    woven(picture.resize((w, h), Image.LANCZOS)).save(out / "saddlecloth.png")


def leather():
    """Left half: tooled strap, stitched along both edges. Right half: the plain hide of the saddle."""
    w, h = 1024, 512
    grain = Image.fromarray(np.uint8(rng.random((h, w)) * 255)).filter(ImageFilter.GaussianBlur(1.6))
    cloud = Image.fromarray(np.uint8(rng.random((9, 17)) * 255)).resize((w, h), Image.BICUBIC)
    tone = 0.84 + 0.9 * (np.asarray(grain) / 255 - 0.5) + 0.28 * np.asarray(cloud) / 255
    hide = Image.fromarray(np.uint8(np.clip(np.array((96, 40, 20)) * tone[..., None], 0, 255)))
    draw = ImageDraw.Draw(hide)
    for y in range(0, h, 16):
        for x in (34, 474):
            draw.line([x, y + 2, x + 4, y + 11], fill=(196, 150, 84), width=4)
    for x in (58, 450):
        draw.line([x, 0, x, h], fill=(38, 14, 8), width=6)
    for i in range(4):
        y = (i + 0.5) * h / 4
        star(draw, 254, y, 52, DARK_GOLD, inner=0.55)
        star(draw, 254, y, 42, GOLD, inner=0.5)
        draw.ellipse([242, y - 12, 266, y + 12], fill=DEEP)
        star(draw, 254, y + h / 8, 15, GOLD, points=4)
    hide.save(out / "leather.png")


def eye():
    """Dark brown, with the wide flat pupil of a horse and a blue-black rim. u runs round, v from the front to the back."""
    size = 512
    ys, xs = np.mgrid[0:size, 0:size] / (size - 1) * 2 - 1
    r = np.hypot(xs, ys)
    ray = np.sin(np.arctan2(ys, xs) * 46) * 0.5 + 0.5
    iris = np.array((74, 38, 17)) * (0.55 + 0.5 * ray * (1 - r) + 0.35 * r)[..., None]
    pupil = 1 / (1 + np.exp((np.hypot(xs / 0.40, ys / 0.22) - 1) * 12))
    rim = 1 / (1 + np.exp(-(r - 0.76) * 22))
    colour = iris * (1 - pupil)[..., None] + np.array((5, 6, 12)) * pupil[..., None]
    colour = colour * (1 - rim)[..., None] + np.array((16, 11, 10)) * rim[..., None]
    white = 1 / (1 + np.exp(-(r - 1.12) * 24))
    colour = colour * (1 - white)[..., None] + np.array((92, 74, 64)) * white[..., None]
    Image.fromarray(np.uint8(np.clip(colour, 0, 255))).save(out / "eye.png")


saddle_cloth()
leather()
eye()

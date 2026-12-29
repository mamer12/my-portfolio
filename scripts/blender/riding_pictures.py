"""The rider's cloths: coat, cloak, trousers, boots and the woven bands. Called by cloth_pictures.py."""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

GOLD, DARK, CREAM = (198, 142, 52), (116, 74, 22), (232, 219, 188)


def band(size, ground, _=0):
    """Eight-pointed stars and lozenges between two gold cords."""
    k = 3
    w, h = size[0] * k, size[1] * k
    picture = Image.new("RGB", (w, h), ground)
    draw = ImageDraw.Draw(picture)
    cord, middle = h // 9, h / 2
    count = max(2, round(w / (h * 1.15)))
    step = w / count
    for i in range(count):
        x = (i + 0.5) * step
        r = h * 0.27
        star = [(x + math.cos(a * math.pi / 8) * r * (1 if a % 2 == 0 else 0.66), middle + math.sin(a * math.pi / 8) * r * (1 if a % 2 == 0 else 0.66)) for a in range(16)]
        draw.polygon(star, fill=GOLD)
        draw.ellipse([x - r * 0.42, middle - r * 0.42, x + r * 0.42, middle + r * 0.42], fill=ground)
        draw.ellipse([x - r * 0.2, middle - r * 0.2, x + r * 0.2, middle + r * 0.2], fill=CREAM)
        for side in (-1, 1):
            q = h * 0.10
            y = middle + side * h * 0.17
            draw.polygon([(x + step / 2, y - q), (x + step / 2 + q * 0.7, y), (x + step / 2, y + q), (x + step / 2 - q * 0.7, y)], fill=CREAM)
    for y in (0, h - cord):
        draw.rectangle([0, y, w, y + cord], fill=GOLD)
        for x in range(0, w, 9 * k):
            draw.line([x, y + cord, x + 5 * k, y], fill=DARK, width=2 * k)
    return picture.resize(size, Image.LANCZOS)


def paint(out, look, linen, border, woven, rosette):
    lapis = (22, 40, 104)
    # the coat: u runs from the opening in front to the one behind, the hem is at the bottom of the picture
    w, h = 1024, 1024
    coat = linen((w, h), look["cloth"], 0.10)
    draw = ImageDraw.Draw(coat)
    for row in range(9):
        for column in range(8):
            x, y = (column + (row % 2) / 2) * 134 + 60, row * 96 + 40
            for i in range(4):
                a = i * math.pi / 2 + math.pi / 4
                draw.ellipse([x + math.cos(a) * 9 - 4, y + math.sin(a) * 9 - 4, x + math.cos(a) * 9 + 4, y + math.sin(a) * 9 + 4], fill=(196, 160, 92))
    hem = band((w, 92), lapis, 5)
    coat.paste(hem, (0, h - 104))
    edge = band((h, 58), lapis, 8).rotate(90, expand=True)
    coat.paste(edge, (0, 0))
    coat.paste(edge, (w - 58, 0))
    woven(coat).save(out / "coat.png")
    # the cloak: heavy wool, gold at the hem
    cloak = linen((w, h), look["cloak"], 0.24)
    cloak.paste(band((w, 78), (58, 10, 16), 12), (0, h - 96))
    side = band((h, 40), (58, 10, 16), 14).rotate(90, expand=True)
    cloak.paste(side, (0, 0))
    cloak.paste(side, (w - 40, 0))
    woven(cloak, 4).save(out / "cloak.png")
    linen((512, 512), (38, 42, 74), 0.2).save(out / "trousers.png")
    band((1024, 128), (74, 12, 18), 21).save(out / "tiraz.png")
    rng = np.random.default_rng(9)
    grain = np.asarray(Image.fromarray(np.uint8(rng.random((512, 512)) * 255)).filter(ImageFilter.GaussianBlur(1.4))) / 255 - 0.5
    cloud = np.asarray(Image.fromarray(np.uint8(rng.random((9, 9)) * 255)).resize((512, 512), Image.BICUBIC)) / 255 - 0.5
    Image.fromarray(np.uint8(np.clip(np.array((104, 44, 22)) * (1 + 0.9 * grain + 0.35 * cloud)[..., None], 0, 255))).save(out / "boots.png")

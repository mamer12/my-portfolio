"""The people of the site: one body, one face; the clothes change with the era."""
import numpy as np
from shapes import box, carve, cone, curls, ell, join, mirror, ramp

INK, SKIN, LIP = (28, 16, 14), (176, 104, 58), (150, 66, 48)
GOLD, WHITE, LAPIS, DEEP, TURQ, RED = (226, 156, 52), (232, 219, 192), (34, 66, 176), (20, 26, 74), (20, 140, 128), (160, 30, 18)
LOOKS = {
    "mason": dict(robe=WHITE, trim=TURQ, strap=TURQ, hem=430, sleeve="short", head="cap", beard=True),
    "scholar": dict(robe=TURQ, trim=GOLD, strap=GOLD, hem=95, sleeve="long", head="turban", beard=True, flowers=True),
    "carver": dict(robe=WHITE, trim=RED, strap=RED, hem=95, sleeve="short", head="brim", beard=True),
    "scribe": dict(robe=SKIN, trim=RED, strap=None, hem=150, sleeve=None, head="curls", beard=True, fleece=True),
    "student": dict(robe=WHITE, trim=LAPIS, strap=LAPIS, hem=95, sleeve="long", head="turban", beard=False),
    "traveller": dict(robe=RED, trim=GOLD, strap=GOLD, hem=95, sleeve="short", head="long", beard=False),
    "youth": dict(robe=TURQ, trim=RED, strap=RED, hem=430, sleeve="short", head="curls", beard=False),
}
HAIR = (38, 56, 140)
BELT = 885


class Skin:
    """Colour, gilding and fine height, painted over a sculpted piece."""

    def __init__(self, shape, colour):
        self.rgb = np.empty(shape + (3,))
        self.rgb[:] = colour
        self.gold = np.zeros(shape)
        self.lift = np.zeros(shape)

    def paint(self, mask, colour, lift=0.0):
        m = np.clip(mask, 0, 1)
        self.rgb += (np.array(colour, float) - self.rgb) * m[..., None]
        self.gold += ((1.0 if colour == GOLD else 0.0) - self.gold) * m
        self.lift += lift * m

    def shade(self, amount):
        self.rgb *= (1 - np.clip(amount, 0, 1))[..., None]


def band(x, half, soft=2.0):
    return 1 - ramp(half - soft, half + soft, np.abs(x))


def rosette(k, x, y, r):
    d, a = np.hypot(x, y), np.arctan2(y, x)
    petal = r * (0.8 + 0.2 * np.cos(a * 10))
    k.paint(band(d, petal), WHITE, 5)
    k.shade(band(d, petal) * ramp(0.75, 1, np.cos(a * 10 + np.pi)) * 0.45)
    k.paint(band(d, r * 0.3), GOLD, 3)


# ---- body
def torso(look):
    hem = look["hem"]

    def solid(p):
        f, y, s = p
        q = mirror(p)
        chest = ell(p, (4, 1020, 0), (112, 165, 160))
        yoke = cone(q, (-8, 1122, 36), (-6, 1088, 132), 60, 47)
        nape = cone(p, (-14, 1100, 0), (-6, 1180, 0), 95, 58)
        waist = ell(p, (4, 900, 0), (100, 140, 126))
        t = np.clip((BELT - y) / (BELT - hem), 0, 1)
        full = 1 if hem < 200 else 0.72
        a, b = 104 + (92 * full) * t ** 0.8, 130 + (52 * full) * t ** 0.8
        skirt = np.maximum((np.sqrt(((f - 2) / a) ** 2 + (s / b) ** 2) - 1) * np.minimum(a, b), y - BELT)
        seat = ell(p, (-14, 790, 0), (124, 110, 142))
        d = join(38, chest, yoke, nape, waist, join(30, skirt, seat))
        if look["sleeve"] is None:
            d = join(16, d, ell(q, (78, 1050, 62), (42, 40, 58)), ell(q, (74, 950, 26), (28, 60, 26)))
        return d

    return solid


def dress(look, x, turn):
    f, y, s = x[..., 0], x[..., 1], x[..., 2]
    hem, k = look["hem"], Skin(turn.shape, look["robe"])
    below = np.clip((BELT - y) / (BELT - hem), 0, 1)
    if look.get("fleece"):
        skirt = (y < BELT).astype(float)
        rows, lock = 6, 150 / 15
        r = below * rows
        i = np.floor(r)
        u = (turn * 15 / np.pi + 0.5 * (i % 2)) % 1 - 0.5
        v = r - i
        tongue = np.abs(u) * 2 - (1 - ramp(0.55, 1, v) * 0.85)
        k.paint(skirt, WHITE)
        k.lift += skirt * (4 + 15 * v * (1 - ramp(-0.12, 0.05, tongue)) + 3 * np.cos(u * np.pi * 6) * (1 - v * 0.3))
        k.shade(skirt * ramp(-0.12, 0.06, tongue) * 0.6)
        k.shade(skirt * (1 - ramp(0, 0.25, v)) * 0.25)
        # the line of the chest and stomach
        k.lift -= 5 * band(s, 5, 5) * ramp(900, 930, y) * (1 - ramp(1060, 1090, y)) * (f > 0)
        k.shade(band(np.hypot(s, y - 925), 8) * (f > 0) * 0.5)
        for i in range(17):
            a = (i - 8) * 0.17
            k.paint(band(np.hypot((turn - a) * 95, y - (1108 + 34 * (np.abs(a) / 1.36) ** 2)), 11.5), (LAPIS, RED, GOLD)[i % 3], 9)
    else:
        # cloth: deep pleats that open towards the hem, soft pulls above the belt
        pleat = turn * 11 + 0.35 * np.sin(turn * 3 + 1) + 0.25 * np.sin(y / 120 + turn * 2)
        wave = np.abs(np.sin(pleat)) ** 0.7
        amount = ramp(0, 0.12, below)
        k.lift += amount * (6 + 9 * below) * (wave - 0.6)
        k.shade(amount * (1 - ramp(0.05, 0.5, wave)) * 0.42)
        above = ramp(BELT, BELT + 25, y) * (1 - ramp(BELT + 60, BELT + 190, y))
        k.lift += above * 4 * np.sin(turn * 17 + np.sin(y / 34) * 1.2)
        k.lift += 3.5 * ramp(980, 1040, y) * (1 - ramp(1110, 1150, y)) * np.sin((y + np.abs(s) * 0.9) / 13 + turn)
        if look.get("flowers"):
            for row in range(4):
                for i in range(9):
                    a = (i - 4 + 0.5 * (row % 2)) * 0.68
                    rosette(k, (turn - a) * 150, y - (760 - row * 150), 24)
        # hem: a woven border, then fringe
        k.paint(band(y - (hem + 62), 13), look["trim"], 6)
        k.paint(band(y - (hem + 80), 3.5) + band(y - (hem + 44), 3.5), GOLD, 7)
        fringe = 1 - ramp(hem + 38, hem + 42, y)
        strand = np.abs(np.sin(turn * 36))
        k.paint(fringe, GOLD if look["trim"] != GOLD else WHITE, 0)
        k.lift += fringe * (8 * strand - 3)
        k.shade(fringe * (1 - ramp(0.1, 0.55, strand)) * 0.7)
        # neck opening
        rim = np.hypot(f + 6, s) - (74 + 24 * ramp(0.4, 1, np.cos(turn)))
        k.paint((1 - ramp(-2, 2, rim)) * (y > 1110), SKIN, -6)
        k.paint(band(rim - 8, 8) * (y > 1090), look["trim"], 5)
        if look["strap"]:
            across = (y - 1012) - 1.08 * s + 4 * np.sin(turn * 2)
            on = band(across, 33) * ramp(BELT - 5, BELT + 5, y)
            k.paint(on, look["strap"], 9)
            edge = (band(across - 27, 4) + band(across + 27, 4)) * ramp(BELT - 5, BELT + 5, y)
            k.paint(edge, GOLD if look["strap"] != GOLD else RED, 3)
            step = (s / 38) % 1 - 0.5
            k.paint(band(np.hypot(step * 52, across), 9) * on * (np.abs(f) > 30), WHITE if look["strap"] == GOLD else GOLD, 5)
    # belt, rosette and hanging sash
    k.paint(band(y - BELT, 25), RED, 13)
    k.paint(band(y - BELT - 22, 5) + band(y - BELT + 22, 5), GOLD, 5)
    sash = band((turn - 0.62) * 130 - (BELT - y) * 0.05, 27) * (y < BELT - 20) * ramp(612, 616, y)
    k.paint(sash, RED, 12)
    k.lift += sash * 3 * np.sin((turn - 0.62) * 130 / 5)
    tip = sash * (1 - ramp(654, 658, y))
    k.paint(tip, GOLD, 0)
    k.shade(tip * (np.sin((turn - 0.62) * 130 / 2.6) < -0.3) * 0.6)
    k.paint(sash * band(y - 668, 5), GOLD, 3)
    rosette(k, (turn - 0.1) * 115, y - BELT, 24)
    return k


# ---- head
def face(p):
    q = mirror(p)
    neck = cone(p, (-16, 1100, 0), (-10, 1240, 0), 60, 54)
    skull = ell(p, (-10, 1345, 0), (101, 92, 79))
    jaw = ell(p, (24, 1284, 0), (72, 86, 61))
    chin = ell(p, (72, 1219, 0), (25, 21, 27))
    d = join(26, skull, jaw)
    d = join(20, d, chin, neck, ell(q, (58, 1284, 38), (32, 30, 24)))
    d = join(14, d, cone(q, (84, 1346, 4), (72, 1344, 46), 13, 10))
    d = carve(d, ell(q, (99, 1318, 34), (20, 15, 21)), 12)
    d = join(4, d, ell(q, (72, 1317, 34), (18, 15, 20)))
    d = join(9, d, cone(p, (91, 1340, 0), (119, 1289, 0), 9, 13), ell(q, (103, 1281, 11), (15, 10, 9)))
    d = join(6, d, ell(p, (91, 1250, 0), (14, 6.5, 24)), ell(p, (90, 1238, 0), (13, 7.5, 20)))
    ear = carve(ell(q, (-8, 1306, 78), (20, 33, 13)), ell(q, (-4, 1308, 91), (11, 22, 8)), 5)
    return join(5, d, ear)


def beard(p):
    q = mirror(p)
    cheeks = join(14, ell(q, (28, 1250, 46), (44, 52, 26)), ell(p, (62, 1212, 0), (48, 42, 56)))
    fall = box((p[0] + 0.1 * (p[1] - 1130), p[1], p[2]), (98, 1132, 0), (42, 84, 56), 26)
    lip = cone(q, (106, 1261, 0), (84, 1246, 40), 9, 6)
    return join(10, cheeks, fall, lip)


def cover(kind):
    def solid(p):
        q = mirror(p)
        f, y, s = p
        shell = lambda t: ell(p, (-10, 1347, 0), (101 + t, 94 + t, 80 + t))
        line = 1362 + 0.0 * f - 0.28 * (f + 10)  # lower at the back
        if kind == "hair":
            return np.maximum(join(12, shell(9), ell(p, (-74, 1258, 0), (40, 66, 60))), np.maximum(f + 26, 1216 - y))
        if kind == "turban":
            wrap = np.maximum(ell(p, (-14, 1402, 0), (126, 78, 112)), 1338 + 0.12 * (f + 100) - y)
            tail = box((f + 0.12 * (1250 - y), y, s), (-112, 1240, 0), (13, 128, 40), 11)
            return join(14, wrap, tail)
        if kind == "cap":
            body = join(20, ell(p, (-14, 1392, 0), (112, 84, 94)), cone(p, (-18, 1420, 0), (-28, 1492, 0), 62, 26))
            flap = box((f, y, np.abs(s)), (-30, 1270, 84), (17, 92, 7), 6)
            return np.minimum(np.maximum(join(8, body, shell(12)), 1346 + 0.12 * f - y), flap)
        if kind == "brim":
            t = np.clip((y - 1365) / 70, 0, 1)
            ring = np.maximum((np.sqrt(((f + 12) / (112 + 8 * t)) ** 2 + (s / (92 + 8 * t)) ** 2) - 1) * 95, np.abs(y - 1398) - 36)
            return join(8, ring, ell(p, (-12, 1412, 0), (96, 62, 80)))
        hair = np.maximum(shell(15), line - 95 * ramp(5, -30, f) - y)
        if kind == "curls":
            nape = ell(p, (-78, 1262, 0), (44, 78, 66))
            bun = ell(p, (-122, 1346, 0), (40, 40, 40))
            return join(12, hair, nape, bun)
        fall = np.maximum(join(20, ell(p, (-52, 1300, 0), (72, 108, 92)), box(p, (-72, 1170, 0), (30, 120, 82), 26)), f - 8)
        return join(12, hair, fall)

    return solid


def head(look):
    hat = cover(look["head"])
    back = cover("hair") if look["head"] in ("turban", "cap", "brim") else hat
    if not look["beard"]:
        return lambda p: np.minimum(np.minimum(face(p), hat(p)), back(p))
    return lambda p: np.minimum(np.minimum(join(5, face(p), beard(p)), hat(p)), back(p))


def groom(look, x, turn):
    p = (x[..., 0], x[..., 1], x[..., 2])
    f, y, s = p
    k = Skin(turn.shape, SKIN)
    side = np.abs(s)
    front = ramp(40, 60, f)
    # warmth, lips, eyes lined with kohl, brows
    k.paint(0.3 * band(np.hypot(f - 74, np.hypot(y - 1284, side - 42)), 20, 18), LIP)
    k.paint(front * band(np.hypot((y - 1244) / 11, s / 25), 1, 0.12), LIP)
    k.shade(front * band(y - 1244.5 - side * 0.05, 1.6, 1) * (side < 25) * 0.7)
    out = side - 35
    lid = 1 - np.clip(np.abs(out) / 22, 0, 1) ** 2
    up, down = 10.5 * lid, 7 * lid
    level = y - 1317 - 0.06 * out
    gap = np.maximum(level - up, -level - down)
    k.paint(front * band(gap + 40, 44.5, 1) * (np.abs(out) < 25), INK, 2)
    k.paint(front * band(np.hypot(np.maximum(out - 14, 0) * 0 + (level - 1 + (out - 22) * 0.12) * 4.5, np.clip(np.abs(out - 25) - 9, 0, 99) * 4), 13), INK)
    white = front * (1 - ramp(-1, 1, gap)) * (np.abs(out) < 21)
    k.paint(white, (238, 228, 208), -1)
    iris = np.hypot(out + 1, level - 1.5)
    k.paint(white * band(iris, 9), (58, 30, 14))
    k.paint(white * band(iris, 4.4), (8, 6, 6))
    k.paint(white * band(np.hypot(out - 2, level - 5), 2), (255, 255, 250))
    arch = y - (1343 - 0.012 * (side - 30) ** 2)
    k.paint(front * band(arch, 4.6 - 0.04 * side) * (side > 9) * (side < 62), INK, 3)
    k.paint(band(np.hypot(np.hypot(f + 4, y - 1268), 0), 9) * (side > 70), GOLD, 4)
    around = turn * np.maximum(np.hypot(f, s), 40)
    if look["beard"]:
        on = 1 - ramp(-2.5, 0.5, beard(p) - np.minimum(face(p), 60))
        h, dark = curls(around if False else np.where(y < 1210, s * 1.0 + np.sign(s) * np.maximum(140 - f, 0), around), y, 17)
        k.paint(on, HAIR)
        k.lift += on * 7 * h
        k.shade(on * dark * 0.72)
        rows = on * band((y - 1062) % 58 - 4, 4, 2) * (y < 1200)
        k.paint(rows, GOLD, 5)
    if look["head"] in ("turban", "cap", "brim"):
        on = 1 - ramp(-0.5, 1.5, cover("hair")(p) - np.minimum(np.minimum(face(p), cover(look["head"])(p)), beard(p) if look["beard"] else 1e3))
        h, dark = curls(around, y, 19)
        k.paint(on, HAIR)
        k.lift += on * 8 * h
        k.shade(on * dark * 0.6)
    hat = cover(look["head"])(p) - np.minimum(face(p), beard(p) if look["beard"] else 1e3)
    on = 1 - ramp(-0.5, 1.5, hat)
    kind = look["head"]
    if kind == "turban":
        tail = on * (y < 1335) * (f < -70)
        coil = (y - 1350 + 0.33 * s + 14 * np.cos(turn * 1)) / 27
        ridge = np.abs(np.sin(coil * np.pi))
        k.paint(on, WHITE)
        k.lift += on * (1 - tail) * 11 * ridge ** 0.6 + tail * 3 * np.sin(s / 4)
        k.shade(on * (1 - tail) * (1 - ramp(0.05, 0.45, ridge)) * 0.5)
        k.paint(on * (1 - tail) * band(((coil * 0.5) % 1 - 0.75) * 27, 3.4), look["trim"], 1)
        k.paint(tail * band(y - 1140, 8), look["trim"], 2)
        jewel = np.hypot(s - 0, y - 1400)
        k.paint(on * front * band(jewel, 19), GOLD, 6)
        k.paint(on * front * band(jewel, 12.5), RED, 8)
    elif kind in ("cap", "brim"):
        k.paint(on, WHITE)
        rim = 1358 + 0.12 * f if kind == "cap" else 1376
        k.paint(on * band(y - rim, 11) * (side < 200), GOLD if kind == "cap" else look["trim"], 6)
        if kind == "cap":
            for h in (1398, 1436):
                k.paint(on * band(np.hypot(((turn * 2.2) % 1 - 0.5) * 60, y - h), 6), GOLD, 5)
            k.paint(on * (y < 1338) * band(s * 0 + ((y - 1190) % 34) - 17, 3), GOLD, 2)
        else:
            k.lift += on * 4 * np.sin(y / 5.5 + s / 40)
            k.paint(on * band(y - 1426, 5), GOLD, 4)
    else:
        k.paint(on, HAIR if kind == "curls" else HAIR)
        if kind == "curls":
            h, dark = curls(around, y, 23)
            k.lift += on * 10 * h
            k.shade(on * dark * 0.7)
        else:
            strand = np.sin(turn * 60 + np.sin(y / 40) * 1.4)
            k.lift += on * 3.5 * strand
            k.shade(on * (strand < -0.5) * 0.45)
            for h in (1090, 1130):
                k.paint(on * band(y - h, 6) * (f < 0), GOLD, 3)
        ring = y - 1376 + 0.26 * (f + 10) - 26 * 0
        k.paint((on + front * (y > 1350)) * band(ring + 4, 9), GOLD, 9)
        k.paint(front * band(np.hypot(s, ring + 4), 8), RED, 8)
    return k


# ---- limbs. Each hangs from its joint at the origin.
def arm(look):
    kind = look["sleeve"]

    def solid(p):
        d = join(18, ell(p, (0, -22, -2), (47, 66, 38)), cone(p, (2, -40, 0), (-2, -245, 0), 41, 33), ell(p, (12, -130, 0), (34, 70, 34)))
        d = join(16, d, cone(p, (-2, -250, 0), (4, -330, 0), 35, 36), cone(p, (4, -330, 0), (0, -490, 0), 35, 23, 0.86))
        if kind:
            end, wide = (-205, 57) if kind == "short" else (-425, 62)
            cloth = join(26, ell(p, (0, -18, -5), (54, 60, 43)), cone(p, (0, -60, 0), (-4, end, 0), 45, wide))
            d = np.minimum(d, np.maximum(cloth, end - p[1]))
        return d

    return solid


def sleeve(look, x, turn):
    f, y, s = x[..., 0], x[..., 1], x[..., 2]
    k = Skin(turn.shape, SKIN)
    if look["sleeve"]:
        end = -205 if look["sleeve"] == "short" else -425
        on = ramp(end - 1, end + 1, y)
        k.paint(on, look["robe"])
        k.lift += on * 5 * np.sin(turn * 5 + y / 21 + 1.5 * np.sin(y / 47)) * ramp(-30, -110, y)
        k.shade(on * (1 - ramp(-1, -0.45, np.sin(turn * 5 + y / 21 + 1.5 * np.sin(y / 47)))) * ramp(-30, -110, y) * 0.28)
        k.paint(on * band(y - end - 13, 12), look["trim"], 5)
        k.paint(on * band(y - end - 29, 3.5), GOLD, 5)
    else:
        k.paint(band(y + 150, 9), GOLD, 7)
    k.paint(band(y + 452, 13), GOLD, 7)
    k.paint(band(y + 452, 4.5), RED if look["trim"] != RED else TURQ, 2)
    return k


def fist(p):
    f, y, s = p
    d = join(14, cone(p, (0, 20, 0), (2, -30, 0), 23, 30, 0.8), box(p, (3, -48, -4), (33, 30, 20), 15))
    for i in range(4):
        x = -25 + i * 18.5
        finger = join(4, cone(p, (x, -58, -14), (x, -80, 6), 10.5, 10.5), cone(p, (x, -80, 6), (x, -52, 24), 10.5, 9.5))
        d = join(3, d, finger)
    return join(6, d, cone(p, (32, -18, 8), (24, -50, 31), 12, 10))


def palm(p):
    d = join(14, cone(p, (0, 20, 0), (2, -30, 0), 23, 27, 0.75), ell(p, (2, -52, 0), (37, 44, 16)))
    for i, long in enumerate((62, 76, 82, 70)):
        x = -25 + i * 17.5
        d = join(3, d, cone(p, (x, -82, 0), (x * 1.22, -92 - long, 4), 10, 7.5))
    return join(9, d, cone(p, (26, -26, 6), (62, -86, 12), 13, 9))


def thigh(p):
    return join(20, cone(p, (0, 30, 0), (6, -330, 0), 78, 47), ell(p, (0, -350, 0), (46, 48, 44)))


def shin(p):
    return join(16, ell(p, (2, 0, 0), (45, 50, 43)), cone(p, (2, -20, 0), (0, -350, 0), 42, 27), ell(p, (-17, -110, 0), (43, 95, 41)))


def foot(p):
    f, y, s = p
    d = join(16, cone(p, (0, 25, 0), (-4, -20, 0), 28, 30), ell(p, (-22, -38, 0), (32, 30, 28)), cone(p, (10, -24, 0), (92, -46, 0), 31, 20, 1.15))
    for i in range(5):
        s0 = -25 + i * 12
        d = join(4, d, cone(p, (98, -48, s0), (126 - abs(i - 3) * 6, -52, s0 * 1.05), 9, 8))
    d = np.maximum(d, -61 - y)
    sole = np.maximum(join(12, cone(p, (-30, -62, 0), (110, -62, 0), 33, 40), ell(p, (110, -62, 0), (32, 20, 40))), np.abs(y + 64) - 6)
    return np.minimum(d, sole)


def flesh(x, turn):
    return Skin(turn.shape, SKIN)


def sandal(x, turn):
    f, y, s = x[..., 0], x[..., 1], x[..., 2]
    k = Skin(turn.shape, SKIN)
    k.paint(1 - ramp(-59, -56, y), RED)
    k.paint(band(f - 52 + y * 0.35, 8) * (y > -57) + band(y + 6, 8), RED, 5)
    k.paint(band(np.hypot(f - 60, s), 7) * (y > -30), GOLD, 5)
    return k

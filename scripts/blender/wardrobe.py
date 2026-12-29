"""Who wears what. One builder makes them all; only this table changes."""

RED, WINE, LAPIS, TEAL, OLIVE, SAND, CREAM, INDIGO, RUST = (132, 30, 24), (118, 18, 26), (24, 44, 116), (18, 98, 98), (92, 96, 44), (190, 150, 92), (222, 206, 172), (34, 36, 78), (150, 66, 28)

PEOPLE = {
    # the craftsman of Babylon
    "mason": dict(age=0.74, old=0.4, beard=1.0, hair="long", hat="cap", hem="knee", cloth=CREAM, sash=RED, shawl=WINE, jewels=True),
    # Nineveh: a palace scribe
    "scribe": dict(age=0.62, old=0.15, beard=0.72, hair="long", hat="band", hem="ankle", cloth=(206, 190, 160), sash=LAPIS, shawl=LAPIS, jewels=True, face={"nose/nose-hump-incr": 0.4, "chin/chin-width-incr": 0.1, "head/head-oval": 0.4}),
    # Baghdad: a scholar of the House of Wisdom
    "scholar": dict(age=0.76, old=0.45, beard=0.55, hair="none", hat="turban", hem="ankle", cloth=TEAL, sash=SAND, shawl=None, jewels=False, turban=(228, 218, 196), face={"nose/nose-hump-incr": 0.55, "head/head-rectangular": 0.6}),
    # the man who cuts the stele
    "carver": dict(age=0.66, old=0.25, beard=0.5, hair="short", hat="band", hem="knee", cloth=SAND, sash=(74, 40, 22), shawl=None, jewels=False, face={"nose/nose-volume-incr": 0.6, "head/head-square": 0.4}, muscle=0.85),
    "youth": dict(age=0.5, old=0.0, beard=0.0, hair="short", hat="band", hem="knee", cloth=TEAL, sash=RUST, shawl=None, jewels=False, face={"nose/nose-hump-incr": 0.25, "chin/chin-width-incr": 0.0, "head/head-oval": 0.4}, gentle=True, muscle=0.55),
    "traveller": dict(age=0.7, old=0.35, beard=0.8, hair="long", hat="turban", hem="ankle", cloth=RUST, sash=INDIGO, shawl=INDIGO, jewels=False, turban=(186, 60, 36), face={"nose/nose-hump-incr": 0.6}),
    "student": dict(age=0.55, old=0.05, beard=0.28, hair="none", hat="turban", hem="ankle", cloth=(208, 196, 168), sash=TEAL, shawl=None, jewels=False, turban=(52, 104, 116), face={"nose/nose-hump-incr": 0.35, "head/head-oval": 0.3}, gentle=True),
    # al-Mutanabbi, the poet who rode: a long coat split for the saddle, a cloak, trousers and boots
    "poet": dict(age=0.68, old=0.2, beard=0.42, hair="none", hat="turban", hem="ride", cloth=(204, 184, 144), sash=(112, 22, 26), shawl=None, jewels=False, turban=(232, 222, 200), cloak=(104, 18, 26), face={"nose/nose-hump-incr": 0.6, "head/head-oval": 0.3, "chin/chin-width-incr": 0.15, "mouth/mouth-angles-down": 0.0}),
}

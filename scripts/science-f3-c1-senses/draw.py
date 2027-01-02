"""Draws the diagrams for the Form 3 skin, tongue and nose sets into public/questions/science-f3-c1-senses/.
Usage: python3 scripts/science-f3-c1-senses/draw.py (needs matplotlib and numpy)"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "science-f1-f3-jan2027"))
import dlib
from dlib import *
dlib.OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "questions", "science-f3-c1-senses")
SKIN, DERM, FAT, NERVE = "#f3c9a8", "#fbe4d6", "#fdf0b8", "#c98a1b"

# ---- skin ------------------------------------------------------------------
def wavy(x0, x1, y, amp=.13, n=9):
    x = np.linspace(x0, x1, 300); return x, y + amp * np.sin((x - x0) / (x1 - x0) * 2 * np.pi * n)
def skin(a, receptors=True, x0=1.2, x1=10.8):
    a.add_patch(Rectangle((x0, .5), x1 - x0, 1.6, fc=FAT, ec="none", zorder=1))
    for i, x in enumerate(np.arange(x0 + .35, x1 - .2, .62)):
        for y in (.85, 1.4): a.add_patch(Circle((x + (.3 if y > 1 and x + .6 < x1 else 0), y), .27, fc="#fbe58e", ec="#c9a93a", lw=1, zorder=1.5))
    a.add_patch(Rectangle((x0, 1.85), x1 - x0, 4.0, fc=DERM, ec="none", zorder=2))
    x, y = wavy(x0, x1, 5.65); a.fill(np.r_[x, x1, x0], np.r_[y, 6.7, 6.7], color=SKIN, zorder=3); L(a, np.c_[x, y], 1.8, zorder=4)
    L(a, [(x0, 1.85), (x1, 1.85)], 1.6, zorder=4)
    for hx in (3.35, 7.75):
        tube(a, [(hx, 3.1), (hx + .02, 5.0), (hx + .12, 6.7)], 9, "#f7d7c0", 4.5, 1.2)
        L(a, smooth([(hx, 3.15), (hx + .03, 5.0), (hx + .2, 6.9), (hx + .55, 8.0)], False), 3.4, "#3b2a1e", zorder=6); a.add_patch(Ellipse((hx, 3.1), .42, .5, fc="#3b2a1e", ec=INK, zorder=6))
    L(a, [(x0, .5), (x1, .5), (x1, 6.7), (x0, 6.7), (x0, .5)], 2.4, zorder=7)
    if not receptors: return
    nerve = lambda pts: L(a, smooth(pts, False), 2.6, NERVE, zorder=5)
    # pain: bare branching ending that reaches into the epidermis
    nerve([(2.1, .55), (2.15, 2.5), (2.2, 4.4)])
    for e in ((1.75, 6.1), (2.2, 6.3), (2.65, 6.1)): nerve([(2.2, 4.4), ((2.2 + e[0]) / 2, 5.2), e])
    # touch: small oval just under the epidermis
    nerve([(4.6, .55), (4.65, 2.5), (4.7, 4.7)]); a.add_patch(Ellipse((4.7, 5.0), .52, .78, fc="#9cc5ea", ec=INK, lw=1.8, zorder=6))
    for k in (-.18, 0, .18): L(a, [(4.48, 5.0 + k), (4.92, 5.0 + k)], 1.2, zorder=6.5)
    # cold and heat: two bulbs in the middle of the dermis
    nerve([(6.1, .55), (6.1, 2.4), (6.15, 3.9)]); a.add_patch(Circle((6.15, 4.1), .3, fc="#bfe3c2", ec=INK, lw=1.8, zorder=6))
    nerve([(7.0, .55), (6.95, 2.2), (6.95, 3.2)]); a.add_patch(Ellipse((6.95, 3.5), .44, .7, fc="#f4b183", ec=INK, lw=1.8, zorder=6))
    # pressure: large layered oval, the deepest
    nerve([(9.4, .55), (9.4, 1.2), (9.4, 2.0)])
    for w, c in ((1.15, "#d9b3e0"), (.8, "#e7cdec"), (.45, "#f5e8f7")): a.add_patch(Ellipse((9.4, 2.65), w, w * 1.15, fc=c, ec=INK, lw=1.4, zorder=6))

f, a = fig(7.6, 5.3, 13.4, 9.2); skin(a, False)
for s, y0, y1 in (("P", 5.7, 6.65), ("Q", 1.9, 5.5), ("Fatty\nlayer", .55, 1.8)):
    L(a, [(11.05, y0), (11.3, y0), (11.3, y1), (11.05, y1)], 2); T(a, 11.65, (y0 + y1) / 2, s, 23 if len(s) == 1 else 16, fontweight="bold" if len(s) == 1 else "normal", ha="left")
save(f, "skin-layers.png")
def skin_lab(name, labs, layers=()):
    f, a = fig(7.6, 5.6, 13.4, 9.9); skin(a)
    for s, p, to in labs: lab(a, *p, s, to, 23)
    for s, y0, y1 in layers: L(a, [(11.05, y0), (11.3, y0), (11.3, y1), (11.05, y1)], 2); T(a, 11.65, (y0 + y1) / 2, s, 23, fontweight="bold", ha="left")
    save(f, name)
skin_lab("skin-receptors.png", [("P", (1.6, 8.7), (2.2, 6.25)), ("Q", (4.9, 8.7), (4.72, 5.2)), ("R", (6.5, 8.7), (6.2, 4.25)), ("S", (12.1, 2.65), (9.75, 2.65))])
skin_lab("skin-structure.png", [("R", (1.6, 8.7), (2.2, 6.25)), ("S", (4.9, 8.7), (4.72, 5.2)), ("T", (9.4, 8.7), (9.4, 3.15))], (("P", 5.7, 6.65), ("Q", 1.9, 5.5)))

f, a = fig(7.6, 3.9, 13, 6.7)
a.add_patch(Rectangle((1, 3.3), 11, 1.7, fc="#f5e3b8", ec=INK, lw=2.4, zorder=5))
for i in range(0, 51):
    x = 1.7 + i * .2; L(a, [(x, 3.3), (x, 3.3 + (.62 if i % 10 == 0 else .45 if i % 5 == 0 else .28))], 1.6 if i % 5 == 0 else 1, zorder=6)
    if i % 10 == 0: T(a, x, 4.25, str(i // 10), 17)
T(a, 11.72, 4.72, "cm", 12, ha="right")
for x in (1.7, 2.7):
    a.add_patch(Polygon([(x - .09, 4.0), (x + .09, 4.0), (x + .09, 1.3), (x, .8), (x - .09, 1.3)], fc="#c89a5b", ec=INK, lw=1.5, zorder=7)); a.add_patch(Rectangle((x - .3, 3.42), .6, .3, fc="#dfeaf5", ec=INK, lw=1, alpha=.85, zorder=8))
lab(a, 5.6, 1.7, "Toothpicks", (2.8, 1.9), 18, "normal"); L(a, [(5.2, 1.5), (1.8, 1.25)], 1.6, zorder=6); a.plot([1.78], [1.25], "o", ms=4.5, color=INK, zorder=18)
lab(a, 9.2, 6.1, "Ruler", (8.6, 4.7), 18, "normal"); lab(a, 4.2, 6.1, "Cellophane tape", (2.85, 3.6), 18, "normal")
save(f, "skin-toothpicks.png")

def bars(name, cats, series, ylab, top, step, size=(7.4, 4.9)):
    f, a = fig(*size, axis=True); n = len(series); w = .62 if n == 1 else .38
    for k, (s, v, c, h) in enumerate(series):
        x = np.arange(len(cats)) + (k - (n - 1) / 2) * (w + .02); a.bar(x, v, w, color=c, edgecolor=INK, lw=1.6, hatch=h, label=s, zorder=3)
        for p, q in zip(x, v): a.text(p, q + top * .015, str(q), ha="center", va="bottom", fontsize=16)
    a.set_xticks(range(len(cats)), cats, fontsize=16); a.set_yticks(range(0, top + 1, step)); a.set_ylim(0, top * (1.28 if n > 1 else 1.08)); a.set_ylabel(ylab, fontsize=16); a.grid(axis="y", color="#d9dee5", zorder=0)
    for s in ("top", "right"): a.spines[s].set_visible(False)
    if n > 1: a.legend(loc="upper center", ncol=2, frameon=False, fontsize=16)
    save(f, name)
bars("skin-chart.png", ["Fingertip", "Back of\nthe hand", "Arm", "Elbow"], [("", [10, 8, 6, 5], "#7fb0de", None)], "Number of correct answers", 10, 2)
bars("nose-flavours.png", ["Grape", "Orange", "Mango", "Strawberry"], [("Nose pinched", [5, 7, 4, 6], "#f0a75a", "//"), ("Nose not pinched", [17, 19, 16, 18], "#7fb0de", None)], "Number of correct answers", 20, 5)

f, a = fig(7.8, 3.8, 15, 7.3)
for x, s, t, n, c in ((2.6, "P", "15 °C", "Cold water", "#b9d9f5"), (7.5, "Q", "28 °C", "Tap water", "#dcebf3"), (12.4, "R", "40 °C", "Warm water", "#f8cdb8")):
    a.add_patch(Polygon([(x - 1.85, 4.0), (x + 1.85, 4.0), (x + 1.45, 1.9), (x - 1.45, 1.9)], fc=c, ec="none", zorder=3)); a.add_patch(Ellipse((x, 4.0), 3.7, .7, fc=c, ec=INK, lw=1.4, zorder=3.5))
    L(a, [(x - 2.1, 4.8), (x - 1.45, 1.9), (x + 1.45, 1.9), (x + 2.1, 4.8)], 2.6); a.add_patch(Ellipse((x, 4.8), 4.2, .85, fc="none", ec=INK, lw=2.4, zorder=6))
    T(a, x, 6.4, s, 24, fontweight="bold"); T(a, x, 2.9, t, 20); T(a, x, 1.1, n, 17)
save(f, "skin-basins.png")

f, a = fig(7.2, 4.6, 12, 7.7)
a.add_patch(Rectangle((.5, .5), 11, 5.3, fc="white", ec=INK, lw=2.4, zorder=1))
cells = ("125", "14", "1235", "24", "345", "15", "1", "134", "135", "1345", "12", "145")
for r in range(3):
    for c in range(7):
        x, y = 1.3 + c * 1.5, 5.1 - r * 1.65
        for d in cells[(r * 7 + c) % 12]: k = int(d) - 1; a.add_patch(Circle((x + (k // 3) * .45, y - (k % 3) * .45), .15, fc="#8fa3b8", ec=INK, lw=1.2, zorder=2))
blob(a, [(6.35, 3.0), (7.05, 2.95), (7.7, 3.5), (9.0, 4.9), (10.8, 6.6), (12.6, 8.4), (11.6, 9.9), (9.6, 8.0), (7.6, 5.9), (6.3, 4.5), (6.0, 3.6)], "#f6cfae", z=5)
L(a, smooth([(8.1, 6.0), (8.5, 5.6), (8.75, 5.1)], False), 1.6, zorder=6); L(a, smooth([(9.9, 7.9), (10.3, 7.5), (10.6, 6.9)], False), 1.6, zorder=6)
a.set_ylim(0, 7.7); a.set_xlim(0, 12)
lab(a, 3.4, 6.75, "Raised dots", (2.8, 5.15), 18, "normal"); lab(a, 7.1, 6.95, "Finger", (8.35, 6.0), 18, "normal"); save(f, "skin-braille.png")

# ---- tongue ----------------------------------------------------------------
def tongue(name, labs):
    f, a = fig(5.6, 5.4, 10, 9.6); out = [(5, 8.7), (3.9, 9.0), (2.7, 8.5), (2.25, 7.0), (2.5, 5.2), (3.0, 3.3), (3.8, 1.5), (5, .7), (6.2, 1.5), (7.0, 3.3), (7.5, 5.2), (7.75, 7.0), (7.3, 8.5), (6.1, 9.0)]
    p = Polygon(smooth(out), closed=True, fc="#f6b9bb", ec=INK, lw=2.8, zorder=3); a.add_patch(p)
    def area(pts, c): q = Polygon(smooth(pts), closed=True, fc=c, ec=INK, lw=1.8, ls=(0, (4, 2.5)), zorder=4); a.add_patch(q); q.set_clip_path(p)
    area([(5, 8.2), (3.6, 7.8), (3.7, 7.1), (5, 6.9), (6.3, 7.1), (6.4, 7.8)], "#dfeeb4")
    for d in (-1, 1):
        area([(5 + d * u, v) for u, v in ((3.4, 6.5), (2.1, 6.1), (1.7, 5.1), (2.1, 4.2), (3.2, 4.0))], "#ffe08a")
        area([(5 + d * u, v) for u, v in ((3.0, 3.85), (1.95, 3.8), (1.35, 3.0), (1.3, 2.1), (2.2, 1.5), (3.2, 2.4))], "#bcd6f2")
    area([(5, 2.0), (3.95, 1.75), (3.5, .7), (5, .2), (6.5, .7), (6.05, 1.75)], "#f8dbe6")
    L(a, smooth(out + out[:1], False), 2.8, zorder=6)
    for s, pt, to in labs: lab(a, *pt, s, to, 24)
    T(a, 5, 9.35, "Back", 15, color=GREY); T(a, 5, .15, "Tip", 15, color=GREY); save(f, name)
tongue("tongue-pqrs.png", [("P", (.7, 5.3), (2.95, 5.2)), ("Q", (.9, 1.2), (4.5, 1.2)), ("R", (9.3, 7.5), (5.7, 7.5)), ("S", (9.3, 2.9), (6.7, 2.9))])
tongue("tongue-areas.png", [("P", (9.3, 7.5), (5.7, 7.5)), ("Q", (9.3, 5.2), (7.05, 5.2)), ("R", (9.3, 2.9), (6.7, 2.9)), ("S", (9.3, 1.1), (5.5, 1.2))])

def bud(a, x, y, s=1.0):
    P = lambda *q: [(x + u * s, y + v * s) for u, v in q]
    blob(a, P((0, 2.5), (-.75, 2.1), (-1.5, .9), (-1.45, -.7), (-.75, -1.9), (0, -2.1), (.75, -1.9), (1.45, -.7), (1.5, .9), (.75, 2.1)), "#fdf0d8", z=5)
    for u, c in ((-1.0, "#f2c38f"), (-.5, "#e58f8f"), (0, "#f2c38f"), (.5, "#e58f8f"), (1.0, "#f2c38f")):
        blob(a, P((u * .22, 2.25), (u * .75 - .2, 1.2), (u * 1.0 - .25, 0), (u * .7 - .1, -1.55), (u * .7 + .1, -1.55), (u * 1.0 + .25, 0), (u * .75 + .2, 1.2)), c, z=5.5, lw=1.5); a.add_patch(Ellipse((x + u * s, y - .1 * s), .24 * s, .4 * s, fc=INK, zorder=6))
    for u in (-.5, .5):
        L(a, smooth(P((u * .7, -1.5), (u * .5, -2.2), (0, -3.0), (0, -4.0)), False), 3.4, NERVE, zorder=5.2)
def tissue(a, x0, x1, top, bottom, x, half):
    for p, q in ((x0, x - half), (x + half, x1)): a.add_patch(Rectangle((p, bottom), q - p, top - bottom, fc="#f6b9bb", ec="none", zorder=2))
    a.add_patch(Rectangle((x - half, bottom), 2 * half, top - bottom - .45, fc="#f6b9bb", ec="none", zorder=2)); L(a, [(x0, top), (x - half, top), (x - half + .12, top - .5)], 2.6, zorder=7); L(a, [(x1, top), (x + half, top), (x + half - .12, top - .5)], 2.6, zorder=7)
f, a = fig(6.4, 5.2, 11, 8.9); tissue(a, 1.2, 8.4, 7.3, .5, 4.8, .42); bud(a, 4.8, 4.55, 1.02)
for s, p, to in (("P", (6.6, 8.3), (4.8, 7.3)), ("Q", (9.7, 5.0), (5.35, 4.9)), ("R", (9.7, 1.3), (4.85, 1.3))): lab(a, *p, s, to, 24)
save(f, "taste-bud.png")
f, a = fig(8.2, 5.2, 16, 10.1)
base = [(.6, 6.1)]
for x in (1.0, 2.6, 4.2, 5.8): base += [(x, 6.1), (x + .1, 7.6), (x + .6, 8.0), (x + 1.1, 7.6), (x + 1.2, 6.1)]
base += [(7.4, 6.1), (7.4, 3.0), (.6, 3.0)]; a.add_patch(Polygon(base, closed=True, fc="#f6b9bb", ec="none", zorder=2)); L(a, base[:-2], 2.6, zorder=4)
for x in (1.0, 2.6, 4.2, 5.8):
    for d in (.12, 1.08): a.add_patch(Ellipse((x + d, 6.75), .3, .55, fc="#fdf0d8", ec=INK, lw=1.3, zorder=5))
T(a, 4, 2.4, "Surface of the tongue", 16); lab(a, 1.2, 9.3, "P", (1.6, 7.7), 24)
a.add_patch(Circle((6.88, 6.75), .48, fc="none", ec=BLUE, lw=2.4, zorder=8)); L(a, [(7.1, 7.18), (9.4, 8.6)], 1.8, BLUE, zorder=3); L(a, [(7.1, 6.32), (8.9, 1.9)], 1.8, BLUE, zorder=1)
tissue(a, 8.9, 14.0, 8.6, 1.9, 11.4, .4); bud(a, 11.4, 5.9, 1.0); L(a, [(14, 1.9), (14, 8.6)], 2, BLUE); L(a, [(8.9, 1.9), (8.9, 8.6)], 2, BLUE); L(a, [(8.9, 1.9), (14, 1.9)], 2, BLUE)
lab(a, 13.1, 9.55, "Q", (11.4, 8.58), 24); lab(a, 15.3, 6.1, "R", (11.95, 6.1), 24); T(a, 11.4, 1.25, "Enlarged taste bud", 16); save(f, "tongue-structure.png")

# ---- nose ------------------------------------------------------------------
f, a = fig(7.6, 5.8, 13, 9.9)
face = [(3.6, 9.6), (3.35, 8.3), (2.6, 6.6), (1.5, 4.8), (1.05, 4.0), (1.5, 3.45), (2.2, 3.35)]
a.add_patch(Polygon(np.vstack([smooth(face, False), [(3.0, 3.1), (3.0, 1.0), (11.4, 1.0), (11.4, 9.6)]]), closed=True, fc="#f9dcc6", ec="none", zorder=1)); L(a, smooth(face, False), 2.8, zorder=6)
cav = [(2.3, 3.5), (2.5, 4.6), (3.5, 6.2), (4.5, 7.35), (6.2, 7.6), (8.2, 7.3), (9.9, 6.3), (10.4, 5.0), (10.3, 3.4), (8.5, 3.55), (6, 3.6), (4, 3.55), (3.2, 3.5)]
a.add_patch(Polygon(smooth(cav), closed=True, fc="#fdf6ef", ec=INK, lw=2.4, zorder=3)); a.add_patch(Rectangle((2.2, 3.05), .95, .75, fc="#fdf6ef", ec="none", zorder=3.5)); L(a, [(2.2, 3.35), (2.28, 3.9)], 2.4, zorder=6); L(a, [(3.15, 3.0), (3.15, 3.55)], 2.4, zorder=6)
blob(a, [(3.15, 2.9), (5, 3.0), (8, 2.95), (10, 2.7), (10.6, 1.9), (9.5, 1.3), (6, 1.2), (3.4, 1.6)], "#f2a7a9", z=2); T(a, 6.6, 2.1, "Tongue", 16)
blob(a, [(4.9, 8.35), (6.2, 8.7), (7.8, 8.55), (8.0, 8.1), (6.2, 8.0), (4.9, 7.95)], "#e7b24c", z=5)
L(a, smooth([(7.8, 8.35), (9.3, 8.6), (10.4, 9.0), (11.4, 9.35)], False), 11, INK, zorder=4.8); L(a, smooth([(7.8, 8.35), (9.3, 8.6), (10.4, 9.0), (11.4, 9.35)], False), 7.5, "#e7b24c", zorder=4.9); T(a, 12.2, 9.45, "To the\nbrain", 15)
for x in np.arange(5.1, 7.9, .4): L(a, [(x, 8.0), (x, 7.25)], 2, NERVE, zorder=6); a.add_patch(Ellipse((x, 7.25), .2, .38, fc="#b4632b", ec=INK, lw=1, zorder=7))
for p in ([(2.65, 1.6), (2.68, 2.8), (2.8, 3.9), (3.5, 5.0)], [(3.9, 5.2), (4.8, 6.2), (5.8, 6.6)], [(4.1, 4.5), (5.6, 5.0), (7.3, 5.0)]):
    L(a, smooth(p, False)[:-3], 2.6, BLUE, zorder=8); arrow(a, p[-2], p[-1], 2.6, BLUE, z=8) if False else a.annotate("", p[-1], smooth(p, False)[-8], arrowprops=dict(arrowstyle="-|>,head_width=.35,head_length=.6", color=BLUE, lw=2.6), zorder=8)
T(a, 1.6, 1.5, "Air", 17, color=BLUE)
for s, p, to in (("P", (.5, 2.7), (2.45, 3.25)), ("Q", (12.3, 4.7), (8.8, 4.7)), ("R", (12.3, 6.9), (7.9, 7.25)), ("S", (8.6, 9.75), (9.1, 8.56))): lab(a, *p, s, to, 24)
save(f, "nose-pqrs.png")

f, a = fig(7.0, 5.0, axis=True); x, y = [1, 2, 3, 4], [8, 18, 30, 45]
t = np.linspace(1, 4, 100); a.plot(t, np.polyval(np.polyfit([0] + x, [0] + y, 3), t), color=BLUE, lw=3, zorder=4); a.plot(x, y, "o", ms=10, color=BLUE, mec=INK, zorder=5)
a.set_xlim(0, 4.4); a.set_ylim(0, 50); a.set_xticks(range(5)); a.set_yticks(range(0, 51, 10)); a.set_yticks(range(0, 51, 2), minor=True); a.set_xlabel("Distance from the bottle (m)"); a.set_ylabel("Time taken to smell\nthe perfume (s)")
a.grid(which="major", color="#b8c1cc", lw=1.1); a.grid(which="minor", axis="y", color="#e5e9ee", lw=.7)
for s in ("top", "right"): a.spines[s].set_visible(False)
save(f, "nose-perfume.png")

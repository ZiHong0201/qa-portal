from dlib import *

def vernier(name, reading):
    f, a = fig(7.2, 3.4, 10, 4.7)
    lo, hi = np.floor(reading * 10) / 10 - 0.35, np.floor(reading * 10) / 10 + 1.25
    X = lambda v: 0.5 + (v - lo) / (hi - lo) * 9
    a.add_patch(Rectangle((0.3, 2.35), 9.4, 1.75, fc="#f3f4f6", ec=INK, lw=2))
    a.add_patch(Rectangle((X(reading) - 0.35, 0.75), min(X(reading + 0.9) + 0.45, 9.7) - X(reading) + 0.35, 1.6, fc="#dfe9f5", ec=INK, lw=2))
    for i in range(int(np.ceil(lo * 10)), int(hi * 10) + 1):
        big, mid = i % 10 == 0, i % 5 == 0
        L(a, [(X(i / 10), 2.35), (X(i / 10), 2.35 + (0.95 if big else 0.7 if mid else 0.5))], 2)
        if big: T(a, X(i / 10), 3.62, f"{i // 10}", 21, fontweight="bold")
    T(a, 9.15, 3.75, "cm", 18)
    for j in range(11):
        x = X(reading + 0.09 * j); L(a, [(x, 2.35), (x, 2.35 - (0.75 if j % 5 == 0 else 0.5))], 2)
        if j % 5 == 0: T(a, x, 1.25, str(j), 19, fontweight="bold")
    T(a, 0.35, 4.42, "Main scale", 16, ha="left"); T(a, X(reading) - 0.3, 0.38, "Vernier scale", 16, ha="left")
    save(f, name)
vernier("f1-vernier-334.png", 3.34); vernier("f1-vernier-276.png", 2.76)

def ruler(a, x0, y0, n, u, h=1.15):
    a.add_patch(Rectangle((x0 - 0.3, y0), n * u + 0.6, h, fc=YEL, ec=INK, lw=2))
    for i in range(n * 10 + 1):
        t = 0.48 if i % 10 == 0 else 0.34 if i % 5 == 0 else 0.2
        L(a, [(x0 + i * u / 10, y0 + h), (x0 + i * u / 10, y0 + h - t)], 1.7 if i % 10 == 0 else 1)
        if i % 10 == 0: T(a, x0 + i * u / 10, y0 + 0.36, str(i // 10), 17, fontweight="bold")
    T(a, x0 + n * u + 0.62, y0 + 0.36, "cm", 15, ha="left")

f, a = fig(8, 4.0, 11.4, 5.6); u = 1.45; x0 = 0.5
ruler(a, x0, 0.5, 7, u); y = 1.65
a.add_patch(Rectangle((x0 + 0.9 * u, y), 1.6 * u, 2.5, fc=SAND, ec=INK, lw=2)); T(a, x0 + 1.7 * u, y + 1.25, "Wooden\nblock", 15)
a.add_patch(Rectangle((x0 + 5.0 * u, y), 1.6 * u, 2.5, fc=SAND, ec=INK, lw=2)); T(a, x0 + 5.8 * u, y + 1.25, "Wooden\nblock", 15)
a.add_patch(Circle((x0 + 3.75 * u, y + 1.25 * u), 1.25 * u, fc=LBLUE, ec=INK, lw=2)); T(a, x0 + 3.75 * u, y + 1.25 * u, "Marble", 16)
save(f, "f1-marble.png")

f, a = fig(8, 2.7, 11.6, 3.8); u = 1.3
ruler(a, 0.5, 0.5, 8, u)
a.add_patch(Rectangle((0.5 + 1.5 * u, 1.65), 4.3 * u, 1.3, fc=LBLUE, ec=INK, lw=2))
T(a, 0.5 + 3.65 * u, 2.3, "Eraser", 18)
save(f, "f1-eraser.png")

# micrometer 7.82 mm
f, a = fig(7.6, 4.0, 10, 5.2); X = lambda v: 0.7 + v * 0.62; cy = 2.6; edge = X(7.82)
a.add_patch(Rectangle((0.3, cy - 1.2), edge - 0.3, 2.4, fc="#f3f4f6", ec=INK, lw=2)); L(a, [(0.3, cy), (edge, cy)], 2)
for i in range(8):
    L(a, [(X(i), cy), (X(i), cy + 0.5)], 2)
    if i % 5 == 0: T(a, X(i), cy + 0.77, str(i), 19, fontweight="bold")
    if i + 0.5 < 7.82: L(a, [(X(i + 0.5), cy), (X(i + 0.5), cy - 0.5)], 2)
a.add_patch(Polygon([(edge, cy - 1.75), (edge, cy + 1.75), (edge + 0.95, cy + 2.15), (9.7, cy + 2.15), (9.7, cy - 2.15), (edge + 0.95, cy - 2.15)], fc="#dfe9f5", ec=INK, lw=2))
for v in range(24, 41):
    y = cy + (v - 32) * 0.2
    L(a, [(edge, y), (edge + (0.75 if v % 5 == 0 else 0.45), y)], 2 if v % 5 == 0 else 1.3)
    if v % 5 == 0: T(a, edge + 1.25, y, str(v), 19, fontweight="bold")
T(a, 2.2, 0.55, "Sleeve (mm)", 16); T(a, 8.55, cy, "Thimble", 16, rotation=90)
save(f, "f1-micrometer.png")

def cyl(a, x, w, y0, per, lo, hi, minor, level, water=WATER, labels=True, dec=0.14):
    """Measuring cylinder; per = units of height for each cm3; returns Y()."""
    Y = lambda v: y0 + (v - lo) * per
    top = Y(hi) + 0.75
    xs = np.linspace(x, x + w, 40); men = Y(level) + dec * 1.2 * ((xs - x - w / 2) / (w / 2)) ** 4
    a.fill(np.r_[x, xs, x + w], np.r_[y0 - 0.25, men, y0 - 0.25], color=water, zorder=3); L(a, np.c_[xs, men], 2, BLUE)
    L(a, [(x, top), (x, y0 - 0.25), (x + w, y0 - 0.25), (x + w, top)], 2.4)
    a.add_patch(Rectangle((x - 0.35, y0 - 0.5), w + 0.7, 0.25, fc="#e5e7eb", ec=INK, lw=2, zorder=6))
    v = lo
    while v <= hi:
        big = v % 10 == 0
        L(a, [(x, Y(v)), (x + w * (0.45 if big else 0.25), Y(v))], 2 if big else 1.4, zorder=7)
        if big and labels: T(a, x - 0.28, Y(v), str(v), 18, ha="right", fontweight="bold")
        v += minor
    return Y

f, a = fig(4.2, 5.4, 6, 7.7)
Y = cyl(a, 2.4, 2.0, 1.0, 0.145, 10, 50, 2, 36); T(a, 3.4, Y(50) + 1.1 - 0.05, "cm³", 17)
save(f, "f1-cylinder-36.png")

f, a = fig(7, 4.6, 10, 6.6)
Y = cyl(a, 1.6, 2.2, 1.0, 0.105, 10, 50, 2, 36); ty = Y(36)
for s, ey in (("P", ty + 2.0), ("Q", ty), ("R", ty - 2.0)):
    ex = 7.3; L(a, [(ex - 0.75, ey), (2.7, ty)], 1.8, GREY, ls=(0, (5, 4)), zorder=8)
    an = np.degrees(np.arctan2(ty - ey, 2.7 - ex)); R = np.radians(an)
    rot = lambda p: (ex + p[0] * np.cos(R) - p[1] * np.sin(R), ey + p[0] * np.sin(R) + p[1] * np.cos(R))
    up = [rot((-0.55 + 1.1 * t, 0.42 * np.sin(np.pi * t))) for t in np.linspace(0, 1, 20)]
    dn = [rot((-0.55 + 1.1 * t, -0.42 * np.sin(np.pi * t))) for t in np.linspace(1, 0, 20)]
    a.add_patch(Polygon(up + dn, fc="white", ec=INK, lw=2, zorder=9)); a.add_patch(Circle(rot((0.18, 0)), 0.24, fc=INK, zorder=10))
    T(a, 8.6, ey, s, 22, fontweight="bold")
T(a, 2.7, 6.25, "cm³", 16)
save(f, "f1-eye.png")

f, a = fig(7.6, 2.2, 10.6, 3.0)
X = lambda t: 0.9 + (t - 0) * 0.225; a.set_xlim(-0.6, 10.6)
a.add_patch(FancyBboxPatch((0.3, 1.1), 9.9, 0.8, boxstyle="round,pad=0,rounding_size=0.35", fc=GLASS, ec=INK, lw=2))
L(a, [(0.3, 1.5), (X(27), 1.5)], 8, RED, solid_capstyle="butt", zorder=6); a.add_patch(Circle((0.0, 1.5), 0.48, fc=RED, ec=INK, lw=2, zorder=5.5))
for t in range(0, 41):
    b = t % 10 == 0; L(a, [(X(t), 1.9), (X(t), 1.9 + (0.45 if b else 0.32 if t % 5 == 0 else 0.2))], 2 if b else 1.2)
    if b: T(a, X(t), 2.68, str(t), 19, fontweight="bold")
T(a, X(40) + 0.5, 0.6, "°C", 18); save(f, "f1-thermometer.png")

f, a = fig(8.4, 2.9, 12.4, 3.9)
pts = {"P": [(-.02, .3), (.28, -.02), (-.28, -.04), (.02, -.3)], "Q": [(.5, .25), (-.45, .4), (-.35, -.5), (.4, -.45)],
       "R": [(.52, .62), (.82, .42), (.58, .94), (.9, .74)], "S": [(1.0, .3), (.2, 1.05), (-.1, .75), (.95, -.75)]}
for i, (k, v) in enumerate(pts.items()):
    cx = 1.65 + i * 3.03
    for r, c in ((1.38, "white"), (1.0, LBLUE), (0.62, "white"), (0.16, RED)): a.add_patch(Circle((cx, 2.35), r, fc=c, ec=INK, lw=1.6, zorder=3))
    for x, y in v: a.plot([cx + x], [2.35 + y], "X", ms=9.5, mfc=INK, mec="white", mew=.6, zorder=9)
    T(a, cx, 0.45, k, 21, fontweight="bold")
save(f, "f1-darts.png")

f, a = fig(7, 4.9, 10, 7)
Y = cyl(a, 1.5, 1.8, 1.2, 0.072, 10, 70, 5, 40); cyl(a, 6.3, 1.8, 1.2, 0.072, 10, 70, 5, 65)
blob(a, [(6.75, 1.25), (7.2, 1.1), (7.65, 1.3), (7.7, 1.8), (7.25, 2.1), (6.8, 1.85)], "#b6b9bf", z=8); L(a, [(7.25, 2.1), (7.25, 6.9)], 1.5, GREY, zorder=7)
T(a, 2.4, 0.25, "Before", 17); T(a, 7.2, 0.25, "After", 17); T(a, 2.4, 6.72, "cm³", 15); lab(a, 9.2, 1.7, "Stone", (7.45, 1.7), 16, "normal")
arrow(a, (4.0, 3.6), (5.1, 3.6)); save(f, "f1-displace.png")

f, a = fig(6.4, 4.6, 9, 6.5)
for y, h, c, s in ((0.6, 1.5, "#e8b96a", "Liquid Z\n1.4 g/cm³"), (2.1, 1.5, WATER, "Liquid Y\n1.0 g/cm³"), (3.6, 1.5, "#fbf3c4", "Liquid X\n0.9 g/cm³")):
    a.add_patch(Rectangle((1.2, y), 2.8, h, fc=c, ec="none", zorder=2)); L(a, [(1.2, y + h), (4.0, y + h)], 1.8)
    lab(a, 6.6, y + h / 2, s, (3.3, y + h / 2), 17, "normal")
L(a, [(1.2, 6.0), (1.2, 0.6), (4.0, 0.6), (4.0, 6.0)], 2.6); save(f, "f1-layers.png")

def graph(w, h, xl, yl, xlim, ylim, xt, yt, xm, ym):
    f, a = fig(w, h, axis=True); a.set_xlim(*xlim); a.set_ylim(*ylim); a.set_xticks(xt); a.set_yticks(yt)
    a.set_xticks(xm, minor=True); a.set_yticks(ym, minor=True)
    a.grid(True, which="major", color="#b8c0cc", lw=1); a.grid(True, which="minor", color="#dfe3e9", lw=0.7); a.set_axisbelow(True)
    a.set_xlabel(xl, fontsize=16); a.set_ylabel(yl, fontsize=16); a.tick_params(labelsize=16)
    for s in ("top", "right"): a.spines[s].set_visible(False)
    return f, a
f, a = graph(6.6, 4.9, "Time (minutes)", "Temperature (°C)", (0, 12.4), (0, 92), range(0, 13, 2), range(0, 91, 10), range(0, 13), range(0, 91, 5))
t = np.array([0, 2, 4, 6, 8, 10, 12]); v = np.array([80, 66, 56.5, 50, 45, 41.5, 39.2])
from numpy.polynomial import polynomial as Po
c = Po.polyfit(t, v, 4); tt = np.linspace(0, 12, 200); yy = Po.polyval(tt, c); yy += 50 - Po.polyval(6, c)
a.plot(tt, yy, color=RED, lw=3.2); save(f, "f1-cooling.png"); print("cooling at 6:", np.interp(6, tt, yy), "start", yy[0], "monotone", (np.diff(yy) < 0).all())

# ---- cells
def chloro(a, x, y, an=0, s=1): a.add_patch(Ellipse((x, y), 0.95 * s, 0.48 * s, angle=an, fc=GREEN, ec=INK, lw=1.5, zorder=8))
def mito(a, x, y, an=0, s=1):
    a.add_patch(Ellipse((x, y), 0.9 * s, 0.42 * s, angle=an, fc=ORANGE, ec=INK, lw=1.5, zorder=8)); R = np.radians(an)
    z = np.array([(-.3, 0), (-.18, .1), (-.06, -.1), (.06, .1), (.18, -.1), (.3, 0)]) * s
    L(a, [(x + p * np.cos(R) - q * np.sin(R), y + p * np.sin(R) + q * np.cos(R)) for p, q in z], 1.3, zorder=9)
def nucleus(a, x, y, s=1):
    a.add_patch(Circle((x, y), 0.62 * s, fc="#c9b6e4", ec=INK, lw=2, zorder=8)); a.add_patch(Circle((x + .12 * s, y + .05 * s), 0.18 * s, fc="#7c5cab", ec="none", zorder=9))
def plant(a, x, y, w, h):
    a.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.25", fc="#8fbf7a", ec=INK, lw=2, zorder=3))
    a.add_patch(FancyBboxPatch((x + .2, y + .2), w - .4, h - .4, boxstyle="round,pad=0,rounding_size=0.2", fc="#eaf6e4", ec=INK, lw=1.6, zorder=4))

f, a = fig(6.6, 5.2, 10, 7.9); plant(a, 2.5, 1.0, 5.0, 6.0)
a.add_patch(FancyBboxPatch((3.75, 2.2), 2.6, 3.1, boxstyle="round,pad=0,rounding_size=0.6", fc=WATER, ec=INK, lw=1.8, zorder=5))
nucleus(a, 6.55, 6.0, 0.95)
for p in ((3.3, 5.7, 70), (3.25, 3.9, 90), (3.3, 2.0, 60), (5.0, 1.62, 0), (6.85, 3.0, 90), (4.9, 6.1, 10)): chloro(a, *p)
lab(a, 1.0, 1.6, "P", (2.58, 1.9), 22); lab(a, 1.0, 5.7, "Q", (3.3, 5.7), 22); lab(a, 9.0, 6.0, "R", (6.95, 6.0), 22); lab(a, 9.0, 3.9, "S", (5.4, 3.9), 22)
save(f, "f1-plantcell.png")

f, a = fig(8.6, 5.0, 13, 7.6)
blob(a, [(1.2, 3.0), (1.3, 5.2), (2.9, 6.4), (4.8, 5.9), (5.5, 4.0), (4.7, 1.9), (2.8, 1.35)], "#fdeee0", lw=2.6, z=3)
nucleus(a, 3.5, 4.0); mito(a, 2.2, 2.9, 30, 1.1); mito(a, 4.5, 2.8, -40, 1.1); mito(a, 2.4, 5.3, 10, 1.1)
plant(a, 7.4, 1.2, 4.4, 5.3)
a.add_patch(FancyBboxPatch((8.55, 2.3), 2.2, 2.7, boxstyle="round,pad=0,rounding_size=0.5", fc=WATER, ec=INK, lw=1.8, zorder=5)); nucleus(a, 10.95, 5.6, 0.85)
chloro(a, 8.1, 4.6, 85); chloro(a, 8.1, 2.5, 80); chloro(a, 9.5, 5.6, 5); chloro(a, 11.2, 3.2, 90); mito(a, 9.6, 1.85, 0, 1)
T(a, 3.3, 0.5, "Animal cell", 18); T(a, 9.6, 0.5, "Plant cell", 18)
lab(a, 0.5, 6.9, "P", (1.75, 5.85), 22); lab(a, 3.4, 7.25, "Q", (3.5, 4.3), 22); lab(a, 6.1, 1.5, "R", (4.72, 2.52), 22)
lab(a, 9.0, 7.25, "S", (9.4, 5.7), 22); lab(a, 12.6, 1.7, "T", (11.7, 2.1), 22)
save(f, "f1-cells.png")

def nerve(a, x, y, s, lw=2):
    P = lambda p: [(x + u * s, y + v * s) for u, v in p]; c = "#f6dca8"
    blob(a, P([(-.55, .1), (-1.25, .7), (-.35, .5), (-.2, 1.2), (.1, .5), (.7, .75), (.5, .2), (.42, -.28), (.15, -.45), (-.1, -1.1), (-.35, -.45), (-1.2, -.6)]), c, lw=lw, z=5)
    a.add_patch(Circle(P([(0, 0)])[0], .22 * s, fc="#7c5cab", ec=INK, lw=1.4, zorder=8))
    e = P([(.3, -.03), (1.6, -.12), (2.9, .05), (4.0, -.02)]); p = smooth(e, False)
    for w, col, z in ((9 * s + 2 * lw, INK, 4), (9 * s, c, 5.5)): a.plot(p[:, 0], p[:, 1], color=col, lw=w, zorder=z, solid_capstyle="butt")
    for q in ([(4.0, 0), (4.5, .55)], [(4.0, 0), (4.75, .05)], [(4.0, 0), (4.5, -.55)]): L(a, P(q), 3 * lw / 2 * s + 1.2); a.plot(*P(q[1:])[0], "o", ms=7 * s, color=INK)
f, a = fig(7, 2.9, 10, 4.1); nerve(a, 2.1, 2.05, 1.5); save(f, "f1-nerve.png")

def amoeba(a, x, y, s=1):
    blob(a, [(x + p * s, y + q * s) for p, q in [(-1.1, .2), (-.9, 1.1), (-.35, .55), (.2, 1.25), (.5, .5), (1.2, .65), (.9, -.1), (1.15, -.9), (.25, -.6), (-.3, -1.2), (-.6, -.5), (-1.3, -.7)]], "#e5dcf3", z=4)
    a.add_patch(Circle((x, y), .28 * s, fc="#7c5cab", ec=INK, lw=1.4, zorder=6)); a.add_patch(Circle((x + .5 * s, y - .15 * s), .15 * s, fc="white", ec=INK, lw=1.2, zorder=6))
f, a = fig(8.6, 3.8, 13, 5.6)
amoeba(a, 1.9, 3.2, 1.1)
# Hydra
hb = [(4.85, 1.35), (5.0, 2.2), (4.8, 3.3), (4.95, 3.75), (5.45, 3.75), (5.6, 3.3), (5.5, 2.2), (5.65, 1.35)]
for t in ([(5.0, 3.7), (4.5, 4.4), (4.15, 4.3)], [(5.1, 3.75), (4.95, 4.7), (4.6, 5.1)], [(5.3, 3.75), (5.5, 4.75), (5.9, 5.1)], [(5.4, 3.7), (6.0, 4.3), (6.35, 4.15)]):
    p = smooth(t, False); a.plot(p[:, 0], p[:, 1], color=INK, lw=8, zorder=3); a.plot(p[:, 0], p[:, 1], color="#cfe5b8", lw=4.5, zorder=3.5)
a.add_patch(Polygon(smooth(hb, False), fc="#cfe5b8", ec=INK, lw=2, zorder=4)); blob(a, [(5.5, 2.5), (5.95, 2.75), (6.15, 3.2), (5.85, 3.25), (5.55, 3.0)], "#cfe5b8", z=3.8)
# Paramecium
blob(a, [(7.1, 3.0), (7.4, 4.2), (8.1, 4.9), (8.75, 4.5), (8.9, 3.3), (8.6, 2.0), (7.9, 1.5), (7.3, 1.9)], "#dbeafe", z=5)
e = smooth([(7.1, 3.0), (7.4, 4.2), (8.1, 4.9), (8.75, 4.5), (8.9, 3.3), (8.6, 2.0), (7.9, 1.5), (7.3, 1.9)]); ce = e.mean(0)
for p in e[::5]: d = (p - ce) / np.linalg.norm(p - ce); L(a, [p, p + d * .22], 1.3)
a.add_patch(Ellipse((8.1, 3.3), .5, .75, fc="#7c5cab", ec=INK, lw=1.4, zorder=6)); a.add_patch(Circle((8.0, 4.25), .17, fc="white", ec=INK, lw=1.2, zorder=6)); a.add_patch(Circle((8.05, 2.2), .17, fc="white", ec=INK, lw=1.2, zorder=6))
# Spirogyra
for i in range(3):
    x = 10.0 + i * 0.93; a.add_patch(Rectangle((x, 2.55), .93, 1.3, fc="#eaf6e4", ec=INK, lw=2, zorder=4)); t = np.linspace(0, 1, 80)
    a.plot(x + .05 + .83 * t, 3.2 + .48 * np.sin(4 * np.pi * t + i * np.pi * 0), color=GREEN, lw=4, zorder=5)
for x, k, n in ((1.9, "P", "Amoeba"), (5.25, "Q", "Hydra"), (8.05, "R", "Paramecium"), (11.4, "S", "Spirogyra")): T(a, x, 0.45, k, 21, fontweight="bold")
save(f, "f1-organisms.png")

f, a = fig(8.6, 5.0, 13, 7.6)
nerve(a, 1.9, 5.6, 0.9); T(a, 0.3, 7.2, "P", 21, fontweight="bold")
T(a, 7.6, 7.2, "Q", 21, fontweight="bold"); a.add_patch(Circle((9.3, 5.7), 1.2, fc="#ef9a94", ec=INK, lw=2)); a.add_patch(Circle((9.3, 5.7), .58, fc="#f8cdc9", ec="none"))
blob(a, [(11.3, 6.55), (11.65, 6.9), (11.95, 6.45), (11.85, 5.7), (11.95, 4.95), (11.65, 4.5), (11.3, 4.85), (11.45, 5.7)], "#ef9a94")
T(a, 9.3, 4.15, "top view", 14); T(a, 11.65, 4.15, "side view", 14)
T(a, 0.3, 3.0, "R", 21, fontweight="bold"); a.add_patch(Ellipse((1.7, 1.7), 1.3, .85, fc=LBLUE, ec=INK, lw=2, zorder=5)); a.add_patch(Ellipse((1.6, 1.7), .7, .5, fc="#7c5cab", ec=INK, lw=1.3, zorder=6))
a.add_patch(Rectangle((2.3, 1.5), .5, .4, fc=LBLUE, ec=INK, lw=2, zorder=4)); t = np.linspace(0, 1, 100); a.plot(2.8 + 3.0 * t, 1.7 + .28 * np.sin(5 * np.pi * t), color=INK, lw=2.6)
T(a, 7.0, 3.0, "S", 21, fontweight="bold")
a.add_patch(Polygon([(8.0, .4), (8.0, 3.2), (9.5, 3.2), (9.5, 2.15), (12.4, 2.05), (12.55, 1.85), (12.4, 1.65), (9.5, 1.55), (9.5, .4)], fc="#f3ead8", ec=INK, lw=2, joinstyle="round", zorder=4)); a.add_patch(Circle((8.75, 1.0), .32, fc="#7c5cab", ec=INK, lw=1.4, zorder=6))
a.add_patch(FancyBboxPatch((8.3, 1.65), .9, 1.2, boxstyle="round,pad=0,rounding_size=.25", fc=WATER, ec=INK, lw=1.3, zorder=5))
save(f, "f1-special.png")

def leafplant(a, x, y, s=1, n=3):
    L(a, [(x, y), (x, y + 2.6 * s)], 4, "#4b8b57", zorder=5)
    for i in range(n):
        h = y + (0.8 + .75 * i) * s
        for d in (-1, 1): a.add_patch(Ellipse((x + d * .62 * s, h + .2 * s), 1.25 * s, .5 * s, angle=d * 25, fc=GREEN, ec=INK, lw=1.5, zorder=6))
    a.add_patch(Ellipse((x, y + 2.9 * s), .5 * s, 1.0 * s, fc=GREEN, ec=INK, lw=1.5, zorder=6))
f, a = fig(7.4, 4.9, 10.6, 7.0)
for i, (x, y) in enumerate(((1.4, 6.0),)):
    a.add_patch(Circle((x, y), .5, fc="#ffd45a", ec=INK, lw=1.6))
    for t in np.arange(0, 2 * np.pi, np.pi / 4): L(a, [(x + .65 * np.cos(t), y + .65 * np.sin(t)), (x + .92 * np.cos(t), y + .92 * np.sin(t))], 2, ORANGE)
T(a, 1.4, 4.65, "Sunlight", 16)
xs = [2.9] + [2.9 + 0 for _ in ()]; jar = [(2.9, .8), (2.9, 4.6), (3.2, 5.8), (4.4, 6.5), (5.6, 5.8), (5.9, 4.6), (5.9, .8)]
p = np.array(jar); pp = np.vstack([[2.9, .8], smooth(jar[1:-1], False), [5.9, .8]]); a.fill(pp[:, 0], pp[:, 1], color=GLASS, zorder=1); L(a, pp, 2.6)
a.add_patch(Rectangle((2.2, .55), 4.4, .25, fc="#d1d5db", ec=INK, lw=2, zorder=6))
a.add_patch(Polygon([(4.0, .8), (3.8, 1.9), (5.4, 1.9), (5.2, .8)], fc="#c98058", ec=INK, lw=2, zorder=6)); leafplant(a, 4.6, 1.9, .95)
a.add_patch(Rectangle((3.05, .8), .62, .75, fc="white", ec=INK, lw=1.8, zorder=6)); a.add_patch(Rectangle((3.05, .8), .62, .48, fc="#bcd4ea", ec=INK, lw=1, zorder=6.5))
lab(a, 7.2, 5.3, "Bell jar", (5.75, 5.2), 16, "normal", ha="left"); lab(a, 7.2, 3.6, "Plant", (5.1, 3.5), 16, "normal", ha="left")
L(a, [(3.35, 1.05), (3.35, .1), (6.9, .1), (7.1, 1.6)], 1.6, zorder=18); a.plot([3.35], [1.05], "o", ms=4.5, color=INK, zorder=18)
T(a, 7.0, 2.1, "Concentrated\nsodium hydroxide\nsolution", 16, ha="left", bbox=dict(fc="white", ec="none", pad=2))
save(f, "f1-belljar.png")

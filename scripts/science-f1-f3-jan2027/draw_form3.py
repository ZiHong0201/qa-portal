from dlib import *
from draw_form1 import graph, leafplant
LUNG, PINK = "#f6c6bd", "#f3b8a8"

def lungs(a, x=5.0):
    for d in (-1, 1):
        blob(a, [(x + d * p, q) for p, q in [(.55, 6.2), (1.2, 6.9), (2.0, 6.0), (2.7, 4.2), (2.8, 2.5), (1.9, 2.55), (.9, 3.0), (.75, 4.4)]], LUNG, z=3)
def airway(a, x=5.0):
    tube(a, [(x, 8.8), (x, 7.6), (x, 6.35)], 20, "#fdf3ea", 5)
    for d in (-1, 1):
        tube(a, [(x + d * .05, 6.5), (x + d * .5, 5.9), (x + d * 1.15, 5.25)], 13, "#fdf3ea", 4.6)
        for e in ([(1.1, 5.3), (1.75, 5.1), (2.15, 4.6)], [(1.1, 5.3), (1.3, 4.5), (1.35, 3.7)], [(1.25, 4.6), (1.8, 4.1), (2.1, 3.5)]):
            tube(a, [(x + d * p, q) for p, q in e], 5, "#fdf3ea", 4.3, 1.6)
    a.plot([x, x], [6.38, 6.6], color="#fdf3ea", lw=20, zorder=5.4, solid_capstyle="butt")
    for y in np.arange(6.75, 8.7, .3): L(a, [(x - .28, y), (x + .28, y)], 2.2, "#8aa0b6", zorder=6)
def alveoli(a, x, y, s=1):
    for p, q in ((0, 0), (.3, .18), (.32, -.18), (.05, -.34), (-.22, -.2), (.12, .32)): a.add_patch(Circle((x + p * s, y + q * s), .22 * s, fc="#ef9a94", ec=INK, lw=1.3, zorder=7))

def respiratory(name, labels):
    f, a = fig(7.0, 6.2, 11.2, 9.9); x = 5.4
    a.add_patch(Ellipse((x, 9.0), 1.1, .5, fc="white", ec="none")); lungs(a, x); airway(a, x)
    alveoli(a, x - 2.15, 3.3, 1.1); alveoli(a, x + 2.15, 3.3, 1.1)
    p = smooth([(x - 3.3, 1.3), (x - 1.8, 2.15), (x, 2.35), (x + 1.8, 2.15), (x + 3.3, 1.3)], False); L(a, p, 9, INK, zorder=3); L(a, p, 5.5, "#c9736a", zorder=3.1)
    for s, (lx, ly), to in labels(x): lab(a, lx, ly, s, to, 23 if len(s) == 1 else 16, "bold" if len(s) == 1 else "normal")
    save(f, name)
respiratory("f3-respiratory.png", lambda x: [("P", (x + 3.6, 8.2), (x + .15, 8.0)), ("Q", (x + 4.9, 6.3), (x + .7, 5.7)), ("R", (x + 4.9, 3.4), (x + 2.4, 3.35)), ("S", (x + 4.9, 1.9), (x + 2.2, 1.95))])
respiratory("f3-respiratory-xyz.png", lambda x: [("Trachea", (x + 3.6, 8.2), (x + .15, 8.0)), ("Z", (x - 4.6, 6.6), (x - .65, 5.75)), ("X", (x - 4.6, 4.9), (x - 1.75, 5.05)), ("Y", (x - 4.6, 3.3), (x - 2.3, 3.3))])

# bell jar model
f, a = fig(6.6, 5.8, 10, 8.8)
p = np.vstack([[2.4, 1.6], smooth([(2.4, 5.4), (2.9, 6.5), (4.3, 7.1)], False)]); q = np.vstack([smooth([(5.1, 7.1), (6.5, 6.5), (7.0, 5.4)], False), [7.0, 1.6]])
a.fill(np.r_[p[:, 0], q[:, 0]], np.r_[p[:, 1], q[:, 1]], color=GLASS, zorder=1); L(a, p, 2.8); L(a, q, 2.8)
a.add_patch(Rectangle((4.25, 6.85), .9, .7, fc=BROWN, ec=INK, lw=2, zorder=7)); tube(a, [(4.7, 8.5), (4.7, 7.4), (4.7, 5.3)], 9, "white", 8)
tube(a, [(4.7, 5.45), (4.1, 4.9), (3.7, 4.5)], 9, "white", 6); tube(a, [(4.7, 5.45), (5.3, 4.9), (5.7, 4.5)], 9, "white", 6); a.plot([4.7], [5.42], "o", ms=10, color="white", zorder=8.5)
for x in (3.6, 5.8): blob(a, [(x - .16, 4.55), (x + .16, 4.55), (x + .5, 3.9), (x + .42, 3.1), (x, 2.75), (x - .42, 3.1), (x - .5, 3.9)], "#ef9a94", z=7)
s = smooth([(2.3, 1.6), (4.7, 1.45), (7.1, 1.6)], False); L(a, s, 7, INK, zorder=8); L(a, s, 4, "#f0a75a", zorder=8.1); arrow(a, (4.7, 1.3), (4.7, .2), 2.6)
T(a, 6.3, .55, "Pulled down", 15)
for s, y, to in (("Glass tube", 8.1, (4.8, 8.1)), ("Bell jar", 6.1, (6.72, 6.1)), ("Balloon", 3.7, (6.1, 3.7)), ("Rubber sheet", 2.2, (6.6, 1.58))): lab(a, 7.55, y, s, to, 16, "normal", ha="left")
save(f, "f3-belljar.png")

f, a = graph(7.0, 4.6, "Time (s)", "Volume of air (litres)", (0, 12.3), (2, 3.5), range(0, 13, 2), (2.0, 2.5, 3.0, 3.5), range(0, 13), np.arange(2, 3.51, .1))
t = np.linspace(0, 12, 400); a.plot(t, 2.75 - .25 * np.cos(2 * np.pi * t / 4), color=BLUE, lw=3.4); save(f, "f3-breathing.png")

f, a = fig(7.4, 5.3, 10.6, 7.5)
a.add_patch(Circle((4.6, 4.9), 2.0, fc="#fdeee6", ec=INK, lw=2.4, zorder=4)); a.add_patch(Rectangle((4.2, 6.4), .8, 1.0, fc="#fdeee6", ec="none", zorder=4.5)); L(a, [(4.2, 7.4), (4.2, 6.83)], 2.4, zorder=5); L(a, [(5.0, 7.4), (5.0, 6.83)], 2.4, zorder=5)
p = smooth([(.4, 1.6), (2.6, 1.75), (4.6, 1.85), (6.6, 1.75), (9.0, 1.6)], False); a.plot(p[:, 0], p[:, 1], color=INK, lw=62, zorder=2, solid_capstyle="butt"); a.plot(p[:, 0], p[:, 1], color="#f9d5d1", lw=58, zorder=2.1, solid_capstyle="butt")
for x in (1.3, 2.9, 5.0, 7.0, 8.4): a.add_patch(Ellipse((x, 1.55 if x in (2.9, 7.0) else 1.72), .85, .5, fc="#dd6a62", ec=INK, lw=1.3, zorder=3))
arrow(a, (4.0, 4.7), (4.0, 2.25), 3.6, BLUE, ms=26, z=9); arrow(a, (5.5, 2.25), (5.5, 4.7), 3.6, GREEN, ms=26, z=9)
T(a, 3.6, 4.5, "P", 23, fontweight="bold", color=BLUE); T(a, 6.1, 4.45, "Q", 23, fontweight="bold", color="#3f8a4b")
lab(a, 7.3, 5.9, "Alveolus", (6.35, 5.8), 17, "normal", ha="left"); lab(a, 8.3, 3.3, "Blood capillary", (8.3, 2.3), 17, "normal"); arrow(a, (.7, .45), (2.6, .45), 2); T(a, 4.4, .45, "Flow of blood", 15)
save(f, "f3-alveolus.png")

def flask(a, x, y, s, name, level=.9, water="#eef2f5"):
    pts = [(x - .35, y + 3.0), (x - .35, y + 2.0), (x - 1.25, y + .15), (x - 1.05, y), (x + 1.05, y), (x + 1.25, y + .15), (x + .35, y + 2.0), (x + .35, y + 3.0)]
    w = 1.25 - .9 * (level - .15) / 1.85; a.add_patch(Polygon([(x - 1.25, y + .15), (x - 1.05, y), (x + 1.05, y), (x + 1.25, y + .15), (x + w, y + level), (x - w, y + level)], fc=water, ec="none", zorder=3)); L(a, [(x - w, y + level), (x + w, y + level)], 1.6, BLUE)
    L(a, pts, 2.4); a.add_patch(Rectangle((x - .4, y + 2.75), .8, .5, fc=BROWN, ec=INK, lw=1.8, zorder=7))
    if name: T(a, x, y - .5, name, 21, fontweight="bold")
f, a = fig(8.2, 5.2, 12, 7.6)
flask(a, 3.2, 1.2, 1, "P", 1.0, "#dbe7ef"); flask(a, 8.8, 1.2, 1, "Q", 1.0, "#dbe7ef")
# P: outside air goes in through the long tube (under the limewater), leaves by the short tube to the mouthpiece
tube(a, [(3.0, 1.45), (3.0, 3.5), (3.0, 5.4)], 5, "white", 8, 1.5); tube(a, [(3.4, 3.4), (3.4, 4.3), (3.6, 4.9), (4.6, 5.3), (6.0, 5.4)], 5, "white", 8, 1.5)
# Q: breath goes in through the long tube (under the limewater), leaves by the short tube
tube(a, [(8.6, 1.45), (8.6, 4.2), (8.4, 4.9), (7.4, 5.3), (6.0, 5.4)], 5, "white", 8, 1.5); tube(a, [(9.0, 3.4), (9.0, 4.4), (9.0, 5.4)], 5, "white", 8, 1.5)
tube(a, [(6.0, 5.3), (6.0, 6.0), (6.0, 6.5)], 7, "white", 8.3, 1.5); a.plot([6.0], [5.4], "o", ms=6, color="white", zorder=8.9)
T(a, 6.0, 7.05, "Mouthpiece", 16); arrow(a, (3.0, 6.5), (3.0, 5.6), 2.4); T(a, 2.9, 6.9, "Air in", 16); arrow(a, (9.0, 5.6), (9.0, 6.5), 2.4); T(a, 9.1, 6.9, "Air out", 16); lab(a, 6.0, 2.2, "Limewater", (3.9, 1.75), 16, "normal"); L(a, [(6.95, 2.1), (8.1, 1.75)], 1.6, zorder=18); a.plot([8.1], [1.75], "o", ms=4.5, color=INK, zorder=18)
save(f, "f3-limewater.png")

f, a = fig(8.6, 4.7, 13, 7.1)
# cigarette -> U tube with cotton wool -> flask with litmus -> pump
tube(a, [(1.6, 4.9), (2.6, 4.9), (3.1, 4.5), (3.1, 2.4), (3.45, 1.62), (3.95, 1.4), (4.45, 1.62), (4.8, 2.4), (4.8, 4.5), (5.2, 4.95), (6.3, 4.95), (7.5, 4.95), (8.08, 4.5), (8.08, 1.2)], 7, "white", 4)
a.add_patch(Rectangle((.3, 4.72), 1.4, .36, fc="white", ec=INK, lw=1.6, zorder=6)); a.add_patch(Rectangle((1.3, 4.72), .45, .36, fc=ORANGE, ec=INK, lw=1.6, zorder=6.1)); a.add_patch(Circle((.3, 4.9), .18, fc=RED, ec="none", zorder=7)); L(a, smooth([(.25, 5.2), (.05 + .3, 5.6), (.2, 6.0), (.4, 6.4)], False), 2, GREY)
w = smooth([(3.35, 1.78), (3.6, 1.5), (3.95, 1.4), (4.3, 1.5), (4.55, 1.78)], False); a.plot(w[:, 0], w[:, 1], color="#d7dbe0", lw=8.5, zorder=5, solid_capstyle="butt"); a.plot(w[4:-4:7, 0], w[4:-4:7, 1] + .05 * np.sin(np.arange(len(w[4:-4:7])) * 2), "o", ms=5, mfc="white", mec=GREY, mew=1, ls="none", zorder=5.2)
flask(a, 8.3, .85, 1, None, 1.0, "#c9b6e4"); tube(a, [(8.5, 3.3), (8.5, 4.4), (9.0, 4.95), (11.0, 4.95)], 7, "white", 8); a.add_patch(Rectangle((7.98, 2.9), .0, .0))
arrow(a, (11.1, 4.95), (12.3, 4.95), 2.4); T(a, 11.4, 5.75, "To filter\npump", 16); lab(a, 1.3, 3.4, "Cigarette", (1.0, 4.75), 16, "normal"); lab(a, 3.9, .35, "Cotton wool", (3.95, 1.35), 16, "normal"); lab(a, 11.2, 1.6, "Litmus\nsolution", (8.8, 1.45), 16, "normal")
save(f, "f3-smoking.png")

f, a = fig(7.6, 4.6, 11, 6.7)
a.add_patch(Rectangle((.4, 4.6), 10.2, .55, fc="#a8c686", ec=INK, lw=2, zorder=3)); T(a, 8.9, 5.65, "Body surface", 15)
a.add_patch(Rectangle((3.95, 4.5), .9, .75, fc="white", ec="none", zorder=4)); L(a, [(3.95, 5.25), (3.95, 4.55)], 2.2, zorder=5); L(a, [(4.85, 5.25), (4.85, 4.55)], 2.2, zorder=5)
tube(a, [(4.4, 4.75), (4.4, 3.9), (4.4, 3.2)], 20, "#eef6fb", 4.2)
for e, w in (([(4.4, 3.3), (3.4, 2.6), (2.2, 2.2)], 9), ([(4.4, 3.3), (5.4, 2.6), (6.8, 2.2)], 9), ([(2.5, 2.3), (1.9, 1.6), (1.5, 1.2)], 4), ([(3.2, 2.5), (3.2, 1.7), (3.0, 1.2)], 4), ([(5.6, 2.5), (5.5, 1.7), (5.2, 1.2)], 4), ([(6.5, 2.3), (7.2, 1.7), (7.5, 1.2)], 4)): tube(a, e, w, "#eef6fb", 4 if w > 5 else 3.8, 1.6)
a.plot([4.4], [3.25], "o", ms=17, color="#eef6fb", zorder=4.6)
for x in (1.3, 2.9, 5.1, 7.6): a.add_patch(Ellipse((x, .8), 1.5, .8, fc="#fde9d6", ec=INK, lw=1.6, zorder=5)); a.add_patch(Circle((x + .25, .8), .16, fc="#7c5cab", ec="none", zorder=6))
arrow(a, (4.4, 6.5), (4.4, 5.4), 2.6, BLUE); T(a, 5.0, 6.2, "Air", 16); lab(a, 1.6, 6.0, "X", (4.2, 5.0), 23); lab(a, 7.4, 3.7, "Y", (4.5, 3.8), 23); lab(a, 9.7, 1.9, "Body cells", (8.1, 1.0), 16, "normal")
save(f, "f3-insect.png")

def stoma(a, x, y, op):
    g = .95 if op else .1
    for d in (-1, 1):
        o = [(x + d * p, y + q) for p, q in ([(g * .05, 1.9), (.8, 1.8), (1.6, .9), (1.75, 0), (1.6, -.9), (.8, -1.8), (g * .05, -1.9), (g * .55, -1.0), (g * .72, 0), (g * .55, 1.0)] if op else [(.02, 1.75), (.6, 1.65), (1.05, .9), (1.15, 0), (1.05, -.9), (.6, -1.65), (.02, -1.75), (.03, -.9), (.03, 0), (.03, .9)])]
        a.add_patch(Polygon(smooth(o) if op else smooth(o), fc=LGREEN, ec=INK, lw=2.4, zorder=5))
        for k in (-1.0, -.1, .8): a.add_patch(Ellipse((x + d * (1.2 if op else .62) * (1 if abs(k) < .5 else .9), y + k), .36, .24, fc=GREEN, ec=INK, lw=1, zorder=6))
f, a = fig(7.8, 3.9, 11, 5.5)
stoma(a, 2.6, 3.1, True); stoma(a, 8.0, 3.1, False); T(a, 2.6, .5, "K", 22, fontweight="bold"); T(a, 8.0, .5, "L", 22, fontweight="bold")
lab(a, 5.35, 4.9, "Guard cell", (3.95, 3.5), 16, "normal"); L(a, [(6.4, 4.75), (7.35, 3.55)], 1.6, zorder=18); a.plot([7.35], [3.55], "o", ms=4.5, color=INK, zorder=18); lab(a, 5.35, 2.1, "Stoma", (2.75, 2.9), 16, "normal"); L(a, [(6.05, 2.2), (8.0, 2.9)], 1.6, zorder=18); a.plot([8.0], [2.9], "o", ms=8, mfc="white", mec=INK, mew=1.8, zorder=19)
save(f, "f3-stoma.png")

# heart, seen from the front: right side of the heart on the left of the picture
f, a = fig(7.0, 6.6, 10.4, 9.8); DE, OX = "#a9c3ea", "#f2a49d"
tube(a, [(3.1, 9.3), (3.1, 7.6), (3.3, 6.6)], 24, DE, 3); tube(a, [(3.0, .7), (3.0, 2.2), (3.35, 4.6)], 24, DE, 2)
tube(a, [(5.0, 4.6), (5.35, 6.4), (5.8, 7.3), (6.8, 7.75), (8.6, 7.9)], 20, DE, 4.2)
tube(a, [(4.8, 4.9), (4.55, 6.9), (4.75, 8.4), (5.7, 9.2), (6.8, 8.8), (7.15, 7.7), (7.0, 6.4)], 23, OX, 3.6); tube(a, [(9.2, 6.9), (8.0, 6.8), (7.2, 6.5)], 20, OX, 3)
blob(a, [(2.3, 6.1), (3.2, 7.0), (4.6, 6.6), (6.2, 6.7), (7.7, 6.6), (8.5, 5.4), (8.2, 3.4), (6.9, 1.6), (5.9, .9), (4.4, 1.8), (2.9, 3.3), (2.2, 4.8)], "#e58378", lw=2.6, z=5)
blob(a, [(2.75, 6.0), (3.4, 6.5), (4.4, 6.15), (4.5, 5.2), (4.1, 4.75), (3.0, 4.75), (2.65, 5.3)], DE, z=6); blob(a, [(2.95, 4.35), (4.0, 4.4), (4.7, 4.3), (4.95, 3.2), (5.2, 2.0), (4.6, 2.05), (3.5, 3.1)], DE, z=6)
blob(a, [(5.9, 6.1), (6.9, 6.3), (7.8, 6.0), (7.9, 5.2), (7.3, 4.8), (6.1, 4.85), (5.7, 5.4)], OX, z=6); blob(a, [(6.0, 4.35), (7.0, 4.4), (7.25, 4.0), (7.0, 3.0), (6.3, 2.1), (6.0, 2.3), (5.85, 3.3)], OX, z=6)
for x1, x2 in ((3.15, 4.15), (6.2, 7.1)):
    m = (x1 + x2) / 2; a.add_patch(Rectangle((x1, 4.3), x2 - x1, .55, fc=DE if x1 < 5 else OX, ec="none", zorder=6.5)); L(a, [(x1, 4.75), (m - .07, 4.3)], 3.4, "white", zorder=7.4); L(a, [(x2, 4.75), (m + .07, 4.3)], 3.4, "white", zorder=7.4); L(a, [(x1, 4.75), (m - .07, 4.3)], 2, zorder=7.5); L(a, [(x2, 4.75), (m + .07, 4.3)], 2, zorder=7.5)
lab(a, .7, 6.0, "P", (3.3, 5.7), 23); lab(a, .7, 2.9, "Q", (3.9, 3.7), 23); lab(a, 9.7, 5.3, "R", (7.1, 5.5), 23); lab(a, 9.7, 2.9, "S", (6.5, 3.4), 23)
save(f, "f3-heart.png")

f, a = fig(6.4, 6.6, 10, 10.3)
box(a, 5, 9.3, 3.0, 1.1, "Lungs", "#fdf3ea", 19); box(a, 5, 1.0, 3.0, 1.1, "Body", "#fdf3ea", 19)
for x, c, t, b in ((3.95, DE, "Right\natrium", "Right\nventricle"), (6.05, OX, "Left\natrium", "Left\nventricle")):
    a.add_patch(Rectangle((x - 1.05, 5.15), 2.1, 1.3, fc=c, ec=INK, lw=2.2, zorder=6)); a.add_patch(Rectangle((x - 1.05, 3.75), 2.1, 1.4, fc=c, ec=INK, lw=2.2, zorder=6)); T(a, x, 5.8, t, 13.5); T(a, x, 4.45, b, 13.5)
B, R_ = "#3b6fb5", "#cf4740"
def pipe(pts, c):
    p = np.array(pts, float); a.plot(p[:-1, 0], p[:-1, 1], color=c, lw=6, zorder=4, solid_joinstyle="round"); arrow(a, tuple(p[-2]), tuple(p[-1]), 6, c, ms=30, z=4.8)
pipe([(2.95, 4.4), (1.2, 4.4), (1.2, 9.3), (3.4, 9.3)], B); pipe([(6.5, 9.3), (8.8, 9.3), (8.8, 5.8), (7.2, 5.8)], R_); pipe([(7.05, 4.4), (8.8, 4.4), (8.8, 1.0), (6.6, 1.0)], R_); L(a, [(.8, 5.8), (1.6, 5.8)], 15, "white", zorder=4.5, solid_capstyle="butt")
pipe([(3.5, 1.0), (.55, 1.0), (.55, 5.8), (2.8, 5.8)], B)
for x, y, s in ((1.2, 7.6, "P"), (8.8, 7.6, "Q"), (8.8, 2.7, "R"), (.55, 2.7, "S")): a.add_patch(Circle((x, y), .5, fc="white", ec=INK, lw=2, zorder=12)); T(a, x, y - .03, s, 20, fontweight="bold")
save(f, "f3-circulation.png")

f, a = graph(6.8, 4.9, "Time (minutes)", "Pulse rate (beats per minute)", (0, 12.3), (50, 165), range(0, 13, 2), range(50, 161, 20), range(0, 13), range(50, 161, 10))
a.plot([0, 2], [70, 70], color=RED, lw=3.2); p = smooth([(2, 70), (3, 110), (4, 135), (5, 147), (6, 150)], False); a.plot(p[:, 0], p[:, 1], color=RED, lw=3.2); p = smooth([(6, 150), (7, 115), (8, 94), (9, 82), (10, 75), (11, 71), (12, 70)], False); a.plot(p[:, 0], p[:, 1], color=RED, lw=3.2)
a.axvspan(2, 6, color="#fdecc8", zorder=0); a.text(4, 157, "Running", ha="center", va="center", fontsize=16); save(f, "f3-pulse.png")

f, a = fig(7.8, 3.4, 11.6, 5.0)
for x, ro, ri, s in ((2.0, 1.7, .72, "X"), (6.1, 1.7, 1.4, "Y")):
    a.add_patch(Circle((x, 3.0), ro, fc="#eb9a90", ec=INK, lw=2.4)); a.add_patch(Circle((x, 3.0), ri, fc="white", ec=INK, lw=2)); T(a, x, .65, s, 22, fontweight="bold")
a.add_patch(Circle((9.6, 3.0), .62, fc="#eb9a90", ec=INK, lw=2)); a.add_patch(Circle((9.6, 3.0), .5, fc="white", ec=INK, lw=1.4)); [L(a, [(9.6 + .5 * np.cos(t), 3 + .5 * np.sin(t)), (9.6 + .62 * np.cos(t), 3 + .62 * np.sin(t))], 1.4) for t in (0.4, 2.5, 4.6)]; T(a, 9.6, .65, "Z", 22, fontweight="bold")
save(f, "f3-vessels.png")

f, a = fig(5.2, 5.4, 8, 8.3); t = np.linspace(np.pi, 2 * np.pi, 40); cx, r_ = 2.6, .95
bot = np.c_[cx + r_ * np.cos(t), 1.6 + r_ * np.sin(t)]; a.fill(np.r_[bot[:, 0], cx + r_, cx - r_], np.r_[bot[:, 1], 3.45, 3.45], color="#b93a34", zorder=3); a.add_patch(Rectangle((cx - r_, 3.45), 2 * r_, .22, fc="#f4efe6", ec=INK, lw=1, zorder=4)); a.add_patch(Rectangle((cx - r_, 3.67), 2 * r_, 2.9, fc="#f6df8e", ec="none", zorder=3)); L(a, [(cx - r_, 6.57), (cx + r_, 6.57)], 1.6)
L(a, np.vstack([[cx - r_, 7.9], bot, [cx + r_, 7.9]]), 2.8, zorder=6); lab(a, 5.4, 5.2, "X", (2.9, 5.2), 23); lab(a, 4.6, 3.56, "White blood cells\nand platelets", (3.3, 3.56), 15, "normal", ha="left"); lab(a, 4.6, 1.8, "Red blood cells", (2.9, 1.8), 15, "normal", ha="left"); a.set_xlim(0, 9)
save(f, "f3-centrifuge.png")

f, a = fig(8.0, 4.6, 12, 6.9); XY, PH = "#c95b4e", "#7fb56c"
a.add_patch(Circle((3.0, 3.7), 2.4, fc="#eef6e6", ec=INK, lw=2.6)); a.add_patch(Circle((3.0, 3.7), 2.2, fc="none", ec=GREY, lw=1))
for k in range(8):
    t = k * np.pi / 4 + np.pi / 8; c, s_ = np.cos(t), np.sin(t); P = lambda r, w: (3.0 + r * c - w * s_, 3.7 + r * s_ + w * c)
    a.add_patch(Polygon(smooth([P(1.62, -.3), P(1.95, -.18), P(1.98, .18), P(1.62, .3)]), fc=PH, ec=INK, lw=1.4, zorder=5)); a.add_patch(Polygon(smooth([P(1.05, 0), P(1.35, -.3), P(1.62, -.3), P(1.62, .3), P(1.35, .3)]), fc=XY, ec=INK, lw=1.4, zorder=5))
a.add_patch(Circle((9.0, 3.7), 2.4, fc="#f6efe2", ec=INK, lw=2.6)); a.add_patch(Circle((9.0, 3.7), 1.25, fc="#fdf9f0", ec=INK, lw=1.6, zorder=3))
st = [(9.0 + (1.05 if k % 2 == 0 else .32) * np.cos(k * np.pi / 4), 3.7 + (1.05 if k % 2 == 0 else .32) * np.sin(k * np.pi / 4)) for k in range(8)]; a.add_patch(Polygon(st, fc=XY, ec=INK, lw=1.5, zorder=5, joinstyle="round"))
for k in range(4): t = k * np.pi / 2 + np.pi / 4; a.add_patch(Circle((9.0 + .78 * np.cos(t), 3.7 + .78 * np.sin(t)), .24, fc=PH, ec=INK, lw=1.4, zorder=6))
T(a, 3.0, .55, "Stem", 18); T(a, 9.0, .55, "Root", 18)
t = np.pi / 8; lab(a, 6.0, 5.6, "Y", (3.0 + 1.8 * np.cos(t), 3.7 + 1.8 * np.sin(t)), 22); lab(a, 6.0, 2.9, "X", (3.0 + 1.35 * np.cos(-t), 3.7 + 1.35 * np.sin(-t)), 22)
for p, q in (((6.25, 5.5), (9.0 - .78 * np.cos(np.pi / 4), 3.7 + .78 * np.sin(np.pi / 4))), ((6.3, 3.0), (8.45, 3.7))): L(a, [p, q], 1.6, zorder=18); a.plot([q[0]], [q[1]], "o", ms=4.5, color=INK, zorder=18)
save(f, "f3-stemroot.png")

f, a = fig(8.0, 5.2, 12, 7.8); BK = "#b98a5c"
for x0, sw in ((3.0, 0), (9.0, 1)):
    for d in (-1, 1):
        for y, lx in ((5.6, 1.7), (6.6, 1.3)): L(a, [(x0, y - .3), (x0 + d * lx, y + .35)], 5, "#8a623c", zorder=3); [a.add_patch(Ellipse((x0 + d * (lx * k), y + .35 * k + .22), .95, .42, angle=d * 20, fc=GREEN, ec=INK, lw=1.4, zorder=6)) for k in (.55, 1.05)]
    a.add_patch(Ellipse((x0, 7.2), .5, 1.0, fc=GREEN, ec=INK, lw=1.4, zorder=6))
    a.add_patch(Rectangle((x0 - .22, 1.5), .44, 4.6, fc="#f3e2c3", ec=INK, lw=2, zorder=4)); a.add_patch(Rectangle((x0 - .42, 1.5), .84, 1.7, fc=BK, ec=INK, lw=2, zorder=5))
    if sw: a.add_patch(Polygon(smooth([(x0 - .42, 6.6), (x0 - .42, 5.0), (x0 - .85, 4.35), (x0 - .7, 3.95), (x0, 3.9), (x0 + .7, 3.95), (x0 + .85, 4.35), (x0 + .42, 5.0), (x0 + .42, 6.6)]), fc=BK, ec=INK, lw=2, zorder=5))
    else: a.add_patch(Rectangle((x0 - .42, 3.95), .84, 2.75, fc=BK, ec=INK, lw=2, zorder=5))
    L(a, [(x0 - 2, 1.5), (x0 + 2, 1.5)], 2.4)
T(a, 3.0, .75, "First day", 18); T(a, 9.0, .75, "After a few weeks", 18); lab(a, 6.0, 3.0, "Ring of bark\nremoved", (3.15, 3.6), 16, "normal"); L(a, [(7.15, 3.2), (8.85, 3.6)], 1.6, zorder=18); a.plot([8.85], [3.6], "o", ms=4.5, color=INK, zorder=18)
save(f, "f3-ringing.png")

f, a = fig(8.6, 5.3, 12.6, 7.8)
tube(a, [(2.0, 4.6), (2.0, 2.6), (2.5, 2.1), (4.0, 2.1), (7.0, 2.1), (10.8, 2.1), (11.15, 2.06), (11.42, 1.85), (11.5, 1.5), (11.5, .7)], 11, WATER, 4); leafplant(a, 2.0, 4.3, .95); a.add_patch(Rectangle((1.68, 4.15), .64, .5, fc="#6b7280", ec=INK, lw=1.6, zorder=7))
a.add_patch(Rectangle((10.6, .1), 1.8, 1.3, fc=WATER, ec="none", zorder=2)); L(a, [(10.6, 1.8), (10.6, .1), (12.35, .1), (12.35, 1.8)], 2.4, zorder=6)
a.add_patch(Ellipse((7.4, 2.1), .55, .3, fc="white", ec=INK, lw=1.6, zorder=7)); tube(a, [(4.3, 2.3), (4.3, 3.4), (4.3, 3.9)], 9, WATER, 3.6); blob(a, [(3.75, 3.8), (4.85, 3.8), (4.8, 5.1), (3.8, 5.1)], WATER, z=5); a.add_patch(Circle((4.3, 3.0), .3, fc="#d1d5db", ec=INK, lw=1.8, zorder=6)); L(a, [(3.8, 3.0), (4.8, 3.0)], 4, zorder=6.5); lab(a, 3.2, 3.3, "Tap", (4.05, 3.05), 15, "normal")
a.add_patch(Rectangle((5.4, 2.45), 4.4, .5, fc=YEL, ec=INK, lw=1.6, zorder=5)); [L(a, [(5.6 + i * .2, 2.45), (5.6 + i * .2, 2.45 + (.32 if i % 5 == 0 else .2))], 1.2, zorder=6) for i in range(21)]
lab(a, 6.6, 1.0, "Air bubble", (7.4, 2.0), 16, "normal"); lab(a, 7.8, 4.0, "Ruler", (7.8, 2.8), 16, "normal"); lab(a, 5.6, 5.9, "Water reservoir", (4.5, 4.9), 16, "normal", ha="left"); lab(a, 11.3, 3.5, "Capillary\ntube", (10.6, 2.15), 16, "normal"); lab(a, 9.2, .6, "Beaker of\nwater", (10.9, .6), 15, "normal"); lab(a, 3.9, 7.2, "Shoot", (2.15, 7.05), 16, "normal")
save(f, "f3-potometer.png")

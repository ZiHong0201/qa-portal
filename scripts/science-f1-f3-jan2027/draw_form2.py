from dlib import *
from draw_form1 import graph

def web(name, w, h, nodes, links, prod=(), x=10):
    """Food web. nodes: name -> (x, y); links: (from, to[, bend]). Arrows point from the food to the eater."""
    f, a = fig(w, h, x); W = {}
    for n, (x, y) in nodes.items():
        bw = max(1.5, 0.24 * max(len(t) for t in n.split("\n")) + 0.55); bh = 0.78 if "\n" not in n else 1.15
        W[n] = (x, y, bw / 2, bh / 2); box(a, x, y, bw, bh, n, LGREEN if n in prod else "white", 17)
    for l in links:
        (x1, y1, w1, h1), (x2, y2, w2, h2) = W[l[0]], W[l[1]]; dx, dy = x2 - x1, y2 - y1
        def edge(w_, h_, sx, sy): k = min(w_ / abs(sx) if sx else 9e9, h_ / abs(sy) if sy else 9e9); return k
        k1, k2 = edge(w1, h1, dx, dy), edge(w2, h2, dx, dy); g = 0.1 / np.hypot(dx, dy)
        arrow(a, (x1 + dx * (k1 + g), y1 + dy * (k1 + g)), (x2 - dx * (k2 + g), y2 - dy * (k2 + g)), 2.2, rad=l[2] if len(l) > 2 else 0)
    save(f, name)

web("f2-web-garden.png", 7.2, 5.0, {"Green plants": (5, .7), "Beetle": (1.7, 2.7), "Caterpillar": (5, 2.7), "Snail": (8.3, 2.7), "Bird": (5, 4.6), "Eagle": (5, 6.4)},
    [("Green plants", "Beetle"), ("Green plants", "Caterpillar"), ("Green plants", "Snail"), ("Beetle", "Bird"), ("Caterpillar", "Bird"), ("Snail", "Bird"), ("Bird", "Eagle")], ["Green plants"])
web("f2-web-pond.png", 8.2, 5.7, {"Algae": (6, .7), "Mosquito larva": (2.3, 2.5), "Tadpole": (6, 2.5), "Daphnia": (9.6, 2.5), "Fish": (4.1, 4.6), "Diving beetle": (9.6, 4.2), "Frog": (9.6, 5.8), "Snake": (9.6, 7.4)},
    [("Algae", "Mosquito larva"), ("Algae", "Tadpole"), ("Algae", "Daphnia"), ("Mosquito larva", "Fish"), ("Tadpole", "Fish"), ("Daphnia", "Diving beetle"), ("Diving beetle", "Frog"), ("Frog", "Snake")], ["Algae"], 12)
web("f2-web-grass.png", 7.4, 5.2, {"Grass": (4.6, .7), "Cow": (1.2, 2.6), "Rabbit": (4.2, 2.6), "Grasshopper": (7.9, 2.3), "Quail": (7.9, 4.1), "Wolf": (3.4, 6.1), "Eagle": (7.0, 6.1)},
    [("Grass", "Cow"), ("Grass", "Rabbit"), ("Grass", "Grasshopper"), ("Grasshopper", "Quail"), ("Rabbit", "Wolf"), ("Rabbit", "Eagle"), ("Quail", "Wolf"), ("Quail", "Eagle")], ["Grass"])
web("f2-web-paddy.png", 7.4, 5.4, {"Paddy": (5, .7), "Grasshopper": (1.7, 2.5), "Rat": (5, 2.9), "Sparrow": (8.4, 2.5), "Frog": (1.7, 4.3), "Snake": (3.3, 6.3), "Owl": (7.6, 6.3)},
    [("Paddy", "Grasshopper"), ("Paddy", "Rat"), ("Paddy", "Sparrow"), ("Grasshopper", "Frog"), ("Frog", "Snake"), ("Rat", "Snake"), ("Rat", "Owl"), ("Sparrow", "Owl")], ["Paddy"])

def pyramid(name, rows, w=6.4, h=4.9, size=18, right=None, side=None):
    f, a = fig(w, h, 9 if not right else 14); n = len(rows); H = 5.8; cx = 4.5; half = 4.1
    for i, (s, c) in enumerate(rows):
        y0 = 0.4 + H * (n - 1 - i) / n; y1 = y0 + H / n; k0 = half * (1 - (y0 - .4) / H * .86); k1 = half * (1 - (y1 - .4) / H * .86)
        a.add_patch(Polygon([(cx - k0, y0), (cx + k0, y0), (cx + k1, y1), (cx - k1, y1)], fc=c, ec=INK, lw=2, zorder=3)); T(a, cx, (y0 + y1) / 2, s, size if i or right is None else 20, fontweight="bold" if right else "normal")
        if right: L(a, [(cx + (k0 + k1) / 2, (y0 + y1) / 2), (8.75, (y0 + y1) / 2)], 1.2, GREY, ls=":"); T(a, 8.9, (y0 + y1) / 2, right[i], 17, ha="left")
    save(f, name)
pyramid("f2-pyramid.png", [("Sharks", LRED), ("Salmon", "#fbe3cc"), ("Small fish", LBLUE), ("Plankton", LGREEN)], size=17)

f, a = fig(8.2, 5.2, 12, 7.6)
box(a, 6, 6.6, 6.2, 1.0, "Carbon dioxide in the air", LBLUE, 18); box(a, 2.0, 1.3, 3.3, 1.0, "Green plants", LGREEN, 18); box(a, 6.6, 1.3, 2.2, 1.0, "Animals", "#fbe3cc", 18); box(a, 10.3, 1.3, 2.6, 1.0, "Fuels", "#e5e7eb", 18)
arrow(a, (3.6, 6.05), (2.1, 1.9)); arrow(a, (6.6, 1.9), (6.6, 6.05)); arrow(a, (10.3, 1.9), (8.6, 6.05)); arrow(a, (3.7, 1.3), (5.45, 1.3)); T(a, 4.58, .5, "Feeding", 15)
for x, y, s in ((2.75, 4.0, "X"), (6.6, 4.0, "Y"), (9.5, 4.0, "Z")): a.add_patch(Circle((x, y), .48, fc="white", ec=INK, lw=2, zorder=12)); T(a, x, y - .02, s, 20, fontweight="bold")
save(f, "f2-carbon.png")

f, a = plt.subplots(figsize=(6.6, 4.8)); v = [800, 650, 350, 200]; b = a.bar(range(4), v, width=.58, color=BLUE, edgecolor=INK, lw=1.4)
for i, y in enumerate(v): a.text(i, y + 18, str(y), ha="center", fontsize=18, fontweight="bold")
a.set_xticks(range(4), ["Year 1\n(before owls)", "Year 2", "Year 3", "Year 4"], fontsize=15); a.set_ylim(0, 920); a.set_yticks(range(0, 901, 200)); a.tick_params(axis="y", labelsize=16)
a.set_ylabel("Number of rats", fontsize=17); a.grid(axis="y", color="#dfe3e9"); a.set_axisbelow(True); [a.spines[s].set_visible(False) for s in ("top", "right")]; save(f, "f2-rats.png")

f, a = plt.subplots(figsize=(6.8, 4.6)); t = np.linspace(0, 12.5, 400); p = 62 + 26 * np.sin(2 * np.pi * (t - 1) / 6); q = 26 + 13 * np.sin(2 * np.pi * (t - 2.2) / 6)
a.plot(t, p, color=BLUE, lw=3.4); a.plot(t, q, color=RED, lw=3.4, ls=(0, (6, 2))); a.text(12.7, p[-1], "P", fontsize=23, fontweight="bold", va="center", color=BLUE); a.text(12.7, q[-1], "Q", fontsize=23, fontweight="bold", va="center", color=RED)
a.set_xlim(0, 13.6); a.set_ylim(0, 100); a.set_xticks([]); a.set_yticks([]); a.set_xlabel("Time (years)", fontsize=17); a.set_ylabel("Number of animals", fontsize=17); [a.spines[s].set_visible(False) for s in ("top", "right")]; save(f, "f2-predator.png")

# digestive system
f, a = fig(6.6, 7.4, 10, 11.2)
body = [(5.0, 11.0), (6.1, 10.5), (6.2, 9.4), (5.75, 8.7), (6.1, 8.2), (7.6, 7.7), (8.0, 6.5), (7.7, 4.0), (7.9, .6), (2.1, .6), (2.3, 4.0), (2.0, 6.5), (2.4, 7.7), (3.9, 8.2), (4.25, 8.7), (3.8, 9.4), (3.9, 10.5)]
a.add_patch(Polygon(smooth(body), fc="#fdf3ea", ec="#c9b29b", lw=2, zorder=1))
tube(a, [(4.55, 9.55), (4.95, 9.3), (5.0, 8.4), (5.1, 7.1), (5.65, 6.6)], 10, "#f3b8a8", 4)
blob(a, [(5.1, 6.75), (5.7, 7.05), (6.6, 6.7), (6.95, 5.8), (6.4, 5.05), (5.4, 4.95), (4.75, 5.1), (4.7, 5.35), (5.4, 5.55), (5.55, 6.1)], "#ee9a8c", z=6)
blob(a, [(2.75, 6.75), (3.8, 7.15), (5.1, 6.95), (4.75, 6.2), (3.7, 5.65), (2.8, 5.55)], "#b9694f", z=7)
blob(a, [(3.95, 5.9), (4.2, 5.75), (4.25, 5.4), (4.0, 5.25), (3.8, 5.5)], "#86b36b", z=7.5)
si = [(4.9, 5.25), (4.3, 5.15), (4.1, 4.75), (4.5, 4.42), (5.9, 4.32), (6.0, 3.95), (4.3, 3.9), (4.15, 3.5), (5.9, 3.45), (5.95, 3.05), (4.3, 3.0), (4.2, 2.6), (5.7, 2.6), (5.6, 2.2), (4.2, 2.2), (3.6, 2.25)]
tube(a, si, 10, "#f7c9a9", 5)
a.plot([3.3], [1.78], "o", ms=21, color=INK, zorder=3.9); a.plot([3.3], [1.78], "o", ms=17, color="#d98f7c", zorder=4.05)
tube(a, [(3.3, 1.75), (3.3, 2.4), (3.25, 3.6), (3.4, 4.75), (4.4, 4.82), (5.8, 4.72), (6.75, 4.75), (6.85, 3.6), (6.75, 2.2), (6.0, 1.65), (5.1, 1.7), (5.0, 1.2), (5.0, .62)], 17, "#d98f7c", 4)
lab(a, .8, 6.3, "P", (3.3, 6.3), 23); lab(a, 9.2, 6.0, "Q", (6.35, 6.0), 23); lab(a, 9.2, 3.3, "R", (5.5, 3.43), 23); lab(a, .8, 3.3, "S", (3.25, 3.3), 23)
lab(a, 1.3, 9.5, "Mouth", (4.5, 9.55), 16, "normal"); save(f, "f2-digestive.png")

f, a = fig(7.0, 5.0, 10, 7.1)
a.add_patch(Rectangle((2.2, .6), 3.4, 4.3, fc=WATER, ec="none")); L(a, [(2.2, 6.3), (2.2, .6), (5.6, .6), (5.6, 6.3)], 2.6); L(a, [(2.2, 4.9), (5.6, 4.9)], 1.8, BLUE)
blob(a, [(3.55, 6.0), (4.25, 6.0), (4.35, 5.5), (4.5, 4.0), (4.4, 1.9), (3.9, 1.45), (3.4, 1.9), (3.3, 4.0), (3.45, 5.5)], "#f6ecc9", z=6)
L(a, [(3.5, 5.95), (4.3, 5.95)], 5, BROWN, zorder=8); L(a, [(3.65, 1.42), (4.15, 1.42)], 5, BROWN, zorder=8); L(a, [(3.9, 5.95), (3.9, 6.9)], 1.8, zorder=4)
for x, y in ((3.6, 2.4), (4.1, 3.0), (3.7, 3.6), (4.1, 4.2), (3.75, 4.8), (4.05, 2.1)): a.add_patch(Circle((x, y), .1, fc=BROWN, ec="none", zorder=9))
lab(a, 6.3, 5.6, "Visking tube", (4.35, 5.4), 16, "normal", ha="left"); lab(a, 6.3, 3.6, "Starch and\nglucose", (4.2, 3.6), 16, "normal", ha="left"); lab(a, 6.3, 1.6, "Distilled water", (5.1, 1.6), 16, "normal", ha="left")
save(f, "f2-visking.png")

f, a = fig(5.8, 6.0, 8.6, 8.9)
outer = [(2.6, .7), (2.5, 2.2), (2.45, 4.4), (2.7, 6.6), (3.4, 8.0), (4.2, 8.4), (5.0, 8.0), (5.7, 6.6), (5.95, 4.4), (5.9, 2.2), (5.8, .7)]; o = smooth(outer, False); c = np.array([4.2, 4.4])
inner = c + (o - c) * np.array([.76, .9]); inner[:, 1] = np.maximum(inner[:, 1], .7)
a.fill(o[:, 0], o[:, 1], color="#f9d9cc", zorder=2); L(a, o, 2.4); a.fill(inner[:, 0], inner[:, 1], color="#fff6ef", zorder=3); L(a, inner, 1.6)
k = np.linspace(0, len(o) - 1, 34).astype(int)
for i in k: L(a, [o[i], inner[i]], 1.2, zorder=4)
L(a, smooth([(3.4, .7), (3.35, 3.0), (3.45, 5.6), (3.9, 7.0), (4.2, 7.15)], False), 5, RED, zorder=6); L(a, smooth([(4.2, 7.15), (4.55, 7.0), (4.95, 5.6), (5.05, 3.0), (5.0, .7)], False), 5, BLUE, zorder=6)
for y in (1.6, 2.5, 4.2, 5.2): L(a, smooth([(3.45, y), (3.8, y + .22), (4.2, y + .05), (4.6, y + .22), (4.95, y)], False), 2.4, "#9a5a8f", zorder=7.6)
blob(a, [(3.95, .7), (3.9, 2.5), (3.95, 5.0), (4.2, 6.2), (4.45, 5.0), (4.5, 2.5), (4.45, .7)], YEL, z=7)
lab(a, 7.7, 5.9, "P", (4.9, 5.75), 23); lab(a, 7.7, 3.3, "Q", (4.25, 3.3), 23); lab(a, .8, 5.0, "R", (2.65, 5.0), 23); save(f, "f2-villus.png")

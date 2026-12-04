"""Draws the four diagrams for the Form 2 Science Chapter 1 subtopic sets
(scripts/import-science-f2-c1-subtopics.mjs) into
public/questions/science-f2-c1/:

  s1-q07.png  line graph: animal species in Forest K, 2000-2020
  s2-q03.png  life cycle of a frog, stages X and Y unnamed
  s2-q09.png  leaf and root of plant X (network veins, tap root)
  s2-q10.png  dichotomous key for P, Q, R and S, drawn as a flowchart

Usage: python scripts/draw-science-f2-c1-diagrams.py
"""
import math
import os

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, Ellipse, FancyArrowPatch, FancyBboxPatch, Polygon

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "questions", "science-f2-c1")
os.makedirs(OUT, exist_ok=True)
INK = "#1f2937"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 12, "text.color": INK})


def save(fig, name):
    fig.savefig(os.path.join(OUT, name), dpi=150, bbox_inches="tight", facecolor="white", pad_inches=0.15)
    plt.close(fig)
    print("wrote", name)


def blank(w, h):
    fig, ax = plt.subplots(figsize=(w, h))
    ax.set_xlim(0, w * 10)
    ax.set_ylim(0, h * 10)
    ax.set_aspect("equal")
    ax.axis("off")
    return fig, ax


# ---- 1.1 Q7: species in Forest K -------------------------------------------
def forest_graph():
    years = list(range(2000, 2021, 2))
    species = [118, 121, 119, 122, 120, 117, 96, 78, 63, 52, 45]
    fig, ax = plt.subplots(figsize=(6.4, 3.8))
    ax.plot(years, species, color="#2563eb", marker="o", linewidth=2)
    ax.set_xlabel("Year")
    ax.set_ylabel("Number of animal species")
    ax.set_xticks(years)
    ax.tick_params(axis="x", labelrotation=45)
    ax.set_ylim(0, 140)
    ax.grid(color="#e5e7eb")
    ax.set_axisbelow(True)
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    save(fig, "s1-q07.png")


# ---- 1.2 Q3: frog life cycle -----------------------------------------------
def eggs(ax, cx, cy):
    for dx, dy in [(-3, 1), (0, 2.5), (3, 1), (-1.5, -1.5), (1.5, -1.5), (-4, -2.5), (4, -2), (0, -0.2)]:
        ax.add_patch(Circle((cx + dx, cy + dy), 1.4, fc="#f3f4f6", ec=INK, lw=1))
        ax.add_patch(Circle((cx + dx, cy + dy), 0.5, fc=INK))


def tadpole(ax, cx, cy, legs=False, tail=1.0):
    pts = [(cx + 2.5 + i * 0.5, cy + math.sin(i * 0.9) * 0.9 * (i / 14)) for i in range(int(15 * tail))]
    top = [(x, y + 0.8 * (1 - k / len(pts))) for k, (x, y) in enumerate(pts)]
    bottom = [(x, y - 0.8 * (1 - k / len(pts))) for k, (x, y) in enumerate(pts)]
    ax.add_patch(Polygon(top + bottom[::-1], fc="#9ca3af", ec=INK, lw=1))
    ax.add_patch(Ellipse((cx, cy), 6, 4.2, fc="#6b7280", ec=INK, lw=1))
    ax.add_patch(Circle((cx - 1.6, cy + 0.7), 0.45, fc="white", ec=INK, lw=0.8))
    if legs:
        for sx in (1, -1):
            ax.plot([cx + 1.5, cx + 3, cx + 2], [cy - 1.5 * sx, cy - 3 * sx, cy - 4 * sx], color=INK, lw=1.6)
            ax.plot([cx - 1, cx - 2, cx - 2.8], [cy - 1.6 * sx, cy - 2.8 * sx, cy - 2.4 * sx], color=INK, lw=1.6)


def frog(ax, cx, cy):
    # back legs, folded
    for sx in (1, -1):
        ax.add_patch(Polygon([(cx + 3 * sx, cy - 1), (cx + 7 * sx, cy - 2.5), (cx + 4 * sx, cy - 4.2),
                              (cx + 8 * sx, cy - 4.8), (cx + 3 * sx, cy - 4.6), (cx + 1.5 * sx, cy - 2.5)],
                             fc="#4d7c0f", ec=INK, lw=1))
    ax.add_patch(Ellipse((cx, cy), 8, 6.5, fc="#65a30d", ec=INK, lw=1))
    ax.add_patch(Ellipse((cx, cy + 3.4), 5.6, 3.4, fc="#65a30d", ec=INK, lw=1))
    for sx in (1, -1):
        ax.add_patch(Circle((cx + 1.8 * sx, cy + 4.8), 1.0, fc="white", ec=INK, lw=1))
        ax.add_patch(Circle((cx + 1.8 * sx, cy + 4.8), 0.45, fc=INK))
        # front legs, below the body
        ax.plot([cx + 1.6 * sx, cx + 2 * sx, cx + 3 * sx], [cy - 3, cy - 4.8, cy - 4.8], color=INK, lw=1.8)


def frog_cycle():
    fig, ax = blank(7, 6)
    centres = {"Eggs": (35, 47), "X": (60, 30), "Young frog": (35, 13), "Y": (10, 30)}
    eggs(ax, *centres["Eggs"])
    tadpole(ax, centres["X"][0] - 3, centres["X"][1])
    tadpole(ax, centres["Young frog"][0] - 3, centres["Young frog"][1], legs=True, tail=0.6)
    frog(ax, *centres["Y"])
    labels = {"Eggs": (35, 55), "X": (60, 22.5), "Young frog": (35, 5), "Y": (10, 20.5)}
    for name, (x, y) in labels.items():
        ax.text(x, y, name, ha="center", va="center", fontsize=14, fontweight="bold")
    arrows = [((44, 46), (57, 37)), ((58, 22), (45, 13)), ((24, 13), (12, 19)), ((10, 40), (25, 48))]
    for a, b in arrows:
        ax.add_patch(FancyArrowPatch(a, b, arrowstyle="-|>", mutation_scale=18, color=INK, lw=1.6,
                                     connectionstyle="arc3,rad=0.25"))
    save(fig, "s2-q03.png")


# ---- 1.2 Q9: leaf and root of plant X --------------------------------------
def plant_x():
    fig, ax = blank(8, 5)
    # leaf: broad blade, midrib, branching side veins with smaller veins between
    lx, ly = 20, 28
    blade = [(lx + 14 * math.sin(t) * (1 - 0.25 * math.cos(t)), ly + 18 * math.cos(t) - 2) for t in
             [i * math.pi / 40 for i in range(81)]]
    blade = [(lx + (x - lx) * (1 if k <= 40 else 1), y) for k, (x, y) in enumerate(blade)]
    left = [(2 * lx - x, y) for x, y in blade]
    outline = Polygon(blade + left[::-1], fc="#bbf7d0", ec=INK, lw=1.2)
    ax.add_patch(outline)

    def vein(xs, ys, lw):
        (ln,) = ax.plot(xs, ys, color=INK, lw=lw)
        ln.set_clip_path(outline)  # veins stop at the leaf's edge
    ax.plot([lx, lx], [ly - 26, ly + 15.5], color=INK, lw=2)  # stalk + midrib
    for k, y in enumerate([-12, -6, 0, 6, 11]):
        width = [9, 11.5, 12, 10, 6][k]
        for sx in (1, -1):
            ex, ey = lx + width * sx, ly + y + 5
            vein([lx, ex], [ly + y, ey], 1.1)
            for f in (0.45, 0.75):
                bx, by = lx + width * f * sx, ly + y + 5 * f
                vein([bx, bx + 2.2 * sx], [by, by + 3], 0.6)
                vein([bx, bx + 1.8 * sx], [by, by - 2.4], 0.6)
    ax.text(lx, 1, "Leaf", ha="center", fontsize=14, fontweight="bold")

    # root: one thick main root with thinner side roots
    rx, top = 60, 46
    ax.plot([rx - 10, rx + 10], [top, top], color="#92400e", lw=1, ls="--")
    ax.add_patch(Polygon([(rx - 1.3, top), (rx + 1.3, top), (rx + 0.2, 7), (rx - 0.2, 7)], fc="#d6a56b", ec=INK, lw=1))
    for k, y in enumerate([41, 36, 31, 26, 21, 16]):
        length = [11, 12, 10, 8, 6, 4][k]
        for sx in (1, -1):
            ax.plot([rx, rx + length * sx * 0.6, rx + length * sx], [y, y - 2.5, y - 5.5], color=INK, lw=0.9)
    ax.plot([rx - 0.5, rx, rx + 0.5], [top + 0.5, top + 4, top + 0.5], color="#15803d", lw=2)
    ax.text(rx + 11, top + 1, "soil", fontsize=10, color="#92400e", va="bottom")
    ax.text(rx, 1, "Root", ha="center", fontsize=14, fontweight="bold")
    save(fig, "s2-q09.png")


# ---- 1.2 Q10: dichotomous key flowchart ------------------------------------
def key_flowchart():
    fig, ax = blank(9, 5.6)

    def box(x, y, text, w=24, h=6, fill="#eff6ff", bold=False):
        ax.add_patch(FancyBboxPatch((x - w / 2, y - h / 2), w, h, boxstyle="round,pad=0.4,rounding_size=1",
                                    fc=fill, ec=INK, lw=1.2))
        ax.text(x, y, text, ha="center", va="center", fontsize=11.5, fontweight="bold" if bold else "normal")

    def line(a, b):
        ax.plot([a[0], a[0], b[0], b[0]], [a[1], (a[1] + b[1]) / 2, (a[1] + b[1]) / 2, b[1]], color=INK, lw=1.3)

    box(45, 51, "Animals P, Q, R and S", w=30, bold=True)
    box(22, 37, "Has a backbone")
    box(68, 37, "Has no backbone")
    box(10, 21, "Body covered\nwith feathers", w=19, h=8)
    box(33, 21, "Body not covered\nwith feathers", w=20, h=8)
    box(57, 21, "Has legs", w=19)
    box(80, 21, "Has no legs", w=19)
    for x, name in [(10, "P"), (33, "Q"), (57, "R"), (80, "S")]:
        box(x, 6, name, w=8, h=6, fill="#fef9c3", bold=True)
        line((x, 21 - 4.4), (x, 6 + 3.4))
    line((45, 51 - 3.4), (22, 37 + 3.4))
    line((45, 51 - 3.4), (68, 37 + 3.4))
    line((22, 37 - 3.4), (10, 21 + 4.4))
    line((22, 37 - 3.4), (33, 21 + 4.4))
    line((68, 37 - 3.4), (57, 21 + 3.4))
    line((68, 37 - 3.4), (80, 21 + 3.4))
    save(fig, "s2-q10.png")


forest_graph()
frog_cycle()
plant_x()
key_flowchart()

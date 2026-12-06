"""Draws the diagrams for the Form 4 Physics Chapter 1 subtopic sets
(scripts/import-physics-f4-c1-subtopics.mjs) into
assets/questions/physics-f4-c1/. The import script uploads them to the
portal's image storage, so they are not served from public/.

  Subtopic 1.1 Physical Quantities
    s1-q09.png  rectangular block with its dimensions and mass
    s1-q10.png  milliammeter dial reading 250 mA
    s1-q11.png  stack of 100 sheets of paper against a ruler
    s1-q16.png  path P -> Q -> R, 30 m east then 40 m north
    s1-q18.png  two forces on a box, 50 N right and 20 N left

  Subtopic 1.2 Scientific Investigation (graphs)
    s2-q03.png  four graph shapes P, Q, R, S
    s2-q04.png  P against 1/Q, a straight line through the origin
    s2-q05.png  velocity-time graph, (0, 4) to (5, 14)  (Q6 uses it too)
    s2-q07.png  velocity-time graph, speeding up then steady
    s2-q08.png  extension against force for a spring
    s2-q09.png  volume against temperature, extended to the temperature axis
    s2-q10.png  length of a spring against mass, data from 100 g to 400 g
    s2-q11.png  T^2 against l for a simple pendulum
    s2-q12.png  current against potential difference
    s2-q13.png  y against x, decreasing linearly
    s2-q15.png  four lines drawn through the same points
    s2-q16.png  distance-time graphs for cyclists X and Y
    s2-q17.png  mass against volume
    s2-q19.png  y against x, (0, 2) to (4, 10)
    s2-q20.png  force against extension of a spring

Usage: python scripts/draw-physics-f4-c1-diagrams.py
"""
import math
import os

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyArrowPatch, Polygon, Rectangle, Wedge

OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "questions", "physics-f4-c1")
os.makedirs(OUT, exist_ok=True)
INK = "#1f2937"
LINE = "#2563eb"
GRID = "#e5e7eb"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 12, "text.color": INK,
                     "axes.labelcolor": INK, "xtick.color": INK, "ytick.color": INK})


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


def arrow(ax, a, b, lw=2.2, color=INK, style="-|>", scale=18):
    ax.add_patch(FancyArrowPatch(a, b, arrowstyle=style, mutation_scale=scale, lw=lw, color=color))


def graph(xlabel, ylabel, xmax, ymax, xstep, ystep, size=(5.2, 3.9), xmin=0, ymin=0, minor=True):
    """Axes that look like graph paper: the origin at the corner, grid at every tick."""
    fig, ax = plt.subplots(figsize=size)
    ax.set_xlim(xmin, xmax)
    ax.set_ylim(ymin, ymax)
    ax.set_xlabel(xlabel)
    ax.set_ylabel(ylabel)
    ax.set_xticks(frange(xmin, xmax, xstep))
    ax.set_yticks(frange(ymin, ymax, ystep))
    if minor:
        ax.set_xticks(frange(xmin, xmax, xstep / 2), minor=True)
        ax.set_yticks(frange(ymin, ymax, ystep / 2), minor=True)
        ax.grid(which="minor", color="#f3f4f6")
    ax.grid(which="major", color=GRID)
    ax.set_axisbelow(True)
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    return fig, ax


def frange(a, b, step):
    n = int(round((b - a) / step))
    return [round(a + i * step, 6) for i in range(n + 1)]


def tidy(v):
    return f"{v:g}"


# ============================ 1.1 Physical Quantities ========================

def block():
    fig, ax = blank(6, 3.6)
    # front face 5 cm x 2 cm, depth 4 cm drawn at 30 degrees
    x0, y0, w, h = 8, 6, 30, 12
    dx, dy = 12, 8
    front = [(x0, y0), (x0 + w, y0), (x0 + w, y0 + h), (x0, y0 + h)]
    top = [(x0, y0 + h), (x0 + w, y0 + h), (x0 + w + dx, y0 + h + dy), (x0 + dx, y0 + h + dy)]
    side = [(x0 + w, y0), (x0 + w + dx, y0 + dy), (x0 + w + dx, y0 + h + dy), (x0 + w, y0 + h)]
    ax.add_patch(Polygon(front, fc="#dbeafe", ec=INK, lw=1.6))
    ax.add_patch(Polygon(top, fc="#eff6ff", ec=INK, lw=1.6))
    ax.add_patch(Polygon(side, fc="#bfdbfe", ec=INK, lw=1.6))
    ax.text(x0 + w / 2, y0 - 2.5, "5 cm", ha="center", va="top")
    ax.text(x0 + w + dx / 2 + 2.2, y0 + dy / 2 - 1, "4 cm", ha="left", va="center")
    ax.text(x0 - 1.5, y0 + h / 2, "2 cm", ha="right", va="center")
    ax.text(x0 + w / 2, y0 + h / 2, "Mass = 120 g", ha="center", va="center", fontsize=12, fontweight="bold")
    save(fig, "s1-q09.png")


def ammeter():
    fig, ax = blank(5, 3.6)
    cx, cy, r = 25, 7, 20
    ax.add_patch(Rectangle((cx - 24, cy - 5), 48, 33, fc="#f9fafb", ec=INK, lw=1.6))
    ax.add_patch(Wedge((cx, cy), r, 30, 150, width=0.01, ec=INK, lw=1.4, fc="none"))
    # 0 to 500 mA across 120 degrees (150 down to 30), minor tick each 10 mA
    for mA in range(0, 501, 10):
        ang = math.radians(150 - mA / 500 * 120)
        major = mA % 100 == 0
        mid = mA % 50 == 0
        inner = r - (3 if major else 2 if mid else 1.2)
        ax.plot([cx + inner * math.cos(ang), cx + r * math.cos(ang)],
                [cy + inner * math.sin(ang), cy + r * math.sin(ang)], color=INK, lw=1.4 if major else 0.8)
        if major:
            ax.text(cx + (r + 2.6) * math.cos(ang), cy + (r + 2.6) * math.sin(ang), str(mA),
                    ha="center", va="center", fontsize=10)
    ang = math.radians(150 - 250 / 500 * 120)
    ax.plot([cx, cx + (r - 1) * math.cos(ang)], [cy, cy + (r - 1) * math.sin(ang)], color="#dc2626", lw=2)
    ax.add_patch(Wedge((cx, cy), 1.4, 0, 360, fc=INK))
    ax.text(cx, cy + 7, "mA", ha="center", va="center", fontsize=14, fontweight="bold")
    save(fig, "s1-q10.png")


def paper_stack():
    fig, ax = blank(6.8, 3.0)
    # ruler: 1 cm = 18 units, 0 cm at x = 4
    u, x0, ry = 18, 4, 6
    ax.add_patch(Rectangle((x0 - 2, ry), 3 * u + 9, 9, fc="#fef3c7", ec=INK, lw=1.4))
    for mm in range(0, 31):
        x = x0 + mm * u / 10
        hgt = 4 if mm % 10 == 0 else 2.6 if mm % 5 == 0 else 1.6
        ax.plot([x, x], [ry + 9, ry + 9 - hgt], color=INK, lw=1.1 if mm % 10 == 0 else 0.7)
        if mm % 10 == 0:
            ax.text(x, ry + 3, str(mm // 10), ha="center", va="center", fontsize=11)
    ax.text(x0 + 3 * u + 6, ry + 3, "cm", ha="right", va="center", fontsize=10)
    # stack from 1.0 cm to 1.8 cm, standing on the ruler edge
    left, right = x0 + 1.0 * u, x0 + 1.8 * u
    for k in range(12):
        x = left + (right - left) * k / 11
        ax.plot([x, x], [ry + 9, ry + 25], color="#9ca3af", lw=0.7)
    ax.add_patch(Rectangle((left, ry + 9), right - left, 16, fc="none", ec=INK, lw=1.4))
    for x in (left, right):
        ax.plot([x, x], [ry + 9, ry + 5], color=INK, lw=0.8, ls="--")
    ax.text((left + right) / 2, ry + 28, "100 sheets of paper", ha="center", va="bottom", fontsize=11)
    save(fig, "s1-q11.png")


def path_pqr():
    fig, ax = blank(5.2, 4.4)
    P, Q, R = (8, 8), (32, 8), (32, 38)
    arrow(ax, P, Q, lw=2.4, color=LINE)
    arrow(ax, Q, R, lw=2.4, color=LINE)
    for (x, y), name, dx, dy in [(P, "P", -2.2, -1), (Q, "Q", 2.2, -1), (R, "R", 2.2, 0.5)]:
        ax.plot(x, y, "o", color=INK, ms=6)
        ax.text(x + dx, y + dy, name, ha="center", va="center", fontsize=14, fontweight="bold")
    ax.text(20, 5, "30 m", ha="center", va="top")
    ax.text(34, 23, "40 m", ha="left", va="center")
    # compass
    cx, cy = 10, 32
    arrow(ax, (cx, cy - 6), (cx, cy + 6), lw=1.4, scale=12)
    arrow(ax, (cx - 6, cy), (cx + 6, cy), lw=1.4, scale=12)
    ax.text(cx, cy + 8, "N", ha="center", va="center", fontsize=12, fontweight="bold")
    ax.text(cx + 8, cy, "E", ha="center", va="center", fontsize=12, fontweight="bold")
    save(fig, "s1-q16.png")


def box_forces():
    fig, ax = blank(6.4, 2.6)
    ax.plot([2, 62], [5, 5], color=INK, lw=1.6)
    for x in range(4, 62, 4):
        ax.plot([x, x - 2.5], [5, 2.5], color=INK, lw=0.8)
    ax.add_patch(Rectangle((24, 5), 16, 14, fc="#e5e7eb", ec=INK, lw=1.6))
    ax.text(32, 12, "Box", ha="center", va="center", fontsize=12)
    arrow(ax, (40, 12), (58, 12), lw=2.6, color=LINE, scale=20)
    ax.text(49, 14.5, "50 N", ha="center", va="bottom", fontsize=12, fontweight="bold")
    arrow(ax, (24, 12), (12, 12), lw=2.6, color="#dc2626", scale=20)
    ax.text(18, 14.5, "20 N", ha="center", va="bottom", fontsize=12, fontweight="bold")
    save(fig, "s1-q18.png")


# ===================== 1.2 Scientific Investigation (graphs) ==================

def shapes():
    fig, axes = plt.subplots(1, 4, figsize=(9.2, 2.6))
    xs = [i / 50 for i in range(1, 51)]
    curves = {
        "P": ([0] + xs, [0.3 + 0.6 * x for x in [0] + xs]),
        "Q": (xs[3:], [0.08 / x for x in xs[3:]]),
        "R": ([0] + xs, [0.85 * x for x in [0] + xs]),
        "S": ([0] + xs, [0.9 * x * x for x in [0] + xs]),
    }
    for ax, (name, (x, y)) in zip(axes, curves.items()):
        ax.plot(x, y, color=LINE, lw=2.2)
        ax.set_xlim(0, 1.05)
        ax.set_ylim(0, 1.05)
        ax.set_xticks([])
        ax.set_yticks([])
        for side in ("top", "right"):
            ax.spines[side].set_visible(False)
        ax.set_xlabel("x", loc="right")
        ax.set_ylabel("y", loc="top", rotation=0)
        ax.text(-0.06, -0.06, "0", ha="right", va="top", transform=ax.transAxes)
        ax.set_title(name, fontweight="bold", fontsize=14, pad=10)
    fig.tight_layout(w_pad=2.5)
    save(fig, "s2-q03.png")


def p_inverse_q():
    fig, ax = plt.subplots(figsize=(4.4, 3.4))
    ax.plot([0, 1], [0, 0.85], color=LINE, lw=2.2)
    ax.set_xlim(0, 1.05)
    ax.set_ylim(0, 1.0)
    ax.set_xticks([])
    ax.set_yticks([])
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    ax.set_xlabel(r"$\frac{1}{Q}$", loc="right", fontsize=16)
    ax.set_ylabel("P", loc="top", rotation=0, fontsize=13)
    ax.text(-0.03, -0.03, "0", ha="right", va="top", transform=ax.transAxes)
    save(fig, "s2-q04.png")


def vt_linear():
    fig, ax = graph("Time, t / s", "Velocity, v / m s$^{-1}$", 6, 16, 1, 2)
    ax.plot([0, 5], [4, 14], color=LINE, lw=2.2)
    ax.plot([0, 5], [4, 14], "o", color=LINE, ms=5)
    save(fig, "s2-q05.png")


def vt_area():
    fig, ax = graph("Time, t / s", "Velocity, v / m s$^{-1}$", 12, 12, 2, 2)
    ax.plot([0, 4, 10], [0, 10, 10], color=LINE, lw=2.2)
    ax.plot([10, 10], [0, 10], color=INK, lw=1, ls="--")
    save(fig, "s2-q07.png")


def spring_extension():
    fig, ax = graph("Force, F / N", "Extension, x / cm", 10, 20, 1, 2)
    pts = [(1, 2), (2, 4), (3, 6), (4, 8), (6, 12), (7, 14), (8, 16)]
    ax.plot([0, 8], [0, 16], color=LINE, lw=2.2)
    ax.plot(*zip(*pts), "x", color=INK, ms=7, mew=1.6)
    save(fig, "s2-q08.png")


def volume_temperature():
    fig, ax = plt.subplots(figsize=(6.4, 3.6))
    ax.plot([0, 100], [27.3, 37.3], color=LINE, lw=2.2)
    ax.plot([-273, 0], [0, 27.3], color=LINE, lw=1.6, ls="--")
    ax.plot([0, 20, 40, 60, 80, 100], [27.3 + v / 10 for v in (0, 20, 40, 60, 80, 100)], "x", color=INK, ms=7, mew=1.6)
    ax.set_xlim(-300, 120)
    ax.set_ylim(0, 42)
    ax.spines["left"].set_position(("data", 0))
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    ax.set_xticks([0, 50, 100])
    ax.set_yticks([10, 20, 30, 40])
    ax.text(118, 1.5, "θ / °C", ha="right", va="bottom")
    ax.text(4, 41, "V / cm³", ha="left", va="top")
    ax.annotate("?", xy=(-273, 0), xytext=(-273, 8), ha="center", fontsize=16, fontweight="bold",
                arrowprops=dict(arrowstyle="-|>", color=INK, lw=1.4))
    save(fig, "s2-q09.png")


def spring_length():
    fig, ax = graph("Mass, m / g", "Length, L / cm", 500, 24, 100, 4)
    pts = [(100, 14), (200, 16), (300, 18), (400, 20)]
    ax.plot([100, 400], [14, 20], color=LINE, lw=2.2)
    ax.plot(*zip(*pts), "x", color=INK, ms=7, mew=1.6)
    save(fig, "s2-q10.png")


def pendulum():
    fig, ax = graph("Length, l / m", "T² / s²", 1.2, 5, 0.2, 1)
    ax.plot([0, 1.0], [0, 4.0], color=LINE, lw=2.2)
    pts = [(0.2, 0.8), (0.4, 1.6), (0.6, 2.4), (0.8, 3.2), (1.0, 4.0)]
    ax.plot(*zip(*pts), "x", color=INK, ms=7, mew=1.6)
    save(fig, "s2-q11.png")


def ohm():
    fig, ax = graph("Potential difference, V / V", "Current, I / A", 7, 3.5, 1, 0.5)
    ax.plot([0, 6], [0, 3], color=LINE, lw=2.2)
    pts = [(1, 0.5), (2, 1.0), (3, 1.5), (4, 2.0), (5, 2.5), (6, 3.0)]
    ax.plot(*zip(*pts), "x", color=INK, ms=7, mew=1.6)
    save(fig, "s2-q12.png")


def decreasing():
    fig, ax = plt.subplots(figsize=(4.4, 3.4))
    ax.plot([0, 0.8], [0.8, 0], color=LINE, lw=2.2)
    ax.set_xlim(0, 1.0)
    ax.set_ylim(0, 1.0)
    ax.set_xticks([])
    ax.set_yticks([])
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    ax.set_xlabel("x", loc="right", fontsize=13)
    ax.set_ylabel("y", loc="top", rotation=0, fontsize=13)
    ax.text(-0.03, -0.03, "0", ha="right", va="top", transform=ax.transAxes)
    save(fig, "s2-q13.png")


def best_fit():
    xs = [1, 2, 3, 4, 5, 6]
    ys = [2.3, 3.6, 6.4, 7.7, 10.3, 11.6]   # about y = 2x, scattered
    fig, axes = plt.subplots(1, 4, figsize=(9.6, 2.7))
    lines = {
        "P": (xs, ys),                                  # dot to dot
        "Q": ([0, 6.5], [0.5 + 2.6 * 0, 0.5 + 2.6 * 6.5]),  # too steep, misses most points
        "R": ([0, 6.5], [0, 13]),                       # balanced best fit, y = 2x
        "S": ([0, 6.5], [1.0, 1.0 + 1.3 * 6.5]),        # through the first two points only
    }
    for ax, (name, (lx, ly)) in zip(axes, lines.items()):
        ax.plot(lx, ly, color=LINE, lw=1.8)
        ax.plot(xs, ys, "x", color=INK, ms=6, mew=1.5)
        ax.set_xlim(0, 7)
        ax.set_ylim(0, 14)
        ax.set_xticks([])
        ax.set_yticks([])
        for side in ("top", "right"):
            ax.spines[side].set_visible(False)
        ax.set_xlabel("x", loc="right")
        ax.set_ylabel("y", loc="top", rotation=0)
        ax.set_title(name, fontweight="bold", fontsize=14, pad=10)
    fig.tight_layout(w_pad=2.5)
    save(fig, "s2-q15.png")


def cyclists():
    fig, ax = graph("Time, t / s", "Distance, s / m", 50, 300, 10, 50)
    ax.plot([0, 40], [0, 240], color=LINE, lw=2.2)
    ax.plot([0, 50], [0, 150], color="#dc2626", lw=2.2)
    ax.text(41, 240, "X", ha="left", va="center", fontsize=13, fontweight="bold")
    ax.text(49, 160, "Y", ha="right", va="bottom", fontsize=13, fontweight="bold")
    save(fig, "s2-q16.png")


def density():
    fig, ax = graph("Volume, V / cm³", "Mass, m / g", 25, 60, 5, 10)
    ax.plot([0, 20], [0, 54], color=LINE, lw=2.2)
    ax.plot([20, 20], [0, 54], color=INK, lw=1, ls="--")
    ax.plot([0, 20], [54, 54], color=INK, lw=1, ls="--")
    ax.plot(20, 54, "o", color=LINE, ms=5)
    ax.text(0.4, 55.5, "54", ha="left", va="bottom", fontsize=10)
    save(fig, "s2-q17.png")


def linear_eq():
    fig, ax = graph("x", "y", 5, 12, 1, 2)
    ax.plot([0, 4], [2, 10], color=LINE, lw=2.2)
    ax.plot([0, 4], [2, 10], "o", color=LINE, ms=5)
    save(fig, "s2-q19.png")


def force_extension():
    fig, ax = graph("Extension, x / cm", "Force, F / N", 6, 12, 1, 2)
    ax.plot([0, 5], [0, 10], color=LINE, lw=2.2)
    ax.plot([5, 5], [0, 10], color=INK, lw=1, ls="--")
    ax.fill_between([0, 5], [0, 0], [0, 10], color="#bfdbfe", alpha=0.6)
    save(fig, "s2-q20.png")


for draw in (block, ammeter, paper_stack, path_pqr, box_forces,
             shapes, p_inverse_q, vt_linear, vt_area, spring_extension, volume_temperature,
             spring_length, pendulum, ohm, decreasing, best_fit, cyclists, density, linear_eq,
             force_extension):
    draw()

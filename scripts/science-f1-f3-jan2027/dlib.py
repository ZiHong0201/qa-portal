"""Drawing helpers for the Form 1 to Form 3 Science diagrams (big labels, readable on a phone)."""
import os
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle, Circle, Ellipse, Polygon, FancyBboxPatch, FancyArrowPatch, PathPatch, Arc, Wedge
from matplotlib.path import Path

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "questions", "science-f1-f3-jan2027")
INK, GREY = "#1f2937", "#6b7280"
WATER, GLASS = "#cfe8fb", "#eef4f8"
GREEN, LGREEN, RED, LRED, BLUE, LBLUE = "#5fa86a", "#d7efd9", "#d9534f", "#f8d3d0", "#4a7fc1", "#d3e2f5"
YEL, SAND, BROWN, ORANGE = "#f7e7a6", "#e9d3ad", "#a9784b", "#f0a75a"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 17, "text.color": INK, "axes.edgecolor": INK,
                     "axes.labelcolor": INK, "xtick.color": INK, "ytick.color": INK, "lines.solid_capstyle": "round"})

def fig(w, h, x=10, y=None, axis=False):
    f, a = plt.subplots(figsize=(w, h))
    if not axis:
        a.set_xlim(0, x); a.set_ylim(0, y if y else x * h / w); a.set_aspect("equal"); a.axis("off")
    return f, a

def save(f, name):
    os.makedirs(OUT, exist_ok=True)
    f.savefig(os.path.join(OUT, name), dpi=130, bbox_inches="tight", facecolor="white", pad_inches=0.18,
              pil_kwargs={"optimize": True})
    plt.close(f)

def T(a, x, y, s, size=17, **k):
    k.setdefault("ha", "center"); k.setdefault("va", "center")
    return a.text(x, y, s, fontsize=size, zorder=20, **k)

def L(a, pts, lw=2, c=INK, **k):
    p = np.array(pts, float); k.setdefault("zorder", 5)
    a.plot(p[:, 0], p[:, 1], color=c, lw=lw, **k)

def lab(a, x, y, s, to, size=19, w="bold", c=INK, **k):
    """Label at (x, y) with a plain line to the point `to`."""
    L(a, [(x, y), to], 1.6, zorder=18)
    a.plot([to[0]], [to[1]], "o", ms=4.5, color=INK, zorder=18)
    a.text(x, y, s, fontsize=size, fontweight=w, color=c, ha=k.get("ha", "center"), va=k.get("va", "center"), zorder=21,
           bbox=dict(boxstyle="round,pad=0.22", fc="white", ec="none"))

def arrow(a, p, q, lw=2.4, c=INK, rad=0.0, ms=22, z=8):
    a.add_patch(FancyArrowPatch(p, q, arrowstyle="-|>", mutation_scale=ms, lw=lw, color=c,
                                connectionstyle=f"arc3,rad={rad}", zorder=z, shrinkA=0, shrinkB=0))

def box(a, x, y, w, h, s, fc="white", size=17, ec=INK, z=10, weight="normal"):
    a.add_patch(FancyBboxPatch((x - w / 2, y - h / 2), w, h, boxstyle="round,pad=0,rounding_size=0.18", fc=fc, ec=ec, lw=1.8, zorder=z))
    a.text(x, y, s, fontsize=size, ha="center", va="center", zorder=z + 1, fontweight=weight)

def smooth(pts, closed=True, n=24):
    """Catmull-Rom curve through the points."""
    p = np.array(pts, float); m = len(p); out = []
    for i in range(m if closed else m - 1):
        if closed: a, b, c, d = p[(i - 1) % m], p[i], p[(i + 1) % m], p[(i + 2) % m]
        else: a, b, c, d = p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, m - 1)]
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        out.append(0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (-a + 3 * b - 3 * c + d) * t ** 3))
    out = np.vstack(out)
    return out if closed else np.vstack([out, p[-1]])

def blob(a, pts, fc, ec=INK, lw=2, z=4, **k):
    a.add_patch(Polygon(smooth(pts), closed=True, fc=fc, ec=ec, lw=lw, zorder=z, **k))

def tube(a, pts, width, fc, z=4, lw=2, closed=False):
    """A pipe: outline colour first, then the inside. width in points."""
    p = smooth(pts, closed=closed)
    a.plot(p[:, 0], p[:, 1], color=INK, lw=width + 2 * lw, zorder=z, solid_capstyle="butt")
    a.plot(p[:, 0], p[:, 1], color=fc, lw=width, zorder=z + 0.1, solid_capstyle="butt")

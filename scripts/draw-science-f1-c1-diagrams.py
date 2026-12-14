"""Pictures for the Form 1 Science Chapter 1 objective set
(scripts/import-science-f1-c1.mjs), written to public/questions/science-f1-c1/.

The pictures come from the paper's own build folder
(Tuition/SCIENCE F1/_build_F1C1_MCQ/fig), which took them from the chapter notes.

  q19.png q20.png q21.png q23.png q30.png   one picture each, copied as they are
  q22.png q24.png q27.png                   four pictures side by side, labelled A-D,
                                            because portal choices are text only

Usage: python scripts/draw-science-f1-c1-diagrams.py [figDir]
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

FIG = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser(
    r"~\Documents\Tuition\SCIENCE F1\_build_F1C1_MCQ\fig")
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "questions", "science-f1-c1")
os.makedirs(OUT, exist_ok=True)

SINGLE = {19: "fire_blanket", 20: "laminar_flow", 21: "eyewash_shower", 23: "burette", 30: "retort_stand"}
ROWS = {
    22: ["first_aid_kit", "fire_extinguisher", "eyewash_shower", "laminar_flow"],
    24: ["beaker", "conical_flask", "filter_funnel", "gas_jar"],
    27: ["retort_stand", "crucible", "evaporating_dish", "wire_gauze"],
}


def white(im):
    im = im.convert("RGBA")
    bg = Image.new("RGB", im.size, "white")
    bg.paste(im, mask=im.split()[3])
    return bg


def font(size):
    for name in ("arialbd.ttf", "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


for n, name in SINGLE.items():
    white(Image.open(os.path.join(FIG, name + ".png"))).save(os.path.join(OUT, f"q{n}.png"))
    print(f"wrote q{n}.png")

H, CELL, PAD, LABEL = 220, 260, 20, 50
f = font(32)
for n, names in ROWS.items():
    sheet = Image.new("RGB", (CELL * 4 + PAD * 5, H + LABEL + PAD * 2), "white")
    d = ImageDraw.Draw(sheet)
    for i, name in enumerate(names):
        im = white(Image.open(os.path.join(FIG, name + ".png")))
        scale = min(H / im.height, CELL / im.width)
        im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)
        x0 = PAD + i * (CELL + PAD)
        sheet.paste(im, (x0 + (CELL - im.width) // 2, PAD + (H - im.height) // 2))
        d.text((x0 + CELL // 2, PAD + H + LABEL // 2 + 4), "ABCD"[i], fill="#1f2937", font=f, anchor="mm")
    sheet.save(os.path.join(OUT, f"q{n}.png"))
    print(f"wrote q{n}.png")

# YH Ideal Academy's logo images, cut from the logo files the centre sent
# (assets/brands/*-original.*): the square "YH" marks for the login page, the
# phone menu and the maintenance page (plain, and the Christmas one that
# lib/brand.ts swaps in for 24-26 Dec), the whole logo for the login page
# (plain and Christmas), and the tab and home-screen icons.
#
# Re-run from the repo root:  python3 scripts/make-yhideal-logos.py
# (needs Pillow and numpy). The crop boxes below are in the originals' pixels.
import sys, os
from PIL import Image
import numpy as np
plain_src = "assets/brands/yhideal-logo-original.png"
xmas_src = "assets/brands/yhideal-logo-christmas-original.jpg"
out = "public/brands"
os.makedirs(out, exist_ok=True)

def whiten(im):
    # Stretch near-white (the scan's off-white and JPEG noise) to pure white,
    # so the logo sits on the portal's white with no grey box round it.
    a = np.asarray(im.convert("RGB")).astype(float)
    lo = 228.0
    lum = a.mean(axis=2, keepdims=True)
    t = np.clip((lum - lo) / (255 - lo), 0, 1)
    a = a + (255 - a) * (t ** 1.5) * (lum > lo)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def bbox(im, max_row, thr=232, max_col=None):
    a = np.asarray(im).astype(int)[:max_row, :max_col]
    mask = (a.min(axis=2) < thr)
    ys, xs = np.where(mask)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1

def square(im, box, fill, size):
    x0, y0, x1, y1 = box
    crop = im.crop(box)
    w, h = crop.size
    side = int(round(max(w / fill, h / fill)))
    canvas = Image.new("RGB", (side, side), "white")
    canvas.paste(crop, ((side - w) // 2, (side - h) // 2))
    return canvas.resize((size, size), Image.LANCZOS)

plain = whiten(Image.open(plain_src))
xmas = whiten(Image.open(xmas_src))

# The whole logo, trimmed to a small margin, for the login page.
def full(im, box, width, pad=0.03):
    x0, y0, x1, y1 = box
    p = int((x1 - x0) * pad)
    crop = im.crop((max(0, x0 - p), max(0, y0 - p), min(im.size[0], x1 + p), min(im.size[1], y1 + p)))
    return crop.resize((width, round(width * crop.size[1] / crop.size[0])), Image.LANCZOS)

full(plain, bbox(plain, plain.size[1]), 880).save(f"{out}/yhideal-logo-full.webp", quality=90, method=6)
full(xmas, bbox(xmas, xmas.size[1]), 1100).save(f"{out}/yhideal-logo-full-christmas.webp", quality=90, method=6)

# The "YH" mark alone: the square spots (login circle, menu, emails) are too
# small for "IDEAL ACADEMY" to read.
pbox = bbox(plain, 360)
xbox = bbox(xmas, 705, max_col=1950)  # stop short of the sparkles
print("plain YH box", pbox, "xmas box", xbox)
for name, im, box, fill in [("yhideal-logo", plain, pbox, 0.70), ("yhideal-logo-christmas", xmas, xbox, 0.74)]:
    for size, suffix in [(128, "small"), (512, "large")]:
        square(im, box, fill, size).save(f"{out}/{name}-{suffix}.png", optimize=True)

# Tab and home-screen icons, from the plain mark. Maskable keeps the letters
# inside the middle 80% Android may crop to.
for file, size, fill in [("yhideal-icon-192.png", 192, 0.74), ("yhideal-icon-512.png", 512, 0.74),
                         ("yhideal-icon-maskable-192.png", 192, 0.58), ("yhideal-icon-maskable-512.png", 512, 0.58),
                         ("yhideal-apple-touch-icon.png", 180, 0.70)]:
    square(plain, pbox, fill, size).save(f"{out}/{file}", optimize=True)
for f in sorted(x for x in os.listdir(out) if x.startswith("yhideal") and x.endswith(".png")):
    print(f, Image.open(f"{out}/{f}").size, os.path.getsize(f"{out}/{f}"))

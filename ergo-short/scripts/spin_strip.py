import os, sys
from PIL import Image, ImageDraw

BASE = r"E:\animacao-neon\ergo-short"
SRC = os.path.join(BASE, "public", "lia-seq", "spin")
OUT = os.path.join(BASE, "spin_labeled.png")

idx = [1, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 94]
TW, TH = 200, 272
cols = 7
rows = (len(idx) + cols - 1) // cols
sheet = Image.new("RGB", (cols * TW, rows * (TH + 26)), (16, 16, 20))
d = ImageDraw.Draw(sheet)

for n, i in enumerate(idx):
    p = os.path.join(SRC, f"f_{i:02d}.png")
    im = Image.open(p).convert("RGBA")
    im.thumbnail((TW, TH))
    bg = Image.new("RGBA", im.size, (16, 16, 20, 255))
    bg.alpha_composite(im)
    c, r = n % cols, n // cols
    x, y = c * TW, r * (TH + 26)
    sheet.paste(bg.convert("RGB"), (x + (TW - im.size[0]) // 2, y + 26))
    d.text((x + 8, y + 6), f"f_{i:02d}", fill=(255, 230, 60))

sheet.save(OUT)
print("saved", OUT, sheet.size)

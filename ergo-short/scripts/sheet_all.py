import os
from PIL import Image, ImageDraw

BASE = r"E:\animacao-neon\ergo-short"
FR = os.path.join(BASE, "frames_lia_15s")
OUT = os.path.join(BASE, "sheet_all.png")

files = sorted(f for f in os.listdir(FR) if f.startswith("frame_") and f.endswith(".png"))
print("frames:", len(files))

cols = 30
tw, th = 64, 114  # ~1:9.16 aspect scaled from 270x480
rows = (len(files) + cols - 1) // cols
sheet = Image.new("RGB", (cols * tw, rows * th), (8, 8, 8))
d = ImageDraw.Draw(sheet)
for i, fn in enumerate(files):
    im = Image.open(os.path.join(FR, fn)).convert("RGB").resize((tw, th), Image.LANCZOS)
    x, y = (i % cols) * tw, (i // cols) * th
    sheet.paste(im, (x, y))
    if i % cols == 0:
        d.text((x + 2, y + 2), fn[6:10], fill=(255, 230, 0))
sheet.save(OUT)
print("ok", OUT, sheet.size)

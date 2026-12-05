import os
from PIL import Image, ImageDraw

BASE = r"E:\animacao-neon\ergo-short"
FR = os.path.join(BASE, "frames_lia_15s")
OUT = os.path.join(BASE, "zoom_stationD.png")

frames = [305, 320, 335, 350, 365, 380, 392]
tw, th = 270, 480
cols = len(frames)
sheet = Image.new("RGB", (tw * cols, th), (10, 10, 10))
d = ImageDraw.Draw(sheet)
for i, f in enumerate(frames):
    p = os.path.join(FR, f"frame_{f:04d}.png")
    if not os.path.exists(p):
        continue
    im = Image.open(p).convert("RGB")
    sheet.paste(im, (i * tw, 0))
    d.text((i * tw + 6, 6), f"f{f} t={f/30:.2f}", fill=(255, 230, 0))
sheet.save(OUT)
print("ok", OUT, sheet.size)

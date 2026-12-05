import os
from PIL import Image, ImageDraw

BASE = r"E:\animacao-neon\ergo-short"
FR = os.path.join(BASE, "frames_lia_15s")
OUT = os.path.join(BASE, "zoom_lia_feet_D.png")

# f345: LIA approx x 10..70, y 300..400 (270x480 frame). Zoom hard on her lower half.
f = 345
im = Image.open(os.path.join(FR, f"frame_{f:04d}.png")).convert("RGB")
c = im.crop((0, 250, 110, 430)).resize((110 * 6, 180 * 6), Image.NEAREST)
d = ImageDraw.Draw(c)
d.text((8, 8), f"f{f} lower body", fill=(255, 230, 0))
c.save(OUT)
print("ok", OUT, c.size)

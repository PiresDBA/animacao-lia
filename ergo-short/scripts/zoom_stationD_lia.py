import os
from PIL import Image, ImageDraw

BASE = r"E:\animacao-neon\ergo-short"
FR = os.path.join(BASE, "frames_lia_15s")

# Full-res single frames from Station D, stacked side by side at 2x zoom on LIA region
frames = [315, 345, 375, 392]
crops = []
for f in frames:
    im = Image.open(os.path.join(FR, f"frame_{f:04d}.png")).convert("RGB")
    # LIA sits left side; crop left 55% full height
    c = im.crop((0, 0, 150, 480)).resize((300, 960), Image.NEAREST)
    crops.append((f, c))

W = sum(c.width for _, c in crops)
sheet = Image.new("RGB", (W, 960), (10, 10, 10))
x = 0
d = ImageDraw.Draw(sheet)
for f, c in crops:
    sheet.paste(c, (x, 0))
    d.text((x + 6, 6), f"f{f} t={f/30:.2f}", fill=(255, 230, 0))
    x += c.width
out = os.path.join(BASE, "zoom_stationD_lia.png")
sheet.save(out)
print("ok", out, sheet.size)

import os
from PIL import Image, ImageDraw

BASE = r"E:\animacao-neon\ergo-short"
FR = os.path.join(BASE, "frames_lia_15s")

# LIA full body + ground contact, zoomed, across the orbit
frames = [55, 70, 85, 100, 115, 130]
CROP = (5, 140, 135, 400)   # x0,y0,x1,y1  (LIA + feet + shadow ground)
Z = 2.6
cw, ch = int((CROP[2]-CROP[0])*Z), int((CROP[3]-CROP[1])*Z)
sheet = Image.new("RGB", (len(frames)*cw, ch + 34), (15, 15, 18))
d = ImageDraw.Draw(sheet)
for c, f in enumerate(frames):
    im = Image.open(os.path.join(FR, f"frame_{f:04d}.png")).convert("RGB")
    im = im.crop(CROP).resize((cw, ch), Image.LANCZOS)
    sheet.paste(im, (c*cw, 34))
    d.text((c*cw + 8, 10), f"f{f}  t={f/30:.2f}s", fill=(255, 230, 60))
sheet.save(os.path.join(BASE, "zoom_spin.png"))
print("ok", sheet.size)

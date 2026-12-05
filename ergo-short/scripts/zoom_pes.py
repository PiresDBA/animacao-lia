import os
from PIL import Image, ImageDraw

BASE = r"E:\animacao-neon\ergo-short"
FR = os.path.join(BASE, "frames_lia_15s")

# Feet + ground contact + shadow zone, big zoom
frames = [65, 75, 95, 115, 125]
CROP = (0, 300, 140, 440)
Z = 4.0
cw, ch = int((CROP[2]-CROP[0])*Z), int((CROP[3]-CROP[1])*Z)
sheet = Image.new("RGB", (len(frames)*cw, ch + 34), (15, 15, 18))
d = ImageDraw.Draw(sheet)
for c, f in enumerate(frames):
    im = Image.open(os.path.join(FR, f"frame_{f:04d}.png")).convert("RGB")
    im = im.crop(CROP).resize((cw, ch), Image.LANCZOS)
    sheet.paste(im, (c*cw, 34))
    d.text((c*cw + 8, 10), f"f{f} t={f/30:.2f}s", fill=(255, 230, 60))
sheet.save(os.path.join(BASE, "zoom_pes_giro.png"))
print("ok", sheet.size)

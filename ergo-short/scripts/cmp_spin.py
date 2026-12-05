import math, os
from PIL import Image, ImageDraw

BASE = r"E:\animacao-neon\ergo-short"
FR = os.path.join(BASE, "frames_lia_15s")
SP = os.path.join(BASE, "public", "lia-seq", "spin")

# reproduce old mapping
px, pz, lx, lz, R = -0.02, 0.32, -0.58, 0.52, 5.65
FPS = 30.0

def ease(x):
    x = max(0.0, min(1.0, x))
    return 4*x*x*x if x < 0.5 else 1 - (-2*x+2)**3/2

def old_idx(f):
    t = f / FPS
    d = ease((t - 1.90) / 2.55)
    a = -0.08 + (2.05 + 0.08) * d
    sx, sz = px + math.sin(a)*R, pz + math.cos(a)*R
    ca = math.atan2(sx - lx, sz - lz)
    n = (((-ca + 0.35) / (2*math.pi)) % 1 + 1) % 1
    return int(n * 94) % 94

frames = [60, 75, 90, 105, 120, 135]
TW, TH = 210, 460
sheet = Image.new("RGB", (len(frames)*TW, 2*TH + 60), (18, 18, 22))
d = ImageDraw.Draw(sheet)

for c, f in enumerate(frames):
    # top: rendered frame cropped to LIA
    im = Image.open(os.path.join(FR, f"frame_{f:04d}.png")).convert("RGB")
    im = im.crop((0, 95, 120, 355)).resize((TW, TH))
    sheet.paste(im, (c*TW, 30))
    d.text((c*TW + 8, 8), f"vid {f} (idx {old_idx(f)})", fill=(255, 230, 60))
    # bottom: clip frame the code picks
    i = old_idx(f) + 1
    cp = Image.open(os.path.join(SP, f"f_{i:02d}.png")).convert("RGBA")
    cp.thumbnail((TW, TH))
    bg = Image.new("RGBA", (TW, TH), (18, 18, 22, 255))
    bg.alpha_composite(cp, ((TW-cp.width)//2, (TH-cp.height)//2))
    sheet.paste(bg.convert("RGB"), (c*TW, TH + 60))
    d.text((c*TW + 8, TH + 38), f"clip f_{i:02d}", fill=(120, 240, 255))

sheet.save(os.path.join(BASE, "cmp_spin.png"))
print("ok", sheet.size)

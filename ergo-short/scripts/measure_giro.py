import os, math
import numpy as np
from PIL import Image

BASE = r"E:\animacao-neon\ergo-short"
FR = os.path.join(BASE, "frames_lia_15s")

def ease(x):
    x = max(0.0, min(1.0, x))
    return 4*x*x*x if x < 0.5 else 1 - (-2*x+2)**3/2

px, pz, lx, lz, R = -0.02, 0.32, -0.58, 0.52, 5.65

print(" f    t     camAz  |  LIA cx   wid  top  bot | bg-shift")
prev_bg = None
for f in range(60, 141, 10):
    t = f / 30.0
    d = ease((t - 1.90) / 2.55)
    a = -0.08 + 2.13 * d
    sx, sz = px + math.sin(a)*R, pz + math.cos(a)*R
    camAz = math.atan2(sx - lx, sz - lz)

    im = np.asarray(Image.open(os.path.join(FR, f"frame_{f:04d}.png")).convert("RGB")).astype(int)
    H, W, _ = im.shape
    Rc, Gc, Bc = im[..., 0], im[..., 1], im[..., 2]
    # brown/tan fur: R>G>B, reasonably warm & bright, left half only (avoid router)
    fur = (Rc > 85) & (Rc - Bc > 40) & (Rc > Gc) & (Gc > Bc)
    fur[:, W//2:] = False
    ys, xs = np.nonzero(fur)
    if len(xs) > 50:
        cx, wid = xs.mean(), xs.max() - xs.min()
        top, bot = ys.min(), ys.max()
    else:
        cx = wid = top = bot = float('nan')

    # background shift: column-wise mean of upper band (sky/monolith), correlate
    bg = im[20:90, :, :].mean(axis=(0, 2))
    if prev_bg is None:
        shift = 0
    else:
        best, bv = 0, 1e18
        for s in range(-40, 41):
            a1 = prev_bg[40:W-40]
            a2 = bg[40+s:W-40+s]
            v = np.abs(a1 - a2).mean()
            if v < bv:
                bv, best = v, s
        shift = best
    prev_bg = bg
    print(f"{f:4d} {t:5.2f} {camAz:7.3f} | {cx:7.1f} {wid:5.0f} {top:4.0f} {bot:4.0f} | {shift:+d}")

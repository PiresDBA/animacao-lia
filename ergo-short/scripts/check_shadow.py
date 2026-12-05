import os
import numpy as np
from PIL import Image

BASE = r"E:\animacao-neon\ergo-short"
FR = os.path.join(BASE, "frames_lia_15s")

# Shadow diagnostic: ground brightness around LIA's feet vs reference ground
# Sun at (14,24,16) -> shadow falls toward -X,-Z (screen-left & back)
for f in [65, 75, 95, 115]:
    im = np.asarray(Image.open(os.path.join(FR, f"frame_{f:04d}.png")).convert("RGB")).astype(float)
    H, W, _ = im.shape
    lum = im.mean(axis=2)
    # ground band around feet (y 340..400), left of her (shadow side) vs right (lit) vs far reference
    band = lum[345:400, :]
    # her feet approx x 15..95 (varies); sample columns
    left = band[:, 0:20].mean()      # screen-left of LIA (shadow should fall here)
    under = band[:, 20:95].mean()
    right = band[:, 100:140].mean()  # lit side
    ref = band[:, 150:260].mean()    # far ground reference
    print(f"f{f}: left={left:6.1f} under={under:6.1f} right={right:6.1f} ref={ref:6.1f}  "
          f"shadowIndex_left/ref={left/ref:.3f} under/ref={under/ref:.3f}")

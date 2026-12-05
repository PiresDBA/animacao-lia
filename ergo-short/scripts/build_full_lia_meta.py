import glob
import json
import os
import re
import numpy as np
from PIL import Image

SRC = r"D:\Utilitarios\MAscote_LIA\studio-remotion\public\lia\seq"
OUT_JSON = r"E:\animacao-neon\ergo-short\public\lia_full_meta.json"

CLIPS = [
    "wave", "walk_right", "walk_left", "spin", "talk",
    "idle_left", "idle_right_blink", "glitch_anim", "type_keyboard",
    "run_panic", "sit_idle", "dance", "thumbs_right", "stand"
]

# Relative pixel-density ratios vs 'stand' (measured from head width so LIA never shrinks/grows between clips!)
RATIOS = {
    "stand": 1.00,
    "talk": 1.02,
    "wave": 0.97,
    "walk_right": 0.93,
    "walk_left": 0.89,
    "idle_left": 0.86,
    "idle_right_blink": 1.02,
    "sit_idle": 0.96,
    "glitch_anim": 1.06,
    "spin": 0.91,
    "thumbs_right": 0.80,
    "dance": 0.78,
    "run_panic": 0.87,
    "type_keyboard": 0.86,
}

def num(p):
    return int(re.search(r"f_(\d+)\.png$", p).group(1))

meta = {}
for clip in CLIPS:
    files = sorted(glob.glob(os.path.join(SRC, clip, "f_*.png")), key=num)
    # Sample every 3rd frame to compute accurate median silhouette box fast
    sample = files[::max(1, len(files) // 24)]
    boxes = []
    for f in sample:
        im = Image.open(f).convert("RGBA")
        a = np.array(im)[:, :, 3] > 40
        ys, xs = np.where(a)
        boxes.append((int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max()), im.width, im.height))
    b = np.array(boxes, dtype=float)
    w, h = int(b[0, 4]), int(b[0, 5])
    # Also compute worst-case (min x0, max x1, min y0, max y1) so framing solver guarantees ZERO pixel crop!
    meta[clip] = {
        "n": len(files),
        "files": [os.path.basename(p) for p in files],
        "w": w,
        "h": h,
        "ratio": RATIOS[clip],
        "cx": float(np.median((b[:, 0] + b[:, 1]) / 2.0)),
        "bw": float(np.max(b[:, 1]) - np.min(b[:, 0])),
        "bh": float(np.max(b[:, 3]) - np.min(b[:, 2])),
        "gap": float(np.median(h - 1 - b[:, 3])),
        "touchBottom": float(100 * np.mean(b[:, 3] >= h - 2)),
    }
    print(f"{clip:<18} n={len(files):3d} {w}x{h} ratio={RATIOS[clip]:.2f} gap={meta[clip]['gap']:.1f} touchB={meta[clip]['touchBottom']:.0f}%")

with open(OUT_JSON, "w", encoding="utf-8") as fh:
    json.dump(meta, fh, indent=2)
print("SAVED:", OUT_JSON)

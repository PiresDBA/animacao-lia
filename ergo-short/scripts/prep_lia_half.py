import glob
import json
import os
import re
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

SRC = r"D:\Utilitarios\MAscote_LIA\studio-remotion\public\lia\seq"
DST = r"E:\animacao-neon\ergo-short\public\lia-half"
CLIPS = ["wave", "walk_right", "walk_left", "talk", "spin", "glitch_anim", "dance", "thumbs_right"]
SCALE = 0.5  # test resolution; use 1.0 for final HD

os.makedirs(DST, exist_ok=True)


def num(p):
    return int(re.search(r"f_(\d+)\.png$", p).group(1))


def process(args):
    src, dst = args
    im = Image.open(src).convert("RGBA")
    a = np.array(im)[:, :, 3] > 40
    ys, xs = np.where(a)
    box = (int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max()), im.width, im.height)
    out = im.resize((max(1, round(im.width * SCALE)), max(1, round(im.height * SCALE))), Image.LANCZOS)
    out.save(dst, optimize=False)
    return box


meta = {}
for clip in CLIPS:
    files = sorted(glob.glob(os.path.join(SRC, clip, "f_*.png")), key=num)
    od = os.path.join(DST, clip)
    os.makedirs(od, exist_ok=True)
    jobs = [(f, os.path.join(od, f"f_{i + 1:03d}.png")) for i, f in enumerate(files)]
    with ThreadPoolExecutor(max_workers=8) as ex:
        boxes = list(ex.map(process, jobs))
    b = np.array(boxes, dtype=float)
    w, h = int(b[0, 4]), int(b[0, 5])
    cx = float(np.median((b[:, 0] + b[:, 1]) / 2))
    bw = float(np.median(b[:, 1] - b[:, 0]))
    gap = float(np.median(h - 1 - b[:, 3]))
    bh = float(np.median(b[:, 3] - b[:, 2]))
    meta[clip] = {
        "n": len(files),
        "w": round(w * SCALE), "h": round(h * SCALE),
        "cx": cx * SCALE, "bw": bw * SCALE, "gap": gap * SCALE, "bh": bh * SCALE,
        "touchBottomPct": float(100 * np.mean(b[:, 3] >= h - 2)),
    }
    print(f"{clip:<14} n={len(files):3d} size={w}x{h} -> {meta[clip]['w']}x{meta[clip]['h']}  "
          f"cx={meta[clip]['cx']:.0f} bw={meta[clip]['bw']:.0f} gap={meta[clip]['gap']:.0f} "
          f"bh={meta[clip]['bh']:.0f} touchBottom={meta[clip]['touchBottomPct']:.0f}%")

with open(os.path.join(DST, "meta.json"), "w", encoding="utf-8") as f:
    json.dump(meta, f, indent=1)
print("META SAVED")

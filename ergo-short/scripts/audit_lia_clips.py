import glob
import json
import os
import numpy as np
from PIL import Image

BASE = r"D:\Utilitarios\MAscote_LIA\studio-remotion\public\lia\seq"
OUT = r"E:\animacao-neon\ergo-short\public\lia_audit.json"

report = {}
for clip in sorted(os.listdir(BASE)):
    d = os.path.join(BASE, clip)
    if not os.path.isdir(d):
        continue
    files = sorted(glob.glob(os.path.join(d, "*.png")))
    if not files:
        continue
    sample = files[:: max(1, len(files) // 12)]
    sizes = set()
    rows = []
    for f in sample:
        im = Image.open(f)
        sizes.add(im.size)
        a = np.array(im.convert("RGBA"))[:, :, 3] > 40
        ys, xs = np.where(a)
        if len(ys) == 0:
            continue
        h, w = a.shape
        rows.append({
            "w": w, "h": h,
            "x0": int(xs.min()), "x1": int(xs.max()),
            "y0": int(ys.min()), "y1": int(ys.max()),
            "touch_bottom": bool(ys.max() >= h - 2),
            "touch_left": bool(xs.min() <= 1),
            "touch_right": bool(xs.max() >= w - 2),
            "touch_top": bool(ys.min() <= 1),
        })
    if not rows:
        continue
    report[clip] = {
        "n_files": len(files),
        "sizes": sorted(list(sizes)),
        "bbox_h_med": float(np.median([r["y1"] - r["y0"] for r in rows])),
        "bbox_w_med": float(np.median([r["x1"] - r["x0"] for r in rows])),
        "bottom_gap_med": float(np.median([r["h"] - 1 - r["y1"] for r in rows])),
        "pct_touch_bottom": round(100 * np.mean([r["touch_bottom"] for r in rows])),
        "pct_touch_left": round(100 * np.mean([r["touch_left"] for r in rows])),
        "pct_touch_right": round(100 * np.mean([r["touch_right"] for r in rows])),
        "pct_touch_top": round(100 * np.mean([r["touch_top"] for r in rows])),
    }

with open(OUT, "w", encoding="utf-8") as f:
    json.dump(report, f, indent=1)

print(f"{'clip':<20}{'files':>6} {'size':<14}{'bboxH':>6}{'bboxW':>6}{'gapB':>6}  bot% lef% rig% top%")
for k, v in report.items():
    sz = ",".join(f"{w}x{h}" for w, h in v["sizes"])
    print(f"{k:<20}{v['n_files']:>6} {sz:<14}{v['bbox_h_med']:>6.0f}{v['bbox_w_med']:>6.0f}{v['bottom_gap_med']:>6.0f}  "
          f"{v['pct_touch_bottom']:>4} {v['pct_touch_left']:>4} {v['pct_touch_right']:>4} {v['pct_touch_top']:>4}")

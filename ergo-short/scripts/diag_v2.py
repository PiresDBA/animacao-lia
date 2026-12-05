# -*- coding: utf-8 -*-
"""Before/after diagnostics for the lia_15s v2 render (360x640).
Builds:
  diag_v2_overview.png  - full-take overview sheet (every 10th frame, 15 cols)
  cmp_v1_v2.png         - side-by-side v1 (270x480) vs v2 (360x640) at key beats
"""
import os
from PIL import Image, ImageDraw

PROJ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NEW = os.path.join(PROJ, "frames_lia_15s")
OLD = os.path.join(PROJ, "frames_lia_15s_v1")
OUT = os.path.join(PROJ, "diag_v2_overview.png")
OUT_CMP = os.path.join(PROJ, "cmp_v1_v2.png")

TH = 240  # thumbnail height for overview


def load(p):
    return Image.open(p).convert("RGB")


def overview():
    cols = 15
    picks = list(range(0, 450, 10))  # 45 thumbs -> 3 rows
    rows = (len(picks) + cols - 1) // cols
    tw = int(TH * 360 / 640)
    sheet = Image.new("RGB", (cols * tw, rows * (TH + 14)), (18, 18, 22))
    d = ImageDraw.Draw(sheet)
    for i, f in enumerate(picks):
        p = os.path.join(NEW, f"frame_{f:04d}.png")
        if not os.path.exists(p):
            continue
        im = load(p).resize((tw, TH))
        x, y = (i % cols) * tw, (i // cols) * (TH + 14)
        sheet.paste(im, (x, y))
        d.text((x + 4, y + TH + 1), f"{f} t={f/30:.1f}s", fill=(240, 240, 240))
    sheet.save(OUT)
    print("saved", OUT, sheet.size)


def compare():
    beats = [30, 95, 200, 330, 345, 420]
    th = 300
    ow = int(th * 270 / 480)
    nw = int(th * 360 / 640)
    sheet = Image.new("RGB", (len(beats) * (ow + nw + 12), th + 16), (18, 18, 22))
    d = ImageDraw.Draw(sheet)
    x = 0
    for f in beats:
        po = os.path.join(OLD, f"frame_{f:04d}.png")
        pn = os.path.join(NEW, f"frame_{f:04d}.png")
        if os.path.exists(po):
            sheet.paste(load(po).resize((ow, th)), (x, 0))
        if os.path.exists(pn):
            sheet.paste(load(pn).resize((nw, th)), (x + ow + 4, 0))
        d.text((x + 4, th + 2), f"f{f} t={f/30:.2f}s  v1|v2", fill=(240, 240, 240))
        x += ow + nw + 12
    sheet.save(OUT_CMP)
    print("saved", OUT_CMP, sheet.size)


if __name__ == "__main__":
    overview()
    compare()

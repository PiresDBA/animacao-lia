import json
import os
import socket
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

PROJECT_DIR = r"E:\animacao-neon\ergo-short"
FRAMES_DIR = os.path.join(PROJECT_DIR, "frames_lia_15s_v2")
OUTPUT_DIR = os.path.join(PROJECT_DIR, "output")
AUDIO_PATH = os.path.join(PROJECT_DIR, "audio_lia_15s", "lia_15s_final.wav")
OUT_MP4 = os.path.join(OUTPUT_DIR, "lia_ergo_15s_v2_270p.mp4")
REPORT = os.path.join(PROJECT_DIR, "output", "lia_15s_v2_framing.json")

os.makedirs(FRAMES_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

TOTAL_FRAMES = 450
FPS = 30
PORT = 4196
# LIA must stay fully inside the frame and keep her paws above the caption band
MARGIN_X = 0.03
MARGIN_TOP = 0.03
FEET_MAX_Y = 0.75


def wait_for_port(port, timeout=20.0):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=0.5):
                return
        except OSError:
            time.sleep(0.25)
    raise RuntimeError(f"Vite did not start on port {port}")


def main():
    only_check = "--check" in sys.argv   # render every 6th frame without encoding
    vite = subprocess.Popen(
        ["npx", "vite", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort"],
        cwd=PROJECT_DIR, shell=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
    )
    wait_for_port(PORT)
    metrics = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=[
                "--use-gl=angle", "--use-angle=d3d11", "--enable-webgl", "--enable-unsafe-swiftshader",
                "--ignore-gpu-blocklist", "--window-size=270,480"])
            page = browser.new_page(viewport={"width": 270, "height": 480}, device_scale_factor=1)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(f"http://127.0.0.1:{PORT}/lia_15s_v2.html", wait_until="domcontentloaded", timeout=60000)
            t0 = time.time()
            while True:
                if page.evaluate("() => window.__ERGO_READY__ === true"):
                    break
                err = page.evaluate("() => window.__ERGO_ERROR__ || null")
                if err:
                    raise RuntimeError(err)
                if time.time() - t0 > 180:
                    raise TimeoutError(f"timeout; page errors: {errors[:3]}")
                time.sleep(0.3)
            print(f"scene ready in {time.time() - t0:.1f}s")

            frames = range(0, TOTAL_FRAMES, 6) if only_check else range(TOTAL_FRAMES)
            for f in frames:
                m = page.evaluate("(f) => window.renderFrame(f)", f)
                metrics.append(m)
                page.screenshot(path=os.path.join(FRAMES_DIR, f"frame_{f:04d}.png"), type="png")
                if f % 90 == 0:
                    print(f"  frame {f:03d}/{TOTAL_FRAMES}")
            browser.close()

        bad = [m for m in metrics if m["x0"] < MARGIN_X or m["x1"] > 1 - MARGIN_X or m["y0"] < MARGIN_TOP or m["y1"] > FEET_MAX_Y]
        with open(REPORT, "w", encoding="utf-8") as fh:
            json.dump({"frames": metrics, "violations": bad}, fh)
        print(f"FRAMING CHECK: {len(metrics)} frames, {len(bad)} violations")
        for m in bad[:25]:
            print(f"  f={m['f']:3d} {m['clip']:<13} x0={m['x0']:.2f} x1={m['x1']:.2f} top={m['y0']:.2f} feet={m['y1']:.2f}")
        if metrics:
            print(f"  min x0={min(m['x0'] for m in metrics):.2f}  max x1={max(m['x1'] for m in metrics):.2f}  "
                  f"min top={min(m['y0'] for m in metrics):.2f}  max feet={max(m['y1'] for m in metrics):.2f}")

        if not only_check:
            subprocess.run([
                "ffmpeg", "-y", "-framerate", str(FPS), "-i", os.path.join(FRAMES_DIR, "frame_%04d.png"),
                "-i", AUDIO_PATH, "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", OUT_MP4,
            ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            print("DONE:", OUT_MP4)
    finally:
        vite.terminate()
        try:
            vite.wait(timeout=5)
        except Exception:
            vite.kill()


if __name__ == "__main__":
    main()

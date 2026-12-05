import json
import os
import socket
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

PROJECT_DIR = r"E:\animacao-neon\ergo-short"
CHECK_DIR = os.path.join(PROJECT_DIR, "frames_doc_check")
OUTPUT_DIR = os.path.join(PROJECT_DIR, "output")
AUDIO_PATH = os.path.join(PROJECT_DIR, "audio_doc", "ergo_doc_lipsync_final.wav")
OUT_MP4 = os.path.join(OUTPUT_DIR, "amazon_ergo_documentario_lia_v2_lipsync_1080p.mp4")
REPORT_JSON = os.path.join(OUTPUT_DIR, "ergo_doc_lipsync_report.json")

os.makedirs(CHECK_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

FPS = 30
PORT = 4198
MARGIN_X = 0.035
MARGIN_TOP = 0.04
FEET_MAX_Y = 0.745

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
    only_check = "--check" in sys.argv
    vite = subprocess.Popen(
        ["npx", "vite", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort"],
        cwd=PROJECT_DIR, shell=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
    )
    wait_for_port(PORT)
    metrics = []
    ff_proc = None
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=[
                "--use-gl=angle", "--use-angle=d3d11", "--enable-webgl",
                "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
                "--window-size=1080,1920",
            ])
            page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(f"http://127.0.0.1:{PORT}/ergo_doc_hd.html", wait_until="domcontentloaded", timeout=90000)

            t0 = time.time()
            while True:
                if page.evaluate("() => window.__ERGO_READY__ === true"):
                    break
                err = page.evaluate("() => window.__ERGO_ERROR__ || null")
                if err:
                    raise RuntimeError(err)
                if time.time() - t0 > 180:
                    raise TimeoutError(f"Scene init timeout; errors={errors[:3]}")
                time.sleep(0.3)

            total_frames = int(page.evaluate("() => window.__TIMELINE_FRAMES__"))
            print(f"Full HD 1080x1920 scene ready in {time.time() - t0:.1f}s ({total_frames} frames)")

            if only_check:
                key_shots = {15, 60, 180, 260, 360, 485, 600, 800, 910, 935, 1180, 1480, 1545, 1680, 1960, 2395}
                check_frames = sorted(set(range(0, total_frames, 8)) | key_shots)
                for f in check_frames:
                    if f >= total_frames:
                        continue
                    m = page.evaluate("async (f) => await window.renderFrame(f)", f)
                    metrics.append(m)
                    if f in key_shots:
                        page.screenshot(path=os.path.join(CHECK_DIR, f"shot_{f:04d}.jpg"), type="jpeg", quality=92)
            else:
                ff_cmd = [
                    "ffmpeg", "-y", "-loglevel", "error",
                    "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(FPS), "-i", "-",
                    "-i", AUDIO_PATH,
                    "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
                    "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
                    OUT_MP4,
                ]
                ff_proc = subprocess.Popen(ff_cmd, stdin=subprocess.PIPE)
                t_start = time.time()
                for f in range(total_frames):
                    m = page.evaluate("async (f) => await window.renderFrame(f)", f)
                    metrics.append(m)
                    jpg_bytes = page.screenshot(type="jpeg", quality=96)
                    ff_proc.stdin.write(jpg_bytes)
                    if f % 150 == 0 or f == total_frames - 1:
                        el = time.time() - t_start
                        fps_actual = (f + 1) / max(0.1, el)
                        eta = (total_frames - f - 1) / max(0.1, fps_actual)
                        print(f"  Frame {f:04d}/{total_frames} ({100*(f+1)/total_frames:5.1f}%) | {fps_actual:4.1f} fps | ETA {eta:4.0f}s", flush=True)
                ff_proc.stdin.close()
                rc = ff_proc.wait()
                if rc != 0:
                    raise RuntimeError(f"FFmpeg exited with code {rc}")
                print("DONE! Full HD Documentary saved to:", OUT_MP4)

            browser.close()

        bad_framing = [
            m for m in metrics
            if m["x0"] < MARGIN_X or m["x1"] > 1.0 - MARGIN_X or m["y0"] < MARGIN_TOP or m["y1"] > FEET_MAX_Y
        ]
        bad_lipsync = [
            m for m in metrics
            if m.get("voiceActive") and not m.get("isLipsyncMode")
        ]
        with open(REPORT_JSON, "w", encoding="utf-8") as fh:
            json.dump({"checked": len(metrics), "framingViolations": bad_framing, "lipsyncViolations": bad_lipsync}, fh, indent=2)
        print(f"QA CHECK: {len(metrics)} frames | framing violations={len(bad_framing)} | lipsync violations={len(bad_lipsync)}")
        for m in bad_framing[:10]:
            print(f"  FRAMING f={m['f']} t={m['t']}s {m['clip']} x0={m['x0']:.2f} x1={m['x1']:.2f} y0={m['y0']:.2f} feet={m['y1']:.2f}")
        for m in bad_lipsync[:10]:
            print(f"  LIPSYNC MISMATCH f={m['f']} t={m['t']}s mode={m['mode']} clip={m['clip']}")
        if metrics:
            print(f"  BOUNDS: min_x0={min(m['x0'] for m in metrics):.3f} max_x1={max(m['x1'] for m in metrics):.3f} "
                  f"min_top={min(m['y0'] for m in metrics):.3f} max_feet={max(m['y1'] for m in metrics):.3f}")

    finally:
        if ff_proc and ff_proc.poll() is None:
            ff_proc.kill()
        vite.terminate()
        try:
            vite.wait(timeout=5)
        except Exception:
            vite.kill()

if __name__ == "__main__":
    main()

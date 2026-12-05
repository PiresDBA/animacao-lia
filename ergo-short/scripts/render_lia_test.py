import os
import subprocess
import time
from playwright.sync_api import sync_playwright

PROJECT_DIR = r"E:\animacao-neon\ergo-short"
FRAMES_DIR = os.path.join(PROJECT_DIR, "frames_lia")
OUTPUT_DIR = os.path.join(PROJECT_DIR, "output")
AUDIO_PATH = os.path.join(PROJECT_DIR, "audio_lia", "lia_final_4s.wav")
OUT_MP4 = os.path.join(OUTPUT_DIR, "lia_3d_real_teste_4s_360p.mp4")

os.makedirs(FRAMES_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

TOTAL_FRAMES = 120
FPS = 30
PORT = 4185

def wait_for_port(port, timeout=15.0):
    import socket
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=0.5):
                return
        except OSError:
            time.sleep(0.25)
    raise RuntimeError(f"Vite did not start on port {port}")

def main():
    vite_proc = subprocess.Popen(
        ["npx", "vite", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort"],
        cwd=PROJECT_DIR,
        shell=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    wait_for_port(PORT)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=[
                    "--use-gl=angle", "--use-angle=d3d11",
                    "--enable-webgl", "--enable-unsafe-swiftshader",
                    "--ignore-gpu-blocklist", "--window-size=360,640",
                ],
            )
            page = browser.new_page(viewport={"width": 360, "height": 640}, device_scale_factor=1)
            page.goto(f"http://127.0.0.1:{PORT}/lia_test.html", wait_until="domcontentloaded", timeout=60000)

            t0 = time.time()
            while True:
                if page.evaluate("() => window.__ERGO_READY__ === true"):
                    break
                err = page.evaluate("() => window.__ERGO_ERROR__ || null")
                if err:
                    raise RuntimeError(err)
                if time.time() - t0 > 90:
                    raise TimeoutError("Timeout waiting for LIA scene")
                time.sleep(0.2)

            print(f"LIA 3D scene ready in {time.time() - t0:.1f}s. Rendering {TOTAL_FRAMES} frames (360x640)...")
            for f in range(TOTAL_FRAMES):
                page.evaluate("(f) => window.renderFrame(f)", f)
                page.screenshot(path=os.path.join(FRAMES_DIR, f"frame_{f:04d}.png"), type="png")
                if f % 30 == 0:
                    print(f"  Frame {f:03d}/{TOTAL_FRAMES}")
            browser.close()

        subprocess.run([
            "ffmpeg", "-y",
            "-framerate", str(FPS),
            "-i", os.path.join(FRAMES_DIR, "frame_%04d.png"),
            "-i", AUDIO_PATH,
            "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart",
            OUT_MP4,
        ], check=True)
        print("DONE! LIA 4s test saved to:", OUT_MP4)
    finally:
        vite_proc.terminate()
        try:
            vite_proc.wait(timeout=5)
        except Exception:
            vite_proc.kill()

if __name__ == "__main__":
    main()

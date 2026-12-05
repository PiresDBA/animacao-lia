import os
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

PROJECT_DIR = r"E:\animacao-neon\ergo-short"
FRAMES_DIR = os.path.join(PROJECT_DIR, "frames")
OUTPUT_DIR = os.path.join(PROJECT_DIR, "output")
AUDIO_PATH = os.path.join(PROJECT_DIR, "audio", "final_audio.wav")
OUT_MP4 = os.path.join(OUTPUT_DIR, "amazon_ergo_short.mp4")

os.makedirs(FRAMES_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

TOTAL_FRAMES = 240
FPS = 30
PORT = 4179

def main():
    # Start Vite dev server
    vite_proc = subprocess.Popen(
        ["npx", "vite", "--port", str(PORT), "--strictPort"],
        cwd=PROJECT_DIR,
        shell=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    time.sleep(2.5)

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=[
                    "--use-gl=angle",
                    "--use-angle=d3d11",
                    "--enable-webgl",
                    "--enable-unsafe-swiftshader",
                    "--ignore-gpu-blocklist",
                    "--window-size=1080,1920",
                ],
            )
            context = browser.new_context(
                viewport={"width": 1080, "height": 1920},
                device_scale_factor=1,
            )
            page = context.new_page()
            page.add_init_script("window.__CAPTURE_MODE__ = true;")

            console_errors = []
            page.on("pageerror", lambda err: console_errors.append(f"PAGEERROR: {err}"))
            page.on("console", lambda msg: console_errors.append(f"CONSOLE[{msg.type}]: {msg.text}") if msg.type == "error" else None)

            page.goto(f"http://localhost:{PORT}/", wait_until="domcontentloaded", timeout=60000)

            # Wait for HDRI + PBR textures + GLB person to finish loading
            t0 = time.time()
            while True:
                ready = page.evaluate("() => window.__ERGO_READY__ === true")
                err = page.evaluate("() => window.__ERGO_ERROR__ || null")
                if err:
                    raise RuntimeError(f"Scene init failed: {err}")
                if ready:
                    break
                if time.time() - t0 > 90:
                    raise TimeoutError(f"Timed out waiting for __ERGO_READY__. Errors: {console_errors}")
                time.sleep(0.25)

            print(f"Scene ready in {time.time() - t0:.1f}s. Rendering {TOTAL_FRAMES} frames...")

            # If --preview passed, only render 6 key inspection frames
            preview_only = "--preview" in sys.argv
            frame_list = [0, 35, 76, 115, 155, 195, 235] if preview_only else list(range(TOTAL_FRAMES))

            for idx, f in enumerate(frame_list):
                page.evaluate("(f) => window.renderFrame(f)", f)
                out_png = os.path.join(FRAMES_DIR, f"frame_{f:04d}.png")
                page.screenshot(path=out_png, type="png")
                if idx % 30 == 0 or preview_only:
                    print(f"  Rendered frame {f:03d}/{TOTAL_FRAMES}")

            if console_errors:
                print("Console errors observed:", console_errors[:5])

            browser.close()

        if not preview_only:
            print("Encoding 1080x1920 30fps MP4 with -12 LUFS audio...")
            cmd = [
                "ffmpeg", "-y",
                "-framerate", str(FPS),
                "-i", os.path.join(FRAMES_DIR, "frame_%04d.png"),
                "-i", AUDIO_PATH,
                "-c:v", "libx264",
                "-preset", "medium",
                "-crf", "17",
                "-pix_fmt", "yuv420p",
                "-c:a", "aac",
                "-b:a", "192k",
                "-shortest",
                "-movflags", "+faststart",
                OUT_MP4,
            ]
            subprocess.run(cmd, check=True)
            print("DONE! Video saved to:", OUT_MP4)
    finally:
        vite_proc.terminate()
        try:
            vite_proc.wait(timeout=5)
        except Exception:
            vite_proc.kill()

if __name__ == "__main__":
    main()

import os
import subprocess
import wave
import numpy as np

OUT_DIR = r"E:\animacao-neon\ergo-short\audio"
SR = 48000
DUR = 8.0
N = int(SR * DUR)
t = np.linspace(0, DUR, N, endpoint=False)

rng = np.random.default_rng(42)

def bandpass_fft(x, f_lo, f_hi, sr=SR):
    freqs = np.fft.rfftfreq(len(x), d=1.0 / sr)
    spec = np.fft.rfft(x)
    mask = (freqs >= f_lo) & (freqs <= f_hi)
    # Smooth cosine rolloff
    return np.fft.irfft(spec * mask, n=len(x))

# 1. Continuous subtle warm documentary bed + soft outdoor air (zero silence)
air = bandpass_fft(rng.standard_normal(N), 180, 1800) * 0.011

pad = (
    0.018 * np.sin(2 * np.pi * 73.42 * t)
    + 0.012 * np.sin(2 * np.pi * 110.0 * t + 0.4)
    + 0.008 * np.sin(2 * np.pi * 146.83 * t + 1.1)
    + 0.005 * np.sin(2 * np.pi * 220.0 * t + 0.7) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.25 * t))
)
fade = np.ones(N)
fn = int(0.05 * SR)
fade[:fn] = np.linspace(0, 1, fn)
fade[-fn:] = np.linspace(1, 0, fn)
bed = (air + pad) * fade

# 2. Whip-pan / whip-zoom whooshes at 2.40s and 5.05s
def add_whoosh(buf, center_s, width_s=0.34, amp=0.20):
    i0 = max(0, int((center_s - width_s * 0.55) * SR))
    i1 = min(N, int((center_s + width_s * 0.75) * SR))
    seg_n = i1 - i0
    if seg_n <= 10:
        return
    lt = np.linspace(0, 1, seg_n)
    env = np.sin(np.pi * lt) ** 1.8
    w = bandpass_fft(rng.standard_normal(seg_n), 240, 2400)
    w = w / (np.max(np.abs(w)) + 1e-9)
    sweep = 0.22 * np.sin(2 * np.pi * (140 + 260 * lt) * (lt * width_s))
    buf[i0:i1] += (w * 0.82 + sweep) * env * amp

add_whoosh(bed, 2.52, width_s=0.36, amp=0.20)
add_whoosh(bed, 5.18, width_s=0.36, amp=0.22)

# 3. Crisp subtle UI/tech pop when 3D graphics & active expert ignite
def add_ping(buf, start_s, freq=880.0, dur_s=0.22, amp=0.10):
    i0 = int(start_s * SR)
    i1 = min(N, i0 + int(dur_s * SR))
    seg_n = i1 - i0
    if seg_n <= 0:
        return
    lt = np.linspace(0, dur_s, seg_n, endpoint=False)
    env = np.exp(-lt * 22.0) * np.minimum(1.0, lt / 0.004)
    sig = np.sin(2 * np.pi * freq * lt) + 0.35 * np.sin(2 * np.pi * freq * 1.5 * lt)
    buf[i0:i1] += sig * env * amp

add_ping(bed, 2.95, freq=660.0, dur_s=0.22, amp=0.09)
add_ping(bed, 5.55, freq=880.0, dur_s=0.25, amp=0.11)

bed_int16 = (np.clip(bed, -0.98, 0.98) * 32767.0).astype(np.int16)
bed_stereo = np.stack([bed_int16, bed_int16], axis=1)
bed_path = os.path.join(OUT_DIR, "bed_sfx.wav")
with wave.open(bed_path, "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    wf.writeframes(bed_stereo.tobytes())

raw_mp3 = os.path.join(OUT_DIR, "narration_raw.mp3")
final_wav = os.path.join(OUT_DIR, "final_audio.wav")

cmd = [
    "ffmpeg", "-y",
    "-i", raw_mp3,
    "-i", bed_path,
    "-filter_complex",
    "[0:a]aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=8.0,volume=1.15[v];"
    "[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.85[b];"
    "[v][b]amix=inputs=2:duration=first:normalize=0,atrim=0:8.0,loudnorm=I=-12:TP=-1.5:LRA=7[out]",
    "-map", "[out]",
    "-t", "8.0",
    "-c:a", "pcm_s16le",
    final_wav
]
subprocess.run(cmd, check=True)
print("FINAL AUDIO READY:", final_wav)

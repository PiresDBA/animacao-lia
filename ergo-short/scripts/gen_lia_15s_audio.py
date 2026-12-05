import asyncio
import json
import os
import subprocess
import wave
import numpy as np
import edge_tts

OUT_DIR = r"E:\animacao-neon\ergo-short\audio_lia_15s"
os.makedirs(OUT_DIR, exist_ok=True)

# ~40 words -> ~14.2 seconds at +6% rate, natural energetic LIA style (no "Psiu...")
TEXT = (
    "Ei, olha só o Ergo da Amazon! "
    "Por fora parece uma IA comum, mas aqui dentro ele guarda um vírgula um trilhão de parâmetros. "
    "Gigante, né? Só que o segredo é genial: em vez de ligar tudo, ele ativa só cinco por cento por palavra. "
    "É por isso que pensa tão rápido!"
)
VOICE = "pt-BR-FranciscaNeural"
RATE = "+22%"

async def gen_tts():
    communicate = edge_tts.Communicate(TEXT, VOICE, rate=RATE, boundary="WordBoundary")
    words = []
    mp3_path = os.path.join(OUT_DIR, "lia_15s_raw.mp3")
    with open(mp3_path, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append({
                    "text": chunk["text"],
                    "start": chunk["offset"] / 10_000_000.0,
                    "end": (chunk["offset"] + chunk["duration"]) / 10_000_000.0,
                })
    with open(os.path.join(OUT_DIR, "timings.json"), "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False, indent=2)
    print(f"Generated {len(words)} words, ends at {words[-1]['end']:.3f}s")
    for w in words:
        print(f"  {w['start']:5.2f}s - {w['end']:5.2f}s : {w['text']}")
    return mp3_path

def mix(mp3_path):
    SR = 48000
    DUR = 15.0
    N = int(SR * DUR)
    t = np.linspace(0, DUR, N, endpoint=False)
    rng = np.random.default_rng(15)

    def bp(x, lo, hi):
        freqs = np.fft.rfftfreq(len(x), 1.0 / SR)
        return np.fft.irfft(np.fft.rfft(x) * ((freqs >= lo) & (freqs <= hi)), n=len(x))

    # Continuous documentary ambient bed + warm harmonic pad
    air = bp(rng.standard_normal(N), 180, 1800) * 0.010
    pad = (
        0.016 * np.sin(2 * np.pi * 73.42 * t)
        + 0.011 * np.sin(2 * np.pi * 110.0 * t + 0.5)
        + 0.007 * np.sin(2 * np.pi * 146.83 * t + 1.0)
        + 0.005 * np.sin(2 * np.pi * 220.0 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.3 * t))
    )
    fade = np.ones(N)
    fn = int(0.06 * SR)
    fade[:fn] = np.linspace(0, 1, fn)
    fade[-fn:] = np.linspace(1, 0, fn)
    bed = (air + pad) * fade

    def add_whoosh(center_s, width_s=0.35, amp=0.20):
        i0 = max(0, int((center_s - width_s * 0.55) * SR))
        i1 = min(N, int((center_s + width_s * 0.75) * SR))
        if i1 - i0 < 10: return
        lt = np.linspace(0, 1, i1 - i0)
        w = bp(rng.standard_normal(i1 - i0), 240, 2400)
        w /= np.max(np.abs(w)) + 1e-9
        bed[i0:i1] += w * (np.sin(np.pi * lt) ** 1.8) * amp

    def add_ping(start_s, freq=780.0, dur_s=0.22, amp=0.10):
        i0 = int(start_s * SR)
        i1 = min(N, i0 + int(dur_s * SR))
        if i1 <= i0: return
        lt = np.linspace(0, dur_s, i1 - i0, endpoint=False)
        env = np.exp(-lt * 20.0) * np.minimum(1.0, lt / 0.004)
        bed[i0:i1] += (np.sin(2 * np.pi * freq * lt) + 0.3 * np.sin(2 * np.pi * freq * 1.5 * lt)) * env * amp

    # Whooshes on camera whip transitions & pings on 3D reveals
    add_whoosh(4.65, 0.36, 0.21)
    add_ping(5.00, 660.0, 0.24, 0.09)
    add_whoosh(9.25, 0.36, 0.22)
    add_ping(9.75, 880.0, 0.25, 0.11)
    add_ping(13.20, 1046.5, 0.28, 0.10)

    bed_i16 = (np.clip(bed, -0.98, 0.98) * 32767).astype(np.int16)
    bed_path = os.path.join(OUT_DIR, "bed.wav")
    with wave.open(bed_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(np.stack([bed_i16, bed_i16], axis=1).tobytes())

    final_wav = os.path.join(OUT_DIR, "lia_15s_final.wav")
    subprocess.run([
        "ffmpeg", "-y", "-i", mp3_path, "-i", bed_path,
        "-filter_complex",
        "[0:a]aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=15.0,volume=1.15[v];"
        "[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.85[b];"
        "[v][b]amix=inputs=2:duration=first:normalize=0,atrim=0:15.0,loudnorm=I=-12:TP=-1.5:LRA=7[out]",
        "-map", "[out]", "-t", "15.0", "-c:a", "pcm_s16le", final_wav
    ], check=True)
    print("FINAL 15s AUDIO READY:", final_wav)

if __name__ == "__main__":
    mp3 = asyncio.run(gen_tts())
    mix(mp3)

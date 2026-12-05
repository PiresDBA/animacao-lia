import asyncio
import json
import os
import subprocess
import wave
import numpy as np
import edge_tts

OUT_DIR = r"E:\animacao-neon\ergo-short\audio_lia"
os.makedirs(OUT_DIR, exist_ok=True)

TEXT = "Olha o Ergo da Amazon: de um trilhão, ele ativa só cinco por cento!"
VOICE = "pt-BR-FranciscaNeural"
RATE = "+12%"

async def gen_tts():
    communicate = edge_tts.Communicate(TEXT, VOICE, rate=RATE, boundary="WordBoundary")
    words = []
    mp3_path = os.path.join(OUT_DIR, "lia_raw.mp3")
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
    with open(os.path.join(OUT_DIR, "lia_timings.json"), "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False, indent=2)
    print(f"LIA TTS: {len(words)} words, ends at {words[-1]['end']:.3f}s")
    for w in words:
        print(f"  {w['start']:4.2f}s - {w['end']:4.2f}s : {w['text']}")
    return mp3_path

def mix(mp3_path):
    SR = 48000
    DUR = 4.0
    N = int(SR * DUR)
    t = np.linspace(0, DUR, N, endpoint=False)
    rng = np.random.default_rng(7)

    def bp(x, lo, hi):
        freqs = np.fft.rfftfreq(len(x), 1.0 / SR)
        return np.fft.irfft(np.fft.rfft(x) * ((freqs >= lo) & (freqs <= hi)), n=len(x))

    bed = bp(rng.standard_normal(N), 200, 1800) * 0.01 + 0.015 * np.sin(2 * np.pi * 110 * t)
    # Whoosh at 1.95s
    i0, i1 = int(1.80 * SR), int(2.18 * SR)
    lt = np.linspace(0, 1, i1 - i0)
    w = bp(rng.standard_normal(i1 - i0), 250, 2400)
    w /= np.max(np.abs(w)) + 1e-9
    bed[i0:i1] += w * (np.sin(np.pi * lt) ** 1.8) * 0.22

    bed_i16 = (np.clip(bed, -0.98, 0.98) * 32767).astype(np.int16)
    bed_path = os.path.join(OUT_DIR, "bed.wav")
    with wave.open(bed_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(np.stack([bed_i16, bed_i16], axis=1).tobytes())

    final_wav = os.path.join(OUT_DIR, "lia_final_4s.wav")
    subprocess.run([
        "ffmpeg", "-y", "-i", mp3_path, "-i", bed_path,
        "-filter_complex",
        "[0:a]aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=4.0,volume=1.15[v];"
        "[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.85[b];"
        "[v][b]amix=inputs=2:duration=first:normalize=0,atrim=0:4.0,loudnorm=I=-12:TP=-1.5:LRA=7[out]",
        "-map", "[out]", "-t", "4.0", "-c:a", "pcm_s16le", final_wav
    ], check=True)
    print("AUDIO READY:", final_wav)

if __name__ == "__main__":
    mp3 = asyncio.run(gen_tts())
    mix(mp3)

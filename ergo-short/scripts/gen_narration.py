import asyncio
import json
import os
import edge_tts

OUT_DIR = r"E:\animacao-neon\ergo-short\audio"
os.makedirs(OUT_DIR, exist_ok=True)

TEXT = "Como o Ergo da Amazon pensa rápido? São um vírgula um trilhão de parâmetros, mas ele ativa só cinco por cento por palavra."
VOICE = "pt-BR-AntonioNeural"
RATE = "+6%"

async def main():
    communicate = edge_tts.Communicate(TEXT, VOICE, rate=RATE, boundary="WordBoundary")
    words = []
    mp3_path = os.path.join(OUT_DIR, "narration_raw.mp3")
    with open(mp3_path, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append({
                    "text": chunk["text"],
                    "start": chunk["offset"] / 10_000_000.0,
                    "duration": chunk["duration"] / 10_000_000.0,
                    "end": (chunk["offset"] + chunk["duration"]) / 10_000_000.0,
                })
    with open(os.path.join(OUT_DIR, "word_timings.json"), "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False, indent=2)
    total = words[-1]["end"] if words else 0
    print(f"Generated {len(words)} words, speech ends at {total:.3f}s")
    for w in words:
        print(f"  {w['start']:5.2f}s - {w['end']:5.2f}s : {w['text']}")

if __name__ == "__main__":
    asyncio.run(main())

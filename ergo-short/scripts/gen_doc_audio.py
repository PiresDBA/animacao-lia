"""Generate full documentary audio for Amazon Ergo using LIA's official Callirrhoe voice
(from D:\\Utilitarios\\MAscote_LIA\\scripts\\gen_ep03_audio.py) + studio SFX + lia_seq_bed.wav."""
import json
import os
import subprocess
import sys
import wave
import numpy as np

sys.path.insert(0, r"D:\Utilitarios\MAscote_LIA\scripts")
import gen_ep03_audio as ep03

OUT_DIR = r"E:\animacao-neon\ergo-short\audio_doc"
WORK_DIR = os.path.join(OUT_DIR, "callirrhoe_work")
os.makedirs(WORK_DIR, exist_ok=True)

# Point ep03's WORK_DIR to our local cache so we never touch D:\Utilitarios\MAscote_LIA\output!
ep03.WORK_DIR = WORK_DIR
SR = 48000
FPS = 30
FF = ep03.FF
BED_WAV = ep03.BED_WAV
SFX_DIR = ep03.SFX_DIR

SCRIPT = [
    {
        "id": "s01",
        "pause_after": 0.18,
        "pt": {
            "tts": "E aí, tudo bem? A Amazon acabou de revelar o Ergo, a primeira inteligência artificial gigante de pesos abertos dela!",
            "caps": ["E aí, tudo bem?", "A Amazon revelou", "o novo Ergo", "IA gigante aberta!"],
        },
    },
    {
        "id": "s02",
        "pause_after": 0.22,
        "pt": {
            "tts": "Eu sou a Lia, e vem girar comigo ao redor desse roteador pra entender por que todo mundo está falando dele!",
            "caps": ["Eu sou a Lia", "Vem girar comigo", "nesse roteador", "pra entender tudo!"],
        },
    },
    {
        "id": "s03",
        "pause_after": 0.18,
        "pt": {
            "tts": "Aqui dentro moram um vírgula um trilhão de parâmetros divididos em vinte blocos especialistas!",
            "caps": ["Aqui dentro moram", "1,1 trilhão", "de parâmetros", "em 20 especialistas!"],
        },
    },
    {
        "id": "s04",
        "pause_after": 0.20,
        "pt": {
            "tts": "Se uma IA comum ligasse esse trilhão inteiro a cada palavra, o servidor fritava e ficava uma carroça!",
            "caps": ["Se ligasse tudo", "a cada palavra", "o servidor fritava", "e travava tudo!"],
        },
    },
    {
        "id": "s05",
        "pause_after": 0.16,
        "pt": {
            "tts": "É aí que entra o segredo da Mistura de Especialistas do Ergo!",
            "caps": ["Aí entra o segredo", "Mistura de", "Especialistas!"],
        },
    },
    {
        "id": "s06",
        "pause_after": 0.18,
        "pt": {
            "tts": "Para cada palavra, o roteador escolhe só cinquenta e cinco bilhões de parâmetros: apenas cinco por cento do cérebro aceso por vez!",
            "caps": ["A cada palavra", "escolhe só 55 bilhões", "Apenas 5% aceso", "de cada vez!"],
        },
    },
    {
        "id": "s07",
        "pause_after": 0.22,
        "pt": {
            "tts": "Os outros noventa e cinco por cento ficam descansando, economizando energia absurda!",
            "caps": ["Os outros 95%", "ficam descansando", "economizando energia!"],
        },
    },
    {
        "id": "s08",
        "pause_after": 0.18,
        "pt": {
            "tts": "E olha essa torre de memória: ele lê um milhão de tokens de uma vez, cabe um sistema inteiro de código sem esquecer nada!",
            "caps": ["E olha a memória", "1 milhão de tokens", "Cabe um sistema", "inteiro de código!"],
        },
    },
    {
        "id": "s09",
        "pause_after": 0.20,
        "pt": {
            "tts": "Rodando nos chips Trainium três na AWS ou baixado no Hugging Face, ele trabalha sozinho como um verdadeiro agente!",
            "caps": ["Nos chips Trainium 3", "ou no Hugging Face", "ele age sozinho", "como um agente!"],
        },
    },
    {
        "id": "s10",
        "pause_after": 0.45,
        "pt": {
            "tts": "Força de um trilhão com velocidade de cinco por cento. Esse é o Amazon Ergo! Curtiu? Segue o Núcleo ponto Lia!",
            "caps": ["Força de 1 trilhão", "agilidade de 5%", "Esse é o Ergo!", "Segue o Núcleo.Lia!"],
        },
    },
]

def main():
    keys = ep03.load_google_api_keys()
    print(f"Loaded {len(keys)} TTS keys (Callirrhoe ready)")

    cur_t = 0.20
    segments = []
    vo_chunks = []
    captions = []

    for item in SCRIPT:
        wav_p = ep03.synth_callirrhoe(keys, "pt", item)
        trimmed = ep03.trim_silence(ep03.read_wav_mono(wav_p))
        dur = len(trimmed) / float(SR)
        st = cur_t
        en = st + dur
        vo_chunks.append((st, trimmed))

        # Subdivide segment evenly across its 2-4 word caption phrases weighted by character length
        phrases = item["pt"]["caps"]
        weights = [max(3, len(p)) for p in phrases]
        tw = sum(weights)
        sub_t = st
        for p, w in zip(phrases, weights):
            sub_dur = dur * (w / tw)
            captions.append({
                "start": round(sub_t, 3),
                "end": round(sub_t + sub_dur + 0.04, 3),
                "text": p,
            })
            sub_t += sub_dur

        segments.append({
            "id": item["id"],
            "startSec": round(st, 3),
            "endSec": round(en, 3),
            "durationSec": round(dur, 3),
            "text": item["pt"]["tts"],
        })
        print(f"  {item['id']}: {st:6.2f}s -> {en:6.2f}s ({dur:4.2f}s) | {item['pt']['tts'][:52]}...")
        cur_t = en + item["pause_after"]

    # Snap total duration to exact integer frames
    total_frames = int(round(cur_t * FPS))
    total_sec = total_frames / float(FPS)

    # Extend first caption to 0.0 and close tiny gaps between captions so caption is always smooth
    if captions:
        captions[0]["start"] = 0.0
        for i in range(len(captions) - 1):
            captions[i]["end"] = captions[i + 1]["start"]
        captions[-1]["end"] = round(total_sec + 0.1, 3)

    # Assemble full mono voiceover WAV
    vo_full = np.zeros(int(round(total_sec * SR)), dtype=np.float32)
    for st, arr in vo_chunks:
        i0 = int(round(st * SR))
        i1 = min(len(vo_full), i0 + len(arr))
        vo_full[i0:i1] += arr[: i1 - i0]
    vo_wav = os.path.join(OUT_DIR, "vo_callirrhoe.wav")
    ep03.write_wav_mono(vo_wav, vo_full)

    by_id = {s["id"]: s for s in segments}
    sfx_events = [
        ("pop.wav", 0.08, 0.50),
        ("whoosh-cinematic.wav", by_id["s02"]["startSec"] - 0.05, 0.45),
        ("whoosh-cinematic.wav", by_id["s03"]["startSec"] - 0.15, 0.55),
        ("ping.wav", by_id["s03"]["startSec"] + 0.35, 0.45),
        ("impact-bass-1.wav", by_id["s04"]["startSec"] + 0.15, 0.60),
        ("riser.wav", max(0.0, by_id["s05"]["startSec"] - 0.55), 0.45),
        ("whoosh-cinematic.wav", by_id["s05"]["startSec"] - 0.10, 0.50),
        ("sparkle.wav", by_id["s06"]["startSec"] + 0.25, 0.50),
        ("ping.wav", by_id["s06"]["startSec"] + 1.20, 0.45),
        ("pop.wav", by_id["s07"]["startSec"] + 0.10, 0.45),
        ("whoosh-cinematic.wav", by_id["s08"]["startSec"] - 0.15, 0.55),
        ("click-soft.wav", by_id["s08"]["startSec"] + 0.60, 0.48),
        ("ping.wav", by_id["s09"]["startSec"] + 0.20, 0.45),
        ("pop.wav", by_id["s10"]["startSec"] + 0.05, 0.50),
        ("chime.wav", max(0.0, total_sec - 1.40), 0.52),
    ]

    cmd = [FF, "-y", "-loglevel", "error", "-stream_loop", "-1", "-i", BED_WAV, "-i", vo_wav]
    filter_parts = [
        f"[0:a]aformat=sample_fmts=fltp:sample_rates={SR}:channel_layouts=stereo,atrim=0:{total_sec:.3f},volume=0.18,afade=t=in:st=0:d=0.5,afade=t=out:st={max(0.1, total_sec - 1.5):.3f}:d=1.5[bed]",
        f"[1:a]aformat=sample_fmts=fltp:sample_rates={SR}:channel_layouts=stereo,volume=1.22[vo]",
    ]
    mix_inputs = ["[bed]", "[vo]"]
    for idx, (fname, t_sec, vol) in enumerate(sfx_events):
        sp = os.path.join(SFX_DIR, fname)
        if not os.path.exists(sp):
            continue
        in_idx = 2 + idx
        cmd.extend(["-i", sp])
        d_ms = max(0, int(round(t_sec * 1000)))
        lbl = f"sfx{idx}"
        filter_parts.append(f"[{in_idx}:a]aformat=sample_fmts=fltp:sample_rates={SR}:channel_layouts=stereo,volume={vol:.2f},adelay={d_ms}|{d_ms}[{lbl}]")
        mix_inputs.append(f"[{lbl}]")

    filter_parts.append(
        f"{''.join(mix_inputs)}amix=inputs={len(mix_inputs)}:normalize=0:duration=first,"
        f"loudnorm=I=-13:TP=-1.5:LRA=9,atrim=0:{total_sec:.3f}[out]"
    )
    fscript = os.path.join(WORK_DIR, "mix_filter.txt")
    with open(fscript, "w", encoding="utf-8") as fh:
        fh.write(";\n".join(filter_parts))

    final_wav = os.path.join(OUT_DIR, "ergo_doc_final.wav")
    cmd.extend(["-filter_complex_script", fscript, "-map", "[out]", "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", final_wav])
    subprocess.run(cmd, check=True)

    timeline = {
        "fps": FPS,
        "totalFrames": total_frames,
        "totalSec": round(total_sec, 3),
        "segments": segments,
        "captions": captions,
    }
    tl_path = r"E:\animacao-neon\ergo-short\public\doc_timeline.json"
    with open(tl_path, "w", encoding="utf-8") as fh:
        json.dump(timeline, fh, indent=2, ensure_ascii=False)
    print(f"TIMELINE & MASTER AUDIO READY: {total_sec:.2f}s ({total_frames} frames) -> {final_wav}")

if __name__ == "__main__":
    main()

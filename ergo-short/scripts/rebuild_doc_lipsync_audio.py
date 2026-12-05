"""Re-assemble cached Callirrhoe WAVs (s01..s10) with dedicated silent visual action windows
between sentences + exact 30fps speech-gate & mouth-openness array for 100% lip-sync!"""
import json
import os
import subprocess
import sys
import numpy as np

sys.path.insert(0, r"D:\Utilitarios\MAscote_LIA\scripts")
import gen_ep03_audio as ep03

OUT_DIR = r"E:\animacao-neon\ergo-short\audio_doc"
WORK_DIR = os.path.join(OUT_DIR, "callirrhoe_work")
SR = 48000
FPS = 30
FF = ep03.FF
BED_WAV = ep03.BED_WAV
SFX_DIR = ep03.SFX_DIR

# Deliberate silent visual action pauses AFTER each spoken segment so non-talking moves
# (walk, 2.5D spin, glitch+run_panic, sit_idle, walk+type_keyboard, dance+thumbs_right)
# NEVER overlap with active speech!
PLAN = [
    ("s01", 1.35, ["E aí, tudo bem?", "A Amazon revelou", "o novo Ergo", "IA gigante aberta!"]),     # pause -> walk_right to Router
    ("s02", 2.25, ["Eu sou a Lia", "Vem girar comigo", "nesse roteador", "pra entender tudo!"]),    # pause -> 2.5D SPIN turnaround!
    ("s03", 0.35, ["Aqui dentro moram", "1,1 trilhão", "de parâmetros", "em 20 especialistas!"]),   # short breath
    ("s04", 2.15, ["Se ligasse tudo", "a cada palavra", "o servidor fritava", "e travava tudo!"]),  # pause -> glitch_anim + run_panic!
    ("s05", 0.30, ["Aí entra o segredo", "Mistura de", "Especialistas!"]),                          # short breath
    ("s06", 0.35, ["A cada palavra", "escolhe só 55 bilhões", "Apenas 5% aceso", "de cada vez!"]),  # short breath
    ("s07", 1.55, ["Os outros 95%", "ficam descansando", "economizando energia!"]),                 # pause -> sit_idle relaxing!
    ("s08", 1.15, ["Olha a memória", "1 milhão de tokens", "Cabe um sistema", "inteiro de código!"]),# pause -> walk_right to Trainium3
    ("s09", 0.95, ["Nos chips Trainium 3", "ou no Hugging Face", "ele age sozinho", "como agente!"]),# pause -> walk_left center stage
    ("s10", 2.15, ["Força de 1 trilhão", "agilidade de 5%", "Esse é o Ergo!", "Segue o Núcleo.Lia!"]),# pause -> dance + thumbs_right!
]

# Also reserve a 1.65s silent action beat RIGHT BEFORE s08 for whip-pan + walk_right + rapid type_keyboard!
PRE_PAUSE = {"s01": 0.75, "s08": 1.75}

def main():
    cur_t = 0.0
    segments = []
    vo_chunks = []
    captions = []
    speech_windows = []

    for sid, pause_after, caps in PLAN:
        if sid in PRE_PAUSE:
            cur_t += PRE_PAUSE[sid]
        wav_48k = os.path.join(WORK_DIR, "pt", f"{sid}.wav")
        assert os.path.exists(wav_48k), f"Missing cached Callirrhoe WAV: {wav_48k}"
        trimmed = ep03.trim_silence(ep03.read_wav_mono(wav_48k))
        dur = len(trimmed) / float(SR)
        st = cur_t
        en = st + dur
        vo_chunks.append((st, trimmed))
        speech_windows.append((st, en))

        weights = [max(3, len(p)) for p in caps]
        tw = sum(weights)
        sub_t = st
        for p, w in zip(caps, weights):
            sub_dur = dur * (w / tw)
            captions.append({
                "start": round(sub_t, 3),
                "end": round(sub_t + sub_dur, 3),
                "text": p,
            })
            sub_t += sub_dur

        segments.append({
            "id": sid,
            "startSec": round(st, 3),
            "endSec": round(en, 3),
            "pauseAfter": pause_after,
        })
        print(f"  {sid}: speak {st:6.2f}s -> {en:6.2f}s | action window {en:6.2f}s -> {en + pause_after:6.2f}s")
        cur_t = en + pause_after

    total_frames = int(round(cur_t * FPS))
    total_sec = total_frames / float(FPS)

    # Assemble mono VO
    vo_full = np.zeros(int(round(total_sec * SR)), dtype=np.float32)
    for st, arr in vo_chunks:
        i0 = int(round(st * SR))
        i1 = min(len(vo_full), i0 + len(arr))
        vo_full[i0:i1] += arr[: i1 - i0]
    vo_wav = os.path.join(OUT_DIR, "vo_lipsync.wav")
    ep03.write_wav_mono(vo_wav, vo_full)

    # Compute per-frame RMS mouth openness + cartoon speech gate (merges tiny <4-frame consonant dips,
    # closes mouth immediately on >=5-frame pauses and outside speech_windows!)
    spf = SR // FPS
    raw_rms = np.array([
        float(np.sqrt(np.mean(np.square(vo_full[f * spf : min(len(vo_full), (f + 1) * spf)]))))
        if f * spf < len(vo_full) else 0.0
        for f in range(total_frames)
    ])
    peak = max(0.02, float(np.percentile(raw_rms[raw_rms > 0.002], 95)))
    norm_rms = np.clip(raw_rms / peak, 0.0, 1.0)

    in_window = np.array([
        any(st <= (f + 0.5) / FPS <= en for st, en in speech_windows)
        for f in range(total_frames)
    ])
    raw_gate = in_window & (norm_rms > 0.055)

    # Bridge tiny consonant gaps (<= 4 frames) inside an active speech_window so mouth doesn't stutter,
    # while closing cleanly on deliberate breath pauses (>= 5 frames) and 100% outside speech_windows!
    gated = raw_gate.copy()
    f = 0
    while f < total_frames:
        if not gated[f] and in_window[f]:
            j = f
            while j < total_frames and not gated[j] and in_window[j]:
                j += 1
            if 0 < (j - f) <= 4 and f > 0 and gated[f - 1] and j < total_frames and gated[j]:
                gated[f:j] = True
            f = j
        else:
            f += 1

    mouth_levels = [round(float(norm_rms[i]) if gated[i] else 0.0, 3) for i in range(total_frames)]

    by_id = {s["id"]: s for s in segments}
    sfx_events = [
        ("pop.wav", 0.08, 0.50),
        # Action 1: walk_right after s01
        ("click-soft.wav", by_id["s01"]["endSec"] + 0.15, 0.42),
        ("click-soft.wav", by_id["s01"]["endSec"] + 0.55, 0.42),
        ("click-soft.wav", by_id["s01"]["endSec"] + 0.95, 0.42),
        # Action 2: 2.5D spin after s02
        ("whoosh-cinematic.wav", by_id["s02"]["endSec"] + 0.05, 0.52),
        ("sparkle.wav", by_id["s02"]["endSec"] + 1.05, 0.45),
        ("whoosh-cinematic.wav", by_id["s03"]["startSec"] - 0.18, 0.55),
        # s03 1.1T counter ping
        ("ping.wav", by_id["s03"]["startSec"] + 0.35, 0.46),
        # Action 3: Overheat + glitch + run_panic after s04!
        ("impact-bass-1.wav", by_id["s04"]["endSec"] + 0.02, 0.65),
        ("riser.wav", by_id["s04"]["endSec"] + 0.45, 0.48),
        # s06 5% active sparkle
        ("sparkle.wav", by_id["s06"]["startSec"] + 0.30, 0.50),
        ("ping.wav", by_id["s06"]["startSec"] + 1.10, 0.45),
        # Action 4: sit_idle after s07 + whip-pan + type_keyboard before s08!
        ("pop.wav", by_id["s07"]["endSec"] + 0.08, 0.45),
        ("whoosh-cinematic.wav", by_id["s08"]["startSec"] - 1.70, 0.55),
        ("click-soft.wav", by_id["s08"]["startSec"] - 1.05, 0.50),
        ("click-soft.wav", by_id["s08"]["startSec"] - 0.75, 0.50),
        ("click-soft.wav", by_id["s08"]["startSec"] - 0.45, 0.50),
        ("ping.wav", by_id["s08"]["startSec"] + 0.25, 0.45),
        # Finale dance + thumbs_right after s10!
        ("pop.wav", by_id["s10"]["endSec"] + 0.06, 0.52),
        ("chime.wav", by_id["s10"]["endSec"] + 1.05, 0.55),
    ]

    cmd = [FF, "-y", "-loglevel", "error", "-stream_loop", "-1", "-i", BED_WAV, "-i", vo_wav]
    filter_parts = [
        f"[0:a]aformat=sample_fmts=fltp:sample_rates={SR}:channel_layouts=stereo,atrim=0:{total_sec:.3f},volume=0.18,afade=t=in:st=0:d=0.5,afade=t=out:st={max(0.1, total_sec - 1.6):.3f}:d=1.6[bed]",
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
    fscript = os.path.join(WORK_DIR, "mix_lipsync_filter.txt")
    with open(fscript, "w", encoding="utf-8") as fh:
        fh.write(";\n".join(filter_parts))

    final_wav = os.path.join(OUT_DIR, "ergo_doc_lipsync_final.wav")
    cmd.extend(["-filter_complex_script", fscript, "-map", "[out]", "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", final_wav])
    subprocess.run(cmd, check=True)

    tl_path = r"E:\animacao-neon\ergo-short\public\doc_lipsync_timeline.json"
    with open(tl_path, "w", encoding="utf-8") as fh:
        json.dump({
            "fps": FPS,
            "totalFrames": total_frames,
            "totalSec": round(total_sec, 3),
            "segments": segments,
            "captions": captions,
            "mouthLevels": mouth_levels,
        }, fh, ensure_ascii=False)
    speaking_pct = 100.0 * np.mean(gated)
    print(f"LIPSYNC TIMELINE READY: {total_sec:.2f}s ({total_frames} frames), speaking frames={speaking_pct:.1f}% -> {final_wav}")

if __name__ == "__main__":
    main()

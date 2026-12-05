# Checkpoint — Amazon Ergo 3D + LIA (`@NUCLEO.LIA`)

Data: 2026-12-04

## Estado Atual Aprovado
- **Vídeo principal (Full HD 1080×1920 · 30 fps · 81,37s · 2.443 quadros):**
  - `output/amazon_ergo_documentario_lia_v2_lipsync_1080p.mp4` (147,8 MB, H.264 CRF 17, AAC 48kHz stereo, `max_volume: -1.5 dB`, `0` erros de decodificação)
  - Relatório de QA: `output/ergo_doc_lipsync_report.json` (`framing violations=0`, `lipsync violations=0`)
- **Cena 3D & Coreografia:**
  - `ergo_doc_hd.html` + `src/ergo_doc_hd.js`
  - 4 zonas 3D (Cofre Open-Weights, Router Giroscópico, Anfiteatro de 20 Monólitos com alerta de sobrecarga + ativação seletiva 5%, Torre Helicoidal 1M Tokens + AWS Trainium3)
  - 14 clipes de corpo 100% inteiro da LIA (`public/lia_full_meta.json`), sincronizados quadro a quadro com `seqRanges.json` e o envelope RMS da voz oficial `Callirrhoe` (`public/doc_lipsync_timeline.json`)
- **Áudio & Narração:**
  - `scripts/gen_doc_audio.py` (síntese `Callirrhoe` via chaves do `.env` de `D:\Utilitarios\MAscote_LIA`)
  - `scripts/rebuild_doc_lipsync_audio.py` (montagem com janelas silenciosas para ações + envelope 30 fps + sonoplastia)
- **Render & QA:**
  - `scripts/render_ergo_doc.py` (`--check` para validação rápida ou sem flags para render completo via pipe MJPEG -> FFmpeg)

## Outros Artefatos no Diretório
- `output/amazon_ergo_short.mp4`: protótipo inicial de 8s (sem LIA)
- `output/lia_ergo_15s_v2_270p.mp4`: teste rápido de 15s em 270×480
- `CREDITS.md`: fontes factuais do Amazon Ergo (AWS re:Invent dez/2026) e licenças CC0 (Poly Haven)

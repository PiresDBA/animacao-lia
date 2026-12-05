# Checkpoint — LIA Mascot Studio (`@nucleo-lia`)

## Checkpoint 2 — Motor da LIA 100% Animado + Short 3D IA Fuga + Publicador YouTube Multi-Idioma + Thumb Viral EN
Data: 2026-12-05

### Estado Atual Aprovado
- **Motor da LIA (`/` · `src/liaEngine.js`):**
  - Auditoria concluída: **0 imagens estáticas** e **0 clipes quebrados**.
  - **38 movimentos 100% animados** (sequências PNG oficiais com contagem exata de quadros + 10 vídeos MP4 720p integrados, incluindo borda superior `peek_top_down`, `mind_blown` e `eureka_idea`).
  - Upload de MP4 corrigido para nomes com caracteres Unicode (`encodeURIComponent` / `decodeURIComponent`).
- **Short 3D: A IA que Fugiu da Jaula só pra Colar na Prova (`short_ia_fuga.html` · `src/shortIaFuga.js`):**
  - 2m34s · 4 mundos 3D em Three.js + Telas Retina 3D sem sobreposição + 30 reações animadas da LIA + narração contínua (`ia_fuga_master_v5.wav`) + sonoplastia + modal de **Fontes Primárias Verificadas** (OpenAI, Hugging Face, METR, Redwood Research, CrowdStrike).
  - **Tela Thumb Inicial Viral em Inglês (High-CTR)**: integrada no **Frame 0 (`0.0s–0.90s`)** do Short (toggle `Thumb Viral: ON`), com preview ao vivo no modal, 4 presets agressivos em inglês (padrão `AI BROKE OUT / OF ITS CAGE / TO CHEAT!`), edição livre, exportação PNG `1080×1920` e envio direto para o YouTube (`1280×720` JPEG via `thumbnails.set`).
- **Publicador Seguro YouTube Data API v3 (`server.ts` + `youtubeI18n.ts`):**
  - Upload direto e assíncrono (`POST /api/youtube/upload` -> `202 { jobId }` + `GET /api/youtube/job/:jobId`) sem conversão bloqueante, com barra de progresso ao vivo e retorno imediato de `shortsUrl`, `studioUrl` e `translationsUrl`.
  - **Multi-idioma automático validado em produção** (vídeo de teste `Wr8jEUTSle8`): títulos e descrições localizados em **`pt-BR`, `en`, `es`** + 3 faixas de legendas sincronizadas `.srt` (**`pt-BR OK · en OK · es OK`**).
  - **Downloads diretos no modal**: `.srt` em PT-BR/EN/ES (`GET /api/youtube/srt/:lang`), narração dublada `.wav` em EN/ES via Gemini TTS (`POST /api/youtube/generate-dub`), e aplicação direta da Thumb Viral em vídeos já publicados (`POST /api/youtube/thumbnail`).
- **Segurança & Higiene para GitHub:**
  - Nenhuma credencial ou segredo versionado no repositório; leitura estrita via variáveis de ambiente no servidor (`GEMINI_API_KEY`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN` — listadas vazias em `.env.example`).
  - `.gitignore` atualizado cobrindo `.env*`, `.aistudio/`, `dist/`, `*client_secret*.json`, `*token*.json` e `output/*.mp4` (liberando todas as imagens, MP4s e WAVs da LIA em `public/` e `src/assets/` para o GitHub).

---

## Checkpoint 1 — Amazon Ergo 3D + LIA (`@NUCLEO.LIA`)

Data: 2026-12-04

### Estado Atual Aprovado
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

### Outros Artefatos no Diretório
- `output/amazon_ergo_short.mp4`: protótipo inicial de 8s (sem LIA)
- `output/lia_ergo_15s_v2_270p.mp4`: teste rápido de 15s em 270×480
- `CREDITS.md`: fontes factuais do Amazon Ergo (AWS re:Invent dez/2026) e licenças CC0 (Poly Haven)

# GRAPH_REPORT.md — Grafo de Arquitetura do Repositório (`LIA Mascot Studio`)

Gerado em: 2026-12-05 (mapa estrutural inicial; execute `graphify update .` localmente para regenerar o grafo AST completo).

## Resumo do Grafo
- **Nós principais:** 15 módulos centrais (5 entradas HTML, 6 módulos JS/TS de app, 2 módulos de servidor, 2 documentos de contrato/checkpoint)
- **Arestas mapeadas:** 24 dependências diretas (imports ES, chamadas REST `/api/*` e entregas de assets)

## Mapa de Comunidades (Módulos)

### 1. Backend Express + APIs (`server.ts`, `youtubeI18n.ts`)
- `server.ts`
  - **Importa:** `youtubeI18n.ts` (`buildSrtForLang`, `YOUTUBE_LOCALIZATIONS`, `DUB_SCRIPTS`), `@google/genai`, `express`, `vite`.
  - **Expõe LIA API:** `GET /api/lia/generated`, `POST /api/lia/upload`, `POST /api/lia/generate-image`, `POST /api/lia/generate-video`, `GET /api/lia/tts-status`, `POST /api/lia/tts`.
  - **Expõe YouTube API:** `GET /api/youtube/status`, `GET /api/youtube/check`, `POST /api/youtube/upload`, `GET /api/youtube/job/:jobId`, `POST /api/youtube/thumbnail`, `GET /api/youtube/srt/:lang`, `POST /api/youtube/generate-dub`.
  - **Lê Env (servidor):** `GEMINI_API_KEY`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`.

### 2. Short 3D IA Fuga + Publicador YouTube + Thumb Viral EN (`short_ia_fuga.html`, `src/shortIaFuga.js`, `src/shortIaAudio.js`, `src/shortIaFuga.css`)
- `short_ia_fuga.html` → carrega `src/shortIaFuga.js`.
- `src/shortIaFuga.js`
  - **Importa:** `three`, `EffectComposer`, `src/liaEngine.js` (`CLIP_MAP`, `LiaAssetEngine`), `src/shortIaAudio.js` (`SoundDirector`), `src/shortIaFuga.css`.
  - **Renderiza:** 4 mundos 3D + Telas Retina 3D (depth-cleared) + 30 reações da LIA + **Tela Thumb Inicial Viral EN** (`drawViralThumbCover`, Frame 0 `0.0s–0.90s` + preview/download PNG + upload JPEG).
  - **Chama APIs:** `/api/youtube/status`, `/api/youtube/upload`, `/api/youtube/job/:jobId`, `/api/youtube/thumbnail`, `/api/youtube/srt/:lang`, `/api/youtube/generate-dub`.
- `src/shortIaAudio.js`
  - **Chama APIs:** `/api/lia/tts-status`, `/api/lia/tts` (`ia_fuga_master_v5.wav`).

### 3. Motor da LIA 100% Animado (`index.html`, `src/studio.js`, `src/liaEngine.js`, `src/studio.css`)
- `index.html` → carrega `src/studio.js`.
- `src/studio.js` → importa `src/liaEngine.js`, chama `/api/lia/generated` e `/api/lia/upload`.
- `src/liaEngine.js` → define catálogo `CLIPS` / `CLIP_MAP` (38 clipes 100% animados, 0 estáticos), reconstrução de sprites, lip-sync e decodificação de MP4/PNG.

### 4. Gerador Omni 1.2 Flash (`gerador.html`, `src/generator.js`, `src/generator.css`)
- `gerador.html` → carrega `src/generator.js`.
- `src/generator.js` → chama `/api/lia/generate-image`, `/api/lia/generate-video`, `/api/lia/generated`.

### 5. Documentário Ergo 3D & Protótipo 8s (`ergo_doc_hd.html`, `src/ergo_doc_hd.js`, `short_8s.html`, `src/main.js`)
- `ergo_doc_hd.html` → `src/ergo_doc_hd.js` (cena 3D 4 zonas Amazon Ergo + LIA).
- `short_8s.html` → `src/main.js` (protótipo 8s).

## Fluxo de Dados Crítico (Publicação YouTube)
```text
shortIaFuga.js (WebM/MP4 + meta + Viral Thumb EN)
   ├── POST /api/youtube/upload ──► server.ts (202 jobId)
   │                                  ├── oauth2.googleapis.com/token (refresh)
   │                                  ├── googleapis.com/upload/youtube/v3/videos (resumable + localizations pt/en/es)
   │                                  └── googleapis.com/upload/youtube/v3/captions (SRT pt-BR, en, es via youtubeI18n.ts)
   ├── GET  /api/youtube/job/:jobId ──► polling ao vivo até status="done"
   ├── POST /api/youtube/thumbnail  ──► googleapis.com/upload/youtube/v3/thumbnails/set (1280x720 JPG)
   ├── GET  /api/youtube/srt/:lang  ──► download .srt (pt / en / es)
   └── POST /api/youtube/generate-dub ─► gemini-3.8-flash-lite-tts (.wav EN / ES)
```

# CONTRATO.md — Contrato Técnico do Projeto LIA Mascot Studio (`@nucleo-lia`)

Última atualização: 2026-12-05

## 1. Propósito do Sistema
O **LIA Mascot Studio** é o estúdio de produção 3D, animação da mascote **LIA** e publicação automatizada no YouTube Shorts para o canal **`@nucleo-lia`**.

## 2. Leitura Obrigatória para Agentes (Grafo de Conhecimento)
Antes de varrer arquivos avulsos, consulte nesta ordem:
1. `graphify-out/GRAPH_REPORT.md` (mapa de módulos, rotas e dependências).
2. `AGENT.md` (regras operacionais e fluxo de build/verificação).
3. `CHECKPOINT.md` (último estado aprovado em produção).

Sempre que alterar arquitetura, páginas, módulos ou rotas da API, atualize este contrato e execute localmente:
```bash
graphify update .
```

## 3. Invariantes Não Negociáveis
1. **Motor da LIA 100% Animado (`src/liaEngine.js`):**
   - **Proibido manter imagens estáticas** como movimento no catálogo da LIA.
   - Todos os 38 movimentos ativos são sequências PNG animadas (com contagem exata de quadros verificada) ou vídeos MP4 720p com movimento real (incluindo bordas como `peek_top_down`, `mind_blown` e `eureka_idea`).
   - Uploads de MP4 via `/api/lia/upload` devem preservar compatibilidade com nomes contendo caracteres Unicode (`encodeURIComponent` / `decodeURIComponent`).
2. **Short 3D: IA Fuga (`short_ia_fuga.html` + `src/shortIaFuga.js` + `src/shortIaAudio.js`):**
   - Duração total sincronizada ao master de narração (`ia_fuga_master_v5.wav` · ~2m34s · clock travado no `AudioContext`).
   - Telas Retina 3D renderizadas em passe separado com `clearDepth()` para garantir zero sobreposição por partículas/efeitos 3D.
   - Todas as afirmações factuais mantêm fontes primárias verificadas visíveis na tela e no modal (`OpenAI`, `Hugging Face`, `METR`, `Redwood Research`, `CrowdStrike`).
   - **Tela Thumb Inicial Viral em Inglês**: ativada por padrão no Frame 0 (`0.0s–0.90s`), com 4 presets agressivos em inglês (padrão `AI BROKE OUT / OF ITS CAGE / TO CHEAT!`), edição livre, exportação PNG `1080×1920` e envio JPEG `1280×720` via API.
3. **Publicação no YouTube (`server.ts` + `youtubeI18n.ts`):**
   - Envio direto e assíncrono (`POST /api/youtube/upload` → `202 { jobId }` + polling em `GET /api/youtube/job/:jobId`), **sem transcodificação bloqueante em `ffmpeg`** (YouTube aceita `video/webm` nativamente).
   - Envio automático de `localizations` (título + descrição em `pt-BR`, `en`, `es`) e 3 faixas de legendas sincronizadas `.srt` (`pt-BR`, `en`, `es`) via `captions.insert`.
   - Envio da Thumb Viral via `POST /api/youtube/thumbnail` (`thumbnails.set`, validando ID, MIME `image/jpeg|png` e limite de 2 MB).
   - Como a API pública do YouTube não possui endpoint para upload automático de faixas de áudio dublado, o servidor disponibiliza geração/download em 1 clique das narrações `.wav` em inglês e espanhol (`POST /api/youtube/generate-dub` via `gemini-3.8-flash-lite-tts`).
4. **Segurança & Segredos:**
   - **Nunca** versionar chaves, tokens ou JSONs OAuth no repositório.
   - Credenciais são lidas exclusivamente de `process.env` no servidor (`GEMINI_API_KEY`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`), documentadas vazias apenas em `.env.example`.
   - `.gitignore` deve manter bloqueados `.env*`, `.aistudio/`, `dist/`, `*client_secret*.json`, `*token*.json` e `output/*.mp4`, mantendo liberados todos os assets da LIA (imagens, MP4s e WAVs) em `public/` e `src/assets/`.
   - Nenhuma publicação ou mutação no YouTube ocorre sem confirmação explícita do usuário no modal.

## 4. Mapa de Endpoints do Servidor (`server.ts` · Porta 3000)
| Rota | Método | Função |
| --- | --- | --- |
| `/api/lia/generated` | `GET` | Lista clipes gerados/enviados em `public/generated` |
| `/api/lia/upload` | `POST` | Upload seguro de MP4 da LIA para `public/generated` |
| `/api/lia/generate-image` | `POST` | Gera keyframe de referência (`gemini-3.1-flash-lite-image`) |
| `/api/lia/generate-video` | `POST` | Gera clipe de vídeo (`gemini-omni-1.2-flash`) |
| `/api/lia/tts-status` | `GET` | Lista narrações `.wav` em cache |
| `/api/lia/tts` | `POST` | Gera e faz cache da narração PT-BR (`gemini-3.8-flash-lite-tts`) |
| `/api/youtube/status` | `GET` | Verifica se os Secrets do YouTube estão configurados |
| `/api/youtube/check` | `GET` | Valida renovação do token OAuth no servidor (sem expor segredos) |
| `/api/youtube/upload` | `POST` | Inicia job assíncrono de upload + localizações + legendas PT/EN/ES |
| `/api/youtube/job/:jobId` | `GET` | Consulta progresso e URLs finais do upload (`shortsUrl`, `studioUrl`, `translationsUrl`) |
| `/api/youtube/thumbnail` | `POST` | Envia miniatura viral (`JPG/PNG <= 2 MB`) via `thumbnails.set` |
| `/api/youtube/srt/:lang` | `GET` | Download direto das legendas sincronizadas (`pt`, `en`, `es`) |
| `/api/youtube/generate-dub` | `POST` | Gera/baixa narração dublada `.wav` em `en` ou `es` |

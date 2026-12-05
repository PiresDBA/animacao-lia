# AGENT.md — Guia Rápido para Agentes de Código

## Fluxo Obrigatório de Leitura (Comece por Aqui)
1. Leia `graphify-out/GRAPH_REPORT.md` para obter o mapa completo de módulos, entradas HTML, rotas Express e dependências sem gastar contexto lendo arquivos desnecessários.
2. Leia `CONTRATO.md` para respeitar todos os invariantes técnicos e de segurança.
3. Leia `CHECKPOINT.md` para saber o último marco validado.

## Atualização do Grafo (`graphify`)
Sempre que adicionar/remover módulos, rotas da API ou alterar responsabilidades principais:
```bash
graphify update .
```
Isso sincroniza `graphify-out/graph.json` e `graphify-out/GRAPH_REPORT.md` com o estado atual do código.

## Arquitetura em 30 Segundos
- **Runtime:** Vite MPA + servidor Express TypeScript (`server.ts` na porta `3000`, `npm run dev` executa `tsx server.ts`).
- **Páginas Principais:**
  - `index.html` → `src/studio.js` + `src/liaEngine.js` (Motor da LIA, 38 clipes 100% animados, 0 estáticos).
  - `short_ia_fuga.html` → `src/shortIaFuga.js` + `src/shortIaAudio.js` + `src/liaEngine.js` (Short 3D 2m34s + Thumb Viral EN + Modal de Publicação YouTube).
  - `gerador.html` → `src/generator.js` (Gerador de poses/clipes Omni 1.2 Flash).
  - `ergo_doc_hd.html` → `src/ergo_doc_hd.js` (Documentário 3D Amazon Ergo).
  - `short_8s.html` → `src/main.js` (Protótipo Short 8s).
- **Backend & Internacionalização:**
  - `server.ts`: rotas `/api/lia/*` e `/api/youtube/*` + middleware Vite em dev / `dist/` em produção.
  - `youtubeI18n.ts`: 27 cues sincronizados (`SHORT_IA_FUGA_CUES`), gerador SRT (`buildSrtForLang`), localizações `YOUTUBE_LOCALIZATIONS` (`en`, `es`) e roteiros de dublagem `DUB_SCRIPTS` (`en`, `es`).

## Comandos de Verificação
```bash
npm run build   # Compila todas as entradas MPA via Vite
npm run lint    # Verifica sintaxe JS em todos os módulos src/*.js
```

## Regras Críticas para Qualquer Edição
- Nunca introduza imagens estáticas no catálogo de movimentos do `src/liaEngine.js`.
- Nunca bloqueie requisições HTTP em `/api/youtube/upload` com transcodificação síncrona; preserve o padrão assíncrono (`202 { jobId }` + polling).
- Nunca grave ou exponha credenciais/chaves fora de `process.env` no servidor.
- Mantenha a Thumb Inicial Viral em inglês editável e compatível com Frame 0 (9:16) e YouTube API (16:9 `1280×720` JPEG).

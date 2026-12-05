import express from "express";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { buildSrtForLang, YOUTUBE_LOCALIZATIONS, DUB_SCRIPTS } from "./youtubeI18n.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";
const GENERATED_DIR = path.resolve(__dirname, "public", "generated");
const NARRATION_DIR = path.resolve(__dirname, "public", "generated", "narration");
const LIA_REF_URL =
  "https://raw.githubusercontent.com/PiresDBA/animacao-lia/main/ergo-short/public/lia-seq/stand/f_01.png";

const ALLOWED_IMAGE_ASPECTS = new Set(["9:16", "16:9", "1:1", "3:4"]);
const ALLOWED_VIDEO_ASPECTS = new Set(["9:16", "16:9"]);
const ALLOWED_DURATIONS = new Set(["3s", "4s", "5s", "6s"]);
const ALLOWED_RESOLUTIONS = new Set(["360p", "720p"]);
const SAFE_FILENAME_RE = /^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|mp4|webm)$/;

// Dedicated v1beta TTS client (speechMetadata & speechConfig require v1beta)
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

let cachedRefBase64: string | null = null;

function sanitizeId(raw: unknown): string {
  const s = String(raw ?? "lia_clip")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 40);
  return s || "lia_clip";
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Chave GEMINI_API_KEY não encontrada no servidor. Configure sua chave paga em Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function getLiaReferenceBase64(): Promise<string> {
  if (cachedRefBase64) return cachedRefBase64;
  const res = await fetch(LIA_REF_URL);
  if (!res.ok) {
    throw new Error(`Falha ao carregar imagem de referência da LIA (${res.status}).`);
  }
  const arrBuf = await res.arrayBuffer();
  cachedRefBase64 = Buffer.from(arrBuf).toString("base64");
  return cachedRefBase64;
}

function extractApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Limite de cota atingido (429). Verifique se a chave selecionada em Settings > Secrets possui faturamento ativo.",
    };
  }
  if (raw.includes("403") || raw.includes("PERMISSION_DENIED") || raw.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message:
        "Permissão negada ou chave inválida. Verifique sua chave paga em Settings > Secrets.",
    };
  }
  return { status: 500, message: raw };
}

function extractImageFromInteraction(interaction: any): { data: string; mimeType: string } | null {
  if (interaction?.output_image?.data) {
    return {
      data: interaction.output_image.data,
      mimeType: interaction.output_image.mime_type || "image/png",
    };
  }
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    if (step?.type === "model_output" && Array.isArray(step.content)) {
      const part = step.content.find((c: any) => c?.type === "image" && c?.data);
      if (part) {
        return { data: part.data, mimeType: part.mime_type || "image/png" };
      }
    }
  }
  return null;
}

function extractVideoFromInteraction(
  interaction: any
): { data?: string; uri?: string; mimeType: string } | null {
  if (interaction?.output_video && (interaction.output_video.data || interaction.output_video.uri)) {
    return {
      data: interaction.output_video.data,
      uri: interaction.output_video.uri,
      mimeType: interaction.output_video.mime_type || "video/mp4",
    };
  }
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    if (step?.type === "model_output" && Array.isArray(step.content)) {
      const part = step.content.find((c: any) => c?.type === "video" && (c?.data || c?.uri));
      if (part) {
        return { data: part.data, uri: part.uri, mimeType: part.mime_type || "video/mp4" };
      }
    }
  }
  return null;
}

async function ensureGeneratedDir() {
  await fs.mkdir(GENERATED_DIR, { recursive: true });
  await fs.mkdir(NARRATION_DIR, { recursive: true });
}

async function startServer() {
  await ensureGeneratedDir();

  const app = express();
  app.use(express.json({ limit: "25mb" }));

  // Serve generated PNG keyframes and 4s MP4 clips immediately in dev & prod
  app.use("/generated", express.static(GENERATED_DIR));

  // List persisted generated images & 4s videos
  app.get("/api/lia/generated", async (_req, res) => {
    try {
      await ensureGeneratedDir();
      const entries = await fs.readdir(GENERATED_DIR);
      const items = [];
      for (const filename of entries) {
        if (!SAFE_FILENAME_RE.test(filename)) continue;
        const full = path.join(GENERATED_DIR, filename);
        const stat = await fs.stat(full);
        if (!stat.isFile()) continue;
        const ext = path.extname(filename).toLowerCase();
        items.push({
          filename,
          url: `/generated/${filename}`,
          type: ext === ".mp4" || ext === ".webm" ? "video" : "image",
          sizeBytes: stat.size,
          createdAt: stat.mtimeMs,
        });
      }
      items.sort((a, b) => b.createdAt - a.createdAt);
      res.json({ items });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Upload user-generated MP4/WebM/PNG/JPG clips directly into public/generated
  app.post(
    "/api/lia/upload",
    express.raw({
      type: "*/*",
      limit: "100mb",
    }),
    async (req, res) => {
      try {
        const headerRaw = String(req.headers["x-upload-filename"] || "clip_custom.mp4");
        let rawName = headerRaw;
        try {
          rawName = decodeURIComponent(headerRaw);
        } catch {
          rawName = headerRaw;
        }
        const ext = path.extname(rawName).toLowerCase() || ".mp4";
        const allowedExts = new Set([".mp4", ".webm", ".png", ".jpg", ".jpeg", ".webp"]);
        if (!allowedExts.has(ext)) {
          res.status(400).json({ error: "Formato não suportado. Use MP4 ou WebM." });
          return;
        }
        const buf = req.body;
        if (!Buffer.isBuffer(buf) || buf.length === 0) {
          res.status(400).json({ error: "Arquivo vazio." });
          return;
        }
        const base = sanitizeId(path.basename(rawName, ext));
        const filename = `upload_${base}_${Date.now()}${ext}`;
        await ensureGeneratedDir();
        await fs.writeFile(path.join(GENERATED_DIR, filename), buf);
        res.json({
          filename,
          url: `/generated/${filename}`,
          type: ext === ".mp4" || ext === ".webm" ? "video" : "image",
          sizeBytes: buf.length,
        });
      } catch (err) {
        const { status, message } = extractApiError(err);
        res.status(status).json({ error: message });
      }
    }
  );

  // Delete a generated asset safely
  app.delete("/api/lia/generated/:filename", async (req, res) => {
    try {
      const filename = req.params.filename;
      if (!SAFE_FILENAME_RE.test(filename)) {
        res.status(400).json({ error: "Nome de arquivo inválido." });
        return;
      }
      const target = path.join(GENERATED_DIR, filename);
      await fs.unlink(target);
      res.json({ deleted: filename });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Step 1: Generate a full-body Chroma Green reference keyframe of LIA using gemini-3.1-flash-lite-image
  app.post("/api/lia/generate-image", async (req, res) => {
    try {
      const {
        presetId = "custom",
        prompt,
        aspectRatio = "9:16",
        useReference = true,
      } = req.body ?? {};

      if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 3000) {
        res.status(400).json({ error: "Prompt de imagem inválido ou vazio." });
        return;
      }
      const safeAspect = ALLOWED_IMAGE_ASPECTS.has(aspectRatio) ? aspectRatio : "9:16";
      const safeId = sanitizeId(presetId);

      const ai = getAiClient();
      const input = useReference
        ? [
            {
              type: "image" as const,
              data: await getLiaReferenceBase64(),
              mime_type: "image/png",
            },
            {
              type: "text" as const,
              text: prompt.trim(),
            },
          ]
        : prompt.trim();

      const interaction = await ai.interactions.create({
        model: "gemini-3.1-flash-lite-image",
        input,
        response_modalities: ["image", "text"],
        generation_config: {
          image_config: {
            aspect_ratio: safeAspect,
          },
        },
      });

      const img = extractImageFromInteraction(interaction);
      if (!img) {
        res.status(502).json({
          error:
            "O modelo não retornou imagem nesta tentativa. Ajuste o prompt e tente novamente.",
          text: interaction.output_text || "",
        });
        return;
      }

      const ext = img.mimeType.includes("jpeg") || img.mimeType.includes("jpg") ? "jpg" : "png";
      const filename = `${safeId}_ref_${Date.now()}.${ext}`;
      const outPath = path.join(GENERATED_DIR, filename);
      await fs.writeFile(outPath, Buffer.from(img.data, "base64"));

      res.json({
        filename,
        imageUrl: `/generated/${filename}`,
        mimeType: img.mimeType,
        aspectRatio: safeAspect,
        model: "gemini-3.1-flash-lite-image",
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Step 2: Generate a cheap 4-second video using gemini-omni-1.2-flash (Omni 1.2 Flash)
  app.post("/api/lia/generate-video", async (req, res) => {
    try {
      const {
        presetId = "custom",
        prompt,
        aspectRatio = "9:16",
        duration = "4s",
        resolution = "360p",
        imageFilename = "",
      } = req.body ?? {};

      if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 3000) {
        res.status(400).json({ error: "Prompt de vídeo inválido ou vazio." });
        return;
      }

      const safeAspect = ALLOWED_VIDEO_ASPECTS.has(aspectRatio) ? aspectRatio : "9:16";
      const safeDuration = ALLOWED_DURATIONS.has(duration) ? duration : "4s";
      const safeResolution = ALLOWED_RESOLUTIONS.has(resolution) ? resolution : "360p";
      const safeId = sanitizeId(presetId);

      // Use the freshly generated pose keyframe if provided; otherwise fall back to LIA's official stand/f_01.png
      let refBase64: string;
      let refMime = "image/png";
      if (typeof imageFilename === "string" && SAFE_FILENAME_RE.test(imageFilename) && !imageFilename.endsWith(".mp4")) {
        const imgPath = path.join(GENERATED_DIR, imageFilename);
        const buf = await fs.readFile(imgPath);
        refBase64 = buf.toString("base64");
        refMime = imageFilename.endsWith(".jpg") || imageFilename.endsWith(".jpeg")
          ? "image/jpeg"
          : "image/png";
      } else {
        refBase64 = await getLiaReferenceBase64();
      }

      const ai = getAiClient();
      const interaction = await ai.interactions.create(
        {
          model: "gemini-omni-1.2-flash",
          input: [
            {
              type: "image",
              mime_type: refMime,
              data: refBase64,
            },
            {
              type: "text",
              text: prompt.trim(),
            },
          ],
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: "video",
            aspect_ratio: safeAspect,
            duration: safeDuration,
            resolution: safeResolution,
          },
        } as any,
        { timeout: 300000 }
      );

      const videoPart = extractVideoFromInteraction(interaction);
      if (!videoPart) {
        res.status(502).json({
          error:
            "O Omni 1.2 Flash não retornou vídeo nesta tentativa. Tente novamente com um prompt mais simples.",
        });
        return;
      }

      let videoBuffer: Buffer;
      if (videoPart.data) {
        videoBuffer = Buffer.from(videoPart.data, "base64");
      } else if (videoPart.uri) {
        const apiKey = process.env.GEMINI_API_KEY || "";
        const dlRes = await fetch(videoPart.uri, {
          headers: apiKey ? { "x-goog-api-key": apiKey } : undefined,
        });
        if (!dlRes.ok) {
          throw new Error(`Falha ao baixar vídeo gerado (${dlRes.status}).`);
        }
        videoBuffer = Buffer.from(await dlRes.arrayBuffer());
      } else {
        throw new Error("Vídeo retornado sem dados binários.");
      }

      const filename = `${safeId}_${safeDuration}_${safeResolution}_${Date.now()}.mp4`;
      const outPath = path.join(GENERATED_DIR, filename);
      await fs.writeFile(outPath, videoBuffer);

      res.json({
        filename,
        videoUrl: `/generated/${filename}`,
        duration: safeDuration,
        resolution: safeResolution,
        aspectRatio: safeAspect,
        model: "gemini-omni-1.2-flash",
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // --------------------------------------------------------------------------
  // GET /api/lia/tts-status — list cached narration WAV files
  // --------------------------------------------------------------------------
  app.get("/api/lia/tts-status", async (_req, res) => {
    try {
      await fs.mkdir(NARRATION_DIR, { recursive: true });
      const files = await fs.readdir(NARRATION_DIR);
      const cached: Record<string, string> = {};
      for (const f of files) {
        if (f.endsWith(".wav")) {
          const id = f.replace(/\.wav$/i, "");
          cached[id] = `/generated/narration/${f}`;
        }
      }
      res.json({ cached });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // --------------------------------------------------------------------------
  // POST /api/lia/tts — generate & cache Brazilian Portuguese narration WAV
  // using gemini-3.8-flash-lite-tts (Kore voice for LIA)
  // --------------------------------------------------------------------------
  app.post("/api/lia/tts", async (req, res) => {
    try {
      const { segmentId, text, style, voiceName } = req.body ?? {};
      if (!text || typeof text !== "string" || text.trim().length < 2) {
        res.status(400).json({ error: "Texto para narração é obrigatório." });
        return;
      }

      const safeId = sanitizeId(segmentId || "seg");
      const filename = `${safeId}.wav`;
      const outPath = path.join(NARRATION_DIR, filename);

      // Return cached WAV immediately if already generated
      try {
        const st = await fs.stat(outPath);
        if (st.size > 1000) {
          res.json({
            segmentId: safeId,
            audioUrl: `/generated/narration/${filename}`,
            cached: true,
          });
          return;
        }
      } catch {
        // Not cached yet; generate below
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "Chave GEMINI_API_KEY não configurada no servidor.",
        });
        return;
      }

      const safeVoice = "Kore";
      // Lock ONE single uniform voice persona across all segments so LIA never changes timbre/voice between acts
      const LOCKED_LIA_STYLE =
        "Narradora jovem brasileira única e consistente em português do Brasil, voz feminina clara, natural, envolvente e estável do início ao fim, ritmo de apresentadora de documentário de tecnologia";

      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: text.trim(),
                speechMetadata: {
                  style: LOCKED_LIA_STYLE,
                },
              },
            ],
          },
        ] as any,
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: safeVoice },
            },
          },
        } as any,
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({
          error: "O modelo TTS não retornou áudio nesta tentativa.",
        });
        return;
      }

      // Unary response from gemini-3.8-flash-lite-tts is a complete WAV file
      const wavBuffer = Buffer.from(base64Audio, "base64");
      await fs.writeFile(outPath, wavBuffer);

      res.json({
        segmentId: safeId,
        audioUrl: `/generated/narration/${filename}`,
        cached: false,
        model: "gemini-3.8-flash-lite-tts",
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // --------------------------------------------------------------------------
  // YouTube Data API v3 Fast Direct Async Upload + Multi-Language Captions/Localizations
  // (Reads credentials ONLY from process.env; zero blocking ffmpeg transcoding!)
  // --------------------------------------------------------------------------
  const ALLOWED_PRIVACY = new Set(["private", "unlisted", "public"]);

  interface YoutubeUploadJob {
    id: string;
    status: "running" | "done" | "error";
    step: string;
    progress: number;
    createdAt: number;
    result?: {
      videoId: string;
      privacyStatus: string;
      shortsUrl: string;
      studioUrl: string;
      translationsUrl: string;
      format: string;
      sizeBytes: number;
      localizations: string[];
      captions: Array<{ lang: string; label: string; ok: boolean; error?: string }>;
    };
    error?: string;
  }

  const youtubeJobs = new Map<string, YoutubeUploadJob>();

  function pruneOldYoutubeJobs() {
    const cutoff = Date.now() - 20 * 60 * 1000;
    for (const [id, job] of youtubeJobs.entries()) {
      if (job.createdAt < cutoff) youtubeJobs.delete(id);
    }
  }

  function cleanSecretValue(raw: string | undefined, jsonKey: "client_id" | "client_secret" | "refresh_token"): string {
    let v = (raw || "").trim();
    if (!v) return "";
    // If the user pasted an entire JSON file (e.g. client_secret.json or token.json), extract the target field
    if (v.startsWith("{")) {
      try {
        const parsed = JSON.parse(v) as Record<string, any>;
        const container = parsed.installed || parsed.web || parsed;
        if (typeof container?.[jsonKey] === "string") {
          v = container[jsonKey].trim();
        }
      } catch {
        // Not valid JSON; continue stripping line/quote artifacts below
      }
    }
    // If the user pasted a JSON key-value line like `"client_secret": "GOCSPX-...",`
    const kvMatch = v.match(new RegExp(`^["']?${jsonKey}["']?\\s*:\\s*(.+)$`, "i"));
    if (kvMatch) {
      v = kvMatch[1].trim();
    }
    // Strip trailing commas/semicolons and surrounding quotes
    v = v.replace(/[,;]+$/, "").trim();
    v = v.replace(/^["']+/, "").replace(/["']+$/, "").trim();
    return v;
  }

  function getYoutubeEnvCredentials() {
    const clientId = cleanSecretValue(process.env.YOUTUBE_CLIENT_ID, "client_id");
    const clientSecret = cleanSecretValue(process.env.YOUTUBE_CLIENT_SECRET, "client_secret");
    const refreshToken = cleanSecretValue(process.env.YOUTUBE_REFRESH_TOKEN, "refresh_token");
    return {
      configured: Boolean(clientId && clientSecret && refreshToken),
      clientId,
      clientSecret,
      refreshToken,
    };
  }

  function diagnoseYoutubeCredentialFormat(creds: {
    clientId: string;
    clientSecret: string;
    refreshToken: string;
  }): string | null {
    if (!creds.clientId || !creds.clientSecret || !creds.refreshToken) {
      return "Faltam um ou mais Secrets (YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN).";
    }
    if (
      creds.clientSecret.endsWith(".apps.googleusercontent.com") &&
      !creds.clientId.endsWith(".apps.googleusercontent.com")
    ) {
      return "YOUTUBE_CLIENT_ID e YOUTUBE_CLIENT_SECRET parecem estar trocados em Settings > Secrets.";
    }
    if (!creds.clientId.endsWith(".apps.googleusercontent.com")) {
      return "YOUTUBE_CLIENT_ID não termina com .apps.googleusercontent.com — confira o valor em Settings > Secrets.";
    }
    if (creds.clientSecret === creds.clientId || creds.clientSecret === creds.refreshToken) {
      return "YOUTUBE_CLIENT_SECRET está igual a outro campo — cole o valor de client_secret do arquivo JSON do Google.";
    }
    return null;
  }

  async function refreshYoutubeAccessToken(creds: {
    clientId: string;
    clientSecret: string;
    refreshToken: string;
  }): Promise<string> {
    const formatIssue = diagnoseYoutubeCredentialFormat(creds);
    if (formatIssue) {
      throw new Error(formatIssue);
    }
    const body = new URLSearchParams({
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      refresh_token: creds.refreshToken,
      grant_type: "refresh_token",
    });
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const data = (await res.json().catch(() => ({}))) as any;
    if (!res.ok || !data?.access_token) {
      const reason = data?.error_description || data?.error || `HTTP ${res.status}`;
      if (String(reason).toLowerCase().includes("client secret is invalid")) {
        throw new Error(
          "O Google recusou o YOUTUBE_CLIENT_SECRET (inválido ou diferente do Client ID). Abra Settings > Secrets e cole apenas o valor exato de client_secret (ex.: GOCSPX-..., sem aspas) do mesmo projeto OAuth no Google Cloud."
        );
      }
      throw new Error(`Falha ao renovar token do YouTube (${reason}). Verifique os Secrets no servidor.`);
    }
    return String(data.access_token);
  }

  async function uploadYoutubeCaptionTrack(
    accessToken: string,
    videoId: string,
    language: string,
    name: string,
    srtText: string
  ): Promise<{ ok: boolean; error?: string }> {
    const boundary = `lia_srt_${crypto.randomBytes(8).toString("hex")}`;
    const snippetJson = JSON.stringify({
      snippet: {
        videoId,
        language,
        name,
        isDraft: false,
      },
    });
    const multipartBody = [
      `--${boundary}`,
      "Content-Type: application/json; charset=UTF-8",
      "",
      snippetJson,
      `--${boundary}`,
      "Content-Type: application/octet-stream",
      "",
      srtText,
      `--${boundary}--`,
      "",
    ].join("\r\n");

    const res = await fetch(
      "https://www.googleapis.com/upload/youtube/v3/captions?uploadType=multipart&part=snippet&sync=false",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": `multipart/related; boundary=${boundary}`,
        },
        body: Buffer.from(multipartBody, "utf8"),
      }
    );
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as any;
      const msg = errData?.error?.message || `HTTP ${res.status}`;
      return { ok: false, error: String(msg).slice(0, 140) };
    }
    return { ok: true };
  }

  app.get("/api/youtube/status", (_req, res) => {
    const { configured } = getYoutubeEnvCredentials();
    res.json({ configured });
  });

  // Safe non-secret verification of YouTube OAuth credentials on the server
  app.get("/api/youtube/check", async (_req, res) => {
    const creds = getYoutubeEnvCredentials();
    if (!creds.configured) {
      res.json({ configured: false, valid: false, hint: "Secrets do YouTube não configurados." });
      return;
    }
    const formatIssue = diagnoseYoutubeCredentialFormat(creds);
    if (formatIssue) {
      res.json({ configured: true, valid: false, hint: formatIssue });
      return;
    }
    try {
      await refreshYoutubeAccessToken(creds);
      res.json({ configured: true, valid: true });
    } catch (err) {
      res.json({
        configured: true,
        valid: false,
        hint: err instanceof Error ? err.message : "Erro ao validar token do YouTube.",
      });
    }
  });

  app.get("/api/youtube/job/:jobId", (req, res) => {
    const jobId = String(req.params.jobId || "");
    if (!/^[a-f0-9-]{8,40}$/i.test(jobId)) {
      res.status(400).json({ error: "ID de envio inválido." });
      return;
    }
    const job = youtubeJobs.get(jobId);
    if (!job) {
      res.status(404).json({ error: "Tarefa de envio não encontrada ou expirada." });
      return;
    }
    res.json(job);
  });

  // --------------------------------------------------------------------------
  // Chunked YouTube Resumable Upload (4 MB chunks -> bypasses HTTP 413 proxy limits!)
  // --------------------------------------------------------------------------
  const CHUNK_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB (exact multiple of 256 KB required by YouTube)
  const MAX_CHUNKED_VIDEO_BYTES = 1024 * 1024 * 1024; // 1 GB max

  interface YoutubeChunkSession {
    id: string;
    uploadLocation: string;
    accessToken: string;
    totalSize: number;
    uploadedBytes: number;
    mimeType: string;
    formatLabel: string;
    privacyStatus: string;
    publishMultiLang: boolean;
    appliedLocalizations: string[];
    createdAt: number;
  }

  const youtubeChunkSessions = new Map<string, YoutubeChunkSession>();

  function pruneOldChunkSessions() {
    const cutoff = Date.now() - 30 * 60 * 1000;
    for (const [id, sess] of youtubeChunkSessions.entries()) {
      if (sess.createdAt < cutoff) youtubeChunkSessions.delete(id);
    }
  }

  function resolveVideoMime(rawMime: string, filename = ""): { mime: string; label: string } {
    const m = String(rawMime || "").toLowerCase();
    const f = String(filename || "").toLowerCase();
    if (m.includes("mp4") || f.endsWith(".mp4") || f.endsWith(".m4v")) {
      return { mime: "video/mp4", label: "MP4" };
    }
    if (m.includes("quicktime") || f.endsWith(".mov")) {
      return { mime: "video/quicktime", label: "MOV" };
    }
    if (m.includes("x-matroska") || f.endsWith(".mkv")) {
      return { mime: "video/x-matroska", label: "MKV" };
    }
    if (m.includes("avi") || f.endsWith(".avi")) {
      return { mime: "video/x-msvideo", label: "AVI" };
    }
    return { mime: "video/webm", label: "WebM (nativo YouTube)" };
  }

  app.post("/api/youtube/upload/init", async (req, res) => {
    try {
      pruneOldChunkSessions();
      const creds = getYoutubeEnvCredentials();
      if (!creds.configured) {
        res.status(503).json({
          error:
            "Credenciais do YouTube não configuradas no servidor. Adicione YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET e YOUTUBE_REFRESH_TOKEN em Settings > Secrets.",
        });
        return;
      }

      const body = req.body ?? {};
      const title = String(body.title || "").trim().slice(0, 100);
      if (title.length < 3) {
        res.status(400).json({ error: "O título do vídeo deve ter pelo menos 3 caracteres." });
        return;
      }
      const totalSize = Number(body.totalSize || 0);
      if (!Number.isInteger(totalSize) || totalSize < 1024 || totalSize > MAX_CHUNKED_VIDEO_BYTES) {
        res.status(400).json({ error: "Tamanho de vídeo inválido (mínimo 1 KB, máximo 1 GB)." });
        return;
      }

      const description = String(body.description || "").trim().slice(0, 5000);
      const privacyStatus = ALLOWED_PRIVACY.has(body.privacyStatus)
        ? String(body.privacyStatus)
        : "private";
      const publishMultiLang = body.publishMultiLang !== false;
      const tags = Array.isArray(body.tags)
        ? body.tags
            .map((t: unknown) => String(t).trim().slice(0, 40))
            .filter(Boolean)
            .slice(0, 25)
        : ["Shorts", "IA", "Tecnologia"];

      const { mime: uploadMime, label: formatLabel } = resolveVideoMime(
        String(body.mimeType || ""),
        String(body.filename || "")
      );

      const accessToken = await refreshYoutubeAccessToken(creds);
      const snippetPayload: any = {
        snippet: {
          title,
          description,
          tags,
          categoryId: "28", // Science & Technology
          defaultLanguage: "pt-BR",
          defaultAudioLanguage: "pt-BR",
        },
        status: {
          privacyStatus,
          selfDeclaredMadeForKids: false,
        },
      };

      const parts = ["snippet", "status"];
      const appliedLocalizations = ["pt-BR"];
      if (publishMultiLang) {
        parts.push("localizations");
        snippetPayload.localizations = {
          en: YOUTUBE_LOCALIZATIONS.en,
          es: YOUTUBE_LOCALIZATIONS.es,
        };
        appliedLocalizations.push("en", "es");
      }

      const initRes = await fetch(
        `https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=${parts.join(",")}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json; charset=UTF-8",
            "X-Upload-Content-Length": String(totalSize),
            "X-Upload-Content-Type": uploadMime,
          },
          body: JSON.stringify(snippetPayload),
        }
      );

      if (!initRes.ok) {
        const errText = await initRes.text().catch(() => "");
        res.status(initRes.status >= 400 && initRes.status < 600 ? initRes.status : 502).json({
          error: `YouTube recusou o início do upload (${initRes.status}): ${errText.slice(0, 260)}`,
        });
        return;
      }

      const uploadLocation = initRes.headers.get("location") || "";
      if (!uploadLocation.startsWith("https://www.googleapis.com/")) {
        res.status(502).json({ error: "URL de upload resumable inválida retornada pelo YouTube." });
        return;
      }

      const uploadId = crypto.randomUUID();
      youtubeChunkSessions.set(uploadId, {
        id: uploadId,
        uploadLocation,
        accessToken,
        totalSize,
        uploadedBytes: 0,
        mimeType: uploadMime,
        formatLabel,
        privacyStatus,
        publishMultiLang,
        appliedLocalizations,
        createdAt: Date.now(),
      });

      res.json({
        uploadId,
        chunkSize: CHUNK_SIZE_BYTES,
        format: formatLabel,
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post(
    "/api/youtube/upload/chunk",
    express.raw({
      type: "*/*",
      limit: "8mb",
    }),
    async (req, res) => {
      try {
        const uploadId = String(req.headers["x-youtube-upload-id"] || "").trim();
        if (!/^[a-f0-9-]{8,40}$/i.test(uploadId)) {
          res.status(400).json({ error: "ID de sessão de upload inválido." });
          return;
        }
        const sess = youtubeChunkSessions.get(uploadId);
        if (!sess) {
          res.status(404).json({ error: "Sessão de upload não encontrada ou expirada. Tente novamente." });
          return;
        }

        const chunkBuf = req.body;
        if (!Buffer.isBuffer(chunkBuf) || chunkBuf.length === 0) {
          res.status(400).json({ error: "Bloco de vídeo vazio." });
          return;
        }

        const start = Number(req.headers["x-chunk-start"]);
        const end = Number(req.headers["x-chunk-end"]);
        if (
          !Number.isInteger(start) ||
          !Number.isInteger(end) ||
          start !== sess.uploadedBytes ||
          end < start ||
          end >= sess.totalSize ||
          end - start + 1 !== chunkBuf.length
        ) {
          res.status(400).json({ error: "Intervalo de bytes do bloco de vídeo inválido." });
          return;
        }

        const isFinal = end === sess.totalSize - 1;
        const putRes = await fetch(sess.uploadLocation, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${sess.accessToken}`,
            "Content-Type": sess.mimeType,
            "Content-Length": String(chunkBuf.length),
            "Content-Range": `bytes ${start}-${end}/${sess.totalSize}`,
          },
          body: new Uint8Array(chunkBuf),
        });

        // 308 Resume Incomplete = chunk accepted by YouTube, continue with next chunk
        if (putRes.status === 308) {
          sess.uploadedBytes = end + 1;
          const pct = Math.round((sess.uploadedBytes / sess.totalSize) * 100);
          res.json({ done: false, uploadedBytes: sess.uploadedBytes, progress: pct });
          return;
        }

        const ytData = (await putRes.json().catch(() => ({}))) as any;
        if (!putRes.ok || !ytData?.id) {
          youtubeChunkSessions.delete(uploadId);
          const msg = ytData?.error?.message || `HTTP ${putRes.status}`;
          res.status(putRes.status >= 400 && putRes.status < 600 ? putRes.status : 502).json({
            error: `Falha ao enviar bloco ao YouTube: ${msg}`,
          });
          return;
        }

        const videoId = String(ytData.id);
        if (!/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
          youtubeChunkSessions.delete(uploadId);
          res.status(502).json({ error: "ID de vídeo inesperado retornado pelo YouTube." });
          return;
        }

        // Publish PT-BR, EN, ES synced SRT captions after final chunk completes
        const captionResults: Array<{ lang: string; label: string; ok: boolean; error?: string }> = [];
        if (sess.publishMultiLang) {
          const tracks: Array<{ lang: string; code: "pt" | "en" | "es"; label: string }> = [
            { lang: "pt-BR", code: "pt", label: "Português (Brasil)" },
            { lang: "en", code: "en", label: "English" },
            { lang: "es", code: "es", label: "Español" },
          ];
          for (const tr of tracks) {
            const srt = buildSrtForLang(tr.code);
            const capRes = await uploadYoutubeCaptionTrack(sess.accessToken, videoId, tr.lang, tr.label, srt);
            captionResults.push({ lang: tr.lang, label: tr.label, ok: capRes.ok, error: capRes.error });
          }
        }

        youtubeChunkSessions.delete(uploadId);
        res.json({
          done: true,
          isFinal,
          result: {
            videoId,
            privacyStatus: sess.privacyStatus,
            shortsUrl: `https://youtube.com/shorts/${videoId}`,
            studioUrl: `https://studio.youtube.com/video/${videoId}/edit`,
            translationsUrl: `https://studio.youtube.com/video/${videoId}/translations`,
            format: sess.formatLabel,
            sizeBytes: sess.totalSize,
            localizations: sess.appliedLocalizations,
            captions: captionResults,
          },
        });
      } catch (err) {
        const { status, message } = extractApiError(err);
        res.status(status).json({ error: message });
      }
    }
  );

  app.post(
    "/api/youtube/upload",
    express.raw({
      type: "*/*",
      limit: "250mb",
    }),
    async (req, res) => {
      try {
        pruneOldYoutubeJobs();
        const creds = getYoutubeEnvCredentials();
        if (!creds.configured) {
          res.status(503).json({
            error:
              "Credenciais do YouTube não configuradas no servidor. Adicione YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET e YOUTUBE_REFRESH_TOKEN em Settings > Secrets.",
          });
          return;
        }

        const rawBuf = req.body;
        if (!Buffer.isBuffer(rawBuf) || rawBuf.length < 1024) {
          res.status(400).json({ error: "Vídeo vazio ou inválido para envio ao YouTube." });
          return;
        }

        const metaHeader = String(req.headers["x-youtube-meta"] || "");
        let parsedMeta: any = {};
        try {
          parsedMeta = JSON.parse(decodeURIComponent(metaHeader));
        } catch {
          res.status(400).json({ error: "Metadados do vídeo inválidos." });
          return;
        }

        const title = String(parsedMeta.title || "").trim().slice(0, 100);
        if (title.length < 3) {
          res.status(400).json({ error: "O título do vídeo deve ter pelo menos 3 caracteres." });
          return;
        }
        const description = String(parsedMeta.description || "").trim().slice(0, 5000);
        const privacyStatus = ALLOWED_PRIVACY.has(parsedMeta.privacyStatus)
          ? String(parsedMeta.privacyStatus)
          : "private";
        const publishMultiLang = parsedMeta.publishMultiLang !== false;
        const tags = Array.isArray(parsedMeta.tags)
          ? parsedMeta.tags
              .map((t: unknown) => String(t).trim().slice(0, 40))
              .filter(Boolean)
              .slice(0, 25)
          : ["Shorts", "IA", "Tecnologia"];

        const incomingMime = String(req.headers["content-type"] || "video/webm").toLowerCase();
        const uploadMime = incomingMime.includes("mp4") ? "video/mp4" : "video/webm";
        const uploadFormatLabel = uploadMime === "video/mp4" ? "MP4" : "WebM (nativo YouTube)";

        // Create background job and respond IMMEDIATELY so reverse proxies never time out
        const jobId = crypto.randomUUID();
        const job: YoutubeUploadJob = {
          id: jobId,
          status: "running",
          step: "1/4 · Autenticando no YouTube...",
          progress: 12,
          createdAt: Date.now(),
        };
        youtubeJobs.set(jobId, job);
        res.status(202).json({ jobId });

        // Run fast direct upload + localizations + multi-language SRT captions asynchronously
        (async () => {
          try {
            const accessToken = await refreshYoutubeAccessToken(creds);
            const mb = (rawBuf.length / (1024 * 1024)).toFixed(1);
            job.step = `2/4 · Enviando vídeo (${mb} MB · ${uploadFormatLabel}) ao YouTube...`;
            job.progress = 35;

            const snippetPayload: any = {
              snippet: {
                title,
                description,
                tags,
                categoryId: "28", // Science & Technology
                defaultLanguage: "pt-BR",
                defaultAudioLanguage: "pt-BR",
              },
              status: {
                privacyStatus,
                selfDeclaredMadeForKids: false,
              },
            };

            const parts = ["snippet", "status"];
            const appliedLocalizations = ["pt-BR"];
            if (publishMultiLang) {
              parts.push("localizations");
              snippetPayload.localizations = {
                en: YOUTUBE_LOCALIZATIONS.en,
                es: YOUTUBE_LOCALIZATIONS.es,
              };
              appliedLocalizations.push("en", "es");
            }

            const initRes = await fetch(
              `https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=${parts.join(",")}`,
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${accessToken}`,
                  "Content-Type": "application/json; charset=UTF-8",
                  "X-Upload-Content-Length": String(rawBuf.length),
                  "X-Upload-Content-Type": uploadMime,
                },
                body: JSON.stringify(snippetPayload),
              }
            );

            if (!initRes.ok) {
              const errText = await initRes.text().catch(() => "");
              throw new Error(`YouTube recusou o início do upload (${initRes.status}): ${errText.slice(0, 260)}`);
            }

            const uploadLocation = initRes.headers.get("location") || "";
            if (!uploadLocation.startsWith("https://www.googleapis.com/")) {
              throw new Error("URL de upload resumable inválida retornada pelo YouTube.");
            }

            const putRes = await fetch(uploadLocation, {
              method: "PUT",
              headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": uploadMime,
                "Content-Length": String(rawBuf.length),
              },
              body: new Uint8Array(rawBuf),
            });

            const ytData = (await putRes.json().catch(() => ({}))) as any;
            if (!putRes.ok || !ytData?.id) {
              const msg = ytData?.error?.message || `HTTP ${putRes.status}`;
              throw new Error(`Falha ao enviar vídeo ao YouTube: ${msg}`);
            }

            const videoId = String(ytData.id);
            if (!/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
              throw new Error("ID de vídeo inesperado retornado pelo YouTube.");
            }

            job.step = "3/4 · Vídeo publicado! Enviando legendas sincronizadas (PT-BR, EN, ES)...";
            job.progress = 72;

            const captionResults: Array<{ lang: string; label: string; ok: boolean; error?: string }> = [];
            if (publishMultiLang) {
              const tracks: Array<{ lang: string; code: "pt" | "en" | "es"; label: string }> = [
                { lang: "pt-BR", code: "pt", label: "Português (Brasil)" },
                { lang: "en", code: "en", label: "English" },
                { lang: "es", code: "es", label: "Español" },
              ];
              for (const tr of tracks) {
                job.step = `4/4 · Publicando legenda ${tr.label}...`;
                const srt = buildSrtForLang(tr.code);
                const capRes = await uploadYoutubeCaptionTrack(accessToken, videoId, tr.lang, tr.label, srt);
                captionResults.push({ lang: tr.lang, label: tr.label, ok: capRes.ok, error: capRes.error });
              }
            }

            job.status = "done";
            job.progress = 100;
            job.step = "Concluído! Vídeo publicado no YouTube.";
            job.result = {
              videoId,
              privacyStatus,
              shortsUrl: `https://youtube.com/shorts/${videoId}`,
              studioUrl: `https://studio.youtube.com/video/${videoId}/edit`,
              translationsUrl: `https://studio.youtube.com/video/${videoId}/translations`,
              format: uploadFormatLabel,
              sizeBytes: rawBuf.length,
              localizations: appliedLocalizations,
              captions: captionResults,
            };
          } catch (err) {
            job.status = "error";
            job.progress = 100;
            job.error = err instanceof Error ? err.message : String(err);
          }
        })();
      } catch (err) {
        const { status, message } = extractApiError(err);
        res.status(status).json({ error: message });
      }
    }
  );

  // Upload custom Viral Thumbnail (JPG/PNG <= 2 MB) to an existing YouTube video via thumbnails.set
  app.post(
    "/api/youtube/thumbnail",
    express.raw({
      type: ["image/jpeg", "image/png"],
      limit: "2mb",
    }),
    async (req, res) => {
      try {
        const creds = getYoutubeEnvCredentials();
        if (!creds.configured) {
          res.status(503).json({
            error: "Credenciais do YouTube não configuradas no servidor.",
          });
          return;
        }
        const videoId = String(req.headers["x-youtube-video-id"] || "").trim();
        if (!/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
          res.status(400).json({ error: "ID de vídeo do YouTube inválido (ex.: Wr8jEUTSle8)." });
          return;
        }
        const imgBuf = req.body;
        if (!Buffer.isBuffer(imgBuf) || imgBuf.length < 1024 || imgBuf.length > 2 * 1024 * 1024) {
          res.status(400).json({ error: "Imagem da miniatura inválida ou acima de 2 MB." });
          return;
        }
        const rawMime = String(req.headers["content-type"] || "image/jpeg").toLowerCase();
        const mime = rawMime.includes("png") ? "image/png" : "image/jpeg";

        const accessToken = await refreshYoutubeAccessToken(creds);
        const ytRes = await fetch(
          `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(videoId)}&uploadType=media`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": mime,
              "Content-Length": String(imgBuf.length),
            },
            body: new Uint8Array(imgBuf),
          }
        );
        const data = (await ytRes.json().catch(() => ({}))) as any;
        if (!ytRes.ok) {
          const msg = data?.error?.message || `HTTP ${ytRes.status}`;
          res.status(ytRes.status).json({
            error: `YouTube recusou a miniatura: ${msg}`,
          });
          return;
        }
        res.json({
          ok: true,
          videoId,
          studioUrl: `https://studio.youtube.com/video/${videoId}/edit`,
          items: data?.items || [],
        });
      } catch (err) {
        const { status, message } = extractApiError(err);
        res.status(status).json({ error: message });
      }
    }
  );

  // Direct download of synced SRT subtitle files (PT-BR, EN, ES)
  app.get("/api/youtube/srt/:lang", (req, res) => {
    const raw = String(req.params.lang || "").toLowerCase();
    const lang = raw === "en" ? "en" : raw === "es" ? "es" : raw === "pt" || raw === "pt-br" ? "pt" : null;
    if (!lang) {
      res.status(400).json({ error: "Idioma inválido. Use pt, en ou es." });
      return;
    }
    const srt = buildSrtForLang(lang);
    res.setHeader("Content-Type", "application/x-subrip; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="short_3d_ia_fuga_${lang}.srt"`);
    res.send(srt);
  });

  // Generate & cache downloadable English / Spanish dubbed narration WAVs for YouTube Studio Multi-Language Audio
  app.post("/api/youtube/generate-dub", async (req, res) => {
    try {
      const lang = req.body?.lang === "es" ? "es" : req.body?.lang === "en" ? "en" : null;
      if (!lang) {
        res.status(400).json({ error: "Idioma inválido. Use 'en' ou 'es'." });
        return;
      }
      const dub = DUB_SCRIPTS[lang];
      const filename = `${dub.id}.wav`;
      const outPath = path.join(NARRATION_DIR, filename);

      try {
        const st = await fs.stat(outPath);
        if (st.size > 1000) {
          res.json({ lang, audioUrl: `/generated/narration/${filename}`, cached: true });
          return;
        }
      } catch {
        // Generate below
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: "Chave GEMINI_API_KEY não configurada no servidor." });
        return;
      }

      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: dub.text,
                speechMetadata: { style: dub.style },
              },
            ],
          },
        ] as any,
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: "Kore" },
            },
          },
        } as any,
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: "O modelo TTS não retornou áudio nesta tentativa." });
        return;
      }

      await fs.mkdir(NARRATION_DIR, { recursive: true });
      await fs.writeFile(outPath, Buffer.from(base64Audio, "base64"));
      res.json({ lang, audioUrl: `/generated/narration/${filename}`, cached: false });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "mpa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`LIA Mascot Studio + Omni 1.2 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

import express from "express";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";
const GENERATED_DIR = path.resolve(__dirname, "public", "generated");
const LIA_REF_URL =
  "https://raw.githubusercontent.com/PiresDBA/animacao-lia/main/ergo-short/public/lia-seq/stand/f_01.png";

const ALLOWED_IMAGE_ASPECTS = new Set(["9:16", "16:9", "1:1", "3:4"]);
const ALLOWED_VIDEO_ASPECTS = new Set(["9:16", "16:9"]);
const ALLOWED_DURATIONS = new Set(["3s", "4s", "5s", "6s"]);
const ALLOWED_RESOLUTIONS = new Set(["360p", "720p"]);
const SAFE_FILENAME_RE = /^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|mp4|webm)$/;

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
      type: ["video/mp4", "video/webm", "image/png", "image/jpeg", "image/webp", "application/octet-stream"],
      limit: "60mb",
    }),
    async (req, res) => {
      try {
        const rawName = String(req.headers["x-upload-filename"] || "clip_custom.mp4");
        const ext = path.extname(rawName).toLowerCase();
        const allowedExts = new Set([".mp4", ".webm", ".png", ".jpg", ".jpeg", ".webp"]);
        if (!allowedExts.has(ext)) {
          res.status(400).json({ error: "Formato não suportado. Use MP4, WebM, PNG ou JPG." });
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

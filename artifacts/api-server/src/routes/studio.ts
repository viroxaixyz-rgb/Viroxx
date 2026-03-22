import { Router, type IRouter } from "express";
import multer from "multer";
import { promises as fs } from "fs";
import https from "https";
import { execFile } from "child_process";
import { promisify } from "util";
import { logger } from "../lib/logger";
import { runTask, parseResultUrls, uploadFileToKie } from "../services/kieService";
import { chat as aiChat } from "../services/chatService";
import { uploadImage, uploadAudio, uploadVideo } from "../services/storageService";
import { runwayImageToVideo, downloadRunwayVideo } from "../services/runwayService";
import { db, projectsTable, chatMessagesTable } from "@workspace/db";
import { eq, desc, asc } from "drizzle-orm";
import { deductCredits, addCredits, grantWelcomeCreditsIfNeeded } from "../lib/credits";

const execFileAsync = promisify(execFile);

async function execFfmpeg(args: string[]): Promise<void> {
  await execFileAsync("ffmpeg", ["-loglevel", "error", ...args], {
    maxBuffer: 256 * 1024 * 1024,
  });
}

async function saveProject(
  userId: string,
  title: string,
  type: "video" | "image" | "audio",
  toolName: string,
  fileUrl?: string | null,
  fileObjectPath?: string | null,
  metadata?: Record<string, unknown>,
): Promise<string> {
  const [project] = await db.insert(projectsTable).values({
    userId,
    title,
    type,
    toolName,
    fileUrl: fileUrl ?? null,
    fileObjectPath: fileObjectPath ?? null,
    metadata: metadata ? JSON.stringify(metadata) : null,
  }).returning();
  return project.id;
}

function getUserId(req: Express.Request): string {
  return (req.user as { id?: string })?.id || "unknown";
}

async function transcribeWithGemini(wavBuffer: Buffer): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  const base64Audio = wavBuffer.toString("base64");
  const payload = {
    contents: [{ parts: [
      { text: "Transcribe this audio exactly. Output ONLY the transcribed words — no commentary, no formatting." },
      { inlineData: { mimeType: "audio/wav", data: base64Audio } },
    ]}],
    generationConfig: { maxOutputTokens: 8192, temperature: 0 },
  };

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini transcription failed (${res.status}): ${text.slice(0, 200)}`);
  }

  const data = await res.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
}

async function editImageWithOpenAI(imageBuffer: Buffer, prompt: string): Promise<Buffer> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY not configured");

  const tmpIn = `/tmp/oai_in_${Date.now()}.tmp`;
  const tmpOut = `/tmp/oai_out_${Date.now()}.png`;
  try {
    await fs.writeFile(tmpIn, imageBuffer);
    await execFfmpeg(["-i", tmpIn, "-frames:v", "1", "-y", tmpOut]);
    const pngBuffer = await fs.readFile(tmpOut);

    const form = new FormData();
    form.append("image", new Blob([new Uint8Array(pngBuffer)], { type: "image/png" }), "image.png");
    form.append("prompt", prompt);
    form.append("model", "gpt-image-1");
    form.append("n", "1");
    form.append("size", "1024x1024");

    const res = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`OpenAI image edit failed (${res.status}): ${text}`);
    }

    const data = await res.json() as { data: Array<{ url?: string; b64_json?: string }> };
    const result = data.data?.[0];
    if (result?.url) {
      const imgRes = await fetch(result.url);
      if (!imgRes.ok) throw new Error("Failed to download OpenAI result image");
      return Buffer.from(await imgRes.arrayBuffer());
    } else if (result?.b64_json) {
      return Buffer.from(result.b64_json, "base64");
    }
    throw new Error("OpenAI returned no image data");
  } finally {
    await fs.unlink(tmpIn).catch(() => {});
    await fs.unlink(tmpOut).catch(() => {});
  }
}

async function ttsWithGemini(text: string, outputPath: string): Promise<boolean> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return false;
  try {
    const payload = JSON.stringify({
      contents: [{ parts: [{ text }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } },
      },
    });
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: payload },
    );
    if (!res.ok) { logger.warn({ status: res.status }, "Gemini TTS failed"); return false; }
    const data = await res.json() as { candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string } }> } }> };
    const audioData = data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!audioData) return false;
    const pcmPath = outputPath.replace(".mp3", "_pcm.raw");
    await fs.writeFile(pcmPath, Buffer.from(audioData, "base64"));
    await execFfmpeg(["-f", "s16le", "-ar", "24000", "-ac", "1", "-i", pcmPath, "-c:a", "libmp3lame", "-b:a", "128k", "-y", outputPath]);
    await fs.unlink(pcmPath).catch(() => {});
    logger.info("Gemini TTS succeeded");
    return true;
  } catch (err) { logger.warn({ err }, "Gemini TTS threw"); return false; }
}

function hordeHttpReq(hostname: string, path: string, method: string, headers: Record<string, string>, body?: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = https.request({ hostname, path, method, headers }, (res) => {
      let d = ""; res.on("data", (c) => (d += c)); res.on("end", () => resolve({ status: res.statusCode ?? 0, body: d }));
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

async function hordeImg2Img(imageBuffer: Buffer, prompt: string, negPrompt = "blurry, low quality, text, watermark", denoise = 0.65): Promise<Buffer | null> {
  const payload = JSON.stringify({
    prompt: `${prompt} ### ${negPrompt}`,
    params: { width: 512, height: 512, steps: 28, cfg_scale: 7.5, n: 1, denoising_strength: denoise },
    models: ["Deliberate", "DreamShaper", "stable_diffusion"],
    source_image: imageBuffer.toString("base64"),
    source_processing: "img2img",
    r2: false, slow_workers: true,
  });
  const sub = await hordeHttpReq("stablehorde.net", "/api/v2/generate/async", "POST", {
    "Content-Type": "application/json", "Content-Length": String(Buffer.byteLength(payload)),
    apikey: "0000000000", "Client-Agent": "virox-ai:1:virox",
  }, payload);
  if (sub.status !== 202) { logger.warn({ status: sub.status }, "Horde img2img submit failed"); return null; }
  const { id } = JSON.parse(sub.body) as { id?: string };
  if (!id) return null;
  logger.info({ id }, "Horde img2img job submitted");
  for (let i = 0; i < 24; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    const chk = await hordeHttpReq("stablehorde.net", `/api/v2/generate/check/${id}`, "GET", { apikey: "0000000000", "Client-Agent": "virox-ai:1:virox" });
    const c = JSON.parse(chk.body) as { done?: boolean; faulted?: boolean };
    if (c.faulted) return null;
    if (!c.done) continue;
    const st = await hordeHttpReq("stablehorde.net", `/api/v2/generate/status/${id}`, "GET", { apikey: "0000000000", "Client-Agent": "virox-ai:1:virox" });
    const gen = (JSON.parse(st.body) as { generations?: Array<{ img?: string; censored?: boolean }> }).generations?.[0];
    if (!gen?.img || gen.censored) return null;
    return Buffer.from(gen.img, "base64");
  }
  return null;
}

const FFMPEG_STYLE_FILTERS: Record<string, string> = {
  cinematic: "curves=r='0/0 .5/.43 1/.9':g='0/0 .5/.46 1/.9':b='0/0 .5/.42 1/.85',vignette=PI/6",
  vintage: "hue=h=8:s=0.75,curves=master='0/0.05 .5/.5 1/.95',vignette=PI/5",
  dramatic: "curves=master='0/0 .15/0.05 .85/.95 1/1':r='0/0 .3/.2 .7/.8 1/1',vignette=PI/7",
  noir: "hue=s=0,curves=master='0/0 .3/.2 .7/.85 1/1',vignette=PI/5",
  vibrant: "eq=saturation=1.8:contrast=1.15:brightness=0.02",
  dreamy: "gblur=sigma=1.5,eq=saturation=1.3:brightness=0.05,curves=master='0/0 .5/.55 1/1'",
};

async function replicateMusicGen(prompt: string, durationSec = 15): Promise<string | null> {
  const apiKey = process.env.REPLICATE_API_KEY;
  if (!apiKey) return null;
  try {
    const payload = JSON.stringify({ input: { prompt, duration: durationSec, model_version: "stereo-melody-large", output_format: "mp3" } });
    const res = await fetch("https://api.replicate.com/v1/models/meta/musicgen/predictions", {
      method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }, body: payload,
    });
    if (!res.ok) { logger.warn({ status: res.status }, "MusicGen submit failed"); return null; }
    const { id } = await res.json() as { id?: string };
    if (!id) return null;
    for (let i = 0; i < 36; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const poll = await fetch(`https://api.replicate.com/v1/predictions/${id}`, { headers: { Authorization: `Bearer ${apiKey}` } });
      const { status, output, error } = await poll.json() as { status: string; output?: string | string[]; error?: string };
      if (status === "succeeded") return Array.isArray(output) ? output[0] : output ?? null;
      if (status === "failed" || status === "canceled") { logger.warn({ error }, "MusicGen failed"); return null; }
    }
    return null;
  } catch (err) { logger.warn({ err }, "MusicGen threw"); return null; }
}

const uploadAudioMw = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("audio/") || file.mimetype.startsWith("video/")) {
      cb(null, true);
    } else {
      cb(new Error("Only audio/video files are allowed"));
    }
  },
});

const uploadVideoMw = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 500 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("video/")) {
      cb(null, true);
    } else {
      cb(new Error("Only video files are allowed"));
    }
  },
});

const uploadVideoEditMw = multer({
  storage: multer.diskStorage({
    destination: "/tmp",
    filename: (_req, _file, cb) => cb(null, `ve_in_${Date.now()}.mp4`),
  }),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("video/")) {
      cb(null, true);
    } else {
      cb(new Error("Only video files are allowed"));
    }
  },
});

const uploadAny = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 500 * 1024 * 1024 },
});

const router: IRouter = Router();

const ELEVEN_VOICE_NAME_TO_ID: Record<string, string> = {
  Alice: "Xb7hH8MSUJpSbSDYk0k2",
  Brian: "nPczCjzI2devNBz1zQrb",
  Daniel: "onwK4e9ZLuTAKqWW03F9",
  Laura: "FGY2WhTYpPnrIDTdsKH5",
  Liam: "TX3LPaxmHKxFdv7VOQHJ",
  Matilda: "XrExE9yKIg1WjnnlVkGX",
  Roger: "CwhRBWXzGAHq8TQ4Fs17",
  Sarah: "EXAVITQu4vr4xnSDxMaL",
  Will: "bIHbv24MWmeRgasZH58o",
  Jessica: "cgSgspJ2msm6clMCkdW9",
  George: "JBFqnCBsd6RMkjVDRZzb",
  River: "SAz9YHcvj6GT2YYXdXww",
  Harry: "SOYHLrjzK2X1ezoPC6cr",
  Charlie: "IKne3meq5aSn9XLyUdCD",
  Callum: "N2lVS1w4EtoT3dr4eOWO",
  Bella: "EXAVITQu4vr4xnSDxMaL",
  Chris: "iP95p4xoKVk53GoZ742B",
  Eric: "cjVigY5qzO86Huf0OWal",
  Lily: "pFZP5JQG7iQjIQuC4Bku",
  Adam: "NFG5qt843uXKj4pFvR7C",
};

function resolveElevenLabsVoiceId(voice: string): string {
  if (voice.length > 15) return voice;
  return ELEVEN_VOICE_NAME_TO_ID[voice] ?? ELEVEN_VOICE_NAME_TO_ID.Alice;
}

async function ttsWithElevenLabsDirect(text: string, voiceId: string): Promise<Buffer | null> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return null;
  try {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: "POST",
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({
        text,
        model_id: "eleven_turbo_v2_5",
        voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.2, use_speaker_boost: true },
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      logger.warn({ status: res.status, err: errText }, "ElevenLabs direct TTS failed");
      return null;
    }
    return Buffer.from(await res.arrayBuffer());
  } catch (err) {
    logger.warn({ err }, "ElevenLabs direct TTS threw");
    return null;
  }
}

router.post("/tts", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  await grantWelcomeCreditsIfNeeded(req.user.id);
  const _ttsCredit = await deductCredits(req.user.id, "text-to-speech");
  if (!_ttsCredit.success) {
    res.status(402).json({ error: _ttsCredit.error, creditsRequired: 3, creditsRemaining: _ttsCredit.remaining });
    return;
  }

  const body = req.body as { text?: string; voiceId?: string };
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) {
    res.status(400).json({ error: "text is required" });
    return;
  }

  if (!process.env.KIE_AI_API_KEY && !process.env.ELEVENLABS_API_KEY && !process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: "TTS service not configured" });
    return;
  }

  const voice = body?.voiceId || "Alice";
  const truncated = text.slice(0, 5000);
  const userId = getUserId(req);

  try {
    let buffer: Buffer | null = null;

    if (process.env.KIE_AI_API_KEY) {
      try {
        const task = await runTask(
          "elevenlabs/text-to-speech-turbo-2-5",
          { text: truncated, voice, stability: 0.5, similarity_boost: 0.75, style: 0.2, speed: 1 },
          { timeoutMs: 120_000 },
        );
        const urls = parseResultUrls(task.resultJson);
        const audioUrl = urls[0];
        if (audioUrl) {
          const audioRes = await fetch(audioUrl);
          if (audioRes.ok) buffer = Buffer.from(await audioRes.arrayBuffer());
        }
      } catch (kieErr) {
        logger.warn({ kieErr }, "KIE TTS failed, falling back to ElevenLabs direct");
      }
    }

    if (!buffer) {
      const elevenVoiceId = resolveElevenLabsVoiceId(voice);
      logger.info({ elevenVoiceId }, "Trying ElevenLabs direct TTS");
      buffer = await ttsWithElevenLabsDirect(truncated, elevenVoiceId);
    }

    if (!buffer) {
      const tmpGeminiPath = `/tmp/tts_gemini_${Date.now()}.mp3`;
      const geminiOk = await ttsWithGemini(truncated, tmpGeminiPath);
      if (geminiOk) {
        buffer = await fs.readFile(tmpGeminiPath).catch(() => null);
        await fs.unlink(tmpGeminiPath).catch(() => {});
      }
    }

    if (!buffer) {
      res.status(502).json({ error: "TTS generation failed — all providers unavailable. Please try again." });
      return;
    }

    const audioId = `tts_${userId}_${Date.now()}`;
    const tmpPath = `/tmp/${audioId}.mp3`;
    await fs.writeFile(tmpPath, buffer);

    let fileUrl: string | null = null;
    let fileObjectPath: string | null = null;
    try {
      const uploaded = await uploadAudio(tmpPath, audioId, "audio/mpeg");
      fileUrl = uploaded.publicUrl;
      fileObjectPath = uploaded.objectPath;
    } catch (err) {
      logger.warn({ err }, "TTS storage upload failed, falling back to direct response");
    } finally {
      await fs.unlink(tmpPath).catch(() => {});
    }

    if (fileUrl) {
      const projectId = await saveProject(userId, `Text to Speech · ${truncated.slice(0, 40)}${truncated.length > 40 ? "…" : ""}`, "audio", "text-to-speech", fileUrl, fileObjectPath, { voice });
      res.json({ fileUrl, projectId });
    } else {
      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Content-Disposition", 'attachment; filename="tts-audio.mp3"');
      res.send(buffer);
    }
  } catch (err) {
    logger.error({ err }, "TTS error");
    res.status(500).json({ error: "TTS generation failed" });
  }
});

router.post("/transcribe", uploadAudioMw.single("audio"), async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  await grantWelcomeCreditsIfNeeded(req.user.id);
  const _sttCredit = await deductCredits(req.user.id, "speech-to-text");
  if (!_sttCredit.success) {
    res.status(402).json({ error: _sttCredit.error, creditsRequired: 2, creditsRemaining: _sttCredit.remaining });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: "No audio file provided" });
    return;
  }

  if (!process.env.KIE_AI_API_KEY && !process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: "Transcription service not configured" });
    return;
  }

  const tmpId = Date.now().toString();
  const ext = req.file.originalname?.split(".").pop() || "mp3";
  const inputPath = `/tmp/transcribe_${tmpId}.${ext}`;
  const wavPath = `/tmp/transcribe_${tmpId}.wav`;
  const userId = getUserId(req);

  try {
    await fs.writeFile(inputPath, req.file.buffer);
    await execFfmpeg(["-i", inputPath, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", wavPath]);
    const wavBuffer = await fs.readFile(wavPath);

    let transcript = "";

    if (process.env.KIE_AI_API_KEY) {
      try {
        const kieAudioUrl = await uploadFileToKie(wavBuffer, `audio_${tmpId}.wav`, "audio/wav");
        const task = await runTask(
          "elevenlabs/speech-to-text",
          { audio_url: kieAudioUrl, language_code: "", tag_audio_events: false, diarize: false },
          { timeoutMs: 120_000 },
        );

        logger.info({ resultJson: task.resultJson?.slice(0, 500) }, "STT raw resultJson");
        if (task.resultJson) {
          try {
            const parsed = JSON.parse(task.resultJson) as {
              text?: string;
              transcript?: string;
              resultUrls?: string[];
              resultObject?: { text?: string; transcript?: string; words?: Array<{ text: string; type?: string }> };
            };
            transcript = parsed.text ?? parsed.transcript ?? "";

            if (!transcript && parsed.resultObject) {
              transcript = parsed.resultObject.text ?? parsed.resultObject.transcript ?? "";
              if (!transcript && parsed.resultObject.words?.length) {
                transcript = parsed.resultObject.words.map((w) => w.text).join("").trim();
              }
            }

            if (!transcript && parsed.resultUrls?.[0]) {
              const textRes = await fetch(parsed.resultUrls[0]);
              if (textRes.ok) {
                const rawText = await textRes.text();
                logger.info({ rawText: rawText.slice(0, 500) }, "STT result URL content");
                try {
                  const inner = JSON.parse(rawText) as { text?: string; transcript?: string };
                  transcript = inner.text ?? inner.transcript ?? rawText;
                } catch {
                  transcript = rawText;
                }
              }
            }
          } catch {
            transcript = task.resultJson;
          }
        }
        logger.info({ transcript: transcript.slice(0, 200) }, "STT KIE transcript");
      } catch (kieErr) {
        logger.warn({ kieErr }, "KIE STT failed, will try Gemini fallback");
      }
    }

    if (!transcript.trim()) {
      logger.info("Trying Gemini transcription fallback");
      try {
        transcript = await transcribeWithGemini(wavBuffer);
        logger.info({ transcript: transcript.slice(0, 200) }, "STT Gemini transcript");
      } catch (geminiErr) {
        logger.warn({ geminiErr }, "Gemini transcription also failed");
      }
    }

    const projectId = await saveProject(userId, `Transcription · ${req.file.originalname || "audio"}`, "audio", "speech-to-text", null, null, { transcript });
    res.json({ transcript, projectId });
  } catch (err) {
    logger.error({ err }, "Transcription error");
    res.status(500).json({ error: "Transcription failed" });
  } finally {
    await fs.unlink(inputPath).catch(() => {});
    await fs.unlink(wavPath).catch(() => {});
  }
});

router.get("/chat/history", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const rows = await db
      .select()
      .from(chatMessagesTable)
      .where(eq(chatMessagesTable.userId, req.user.id))
      .orderBy(asc(chatMessagesTable.createdAt))
      .limit(200);

    res.json({ messages: rows });
  } catch (err) {
    logger.error({ err }, "Failed to fetch chat history");
    res.status(500).json({ error: "Failed to load chat history" });
  }
});

router.delete("/chat/history", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    await db
      .delete(chatMessagesTable)
      .where(eq(chatMessagesTable.userId, req.user.id));

    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "Failed to clear chat history");
    res.status(500).json({ error: "Failed to clear chat history" });
  }
});

router.post("/chat", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const body = req.body as { messages?: Array<{ role: string; content: string }> };
  const messages = body?.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: "messages array is required" });
    return;
  }

  const userId = req.user.id;
  const userMessage = messages[messages.length - 1];

  try {
    const { message, model } = await aiChat(
      messages as Array<{ role: string; content: string }>,
    );

    await db.insert(chatMessagesTable).values([
      {
        userId,
        role: "user" as const,
        content: userMessage.content,
        model: null,
      },
      {
        userId,
        role: "assistant" as const,
        content: message,
        model,
      },
    ]);

    res.json({ message, model });
  } catch (err) {
    logger.error({ err }, "Chat error");
    res.status(500).json({ error: "Chat service not configured. Please add an API key." });
  }
});

const CROP_FILTERS: Record<string, string> = {
  "16:9": "crop=iw:iw*9/16:0:(ih-iw*9/16)/2",
  "9:16": "crop=ih*9/16:ih:(iw-ih*9/16)/2:0",
  "1:1": "crop=min(iw\\,ih):min(iw\\,ih):(iw-min(iw\\,ih))/2:(ih-min(iw\\,ih))/2",
  "4:3": "crop=iw:iw*3/4:0:(ih-iw*3/4)/2",
};

router.post("/video-edit", uploadVideoEditMw.single("video"), async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  await grantWelcomeCreditsIfNeeded(req.user.id);
  const _veCredit = await deductCredits(req.user.id, "video-editing");
  if (!_veCredit.success) {
    res.status(402).json({ error: _veCredit.error, creditsRequired: 5, creditsRemaining: _veCredit.remaining });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: "No video file provided" });
    return;
  }

  const body = req.body as Record<string, string>;
  const { operation, start, end, ratio, size } = body;
  const tmpId = Date.now().toString();
  const inputPath = (req.file as Express.Multer.File & { path: string }).path;
  const outputPath = `/tmp/ve_out_${tmpId}.mp4`;
  const userId = getUserId(req);

  try {
    let ffmpegArgs: string[] = [];

    if (operation === "trim") {
      const s = parseFloat(start || "0") || 0;
      const e = parseFloat(end || "30") || 30;
      if (e <= s) { res.status(400).json({ error: "End time must be after start time" }); return; }
      ffmpegArgs = ["-i", inputPath, "-ss", String(s), "-to", String(e), "-c:v", "libx264", "-c:a", "aac", outputPath];
    } else if (operation === "crop") {
      const cropFilter = CROP_FILTERS[ratio] || CROP_FILTERS["16:9"];
      ffmpegArgs = ["-i", inputPath, "-vf", cropFilter, "-c:a", "copy", outputPath];
    } else if (operation === "resize") {
      const [w, h] = (size || "1280x720").split("x");
      ffmpegArgs = ["-i", inputPath, "-vf", `scale=${w}:${h}`, "-c:a", "copy", outputPath];
    } else {
      res.status(400).json({ error: "Invalid operation" }); return;
    }

    await execFfmpeg(ffmpegArgs);

    const videoId = `vedit_${userId}_${tmpId}`;
    const { publicUrl, objectPath } = await uploadVideo(outputPath, videoId);
    const projectId = await saveProject(
      userId,
      `Video Edit · ${operation} · ${new Date().toLocaleDateString()}`,
      "video",
      "video-editing",
      publicUrl,
      objectPath,
      { operation },
    );

    logger.info({ videoId, operation }, "Video edit completed");
    res.json({ videoUrl: publicUrl, projectId });
  } catch (err) {
    logger.error({ err }, "Video edit error");
    res.status(500).json({ error: "Video editing failed" });
  } finally {
    await fs.unlink(inputPath).catch(() => {});
    await fs.unlink(outputPath).catch(() => {});
  }
});

router.post("/speech-to-video", uploadAudioMw.single("audio"), async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  await grantWelcomeCreditsIfNeeded(req.user.id);
  const _s2vCredit = await deductCredits(req.user.id, "speech-to-video");
  if (!_s2vCredit.success) {
    res.status(402).json({ error: _s2vCredit.error, creditsRequired: 10, creditsRemaining: _s2vCredit.remaining });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: "No audio file provided" });
    return;
  }

  const body = req.body as Record<string, string>;
  const bgStyle = body.bgStyle || "cinematic";
  const tmpId = Date.now().toString();
  const ext = req.file.originalname?.split(".").pop() || "mp3";
  const audioPath = `/tmp/stv_audio_${tmpId}.${ext}`;
  const outputPath = `/tmp/stv_out_${tmpId}.mp4`;
  const userId = getUserId(req);

  const bgColors: Record<string, string> = {
    cinematic: "0a0e1a", minimal: "0d0d0d", vibrant: "1a0a2e", dark: "000000",
  };
  const color = bgColors[bgStyle] || bgColors.cinematic;

  try {
    await fs.writeFile(audioPath, req.file.buffer);

    await execFfmpeg([
      "-f", "lavfi", "-i", `color=c=${color}:size=1080x1920:rate=30`,
      "-i", audioPath, "-c:v", "libx264", "-c:a", "aac", "-shortest", outputPath,
    ]);

    const videoId = `stv_${userId}_${tmpId}`;
    let videoUrl: string | null = null;
    let objectPath: string | null = null;

    try {
      const uploaded = await uploadVideo(outputPath, videoId);
      videoUrl = uploaded.publicUrl;
      objectPath = uploaded.objectPath;
    } catch (err) {
      logger.warn({ err }, "SpeechToVideo storage upload failed, using blob response");
    }

    if (videoUrl) {
      const projectId = await saveProject(userId, `Speech to Video · ${bgStyle}`, "video", "speech-to-video", videoUrl, objectPath);
      res.json({ videoUrl, projectId });
    } else {
      const buffer = await fs.readFile(outputPath);
      res.setHeader("Content-Type", "video/mp4");
      res.setHeader("Content-Disposition", 'attachment; filename="speech-video.mp4"');
      res.send(buffer);
    }
  } catch (err) {
    logger.error({ err }, "Speech to video error");
    res.status(500).json({ error: "Failed to generate video" });
  } finally {
    await fs.unlink(audioPath).catch(() => {});
    await fs.unlink(outputPath).catch(() => {});
  }
});

router.post("/audio-effects", uploadAudioMw.single("audio"), async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  await grantWelcomeCreditsIfNeeded(req.user.id);
  const _aeCredit = await deductCredits(req.user.id, "audio-effects");
  if (!_aeCredit.success) {
    res.status(402).json({ error: _aeCredit.error, creditsRequired: 3, creditsRemaining: _aeCredit.remaining });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: "No audio file provided" });
    return;
  }

  const body = req.body as Record<string, string>;
  const effect = body.effect || "normalize";
  const tmpId = Date.now().toString();
  const ext = req.file.originalname?.split(".").pop() || "mp3";
  const inputPath = `/tmp/ae_in_${tmpId}.${ext}`;
  const outputPath = `/tmp/ae_out_${tmpId}.mp3`;
  const userId = getUserId(req);

  const EFFECT_FILTERS: Record<string, string[]> = {
    pitch_up:   ["-filter:a", "asetrate=44100*1.122,aresample=44100"],
    pitch_down: ["-filter:a", "asetrate=44100*0.891,aresample=44100"],
    speed_up:   ["-filter:a", "atempo=1.5"],
    slow_down:  ["-filter:a", "atempo=0.75"],
    reverb:     ["-filter:a", "aecho=0.8:0.88:60:0.4"],
    normalize:  ["-filter:a", "loudnorm"],
  };

  const filterArgs = EFFECT_FILTERS[effect] || EFFECT_FILTERS.normalize;

  try {
    await fs.writeFile(inputPath, req.file.buffer);
    await execFfmpeg(["-i", inputPath, ...filterArgs, outputPath]);

    const audioId = `ae_${userId}_${tmpId}`;
    let fileUrl: string | null = null;
    let fileObjectPath: string | null = null;

    try {
      const uploaded = await uploadAudio(outputPath, audioId, "audio/mpeg");
      fileUrl = uploaded.publicUrl;
      fileObjectPath = uploaded.objectPath;
    } catch (err) {
      logger.warn({ err }, "AudioEffects storage upload failed, using blob response");
    }

    if (fileUrl) {
      const effectLabel = EFFECT_FILTERS[effect] ? effect.replace(/_/g, " ") : effect;
      const projectId = await saveProject(userId, `Audio Effect · ${effectLabel} · ${req.file.originalname || "audio"}`, "audio", "audio-to-audio", fileUrl, fileObjectPath, { effect });
      res.json({ fileUrl, projectId });
    } else {
      const buffer = await fs.readFile(outputPath);
      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Content-Disposition", 'attachment; filename="processed-audio.mp3"');
      res.send(buffer);
    }
  } catch (err) {
    logger.error({ err }, "Audio effects error");
    res.status(500).json({ error: "Audio processing failed" });
  } finally {
    await fs.unlink(inputPath).catch(() => {});
    await fs.unlink(outputPath).catch(() => {});
  }
});

router.post("/image-to-image", uploadAny.single("image"), async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  await grantWelcomeCreditsIfNeeded(req.user.id);
  const _i2iCredit = await deductCredits(req.user.id, "image-to-image");
  if (!_i2iCredit.success) {
    res.status(402).json({ error: _i2iCredit.error, creditsRequired: 5, creditsRemaining: _i2iCredit.remaining });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: "No image file provided" });
    return;
  }

  const body = req.body as Record<string, string>;
  const prompt = body.prompt?.trim();
  if (!prompt) {
    res.status(400).json({ error: "prompt is required" });
    return;
  }

  const userId = getUserId(req);

  try {
    let resultBuffer: Buffer | null = null;

    if (process.env.KIE_AI_API_KEY) {
      try {
        const ext = req.file.originalname?.split(".").pop() || "jpg";
        const filename = `img_${Date.now()}.${ext}`;
        const kieUrl = await uploadFileToKie(req.file.buffer, filename, req.file.mimetype);
        logger.info({ kieUrl }, "Image uploaded to KIE for i2i");

        const task = await runTask(
          "flux-2/flex-image-to-image",
          { input_urls: [kieUrl], prompt: `Transform this image: ${prompt}`, aspect_ratio: "1:1", resolution: "1K" },
          { timeoutMs: 180_000 },
        );

        const urls = parseResultUrls(task.resultJson);
        const resultUrl = urls[0];
        if (!resultUrl) throw new Error("KIE returned no image URL");

        const imgRes = await fetch(resultUrl);
        if (!imgRes.ok) throw new Error(`KIE image download failed: ${imgRes.status}`);
        resultBuffer = Buffer.from(await imgRes.arrayBuffer());
        logger.info("KIE i2i succeeded");
      } catch (kieErr) {
        logger.warn({ kieErr }, "KIE i2i failed");
      }
    }

    if (!resultBuffer) {
      logger.info({ userId }, "KIE i2i unavailable, trying Stable Horde img2img");
      try {
        resultBuffer = await hordeImg2Img(req.file.buffer, `Transform this image: ${prompt}`);
        if (resultBuffer) logger.info("Stable Horde img2img succeeded for i2i");
      } catch (hordeErr) {
        logger.warn({ hordeErr }, "Stable Horde img2img failed");
      }
    }

    if (!resultBuffer) {
      await addCredits(userId, 5, "i2i-refund-all-failed").catch(() => {});
      res.status(503).json({ error: "Image transformation is temporarily unavailable. Your 5 credits have been refunded." });
      return;
    }

    const tmpId = Date.now().toString();
    const imgId = `i2i_${tmpId}`;
    const tmpPath = `/tmp/${imgId}.jpg`;
    await fs.writeFile(tmpPath, resultBuffer);

    const { publicUrl, objectPath } = await uploadImage(tmpPath, imgId);
    await fs.unlink(tmpPath).catch(() => {});

    const projectId = await saveProject(userId, `Image to Image · ${prompt.slice(0, 40)}${prompt.length > 40 ? "…" : ""}`, "image", "image-to-image", publicUrl, objectPath, { prompt });
    res.json({ imageUrl: publicUrl, projectId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    logger.error({ err, message }, "Image-to-image error");
    res.status(500).json({ error: message || "Image transformation failed" });
  }
});

router.post("/image-edit", uploadAny.single("image"), async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  await grantWelcomeCreditsIfNeeded(req.user.id);
  const _ieCredit = await deductCredits(req.user.id, "image-editing");
  if (!_ieCredit.success) {
    res.status(402).json({ error: _ieCredit.error, creditsRequired: 5, creditsRemaining: _ieCredit.remaining });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: "No image file provided" });
    return;
  }

  const body = req.body as Record<string, string>;
  const instruction = body.instruction?.trim();
  if (!instruction) {
    res.status(400).json({ error: "instruction is required" });
    return;
  }

  const userId = getUserId(req);

  try {
    let resultBuffer: Buffer | null = null;

    if (process.env.KIE_AI_API_KEY) {
      try {
        const ext = req.file.originalname?.split(".").pop() || "jpg";
        const filename = `img_edit_${Date.now()}.${ext}`;
        const kieUrl = await uploadFileToKie(req.file.buffer, filename, req.file.mimetype);
        logger.info({ kieUrl }, "Image uploaded to KIE for editing");

        const task = await runTask(
          "flux-2/flex-image-to-image",
          { input_urls: [kieUrl], prompt: `Edit this image following this instruction exactly: ${instruction}`, aspect_ratio: "1:1", resolution: "1K" },
          { timeoutMs: 180_000 },
        );

        const urls = parseResultUrls(task.resultJson);
        const resultUrl = urls[0];
        if (!resultUrl) throw new Error("KIE returned no image URL");

        const imgRes = await fetch(resultUrl);
        if (!imgRes.ok) throw new Error(`KIE image download failed: ${imgRes.status}`);
        resultBuffer = Buffer.from(await imgRes.arrayBuffer());
        logger.info("KIE image-edit succeeded");
      } catch (kieErr) {
        logger.warn({ kieErr }, "KIE image-edit failed");
      }
    }

    if (!resultBuffer) {
      logger.info({ userId }, "KIE image-edit unavailable, trying Stable Horde img2img");
      try {
        resultBuffer = await hordeImg2Img(req.file.buffer, `Edit this image: ${instruction}`, "blurry, low quality, text, watermark", 0.6);
        if (resultBuffer) logger.info("Stable Horde img2img succeeded for image-edit");
      } catch (hordeErr) {
        logger.warn({ hordeErr }, "Stable Horde img2img failed for image-edit");
      }
    }

    if (!resultBuffer) {
      await addCredits(userId, 5, "image-edit-refund-all-failed").catch(() => {});
      res.status(503).json({ error: "Image editing is temporarily unavailable. Your 5 credits have been refunded." });
      return;
    }

    const tmpId = Date.now().toString();
    const imgId = `ie_${tmpId}`;
    const tmpPath = `/tmp/${imgId}.jpg`;
    await fs.writeFile(tmpPath, resultBuffer);

    const { publicUrl, objectPath } = await uploadImage(tmpPath, imgId);
    await fs.unlink(tmpPath).catch(() => {});

    const projectId = await saveProject(userId, `Image Edit · ${instruction.slice(0, 40)}${instruction.length > 40 ? "…" : ""}`, "image", "image-editing", publicUrl, objectPath, { instruction });
    res.json({ imageUrl: publicUrl, projectId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    logger.error({ err, message }, "Image edit error");
    res.status(500).json({ error: message || "Image editing failed" });
  }
});

router.post("/video-to-video", uploadVideoMw.single("video"), async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  await grantWelcomeCreditsIfNeeded(req.user.id);
  const _v2vCredit = await deductCredits(req.user.id, "video-to-video");
  if (!_v2vCredit.success) {
    res.status(402).json({ error: _v2vCredit.error, creditsRequired: 10, creditsRemaining: _v2vCredit.remaining });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: "No video file provided" });
    return;
  }

  const body = req.body as Record<string, string>;
  const style = (body.style?.trim() || body.prompt?.trim() || "cinematic").toLowerCase();
  const userId = getUserId(req);
  const tmpId = `v2v_${userId}_${Date.now()}`;
  const inputPath = `/tmp/${tmpId}_input.mp4`;
  const outputPath = `/tmp/${tmpId}_output.mp4`;

  const matchedStyle = Object.keys(FFMPEG_STYLE_FILTERS).find((k) => style.includes(k)) ?? "cinematic";
  const vfFilter = FFMPEG_STYLE_FILTERS[matchedStyle];

  try {
    await fs.writeFile(inputPath, req.file.buffer);

    await execFfmpeg(["-i", inputPath, "-vf", vfFilter, "-c:v", "libx264", "-c:a", "copy", "-y", outputPath]);
    logger.info({ matchedStyle, vfFilter }, "FFmpeg style filter applied for v2v");

    const { publicUrl, objectPath } = await uploadVideo(outputPath, `v2v_result_${tmpId}`);
    const projectTitle = `Video Style · ${matchedStyle} · ${new Date().toLocaleDateString()}`;
    const projectId = await saveProject(userId, projectTitle, "video", "video-to-video", publicUrl, objectPath, { style: matchedStyle });

    res.json({ videoUrl: publicUrl, projectId });
  } catch (err) {
    await addCredits(userId, 10, "v2v-refund-error").catch(() => {});
    logger.error({ err }, "video-to-video error");
    res.status(500).json({ error: "Failed to transform video. Your credits have been refunded." });
  } finally {
    await fs.unlink(inputPath).catch(() => {});
    await fs.unlink(outputPath).catch(() => {});
  }
});

router.post("/text-to-music", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  await grantWelcomeCreditsIfNeeded(req.user.id);
  const _credit = await deductCredits(req.user.id, "text-to-music");
  if (!_credit.success) {
    res.status(402).json({ error: _credit.error, creditsRequired: 5, creditsRemaining: _credit.remaining });
    return;
  }

  const body = req.body as { prompt?: string; duration?: number; genre?: string; mood?: string };
  const prompt = body.prompt?.trim();
  if (!prompt) {
    res.status(400).json({ error: "prompt is required" });
    return;
  }

  const duration = Math.min(Math.max(Number(body.duration) || 15, 5), 30);
  const genre = body.genre?.trim() || "";
  const mood = body.mood?.trim() || "";
  const fullPrompt = [prompt, genre && `Genre: ${genre}`, mood && `Mood: ${mood}`].filter(Boolean).join(". ");
  const userId = getUserId(req);

  try {
    logger.info({ fullPrompt, duration }, "Starting MusicGen via Replicate");
    const audioUrl = await replicateMusicGen(fullPrompt, duration);

    if (!audioUrl) {
      await addCredits(userId, 5, "music-refund-all-failed").catch(() => {});
      res.status(503).json({ error: "Music generation is temporarily unavailable. Your 5 credits have been refunded." });
      return;
    }

    const audioRes = await fetch(audioUrl);
    if (!audioRes.ok) throw new Error(`Failed to download generated audio: ${audioRes.status}`);
    const audioBuffer = Buffer.from(await audioRes.arrayBuffer());

    const audioId = `music_${userId}_${Date.now()}`;
    const tmpPath = `/tmp/${audioId}.mp3`;
    await fs.writeFile(tmpPath, audioBuffer);

    let fileUrl: string | null = null;
    let fileObjectPath: string | null = null;
    try {
      const uploaded = await uploadAudio(tmpPath, audioId, "audio/mpeg");
      fileUrl = uploaded.publicUrl;
      fileObjectPath = uploaded.objectPath;
    } catch (err) {
      logger.warn({ err }, "Music storage upload failed, falling back to direct response");
    } finally {
      await fs.unlink(tmpPath).catch(() => {});
    }

    if (fileUrl) {
      const projectId = await saveProject(userId, `Music · ${prompt.slice(0, 40)}${prompt.length > 40 ? "…" : ""}`, "audio", "text-to-music", fileUrl, fileObjectPath, { prompt: fullPrompt, duration });
      res.json({ audioUrl: fileUrl, projectId });
    } else {
      const tmpFallback = `/tmp/${audioId}_fb.mp3`;
      await fs.writeFile(tmpFallback, audioBuffer);
      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Content-Disposition", `attachment; filename="generated-music.mp3"`);
      res.send(audioBuffer);
      await fs.unlink(tmpFallback).catch(() => {});
    }
  } catch (err) {
    await addCredits(userId, 5, "music-refund-error").catch(() => {});
    logger.error({ err }, "Text-to-music error");
    res.status(500).json({ error: "Music generation failed. Your credits have been refunded." });
  }
});

export default router;

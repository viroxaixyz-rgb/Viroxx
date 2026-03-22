import { promises as fs } from "fs";
import path from "path";
import { logger } from "../lib/logger";

const VEO_BASE = "https://generativelanguage.googleapis.com/v1beta";
const VEO_MODEL = "veo-2.0-generate-001";

interface VeoOperation {
  name: string;
  done?: boolean;
  response?: {
    generatedSamples?: Array<{
      video?: {
        uri?: string;
        mimeType?: string;
      };
    }>;
    predictions?: Array<{
      bytesBase64Encoded?: string;
      mimeType?: string;
      video?: { uri?: string; mimeType?: string };
    }>;
  };
  error?: { code: number; message: string };
}

async function startVideoGeneration(
  prompt: string,
  aspectRatio: string,
  apiKey: string,
): Promise<string | null> {
  try {
    const body = {
      model: `models/${VEO_MODEL}`,
      instances: [{ prompt }],
      parameters: {
        aspectRatio,
        durationSeconds: 8,
        numberOfVideos: 1,
        personGeneration: "allow_adult",
        safetyFilterLevel: "block_only_high",
      },
    };

    const res = await fetch(
      `${VEO_BASE}/models/${VEO_MODEL}:predictLongRunning?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );

    if (!res.ok) {
      const text = await res.text();
      logger.warn({ status: res.status, text, prompt }, "Veo generation start failed");
      return null;
    }

    const op = await res.json() as VeoOperation;
    logger.info({ operation: op.name, prompt }, "Veo operation started");
    return op.name ?? null;
  } catch (err) {
    logger.warn({ err, prompt }, "Veo start request error");
    return null;
  }
}

async function pollOperation(
  opName: string,
  apiKey: string,
  timeoutMs = 120_000,
): Promise<VeoOperation | null> {
  const deadline = Date.now() + timeoutMs;
  const opId = opName.includes("/") ? opName.split("/").pop()! : opName;

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 5_000));

    try {
      const res = await fetch(
        `${VEO_BASE}/operations/${opId}?key=${apiKey}`,
        { headers: { "Content-Type": "application/json" } },
      );

      if (!res.ok) {
        logger.warn({ status: res.status, opId }, "Veo poll error");
        continue;
      }

      const op = await res.json() as VeoOperation;
      if (op.done) return op;
    } catch (err) {
      logger.warn({ err, opId }, "Veo poll request error");
    }
  }

  logger.warn({ opId }, "Veo operation timed out");
  return null;
}

async function downloadVideoClip(
  op: VeoOperation,
  destPath: string,
  apiKey: string,
): Promise<boolean> {
  const samples = op.response?.generatedSamples ?? [];
  const predictions = op.response?.predictions ?? [];

  const base64Data =
    predictions[0]?.bytesBase64Encoded ?? null;

  if (base64Data) {
    await fs.writeFile(destPath, Buffer.from(base64Data, "base64"));
    return true;
  }

  const videoUri =
    samples[0]?.video?.uri ??
    predictions[0]?.video?.uri ??
    null;

  if (videoUri) {
    if (videoUri.startsWith("gs://")) {
      logger.warn({ videoUri }, "Veo returned GCS URI — cannot download without GCS client");
      return false;
    }

    const fetchUrl = videoUri.includes("?")
      ? videoUri
      : `${videoUri}?key=${apiKey}`;

    const r = await fetch(fetchUrl);
    if (!r.ok) {
      logger.warn({ status: r.status, videoUri }, "Veo video download failed");
      return false;
    }
    const buf = Buffer.from(await r.arrayBuffer());
    await fs.writeFile(destPath, buf);
    return true;
  }

  logger.warn({ op: JSON.stringify(op).slice(0, 400) }, "Veo operation returned no video data");
  return false;
}

async function generateOneClip(
  scene: string,
  aspectRatio: string,
  destPath: string,
  apiKey: string,
): Promise<boolean> {
  const prompt = `${scene}. Cinematic quality, smooth motion, high resolution, no text overlays, no watermarks, professional video production.`;

  const opName = await startVideoGeneration(prompt, aspectRatio, apiKey);
  if (!opName) return false;

  const op = await pollOperation(opName, apiKey);
  if (!op) return false;

  if (op.error) {
    logger.warn({ error: op.error, scene }, "Veo operation completed with error");
    return false;
  }

  return downloadVideoClip(op, destPath, apiKey);
}

export async function generateAiVideoClips(
  scenes: string[],
  format: "shorts" | "long",
  outputDir: string,
  maxClips = 3,
): Promise<string[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    logger.warn("GEMINI_API_KEY not set — skipping AI video clip generation");
    return [];
  }

  const aspectRatio = format === "shorts" ? "9:16" : "16:9";
  const selectedScenes = scenes.slice(0, maxClips);

  logger.info(
    { count: selectedScenes.length, format },
    "Generating AI video clips via Veo 2",
  );

  const results = await Promise.allSettled(
    selectedScenes.map(async (scene, i) => {
      const destPath = path.join(outputDir, `ai_clip_${i}.mp4`);
      const ok = await generateOneClip(scene, aspectRatio, destPath, apiKey);
      return ok ? destPath : null;
    }),
  );

  const clips: string[] = [];
  for (const r of results) {
    if (r.status === "fulfilled" && r.value) clips.push(r.value);
  }

  logger.info({ generated: clips.length, total: selectedScenes.length }, "AI video clips done");
  return clips;
}

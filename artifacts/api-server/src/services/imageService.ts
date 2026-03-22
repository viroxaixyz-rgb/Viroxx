import { promises as fs } from "fs";
import https from "https";
import path from "path";
import os from "os";
import { logger } from "../lib/logger";
import { uploadImage } from "./storageService";

export type ImageStyle = "photo-realistic" | "illustration" | "cinematic" | "abstract" | "anime" | "oil_painting";
export type AspectRatio = "1:1" | "16:9" | "9:16" | "4:3";

const STYLE_PROMPTS: Record<ImageStyle, string> = {
  "photo-realistic": "ultra-realistic photograph, 8k resolution, professional photography, natural lighting, highly detailed, photorealistic",
  "illustration": "digital illustration, artistic, vibrant colors, detailed artwork, concept art style, illustration",
  "cinematic": "cinematic still frame, dramatic lighting, film grain, anamorphic lens, movie quality, color graded, cinematic",
  "abstract": "abstract art, artistic interpretation, bold shapes, creative composition, modern art, abstract",
  "anime": "anime art style, manga inspired, vibrant colors, clean lines, Studio Ghibli quality, anime",
  "oil_painting": "oil painting, classical art style, rich textures, painterly brushstrokes, museum quality, oil on canvas",
};

const STYLE_NEGATIVE: Record<ImageStyle, string> = {
  "photo-realistic": "cartoon, illustration, painting, drawing, anime, unrealistic, blurry, text, watermark",
  "illustration": "photograph, realistic, blurry, text, watermark, low quality",
  "cinematic": "cartoon, blurry, text, watermark, amateur, low quality",
  "abstract": "realistic, photograph, text, watermark, low quality",
  "anime": "realistic, photograph, 3d render, text, watermark, low quality",
  "oil_painting": "photograph, realistic, digital art, text, watermark, low quality",
};

const RATIO_DIMENSIONS: Record<AspectRatio, { width: number; height: number }> = {
  "1:1": { width: 512, height: 512 },
  "16:9": { width: 768, height: 432 },
  "9:16": { width: 432, height: 768 },
  "4:3": { width: 680, height: 512 },
};

interface GenerateImageResult {
  localPath: string;
  mimeType: string;
}

function httpsRequest(urlStr: string, options: { method: string; headers: Record<string, string>; body?: string }): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr);
    const req = https.request(
      { hostname: url.hostname, path: url.pathname + url.search, method: options.method, headers: options.headers },
      (res) => {
        let raw = "";
        res.on("data", (c) => (raw += c));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, body: raw }));
        res.on("error", reject);
      },
    );
    req.on("error", reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

const HORDE_MODELS = ["Deliberate", "DreamShaper", "stable_diffusion"];

async function generateWithStableHorde(prompt: string, style: ImageStyle, ratio: AspectRatio): Promise<GenerateImageResult> {
  const styleDescriptor = STYLE_PROMPTS[style];
  const negativePrompt = STYLE_NEGATIVE[style];
  const { width, height } = RATIO_DIMENSIONS[ratio];
  const fullPrompt = `${prompt}, ${styleDescriptor}, high quality, no text, no watermarks`;

  const payload = JSON.stringify({
    prompt: `${fullPrompt} ### ${negativePrompt}`,
    params: {
      width,
      height,
      steps: 28,
      cfg_scale: 7.5,
      sampler_name: "k_euler_a",
      n: 1,
    },
    models: HORDE_MODELS,
    r2: false,
    shared: false,
    slow_workers: true,
  });

  const submitRes = await httpsRequest("https://stablehorde.net/api/v2/generate/async", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Content-Length": String(Buffer.byteLength(payload)),
      "apikey": "0000000000",
      "Client-Agent": "virox-ai:1:virox",
    },
    body: payload,
  });

  if (submitRes.status !== 202) {
    throw new Error(`Stable Horde submit error ${submitRes.status}: ${submitRes.body.substring(0, 200)}`);
  }

  const { id } = JSON.parse(submitRes.body) as { id: string };
  if (!id) throw new Error("Stable Horde returned no job ID");
  logger.info({ id, style, ratio }, "Stable Horde job submitted");

  for (let i = 0; i < 36; i++) {
    await new Promise((r) => setTimeout(r, 5000));

    const checkRes = await httpsRequest(`https://stablehorde.net/api/v2/generate/check/${id}`, {
      method: "GET",
      headers: { "apikey": "0000000000", "Client-Agent": "virox-ai:1:virox" },
    });

    if (checkRes.status !== 200) continue;
    const check = JSON.parse(checkRes.body) as { done: boolean; faulted?: boolean; queue_position?: number };

    if (check.faulted) throw new Error("Stable Horde job faulted");
    if (!check.done) {
      logger.info({ id, queue: check.queue_position }, "Stable Horde job pending");
      continue;
    }

    const statusRes = await httpsRequest(`https://stablehorde.net/api/v2/generate/status/${id}`, {
      method: "GET",
      headers: { "apikey": "0000000000", "Client-Agent": "virox-ai:1:virox" },
    });

    const status = JSON.parse(statusRes.body) as { generations?: { img: string; censored?: boolean }[] };
    const generation = status.generations?.[0];
    if (!generation?.img) throw new Error("Stable Horde returned no image");
    if (generation.censored) throw new Error("Stable Horde censored the image");

    const buffer = Buffer.from(generation.img, "base64");
    const tmpDir = path.join(os.tmpdir(), `img_${Date.now()}`);
    await fs.mkdir(tmpDir, { recursive: true });
    const localPath = path.join(tmpDir, "image.jpg");
    await fs.writeFile(localPath, buffer);
    logger.info({ id, bytes: buffer.length }, "Stable Horde image generated");
    return { localPath, mimeType: "image/jpeg" };
  }

  throw new Error("Stable Horde timed out after 3 minutes");
}

async function generateWithGemini(prompt: string, style: ImageStyle): Promise<GenerateImageResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not set");

  const styleDescriptor = STYLE_PROMPTS[style];
  const fullPrompt = `Generate a high quality image: ${prompt}. Style: ${styleDescriptor}. Professional, no text overlays, no watermarks.`;

  const models = [
    "models/gemini-2.5-flash-image",
    "models/gemini-3.1-flash-image-preview",
    "models/gemini-3-pro-image-preview",
  ];

  let lastErr: unknown;
  for (const model of models) {
    try {
      const payload = JSON.stringify({
        contents: [{ parts: [{ text: fullPrompt }] }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
      });

      const { status, body } = await httpsRequest(
        `https://generativelanguage.googleapis.com/v1beta/${model}:generateContent?key=${apiKey}`,
        { method: "POST", headers: { "Content-Type": "application/json", "Content-Length": String(Buffer.byteLength(payload)) }, body: payload },
      );

      const data = JSON.parse(body) as any;
      if (data.error?.code === 429 || data.error?.code === 503) {
        lastErr = new Error(`Rate limit on ${model}`);
        continue;
      }
      if (data.error) throw new Error(`Gemini ${model}: ${data.error.message}`);

      const parts = data?.candidates?.[0]?.content?.parts ?? [];
      const imgPart = parts.find((p: any) => p.inlineData?.mimeType?.startsWith("image/"));
      if (!imgPart?.inlineData?.data) { lastErr = new Error(`${model} returned no image`); continue; }

      const mimeType = imgPart.inlineData.mimeType;
      const imgBuffer = Buffer.from(imgPart.inlineData.data, "base64");
      const ext = mimeType.includes("png") ? "png" : "jpg";
      const tmpDir = path.join(os.tmpdir(), `img_${Date.now()}`);
      await fs.mkdir(tmpDir, { recursive: true });
      const localPath = path.join(tmpDir, `image.${ext}`);
      await fs.writeFile(localPath, imgBuffer);
      logger.info({ model, style, bytes: imgBuffer.length }, "Gemini image generated");
      return { localPath, mimeType };
    } catch (err) { lastErr = err; }
  }
  throw lastErr ?? new Error("All Gemini image models failed");
}

export async function generateImage(
  prompt: string,
  style: ImageStyle,
  aspectRatio: AspectRatio = "1:1",
  imageId: string,
): Promise<{ imageUrl: string; imageObjectPath: string }> {
  logger.info({ imageId, prompt, style, aspectRatio }, "Generating image (Stable Horde → Gemini)");

  let result: GenerateImageResult | null = null;

  try {
    result = await generateWithStableHorde(prompt, style, aspectRatio);
  } catch (err) {
    logger.warn({ err }, "Stable Horde failed, trying Gemini image models");
    try {
      result = await generateWithGemini(prompt, style);
    } catch (err2) {
      logger.error({ err2 }, "Gemini image generation also failed");
    }
  }

  if (!result) {
    throw new Error("Image generation failed. Please try again.");
  }

  try {
    const { objectPath, publicUrl } = await uploadImage(result.localPath, imageId, result.mimeType);
    await fs.rm(path.dirname(result.localPath), { recursive: true, force: true });
    return { imageUrl: publicUrl, imageObjectPath: objectPath };
  } catch (err) {
    await fs.rm(path.dirname(result.localPath), { recursive: true, force: true });
    throw err;
  }
}

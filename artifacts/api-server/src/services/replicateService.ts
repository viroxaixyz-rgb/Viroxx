import https from "https";
import { promises as fs } from "fs";
import { logger } from "../lib/logger";

const REPLICATE_BASE = "https://api.replicate.com/v1";

function replicateHeaders(): Record<string, string> {
  return {
    "Authorization": `Bearer ${process.env.REPLICATE_API_KEY}`,
    "Content-Type": "application/json",
    "Prefer": "wait",
  };
}

function replicateRequest<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; data: T }> {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : undefined;
    const headers = replicateHeaders();
    if (payload) headers["Content-Length"] = String(Buffer.byteLength(payload));

    const url = new URL(REPLICATE_BASE + path);
    const req = https.request(
      {
        hostname: url.hostname,
        path: url.pathname + url.search,
        method,
        headers,
      },
      (res) => {
        let raw = "";
        res.on("data", (c) => (raw += c));
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode ?? 0, data: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode ?? 0, data: raw as unknown as T });
          }
        });
      },
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

interface Prediction {
  id: string;
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled";
  output?: string | string[] | null;
  error?: string | null;
  urls?: { get?: string };
}

async function pollPrediction(
  predictionId: string,
  timeoutMs = 300_000,
): Promise<Prediction | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 5_000));
    try {
      const { status, data } = await replicateRequest<Prediction>(
        "GET",
        `/predictions/${predictionId}`,
      );
      if (status !== 200) {
        logger.warn({ predictionId, status }, "Replicate poll non-200");
        continue;
      }
      if (data.status === "succeeded") return data;
      if (data.status === "failed" || data.status === "canceled") {
        logger.warn({ predictionId, error: data.error }, "Replicate prediction failed");
        return null;
      }
    } catch (err) {
      logger.warn({ err, predictionId }, "Replicate poll error");
    }
  }
  logger.warn({ predictionId }, "Replicate prediction timed out");
  return null;
}

export async function replicateTextToVideo(
  prompt: string,
  options: { duration?: number; ratio?: string } = {},
): Promise<string | null> {
  if (!process.env.REPLICATE_API_KEY) return null;

  const { ratio = "1280:720" } = options;
  const isPortrait = ratio === "720:1280";

  const models = [
    {
      name: "wan-ai/wan2.1-t2v-480p",
      input: {
        prompt,
        num_frames: 81,
        aspect_ratio: isPortrait ? "9:16" : "16:9",
        fast_mode: "Balanced",
      },
    },
    {
      name: "minimax/video-01",
      input: {
        prompt,
        prompt_optimizer: true,
      },
    },
    {
      name: "luma/ray-flash-2-540p",
      input: {
        prompt,
        aspect_ratio: isPortrait ? "9:16" : "16:9",
        duration: "5s",
      },
    },
  ];

  for (const model of models) {
    try {
      logger.info({ model: model.name, prompt: prompt.slice(0, 80) }, "Starting Replicate text-to-video");

      const { status, data } = await replicateRequest<Prediction>(
        "POST",
        `/models/${model.name}/predictions`,
        { input: model.input },
      );

      if (status !== 201 && status !== 200) {
        logger.warn({ model: model.name, status, err: JSON.stringify(data) }, "Replicate start failed");
        continue;
      }

      const prediction = await pollPrediction(data.id);
      if (!prediction?.output) continue;

      const videoUrl = Array.isArray(prediction.output)
        ? prediction.output[0]
        : prediction.output;

      if (videoUrl && typeof videoUrl === "string" && videoUrl.startsWith("http")) {
        logger.info({ model: model.name, videoUrl }, "Replicate video ready");
        return videoUrl;
      }
    } catch (err) {
      logger.warn({ err, model: model.name }, "Replicate model error, trying next");
    }
  }

  return null;
}

export async function downloadReplicateVideo(
  url: string,
  outputPath: string,
): Promise<boolean> {
  return new Promise((resolve) => {
    const follow = (targetUrl: string, redirects = 0) => {
      if (redirects > 5) { resolve(false); return; }
      const parsed = new URL(targetUrl);
      const mod = parsed.protocol === "https:" ? https : require("http");
      mod.get(targetUrl, (res: any) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          follow(res.headers.location, redirects + 1);
          return;
        }
        if (res.statusCode !== 200) { resolve(false); return; }
        fs.open(outputPath, "w").then((fh) => {
          res.on("data", (chunk: Buffer) => fh.write(chunk));
          res.on("end", () => fh.close().then(() => resolve(true)));
          res.on("error", () => fh.close().then(() => resolve(false)));
        }).catch(() => resolve(false));
      }).on("error", () => resolve(false));
    };
    follow(url);
  });
}

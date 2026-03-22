import { promises as fs } from "fs";
import { logger } from "../lib/logger";

const FAL_API_BASE = "https://queue.fal.run";

interface FalQueueResponse {
  request_id: string;
}

interface FalStatusResponse {
  status: "QUEUED" | "IN_PROGRESS" | "COMPLETED" | "FAILED";
  queue_position?: number;
  error?: string;
}

interface FalResultResponse {
  video?: { url: string };
  videos?: Array<{ url: string }>;
  error?: string;
}

function getAspectRatio(ratio?: string): string {
  if (!ratio) return "16:9";
  const [w, h] = ratio.split(":").map(Number);
  if (!w || !h) return "16:9";
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const g = gcd(w, h);
  return `${w / g}:${h / g}`;
}

async function falSubmit(
  model: string,
  input: Record<string, unknown>,
): Promise<string | null> {
  const apiKey = process.env.FAL_AI_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(`${FAL_API_BASE}/${model}`, {
      method: "POST",
      headers: {
        Authorization: `Key ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ input }),
    });

    if (!res.ok) {
      const err = await res.text();
      logger.warn({ status: res.status, err: err.slice(0, 300), model }, "fal.ai submit failed");
      return null;
    }

    const data = await res.json() as FalQueueResponse;
    return data.request_id ?? null;
  } catch (err) {
    logger.warn({ err, model }, "fal.ai submit threw error");
    return null;
  }
}

async function falPollResult(
  model: string,
  requestId: string,
  timeoutMs = 300_000,
): Promise<string | null> {
  const apiKey = process.env.FAL_AI_API_KEY;
  if (!apiKey) return null;

  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 5_000));

    try {
      const statusRes = await fetch(
        `${FAL_API_BASE}/${model}/requests/${requestId}/status`,
        { headers: { Authorization: `Key ${apiKey}` } },
      );

      if (!statusRes.ok) continue;

      const status = await statusRes.json() as FalStatusResponse;
      logger.info({ model, requestId, status: status.status, queue: status.queue_position }, "fal.ai poll");

      if (status.status === "COMPLETED") {
        const resultRes = await fetch(
          `${FAL_API_BASE}/${model}/requests/${requestId}`,
          { headers: { Authorization: `Key ${apiKey}` } },
        );
        if (!resultRes.ok) return null;

        const result = await resultRes.json() as FalResultResponse;
        const url = result.video?.url ?? result.videos?.[0]?.url ?? null;
        if (url) logger.info({ model, requestId, url }, "fal.ai video ready");
        return url;
      }

      if (status.status === "FAILED") {
        logger.warn({ model, requestId, error: status.error }, "fal.ai task failed");
        return null;
      }
    } catch (err) {
      logger.warn({ err, model, requestId }, "fal.ai poll error");
    }
  }

  logger.warn({ model, requestId }, "fal.ai task timed out");
  return null;
}

export async function falTextToVideo(
  prompt: string,
  options: { duration?: number; ratio?: string },
): Promise<string | null> {
  const apiKey = process.env.FAL_AI_API_KEY;
  if (!apiKey) {
    logger.warn("FAL_AI_API_KEY not set, skipping fal.ai");
    return null;
  }

  const aspectRatio = getAspectRatio(options.ratio);
  const duration = String(options.duration ?? 5);

  const models = [
    "fal-ai/kling-video/v1.6/pro/text-to-video",
    "fal-ai/kling-video/v1/standard/text-to-video",
    "fal-ai/wan-pro",
  ];

  for (const model of models) {
    logger.info({ model, prompt: prompt.slice(0, 80), aspectRatio, duration }, "fal.ai text-to-video starting");

    const input: Record<string, unknown> = {
      prompt,
      duration,
      aspect_ratio: aspectRatio,
    };

    if (model.startsWith("fal-ai/wan")) {
      input.aspect_ratio = aspectRatio;
      delete input.duration;
    }

    const requestId = await falSubmit(model, input);
    if (!requestId) continue;

    const videoUrl = await falPollResult(model, requestId);
    if (videoUrl) return videoUrl;

    logger.warn({ model }, "fal.ai model produced no result, trying next");
  }

  logger.warn("All fal.ai models failed for text-to-video");
  return null;
}

export async function downloadFalVideo(url: string, destPath: string): Promise<boolean> {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      logger.warn({ status: res.status, url }, "Failed to download fal.ai video");
      return false;
    }
    const buffer = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(destPath, buffer);
    logger.info({ destPath, sizeBytes: buffer.length }, "fal.ai video downloaded");
    return true;
  } catch (err) {
    logger.warn({ err, url }, "fal.ai video download threw error");
    return false;
  }
}

import { promises as fs } from "fs";
import { logger } from "../lib/logger";

const RUNWAY_BASE = "https://api.dev.runwayml.com/v1";
const RUNWAY_VERSION = "2024-11-06";

function runwayHeaders(): Record<string, string> {
  return {
    "Authorization": `Bearer ${process.env.RUNWAY_API_KEY}`,
    "X-Runway-Version": RUNWAY_VERSION,
    "Content-Type": "application/json",
  };
}

interface RunwayTask {
  id: string;
  status: "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELLED";
  progress?: number;
  output?: string[];
  failure?: string;
  failureCode?: string;
}

async function pollTask(taskId: string, timeoutMs = 300_000): Promise<RunwayTask | null> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 5_000));

    try {
      const res = await fetch(`${RUNWAY_BASE}/tasks/${taskId}`, {
        headers: runwayHeaders(),
      });

      if (!res.ok) {
        logger.warn({ status: res.status, taskId }, "Runway poll failed");
        continue;
      }

      const task = await res.json() as RunwayTask;
      logger.info({ taskId, status: task.status, progress: task.progress }, "Runway task polled");

      if (task.status === "SUCCEEDED" || task.status === "FAILED" || task.status === "CANCELLED") {
        return task;
      }
    } catch (err) {
      logger.warn({ err, taskId }, "Runway poll request error");
    }
  }

  logger.warn({ taskId }, "Runway task timed out");
  return null;
}

export async function runwayImageToVideo(
  imageUrl: string,
  promptText: string,
  options: {
    duration?: 5 | 10;
    ratio?: "1280:720" | "720:1280" | "1104:832" | "832:1104" | "960:960" | "1584:672";
  } = {},
): Promise<string | null> {
  if (!process.env.RUNWAY_API_KEY) {
    logger.warn("RUNWAY_API_KEY not set — skipping Runway image-to-video");
    return null;
  }

  const duration = options.duration ?? 5;
  const ratio = options.ratio ?? "1280:720";

  logger.info({ imageUrl, promptText, duration, ratio }, "Starting Runway image-to-video");

  try {
    const body = {
      model: "gen4_turbo",
      promptImage: imageUrl,
      promptText,
      duration,
      ratio,
    };

    const res = await fetch(`${RUNWAY_BASE}/image_to_video`, {
      method: "POST",
      headers: runwayHeaders(),
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.text();
      logger.warn({ status: res.status, err }, "Runway image-to-video start failed");
      return null;
    }

    const { id: taskId } = await res.json() as { id: string };
    logger.info({ taskId }, "Runway image-to-video task started");

    const task = await pollTask(taskId);
    if (!task) return null;

    if (task.status !== "SUCCEEDED" || !task.output?.[0]) {
      logger.warn({ task }, "Runway image-to-video did not succeed");
      return null;
    }

    return task.output[0];
  } catch (err) {
    logger.error({ err }, "Runway image-to-video error");
    return null;
  }
}

export async function runwayTextToVideo(
  promptText: string,
  options: {
    duration?: 5 | 10;
    ratio?: "1280:720" | "720:1280" | "960:960";
  } = {},
): Promise<string | null> {
  if (!process.env.RUNWAY_API_KEY) {
    logger.warn("RUNWAY_API_KEY not set — skipping Runway text-to-video");
    return null;
  }

  const duration = options.duration ?? 5;
  const ratio = options.ratio ?? "1280:720";

  logger.info({ promptText, duration, ratio }, "Starting Runway text-to-video");

  try {
    const body = {
      model: "gen4.5",
      promptText,
      duration,
      ratio,
    };

    const res = await fetch(`${RUNWAY_BASE}/text_to_video`, {
      method: "POST",
      headers: runwayHeaders(),
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.text();
      logger.warn({ status: res.status, err }, "Runway text-to-video start failed");
      return null;
    }

    const { id: taskId } = await res.json() as { id: string };
    logger.info({ taskId }, "Runway text-to-video task started");

    const task = await pollTask(taskId);
    if (!task) return null;

    if (task.status !== "SUCCEEDED" || !task.output?.[0]) {
      logger.warn({ task }, "Runway text-to-video did not succeed");
      return null;
    }

    return task.output[0];
  } catch (err) {
    logger.error({ err }, "Runway text-to-video error");
    return null;
  }
}

export async function downloadRunwayVideo(url: string, destPath: string): Promise<boolean> {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      logger.warn({ status: res.status, url }, "Failed to download Runway video");
      return false;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(destPath, buf);
    logger.info({ destPath, bytes: buf.length }, "Runway video downloaded");
    return true;
  } catch (err) {
    logger.warn({ err, url }, "Runway video download error");
    return false;
  }
}

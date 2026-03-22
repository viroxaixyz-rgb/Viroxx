import path from "path";
import os from "os";
import { promises as fs } from "fs";
import { db, videosTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "../lib/logger";
import { generateScript } from "./scriptService";
import { generateVoiceover } from "./voiceService";
import { renderVideo } from "./ffmpegService";
import { uploadVideo } from "./storageService";
import { runwayTextToVideo, downloadRunwayVideo } from "./runwayService";
import { replicateTextToVideo, downloadReplicateVideo } from "./replicateService";
import { addCredits, TOOL_COSTS } from "../lib/credits";

type VideoStatus = "pending" | "generating_script" | "generating_voice" | "fetching_clips" | "rendering" | "adding_subtitles" | "completed" | "failed";

interface QueueOptions {
  priority?: "high" | "normal";
}

const highPriorityQueue: string[] = [];
const normalPriorityQueue: string[] = [];
let activeJobs = 0;
const MAX_CONCURRENT_NORMAL = 1;
const MAX_CONCURRENT_HIGH = 2;

export function queueVideoGeneration(videoId: string, options: QueueOptions = {}): void {
  if (options.priority === "high") {
    highPriorityQueue.push(videoId);
  } else {
    normalPriorityQueue.push(videoId);
  }
  drainQueue();
}

function drainQueue(): void {
  const maxConcurrent = MAX_CONCURRENT_HIGH + MAX_CONCURRENT_NORMAL;
  if (activeJobs >= maxConcurrent) return;

  let videoId: string | undefined;
  if (highPriorityQueue.length > 0 && activeJobs < MAX_CONCURRENT_HIGH) {
    videoId = highPriorityQueue.shift();
  } else if (normalPriorityQueue.length > 0) {
    videoId = normalPriorityQueue.shift();
  } else if (highPriorityQueue.length > 0) {
    videoId = highPriorityQueue.shift();
  }

  if (!videoId) return;

  activeJobs++;
  processVideoGeneration(videoId)
    .catch((err: Error) => logger.error({ err, videoId }, "Background video generation error"))
    .finally(() => {
      activeJobs--;
      drainQueue();
    });
}

async function updateVideoProgress(
  videoId: string,
  status: VideoStatus,
  progressStep: string,
  progressPercent: number,
  extra: Partial<typeof videosTable.$inferInsert> = {},
) {
  await db
    .update(videosTable)
    .set({ status, progressStep, progressPercent, ...extra, updatedAt: new Date() })
    .where(eq(videosTable.id, videoId));
}

export async function processVideoGeneration(videoId: string): Promise<void> {
  logger.info({ videoId }, "Starting video generation pipeline");
  const tmpDir = path.join(os.tmpdir(), `video_${videoId}_${Date.now()}`);
  await fs.mkdir(tmpDir, { recursive: true });

  let videoUserId: string | null = null;

  try {
    const [video] = await db
      .select()
      .from(videosTable)
      .where(eq(videosTable.id, videoId));

    if (!video) {
      logger.error({ videoId }, "Video not found");
      return;
    }

    videoUserId = video.userId;

    const { topic, format, tone, voiceId, hasWatermark, useViralHook, customScript, visualStyle, language } = video;

    await updateVideoProgress(videoId, "generating_script", "Generating AI Script...", 10);

    const scriptResult = await generateScript({
      topic,
      tone: tone as "motivational" | "storytelling" | "educational" | "funny" | "hinglish",
      format: format as "shorts" | "long",
      viralHook: useViralHook ?? true,
      customScript: customScript ?? null,
      language: language ?? "en",
    });

    await updateVideoProgress(videoId, "generating_voice", "Creating Voiceover...", 25, {
      script: scriptResult.script,
      viralHook: scriptResult.hook,
    });

    let voiceFilePath: string | null = null;
    try {
      const voiceOutputPath = path.join(tmpDir, "voice.mp3");
      const result = await generateVoiceover(scriptResult.script, voiceId || "Xb7hH8MSUJpSbSDYk0k2", voiceOutputPath);
      voiceFilePath = result;
    } catch (err) {
      logger.warn({ err, videoId }, "Voice generation failed, continuing without audio");
    }

    const hasReplicate = !!process.env.REPLICATE_API_KEY;
    const hasRunway = !!process.env.RUNWAY_API_KEY;
    const providerName = hasReplicate ? "Replicate" : "Runway AI";

    await updateVideoProgress(videoId, "fetching_clips", `Generating Video Clips with ${providerName}...`, 40);

    const isShorts = format === "shorts";
    const ratio = isShorts ? "720:1280" : "1280:720";
    const maxClips = isShorts ? 4 : 6;
    const clipScenes = scriptResult.scenes.slice(0, maxClips);

    const aiClipPaths: string[] = [];

    for (let i = 0; i < clipScenes.length; i++) {
      const scene = clipScenes[i];
      const styleHint = visualStyle ? `, ${visualStyle} style` : ", cinematic style";
      const prompt = `${scene}${styleHint}, smooth motion, high quality, no text, no watermarks`;

      await updateVideoProgress(
        videoId,
        "fetching_clips",
        `Generating clip ${i + 1}/${clipScenes.length} with ${providerName}...`,
        40 + Math.round((i / clipScenes.length) * 25),
      );

      let clipSaved = false;

      if (hasReplicate) {
        const replicateUrl = await replicateTextToVideo(prompt, { duration: 5, ratio });
        if (replicateUrl) {
          const clipPath = path.join(tmpDir, `replicate_clip_${i}.mp4`);
          const downloaded = await downloadReplicateVideo(replicateUrl, clipPath);
          if (downloaded) { aiClipPaths.push(clipPath); clipSaved = true; }
        }
      }

      if (!clipSaved && hasRunway) {
        const runwayUrl = await runwayTextToVideo(prompt, { duration: 5, ratio });
        if (runwayUrl) {
          const clipPath = path.join(tmpDir, `runway_clip_${i}.mp4`);
          const downloaded = await downloadRunwayVideo(runwayUrl, clipPath);
          if (downloaded) aiClipPaths.push(clipPath);
        }
      }
    }

    logger.info({ aiClips: aiClipPaths.length, videoId, provider: providerName }, "Video clips ready");

    if (aiClipPaths.length === 0) {
      throw new Error("Could not generate any video clips. Please try again or check your API credits.");
    }

    await updateVideoProgress(videoId, "fetching_clips", `${aiClipPaths.length} clips generated`, 65);

    await updateVideoProgress(videoId, "rendering", "Rendering Video...", 70);

    const allClipUrls = aiClipPaths.map((p) => `file://${p}`);
    const outputVideoPath = path.join(tmpDir, "output.mp4");
    const { durationSeconds } = await renderVideo({
      script: scriptResult.script,
      format: format as "shorts" | "long",
      voiceFilePath,
      clipUrls: allClipUrls,
      outputPath: outputVideoPath,
      hasWatermark,
      isPro: !hasWatermark,
      visualStyle: visualStyle ?? null,
    });

    await updateVideoProgress(videoId, "adding_subtitles", "Adding Subtitles...", 85);
    await updateVideoProgress(videoId, "rendering", "Uploading Video...", 92);

    let videoUrl = "";
    try {
      const { publicUrl } = await uploadVideo(outputVideoPath, videoId);
      videoUrl = publicUrl;
    } catch (err) {
      logger.warn({ err, videoId }, "Storage upload failed");
    }

    await updateVideoProgress(videoId, "completed", "Complete!", 100, {
      videoUrl,
      durationSeconds,
    });

    logger.info({ videoId, durationSeconds, videoUrl }, "Video generation completed");
  } catch (err) {
    logger.error({ err, videoId }, "Video generation pipeline failed");
    await db
      .update(videosTable)
      .set({
        status: "failed",
        errorMessage: err instanceof Error ? err.message : "Unknown error",
        progressStep: "Failed",
        updatedAt: new Date(),
      })
      .where(eq(videosTable.id, videoId));

    if (videoUserId) {
      const refundAmount = TOOL_COSTS["text-to-video"];
      await addCredits(videoUserId, refundAmount, "refund:text-to-video").catch(() => {});
      logger.info({ videoId, userId: videoUserId, refundAmount }, "Credits refunded after failed generation");
    }
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

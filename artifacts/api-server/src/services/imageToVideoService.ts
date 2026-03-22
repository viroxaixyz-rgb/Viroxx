import path from "path";
import os from "os";
import { promises as fs } from "fs";
import { db, videosTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "../lib/logger";
import { generateScript } from "./scriptService";
import { generateVoiceover } from "./voiceService";
import { renderImageVideo } from "./ffmpegService";
import { uploadVideo, downloadImageObject } from "./storageService";
import { runwayImageToVideo, downloadRunwayVideo } from "./runwayService";

type VideoStatus = "pending" | "generating_script" | "generating_voice" | "fetching_clips" | "rendering" | "adding_subtitles" | "completed" | "failed";

interface QueueOptions {
  priority?: "high" | "normal";
}

interface ResolvedImage {
  publicUrl: string | null;
  localPath: string | null;
}

const highPriorityQueue: Array<{ videoId: string; imageUrl: string }> = [];
const normalPriorityQueue: Array<{ videoId: string; imageUrl: string }> = [];
let activeJobs = 0;
const MAX_CONCURRENT = 3;

export function queueImageToVideoGeneration(videoId: string, imageUrl: string, options: QueueOptions = {}): void {
  if (options.priority === "high") {
    highPriorityQueue.push({ videoId, imageUrl });
  } else {
    normalPriorityQueue.push({ videoId, imageUrl });
  }
  drainQueue();
}

function drainQueue(): void {
  if (activeJobs >= MAX_CONCURRENT) return;

  let item: { videoId: string; imageUrl: string } | undefined;
  if (highPriorityQueue.length > 0) {
    item = highPriorityQueue.shift();
  } else if (normalPriorityQueue.length > 0) {
    item = normalPriorityQueue.shift();
  }

  if (!item) return;

  const { videoId, imageUrl } = item;
  activeJobs++;
  processImageToVideo(videoId, imageUrl)
    .catch((err: Error) => logger.error({ err, videoId }, "Background image-to-video error"))
    .finally(() => {
      activeJobs--;
      drainQueue();
    });
}

async function updateProgress(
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

/**
 * Resolve a stored image reference into:
 * - publicUrl: a public HTTPS URL Runway can fetch (constructed from REPLIT_DEV_DOMAIN)
 * - localPath: a local file path for Ken Burns FFmpeg fallback
 *
 * Handles three input formats:
 *   __object__:bucket-id/.private/images/foo.png  → Replit Object Storage ref
 *   data:image/png;base64,...                      → Base64 data URI
 *   https://...                                    → Already a public URL
 */
async function resolveImageForGeneration(imageUrl: string, tmpDir: string): Promise<ResolvedImage> {
  if (imageUrl.startsWith("__object__:")) {
    const objectPath = imageUrl.slice("__object__:".length);

    // Build a public HTTPS URL so Runway can fetch it directly.
    // REPLIT_DEV_DOMAIN is set by the Replit environment.
    const domain = process.env.REPLIT_DEV_DOMAIN;
    const publicUrl = domain
      ? `https://${domain}/api/storage/objects/${objectPath}`
      : null;

    // Also download locally so the Ken Burns fallback can use the file.
    const localImagePath = path.join(tmpDir, "source_image.png");
    let localPath: string | null = null;
    try {
      await downloadImageObject(objectPath, localImagePath);
      localPath = localImagePath;
      logger.info({ objectPath, localImagePath }, "Downloaded image from storage for Ken Burns fallback");
    } catch (err) {
      logger.warn({ err, objectPath }, "Failed to download image from storage (Ken Burns will be unavailable)");
    }

    return { publicUrl, localPath };
  }

  if (imageUrl.startsWith("data:image/")) {
    try {
      const commaIdx = imageUrl.indexOf(",");
      if (commaIdx === -1) return { publicUrl: null, localPath: null };
      const base64 = imageUrl.slice(commaIdx + 1);
      const buffer = Buffer.from(base64, "base64");
      const localImagePath = path.join(tmpDir, "source_image.png");
      await fs.writeFile(localImagePath, buffer);
      // Data URIs can't be fetched by Runway — only usable locally
      return { publicUrl: null, localPath: localImagePath };
    } catch {
      return { publicUrl: null, localPath: null };
    }
  }

  if (imageUrl.startsWith("https://")) {
    // Already a public URL — Runway can use it directly.
    // Also download it locally for Ken Burns fallback.
    const localImagePath = path.join(tmpDir, "source_image.png");
    let localPath: string | null = null;
    try {
      const resp = await fetch(imageUrl);
      if (resp.ok) {
        const buf = Buffer.from(await resp.arrayBuffer());
        await fs.writeFile(localImagePath, buf);
        localPath = localImagePath;
      }
    } catch {
      // Ken Burns fallback just won't have the file
    }
    return { publicUrl: imageUrl, localPath };
  }

  logger.warn({ imageUrl }, "Unrecognised image URL format");
  return { publicUrl: null, localPath: null };
}

export async function processImageToVideo(videoId: string, imageUrl: string): Promise<void> {
  logger.info({ videoId, imageUrl }, "Starting image-to-video pipeline");
  const tmpDir = path.join(os.tmpdir(), `imgvid_${videoId}_${Date.now()}`);
  await fs.mkdir(tmpDir, { recursive: true });

  try {
    const [video] = await db
      .select()
      .from(videosTable)
      .where(eq(videosTable.id, videoId));

    if (!video) {
      logger.error({ videoId }, "Video not found");
      return;
    }

    const { topic, format, voiceId, hasWatermark, language } = video;
    const isShorts = format === "shorts";
    const ratio = isShorts ? "720:1280" : "1280:720";

    await updateProgress(videoId, "generating_script", "Generating Script...", 10);

    const scriptResult = await generateScript({
      topic: topic || "Create an engaging video from this image",
      tone: "storytelling",
      format: format as "shorts" | "long",
      viralHook: false,
      customScript: null,
      language: (language as "en" | "es" | "fr" | "hi" | "pt" | "de" | "ja" | "ar") ?? "en",
    });

    await updateProgress(videoId, "generating_voice", "Creating Voiceover...", 30, {
      script: scriptResult.script,
    });

    let voiceFilePath: string | null = null;
    try {
      const voiceOutputPath = path.join(tmpDir, "voice.mp3");
      const result = await generateVoiceover(scriptResult.script, voiceId || "Xb7hH8MSUJpSbSDYk0k2", voiceOutputPath);
      voiceFilePath = result;
    } catch (err) {
      logger.warn({ err, videoId }, "Voice generation failed, continuing without audio");
    }

    await updateProgress(videoId, "fetching_clips", "Animating image with Runway AI...", 45);

    const { publicUrl, localPath } = await resolveImageForGeneration(imageUrl, tmpDir);
    const outputVideoPath = path.join(tmpDir, "output.mp4");

    let generationSuccess = false;

    // --- Attempt 1: Runway AI (needs a public HTTPS URL) ---
    if (publicUrl && process.env.RUNWAY_API_KEY) {
      logger.info({ videoId, publicUrl }, "Trying Runway image-to-video");

      const prompt = topic?.trim()
        ? `${topic}. Smooth cinematic motion, high quality, no text overlays.`
        : "Smooth cinematic motion from this image, high quality, no text overlays.";

      const runwayUrl = await runwayImageToVideo(publicUrl, prompt, { duration: 5, ratio });

      if (runwayUrl) {
        const runwayClipPath = path.join(tmpDir, "runway_clip.mp4");
        const downloaded = await downloadRunwayVideo(runwayUrl, runwayClipPath);

        if (downloaded) {
          await updateProgress(videoId, "rendering", "Compositing with voiceover...", 75);

          // Pass a placeholder imagePath — it won't be used when existingClipPath is set
          const placeholderPath = localPath ?? path.join(tmpDir, "placeholder.png");
          const { durationSeconds } = await renderImageVideo({
            imagePath: placeholderPath,
            script: scriptResult.script,
            format: format as "shorts" | "long",
            voiceFilePath,
            outputPath: outputVideoPath,
            hasWatermark,
            isPro: !hasWatermark,
            existingClipPath: runwayClipPath,
          });

          await updateProgress(videoId, "rendering", "Uploading Video...", 90);

          let videoUrl = "";
          try {
            const { publicUrl: uploadedUrl } = await uploadVideo(outputVideoPath, videoId);
            videoUrl = uploadedUrl;
          } catch (err) {
            logger.warn({ err, videoId }, "Storage upload failed");
          }

          await updateProgress(videoId, "completed", "Complete!", 100, { videoUrl, durationSeconds });
          logger.info({ videoId, durationSeconds, videoUrl }, "Runway image-to-video completed");
          generationSuccess = true;
        }
      }
    }

    // --- Attempt 2: Ken Burns FFmpeg effect (needs a local file) ---
    if (!generationSuccess) {
      logger.info({ videoId }, "Falling back to Ken Burns image-to-video pipeline");
      await updateProgress(videoId, "rendering", "Applying Ken Burns Effect...", 65);

      if (!localPath) {
        throw new Error("Failed to obtain source image for video generation");
      }

      const { durationSeconds } = await renderImageVideo({
        imagePath: localPath,
        script: scriptResult.script,
        format: format as "shorts" | "long",
        voiceFilePath,
        outputPath: outputVideoPath,
        hasWatermark,
        isPro: !hasWatermark,
      });

      await updateProgress(videoId, "rendering", "Uploading Video...", 92);

      let videoUrl = "";
      try {
        const { publicUrl: uploadedUrl } = await uploadVideo(outputVideoPath, videoId);
        videoUrl = uploadedUrl;
      } catch (err) {
        logger.warn({ err, videoId }, "Storage upload failed");
      }

      await updateProgress(videoId, "completed", "Complete!", 100, { videoUrl, durationSeconds });
      logger.info({ videoId, durationSeconds, videoUrl }, "Image-to-video (Ken Burns) completed");
    }
  } catch (err) {
    logger.error({ err, videoId }, "Image-to-video pipeline failed");
    await db
      .update(videosTable)
      .set({
        status: "failed",
        errorMessage: err instanceof Error ? err.message : "Unknown error",
        progressStep: "Failed",
        updatedAt: new Date(),
      })
      .where(eq(videosTable.id, videoId));
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

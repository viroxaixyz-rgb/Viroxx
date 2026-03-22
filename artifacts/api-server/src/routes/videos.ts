import { Router, type IRouter } from "express";
import { db, videosTable, subscriptionsTable } from "@workspace/db";
import type { InsertVideo } from "@workspace/db";
import { eq, and, gte, desc, sql } from "drizzle-orm";
import { processVideoGeneration, queueVideoGeneration } from "../services/videoGenerationService";
import { CreateVideoBody, GetVideoParams, DeleteVideoParams, GetVideoStatusParams, GetVideoDownloadParams } from "@workspace/api-zod";
import { logger } from "../lib/logger";
import { deductCredits, grantWelcomeCreditsIfNeeded } from "../lib/credits";

const router: IRouter = Router();

router.get("/videos", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const videos = await db
    .select()
    .from(videosTable)
    .where(eq(videosTable.userId, req.user.id))
    .orderBy(desc(videosTable.createdAt));

  res.json({ videos });
});

router.post("/videos", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = CreateVideoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues.map(i => i.message).join("; ") });
    return;
  }

  const { topic, format, tone, voiceId, templateId, viralHook, customScript, visualStyle, language } = parsed.data;

  const [subscription] = await db
    .select()
    .from(subscriptionsTable)
    .where(eq(subscriptionsTable.userId, req.user.id));

  const isPro = subscription?.plan === "pro";

  await grantWelcomeCreditsIfNeeded(req.user.id);
  const creditResult = await deductCredits(req.user.id, "text-to-video");
  if (!creditResult.success) {
    res.status(402).json({ error: creditResult.error, creditsRequired: 20, creditsRemaining: creditResult.remaining });
    return;
  }

  const insertValues: InsertVideo = {
    userId: req.user.id,
    topic: topic.trim(),
    format,
    tone,
    voiceId: voiceId ?? null,
    templateId: templateId ?? null,
    useViralHook: viralHook,
    customScript: customScript ?? null,
    visualStyle: (visualStyle as InsertVideo["visualStyle"]) ?? "cinematic",
    language: (language as InsertVideo["language"]) ?? "en",
    status: "pending",
    hasWatermark: !isPro,
    progressStep: "Queued...",
    progressPercent: 0,
  };

  const [video] = await db
    .insert(videosTable)
    .values(insertValues)
    .returning();

  queueVideoGeneration(video.id, { priority: isPro ? "high" : "normal" });

  res.status(201).json({ video });
});

router.get("/videos/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const paramsParsed = GetVideoParams.safeParse(req.params);
  if (!paramsParsed.success) {
    res.status(400).json({ error: "Invalid video id" });
    return;
  }

  const [video] = await db
    .select()
    .from(videosTable)
    .where(and(eq(videosTable.id, paramsParsed.data.id), eq(videosTable.userId, req.user.id)));

  if (!video) {
    res.status(404).json({ error: "Video not found" });
    return;
  }

  res.json({ video });
});

router.get("/videos/:id/status", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const paramsParsed = GetVideoStatusParams.safeParse(req.params);
  if (!paramsParsed.success) {
    res.status(400).json({ error: "Invalid video id" });
    return;
  }

  const [video] = await db
    .select({
      id: videosTable.id,
      status: videosTable.status,
      progressStep: videosTable.progressStep,
      progressPercent: videosTable.progressPercent,
      videoUrl: videosTable.videoUrl,
      errorMessage: videosTable.errorMessage,
    })
    .from(videosTable)
    .where(and(eq(videosTable.id, paramsParsed.data.id), eq(videosTable.userId, req.user.id)));

  if (!video) {
    res.status(404).json({ error: "Video not found" });
    return;
  }

  res.json({
    id: video.id,
    status: video.status,
    progressStep: video.progressStep ?? null,
    progressPercent: video.progressPercent ?? null,
    videoUrl: video.videoUrl ?? null,
    errorMessage: video.errorMessage ?? null,
  });
});

router.get("/videos/:id/download", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const paramsParsed = GetVideoDownloadParams.safeParse(req.params);
  if (!paramsParsed.success) {
    res.status(400).json({ error: "Invalid video id" });
    return;
  }

  const [video] = await db
    .select()
    .from(videosTable)
    .where(and(eq(videosTable.id, paramsParsed.data.id), eq(videosTable.userId, req.user.id)));

  if (!video) {
    res.status(404).json({ error: "Video not found" });
    return;
  }

  if (video.status !== "completed" || !video.videoUrl) {
    res.status(400).json({ error: "Video is not ready for download" });
    return;
  }

  const bucketId = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
  if (!bucketId) {
    res.status(503).json({ error: "Object storage not configured" });
    return;
  }

  const objectPath = video.videoUrl.replace(/^\/api\/storage\/objects\//, "");

  try {
    const { Storage } = await import("@google-cloud/storage");
    const storage = new Storage();
    const bucket = storage.bucket(bucketId);
    const file = bucket.file(objectPath);

    const [exists] = await file.exists();
    if (!exists) {
      res.status(404).json({ error: "Video file not found in storage" });
      return;
    }

    const [metadata] = await file.getMetadata();
    const fileSize = Number(metadata.size ?? 0);

    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("Content-Disposition", `attachment; filename="video-${video.id}.mp4"`);
    res.setHeader("Cache-Control", "private, no-store");
    if (fileSize > 0) {
      res.setHeader("Content-Length", String(fileSize));
    }

    const stream = file.createReadStream();
    stream.on("error", (err: Error) => {
      logger.error({ err, videoId: video.id }, "Stream error during video download");
      if (!res.headersSent) res.status(500).json({ error: "Stream error" });
    });
    stream.pipe(res);
  } catch (err) {
    logger.error({ err, videoId: video.id }, "Failed to stream video for download");
    if (!res.headersSent) {
      res.status(500).json({ error: "Failed to download video" });
    }
  }
});

router.delete("/videos/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const paramsParsed = DeleteVideoParams.safeParse(req.params);
  if (!paramsParsed.success) {
    res.status(400).json({ error: "Invalid video id" });
    return;
  }

  const [video] = await db
    .select()
    .from(videosTable)
    .where(and(eq(videosTable.id, paramsParsed.data.id), eq(videosTable.userId, req.user.id)));

  if (!video) {
    res.status(404).json({ error: "Video not found" });
    return;
  }

  await db.delete(videosTable).where(eq(videosTable.id, paramsParsed.data.id));
  res.json({ success: true });
});

export default router;

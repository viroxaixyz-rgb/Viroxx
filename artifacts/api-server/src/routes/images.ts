import { Router, type IRouter } from "express";
import multer from "multer";
import { db, imagesTable, subscriptionsTable, videosTable } from "@workspace/db";
import type { InsertImage, InsertVideo } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { z } from "zod";
import { generateImage } from "../services/imageService";
import { uploadImage, deleteImageObject } from "../services/storageService";
import { queueImageToVideoGeneration } from "../services/imageToVideoService";
import { logger } from "../lib/logger";
import { deductCredits, grantWelcomeCreditsIfNeeded } from "../lib/credits";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

const router: IRouter = Router();

const CreateImageBody = z.object({
  prompt: z.string().min(3).max(1000),
  style: z.enum(["photo-realistic", "illustration", "cinematic", "abstract", "anime", "oil_painting"]).default("photo-realistic"),
  aspectRatio: z.enum(["1:1", "16:9", "9:16", "4:3"]).default("1:1"),
});

const ALLOWED_IMAGE_URL = (val: string) => {
  if (val.startsWith("/api/storage/objects/")) return true;
  if (val.startsWith("data:image/")) return true;
  return false;
};

const CreateVideoFromImageBody = z.object({
  imageUrl: z.string().min(1).refine(ALLOWED_IMAGE_URL, { message: "imageUrl must be an internal storage path (/api/storage/objects/…) or a data:image/ URL" }),
  topic: z.string().max(500).nullable().optional(),
  format: z.enum(["shorts", "long"]),
  language: z.enum(["en", "es", "fr", "hi", "pt", "de", "ja", "ar"]).default("en"),
  voiceId: z.string().nullable().optional(),
});

router.get("/images", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const images = await db
    .select()
    .from(imagesTable)
    .where(eq(imagesTable.userId, req.user.id))
    .orderBy(desc(imagesTable.createdAt));

  res.json({ images });
});

router.post("/images", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  await grantWelcomeCreditsIfNeeded(req.user.id);
  const creditResult = await deductCredits(req.user.id, "text-to-image");
  if (!creditResult.success) {
    res.status(402).json({ error: creditResult.error, creditsRequired: 5, creditsRemaining: creditResult.remaining });
    return;
  }

  const parsed = CreateImageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues.map((i: { message: string }) => i.message).join("; ") });
    return;
  }

  const { prompt, style, aspectRatio } = parsed.data;

  const insertValues: InsertImage = {
    userId: req.user.id,
    prompt: prompt.trim(),
    style,
  };

  const [image] = await db
    .insert(imagesTable)
    .values(insertValues)
    .returning();

  res.status(201).json({ image });

  generateImage(prompt, style, aspectRatio, image.id)
    .then(async ({ imageUrl, imageObjectPath }) => {
      await db
        .update(imagesTable)
        .set({ imageUrl, imageObjectPath })
        .where(eq(imagesTable.id, image.id));
    })
    .catch(async (err) => {
      console.error("Image generation failed:", err);
    });
});

router.post("/images/upload", upload.single("file"), async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: "No image file provided" });
    return;
  }

  const tmpId = `upload_${req.user.id}_${Date.now()}`;
  const tmpPath = `/tmp/${tmpId}.png`;

  const { promises: fs } = await import("fs");
  try {
    await fs.writeFile(tmpPath, req.file.buffer);
    const { objectPath, publicUrl } = await uploadImage(tmpPath, tmpId);
    await fs.unlink(tmpPath).catch(() => {});

    const [image] = await db
      .insert(imagesTable)
      .values({
        userId: req.user.id,
        prompt: "User uploaded image",
        style: "photo-realistic",
        imageUrl: publicUrl,
        imageObjectPath: objectPath,
      })
      .returning();

    res.status(201).json({ image });
  } catch (err) {
    await fs.unlink(tmpPath).catch(() => {});
    res.status(500).json({ error: "Failed to upload image" });
  }
});

router.delete("/images/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;

  const [image] = await db
    .select()
    .from(imagesTable)
    .where(and(eq(imagesTable.id, id), eq(imagesTable.userId, req.user.id)));

  if (!image) {
    res.status(404).json({ error: "Image not found" });
    return;
  }

  if (image.imageObjectPath) {
    await deleteImageObject(image.imageObjectPath);
  }

  await db.delete(imagesTable).where(eq(imagesTable.id, id));
  res.json({ success: true });
});

router.post("/videos/from-image", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = CreateVideoFromImageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues.map((i: { message: string }) => i.message).join("; ") });
    return;
  }

  const { imageUrl, topic, format, language, voiceId } = parsed.data;

  let resolvedObjectPath: string | null = null;

  if (imageUrl.startsWith("/api/storage/objects/")) {
    const rawPath = imageUrl.replace(/^\/api\/storage\/objects\//, "").replace(/^\//, "");
    const storedPath = `/objects/${rawPath}`;

    const [ownedImage] = await db
      .select()
      .from(imagesTable)
      .where(
        and(
          eq(imagesTable.userId, req.user.id),
          eq(imagesTable.imageObjectPath, storedPath),
        ),
      );

    if (!ownedImage) {
      logger.warn({ userId: req.user.id, storedPath }, "Rejected /videos/from-image: object not owned by user");
      res.status(403).json({ error: "You do not have permission to use this image." });
      return;
    }

    resolvedObjectPath = rawPath;
  }

  const [subscription] = await db
    .select()
    .from(subscriptionsTable)
    .where(eq(subscriptionsTable.userId, req.user.id));

  const isPro = subscription?.plan === "pro";

  await grantWelcomeCreditsIfNeeded(req.user.id);
  const creditResult = await deductCredits(req.user.id, "image-to-video");
  if (!creditResult.success) {
    res.status(402).json({ error: creditResult.error, creditsRequired: 15, creditsRemaining: creditResult.remaining });
    return;
  }

  const insertValues: InsertVideo = {
    userId: req.user.id,
    topic: topic?.trim() || "AI-generated video from image",
    format,
    tone: "storytelling",
    voiceId: voiceId ?? null,
    language: (language as InsertVideo["language"]) ?? "en",
    visualStyle: "cinematic",
    status: "pending",
    hasWatermark: !isPro,
    progressStep: "Queued...",
    progressPercent: 0,
  };

  const [video] = await db
    .insert(videosTable)
    .values(insertValues)
    .returning();

  const resolvedImageRef = resolvedObjectPath
    ? `__object__:${resolvedObjectPath}`
    : imageUrl;

  queueImageToVideoGeneration(video.id, resolvedImageRef, { priority: isPro ? "high" : "normal" });

  res.status(201).json({ video });
});

export default router;

import { Router, type IRouter, type RequestHandler } from "express";
import { Storage } from "@google-cloud/storage";
import { db, videosTable, imagesTable, projectsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "../lib/logger";

const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";

const router: IRouter = Router();

let _storageClient: Storage | null = null;
function getStorageClient(): Storage {
  if (!_storageClient) {
    _storageClient = new Storage({
      credentials: {
        audience: "replit",
        subject_token_type: "access_token",
        token_url: `${REPLIT_SIDECAR_ENDPOINT}/token`,
        type: "external_account",
        credential_source: {
          url: `${REPLIT_SIDECAR_ENDPOINT}/credential`,
          format: {
            type: "json",
            subject_token_field_name: "access_token",
          },
        },
        universe_domain: "googleapis.com",
      },
      projectId: "",
    });
  }
  return _storageClient;
}

const serveStorageObject: RequestHandler = async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const bucketId = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
  if (!bucketId) {
    res.status(503).json({ error: "Object storage not configured" });
    return;
  }

  const objectPath = req.path.replace(/^\//, "");
  if (!objectPath) {
    res.status(400).json({ error: "Object path required" });
    return;
  }

  const expectedUrl = `/api/storage/objects/${objectPath}`;

  const [video] = await db
    .select({ id: videosTable.id, userId: videosTable.userId })
    .from(videosTable)
    .where(and(eq(videosTable.videoUrl, expectedUrl), eq(videosTable.userId, req.user.id)));

  let isAuthorized = !!video;
  let contentType = "video/mp4";
  let fileId = video?.id ?? "";
  let isImage = false;

  if (!isAuthorized) {
    const [image] = await db
      .select({ id: imagesTable.id, userId: imagesTable.userId })
      .from(imagesTable)
      .where(and(eq(imagesTable.imageUrl, expectedUrl), eq(imagesTable.userId, req.user.id)));

    if (image) {
      isAuthorized = true;
      contentType = "image/png";
      fileId = image.id;
      isImage = true;
    }
  }

  if (!isAuthorized) {
    const [project] = await db
      .select({ id: projectsTable.id, userId: projectsTable.userId, type: projectsTable.type })
      .from(projectsTable)
      .where(and(eq(projectsTable.fileUrl, expectedUrl), eq(projectsTable.userId, req.user.id)));

    if (project) {
      isAuthorized = true;
      isImage = project.type === "image";
      contentType = isImage ? "image/png" : "video/mp4";
      fileId = project.id;
    }
  }

  if (!isAuthorized) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  try {
    const storage = getStorageClient();
    const bucket = storage.bucket(bucketId);
    const file = bucket.file(objectPath);

    const [exists] = await file.exists();
    if (!exists) {
      res.status(404).json({ error: "Object not found" });
      return;
    }

    const [metadata] = await file.getMetadata();
    const fileSize = Number(metadata.size ?? 0);

    // Use actual content-type from GCS metadata for images (may be jpeg or png)
    if (isImage && metadata.contentType) {
      contentType = metadata.contentType;
    }

    const imageExt = contentType === "image/jpeg" ? "jpg" : "png";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "private, max-age=3600");
    if (contentType === "video/mp4") {
      res.setHeader("Content-Disposition", `inline; filename="video-${fileId}.mp4"`);
    } else {
      res.setHeader("Content-Disposition", `inline; filename="image-${fileId}.${imageExt}"`);
    }

    const rangeHeader = req.headers["range"];
    if (contentType === "video/mp4" && rangeHeader && fileSize > 0) {
      const [startStr, endStr] = rangeHeader.replace(/bytes=/, "").split("-");
      const start = parseInt(startStr, 10);
      const end = endStr ? parseInt(endStr, 10) : fileSize - 1;
      const chunkSize = end - start + 1;

      res.status(206);
      res.setHeader("Content-Range", `bytes ${start}-${end}/${fileSize}`);
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Length", String(chunkSize));

      const stream = file.createReadStream({ start, end });
      stream.on("error", (err) => {
        logger.error({ err, objectPath }, "Stream error serving storage range");
        if (!res.headersSent) res.status(500).json({ error: "Stream error" });
      });
      stream.pipe(res);
      return;
    }

    if (contentType === "video/mp4" && fileSize > 0) {
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Length", String(fileSize));
    }

    const stream = file.createReadStream();
    stream.on("error", (err) => {
      logger.error({ err, objectPath }, "Stream error serving storage object");
      if (!res.headersSent) {
        res.status(500).json({ error: "Stream error" });
      }
    });

    stream.pipe(res);
  } catch (err) {
    logger.error({ err, objectPath }, "Failed to serve storage object");
    if (!res.headersSent) {
      res.status(500).json({ error: "Failed to serve file" });
    }
  }
};

router.use("/storage/objects", serveStorageObject);

export default router;

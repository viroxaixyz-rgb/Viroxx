import { Storage } from "@google-cloud/storage";
import { promises as fs } from "fs";
import { logger } from "../lib/logger";

const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";

const bucketId = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
const privateDir = process.env.PRIVATE_OBJECT_DIR;

let storageClient: Storage | null = null;

function getStorageClient(): Storage {
  if (!storageClient) {
    storageClient = new Storage({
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
  return storageClient;
}

export async function uploadVideo(
  localFilePath: string,
  videoId: string,
): Promise<{ objectPath: string; publicUrl: string }> {
  if (!bucketId || !privateDir) {
    logger.warn("Object storage not configured");
    throw new Error("Object storage not configured");
  }

  const fileName = `videos/${videoId}.mp4`;
  const destPath = `${privateDir}/${fileName}`.replace(/\/+/g, "/").replace(/^\//, "");

  try {
    const storage = getStorageClient();
    const bucket = storage.bucket(bucketId);
    await bucket.upload(localFilePath, {
      destination: destPath,
      metadata: { contentType: "video/mp4" },
    });

    const objectPath = `/objects/${destPath}`;
    const publicUrl = `/api/storage/objects/${destPath}`;

    logger.info({ videoId, objectPath }, "Video uploaded to object storage");
    return { objectPath, publicUrl };
  } catch (err) {
    logger.error({ err, videoId }, "Failed to upload video to object storage");
    throw err;
  }
}

export async function getVideoServingUrl(objectPath: string): Promise<string> {
  return `/api/storage/objects/${objectPath.replace(/^\/objects\//, "")}`;
}

export async function deleteVideoObject(objectPath: string): Promise<void> {
  if (!bucketId) {
    logger.warn("Object storage not configured, skipping delete");
    return;
  }

  try {
    const normalised = objectPath
      .replace(/^\/objects\//, "")
      .replace(/^\//, "");
    const storage = getStorageClient();
    await storage.bucket(bucketId).file(normalised).delete({ ignoreNotFound: true });
    logger.info({ objectPath }, "Video object deleted from storage");
  } catch (err) {
    logger.error({ err, objectPath }, "Failed to delete video object from storage");
  }
}

export async function uploadImage(
  localFilePath: string,
  imageId: string,
  mimeType: string = "image/png",
): Promise<{ objectPath: string; publicUrl: string }> {
  if (!bucketId || !privateDir) {
    logger.warn("Object storage not configured");
    throw new Error("Object storage not configured");
  }

  const ext = mimeType === "image/jpeg" ? "jpg" : "png";
  const fileName = `images/${imageId}.${ext}`;
  const destPath = `${privateDir}/${fileName}`.replace(/\/+/g, "/").replace(/^\//, "");

  try {
    const storage = getStorageClient();
    const bucket = storage.bucket(bucketId);
    await bucket.upload(localFilePath, {
      destination: destPath,
      metadata: { contentType: mimeType },
    });

    const objectPath = `/objects/${destPath}`;
    const publicUrl = `/api/storage/objects/${destPath}`;

    logger.info({ imageId, objectPath, mimeType }, "Image uploaded to object storage");
    return { objectPath, publicUrl };
  } catch (err) {
    logger.error({ err, imageId }, "Failed to upload image to object storage");
    throw err;
  }
}

export async function deleteImageObject(objectPath: string): Promise<void> {
  if (!bucketId) {
    logger.warn("Object storage not configured, skipping delete");
    return;
  }

  try {
    const normalised = objectPath
      .replace(/^\/objects\//, "")
      .replace(/^\//, "");
    const storage = getStorageClient();
    await storage.bucket(bucketId).file(normalised).delete({ ignoreNotFound: true });
    logger.info({ objectPath }, "Image object deleted from storage");
  } catch (err) {
    logger.error({ err, objectPath }, "Failed to delete image object from storage");
  }
}

export async function uploadAudio(
  localFilePath: string,
  audioId: string,
  mimeType: string = "audio/mpeg",
): Promise<{ objectPath: string; publicUrl: string }> {
  if (!bucketId || !privateDir) {
    logger.warn("Object storage not configured");
    throw new Error("Object storage not configured");
  }

  const ext = mimeType.includes("wav") ? "wav" : "mp3";
  const fileName = `audio/${audioId}.${ext}`;
  const destPath = `${privateDir}/${fileName}`.replace(/\/+/g, "/").replace(/^\//, "");

  try {
    const storage = getStorageClient();
    const bucket = storage.bucket(bucketId);
    await bucket.upload(localFilePath, {
      destination: destPath,
      metadata: { contentType: mimeType },
    });

    const objectPath = `/objects/${destPath}`;
    const publicUrl = `/api/storage/objects/${destPath}`;

    logger.info({ audioId, objectPath, mimeType }, "Audio uploaded to object storage");
    return { objectPath, publicUrl };
  } catch (err) {
    logger.error({ err, audioId }, "Failed to upload audio to object storage");
    throw err;
  }
}

export async function downloadImageObject(objectPath: string, destPath: string): Promise<void> {
  if (!bucketId) {
    throw new Error("Object storage not configured - missing DEFAULT_OBJECT_STORAGE_BUCKET_ID");
  }
  // objectPath may look like: replit-objstore-xxx/.private/images/foo.png
  // or /objects/replit-objstore-xxx/.private/images/foo.png
  // Strip the /objects/ prefix if present, then use the whole path as the file key
  // within the configured bucket (same as how the storage serve route works).
  const normalized = objectPath.replace(/^\/objects\//, "").replace(/^\//, "");

  const storage = getStorageClient();
  await storage.bucket(bucketId).file(normalized).download({ destination: destPath });
}

export async function cleanupLocalFile(filePath: string): Promise<void> {
  try {
    await fs.unlink(filePath);
  } catch {
  }
}

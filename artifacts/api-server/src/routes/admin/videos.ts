import { Router, type IRouter } from "express";
import { db, videosTable, adminLogsTable } from "@workspace/db";
import { eq, and, gte, lte, sql, desc } from "drizzle-orm";
import { adminAuthMiddleware, type AdminRequest } from "../../middlewares/adminAuth";
import { deleteVideoObject } from "../../services/storageService";
import type { Request, Response } from "express";

const router: IRouter = Router();

router.get("/admin/videos", adminAuthMiddleware, async (req, res) => {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
  const offset = (page - 1) * limit;

  const conditions = [];

  if (typeof req.query.userId === "string" && req.query.userId) {
    conditions.push(sql`${videosTable.userId}::text = ${req.query.userId}`);
  }
  if (typeof req.query.status === "string" && req.query.status) {
    conditions.push(sql`${videosTable.status}::text = ${req.query.status}`);
  }
  if (typeof req.query.from === "string" && req.query.from) {
    conditions.push(gte(videosTable.createdAt, new Date(req.query.from)));
  }
  if (typeof req.query.to === "string" && req.query.to) {
    conditions.push(lte(videosTable.createdAt, new Date(req.query.to)));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [videos, [{ total }]] = await Promise.all([
    db
      .select({
        id: videosTable.id,
        userId: videosTable.userId,
        topic: videosTable.topic,
        format: videosTable.format,
        tone: videosTable.tone,
        status: videosTable.status,
        durationSeconds: videosTable.durationSeconds,
        errorMessage: videosTable.errorMessage,
        script: videosTable.script,
        hasWatermark: videosTable.hasWatermark,
        customScript: videosTable.customScript,
        visualStyle: videosTable.visualStyle,
        language: videosTable.language,
        createdAt: videosTable.createdAt,
      })
      .from(videosTable)
      .where(whereClause)
      .orderBy(desc(videosTable.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ total: sql<number>`count(*)` }).from(videosTable).where(whereClause),
  ]);

  res.json({ videos, total: Number(total), page, limit });
});

router.delete("/admin/videos/:id", adminAuthMiddleware, async (req: Request, res: Response) => {
  const id = req.params["id"] as string;
  const adminEmail = (req as AdminRequest).adminEmail;

  const [video] = await db.select().from(videosTable).where(eq(videosTable.id, id));
  if (!video) {
    res.status(404).json({ error: "Video not found" });
    return;
  }

  await db.insert(adminLogsTable).values({
    adminEmail,
    action: "delete_video",
    metadata: { videoId: id, userId: video.userId, topic: video.topic },
  });
  await db.delete(videosTable).where(eq(videosTable.id, id));

  if (video.videoObjectPath) {
    await deleteVideoObject(video.videoObjectPath);
  }

  res.json({ success: true });
});

export default router;

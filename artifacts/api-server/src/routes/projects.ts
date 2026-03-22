import { Router, type IRouter } from "express";
import { db, projectsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { logger } from "../lib/logger";
import { deleteImageObject } from "../services/storageService";

const router: IRouter = Router();

router.get("/projects", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const type = req.query.type as string | undefined;

  let query = db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.userId, req.user.id))
    .$dynamic();

  if (type && ["video", "image", "audio"].includes(type)) {
    query = query.where(
      and(
        eq(projectsTable.userId, req.user.id),
        eq(projectsTable.type, type as "video" | "image" | "audio"),
      ),
    );
  }

  const projects = await query.orderBy(desc(projectsTable.createdAt));
  res.json({ projects });
});

router.patch("/projects/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;
  const { title } = req.body as { title?: string };

  if (!title || typeof title !== "string" || !title.trim()) {
    res.status(400).json({ error: "title is required" });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(and(eq(projectsTable.id, id), eq(projectsTable.userId, req.user.id)));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const [updated] = await db
    .update(projectsTable)
    .set({ title: title.trim() })
    .where(eq(projectsTable.id, id))
    .returning();

  res.json({ project: updated });
});

router.delete("/projects/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { id } = req.params;

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(and(eq(projectsTable.id, id), eq(projectsTable.userId, req.user.id)));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  if (project.fileObjectPath) {
    await deleteImageObject(project.fileObjectPath).catch((err) => {
      logger.warn({ err, id }, "Failed to delete project file from storage");
    });
  }

  await db.delete(projectsTable).where(eq(projectsTable.id, id));
  res.json({ success: true });
});

export default router;

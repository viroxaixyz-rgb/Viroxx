import { Router, type IRouter } from "express";
import { db, adminLogsTable } from "@workspace/db";
import { sql, desc } from "drizzle-orm";
import { adminAuthMiddleware } from "../../middlewares/adminAuth";

const router: IRouter = Router();

router.get("/admin/logs", adminAuthMiddleware, async (req, res) => {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
  const offset = (page - 1) * limit;

  const [logs, [{ total }]] = await Promise.all([
    db
      .select()
      .from(adminLogsTable)
      .orderBy(desc(adminLogsTable.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ total: sql<number>`count(*)` }).from(adminLogsTable),
  ]);

  res.json({ logs, total: Number(total), page, limit });
});

export default router;

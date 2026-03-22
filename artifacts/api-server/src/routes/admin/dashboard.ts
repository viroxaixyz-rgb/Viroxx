import { Router, type IRouter } from "express";
import { db, usersTable, videosTable, subscriptionsTable } from "@workspace/db";
import { sql, gte, eq } from "drizzle-orm";
import { adminAuthMiddleware } from "../../middlewares/adminAuth";

const router: IRouter = Router();

router.get("/admin/dashboard", adminAuthMiddleware, async (_req, res) => {
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [[totalUsers], [activeUsers], [totalVideos], [activeSubscriptions], videosByStatus] =
    await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(usersTable),
      db
        .select({ count: sql<number>`count(*)` })
        .from(usersTable)
        .where(gte(usersTable.updatedAt, yesterday)),
      db.select({ count: sql<number>`count(*)` }).from(videosTable),
      db
        .select({ count: sql<number>`count(*)` })
        .from(subscriptionsTable)
        .where(eq(subscriptionsTable.plan, "pro")),
      db
        .select({ status: videosTable.status, count: sql<number>`count(*)` })
        .from(videosTable)
        .groupBy(videosTable.status),
    ]);

  const proCount = Number(activeSubscriptions?.count ?? 0);
  const estimatedMonthlyRevenue = proCount * 29;

  res.json({
    totalUsers: Number(totalUsers?.count ?? 0),
    activeUsers: Number(activeUsers?.count ?? 0),
    totalVideos: Number(totalVideos?.count ?? 0),
    activeSubscriptions: proCount,
    estimatedMonthlyRevenue,
    videosByStatus: videosByStatus.map((r) => ({
      status: r.status,
      count: Number(r.count),
    })),
  });
});

export default router;

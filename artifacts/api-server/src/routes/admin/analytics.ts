import { Router, type IRouter } from "express";
import { db, usersTable, videosTable } from "@workspace/db";
import { sql, gte, desc } from "drizzle-orm";
import { adminAuthMiddleware } from "../../middlewares/adminAuth";

const router: IRouter = Router();

router.get("/admin/analytics", adminAuthMiddleware, async (_req, res) => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [dailySignups, dailyVideos, topUsers, dailyActiveUsers] = await Promise.all([
    db
      .select({
        date: sql<string>`date_trunc('day', ${usersTable.createdAt})::date::text`,
        count: sql<number>`count(*)`,
      })
      .from(usersTable)
      .where(gte(usersTable.createdAt, thirtyDaysAgo))
      .groupBy(sql`date_trunc('day', ${usersTable.createdAt})`)
      .orderBy(sql`date_trunc('day', ${usersTable.createdAt})`),
    db
      .select({
        date: sql<string>`date_trunc('day', ${videosTable.createdAt})::date::text`,
        count: sql<number>`count(*)`,
      })
      .from(videosTable)
      .where(gte(videosTable.createdAt, thirtyDaysAgo))
      .groupBy(sql`date_trunc('day', ${videosTable.createdAt})`)
      .orderBy(sql`date_trunc('day', ${videosTable.createdAt})`),
    db
      .select({
        userId: videosTable.userId,
        count: sql<number>`count(*)`,
      })
      .from(videosTable)
      .groupBy(videosTable.userId)
      .orderBy(desc(sql`count(*)`))
      .limit(10),
    db
      .select({
        date: sql<string>`date_trunc('day', ${usersTable.updatedAt})::date::text`,
        count: sql<number>`count(distinct ${usersTable.id})`,
      })
      .from(usersTable)
      .where(gte(usersTable.updatedAt, thirtyDaysAgo))
      .groupBy(sql`date_trunc('day', ${usersTable.updatedAt})`)
      .orderBy(sql`date_trunc('day', ${usersTable.updatedAt})`),
  ]);

  res.json({
    dailySignups: dailySignups.map((r) => ({ date: r.date, count: Number(r.count) })),
    dailyVideos: dailyVideos.map((r) => ({ date: r.date, count: Number(r.count) })),
    topUsers: topUsers.map((r) => ({ userId: r.userId, videoCount: Number(r.count) })),
    dailyActiveUsers: dailyActiveUsers.map((r) => ({ date: r.date, count: Number(r.count) })),
  });
});

export default router;

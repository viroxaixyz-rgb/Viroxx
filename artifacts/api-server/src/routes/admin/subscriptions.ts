import { Router, type IRouter } from "express";
import { db, subscriptionsTable, usersTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { adminAuthMiddleware } from "../../middlewares/adminAuth";

const router: IRouter = Router();

router.get("/admin/subscriptions", adminAuthMiddleware, async (_req, res) => {
  const subscriptions = await db
    .select({
      id: subscriptionsTable.id,
      userId: subscriptionsTable.userId,
      plan: subscriptionsTable.plan,
      stripeCustomerId: subscriptionsTable.stripeCustomerId,
      stripeSubscriptionId: subscriptionsTable.stripeSubscriptionId,
      currentPeriodEnd: subscriptionsTable.currentPeriodEnd,
      cancelAtPeriodEnd: subscriptionsTable.cancelAtPeriodEnd,
      createdAt: subscriptionsTable.createdAt,
      userEmail: usersTable.email,
    })
    .from(subscriptionsTable)
    .leftJoin(usersTable, eq(subscriptionsTable.userId, usersTable.id))
    .orderBy(subscriptionsTable.createdAt);

  const [{ proCount }] = await db
    .select({ proCount: sql<number>`count(*)` })
    .from(subscriptionsTable)
    .where(eq(subscriptionsTable.plan, "pro"));

  res.json({
    subscriptions,
    summary: {
      total: subscriptions.length,
      proCount: Number(proCount),
      estimatedMonthlyRevenue: Number(proCount) * 29,
    },
  });
});

export default router;

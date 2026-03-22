import { Router, type IRouter } from "express";
import { db, usersTable, videosTable, subscriptionsTable, adminLogsTable } from "@workspace/db";
import { eq, ilike, sql, desc } from "drizzle-orm";
import { adminAuthMiddleware, type AdminRequest } from "../../middlewares/adminAuth";
import { deleteVideoObject } from "../../services/storageService";
import { addCredits, ensureSubscription } from "../../lib/credits";
import type { Request } from "express";

const router: IRouter = Router();

router.get("/admin/users", adminAuthMiddleware, async (req, res) => {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
  const offset = (page - 1) * limit;
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

  const whereClause = search ? ilike(usersTable.email, `%${search}%`) : undefined;

  const [users, [{ total }]] = await Promise.all([
    db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        firstName: usersTable.firstName,
        lastName: usersTable.lastName,
        subscriptionPlan: usersTable.subscriptionPlan,
        banned: usersTable.banned,
        createdAt: usersTable.createdAt,
        videoCount: sql<number>`(select count(*) from ${videosTable} where ${videosTable.userId}::text = ${usersTable.id}::text)`,
        credits: sql<number>`(select coalesce(credits, 0) from ${subscriptionsTable} where ${subscriptionsTable.userId}::text = ${usersTable.id}::text limit 1)`,
      })
      .from(usersTable)
      .where(whereClause)
      .orderBy(desc(usersTable.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: sql<number>`count(*)` })
      .from(usersTable)
      .where(whereClause),
  ]);

  res.json({
    users: users.map((u) => ({ ...u, videoCount: Number(u.videoCount), credits: Number(u.credits ?? 0) })),
    total: Number(total),
    page,
    limit,
  });
});

router.patch("/admin/users/:id/ban", adminAuthMiddleware, async (req: Request, res) => {
  const id = req.params["id"] as string;
  const adminEmail = (req as AdminRequest).adminEmail;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  await db.update(usersTable).set({ banned: true }).where(eq(usersTable.id, id));
  await db.insert(adminLogsTable).values({
    adminEmail,
    action: "ban_user",
    metadata: { userId: id, email: user.email },
  });

  res.json({ success: true });
});

router.patch("/admin/users/:id/unban", adminAuthMiddleware, async (req: Request, res) => {
  const id = req.params["id"] as string;
  const adminEmail = (req as AdminRequest).adminEmail;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  await db.update(usersTable).set({ banned: false }).where(eq(usersTable.id, id));
  await db.insert(adminLogsTable).values({
    adminEmail,
    action: "unban_user",
    metadata: { userId: id, email: user.email },
  });

  res.json({ success: true });
});

router.delete("/admin/users/:id", adminAuthMiddleware, async (req: Request, res) => {
  const id = req.params["id"] as string;
  const adminEmail = (req as AdminRequest).adminEmail;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const userVideos = await db
    .select({ id: videosTable.id, videoObjectPath: videosTable.videoObjectPath })
    .from(videosTable)
    .where(sql`${videosTable.userId}::text = ${id}`);

  await db.insert(adminLogsTable).values({
    adminEmail,
    action: "delete_user",
    metadata: { userId: id, email: user.email, videoCount: userVideos.length },
  });

  await db.delete(videosTable).where(sql`${videosTable.userId}::text = ${id}`);
  await db.delete(subscriptionsTable).where(eq(subscriptionsTable.userId, id));
  await db.delete(usersTable).where(eq(usersTable.id, id));

  for (const video of userVideos) {
    if (video.videoObjectPath) {
      await deleteVideoObject(video.videoObjectPath);
    }
  }

  res.json({ success: true });
});

router.patch("/admin/users/:id/set-plan", adminAuthMiddleware, async (req: Request, res) => {
  const id = req.params["id"] as string;
  const adminEmail = (req as AdminRequest).adminEmail;
  const { plan } = req.body as { plan: "pro" | "free" };

  if (!["pro", "free"].includes(plan)) {
    res.status(400).json({ error: "Invalid plan. Must be 'pro' or 'free'." });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  await ensureSubscription(id);

  const periodEnd = plan === "pro" ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) : null;

  await Promise.all([
    db.update(usersTable).set({ subscriptionPlan: plan }).where(eq(usersTable.id, id)),
    db.update(subscriptionsTable).set({
      plan,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: false,
      updatedAt: new Date(),
    }).where(eq(subscriptionsTable.userId, id)),
  ]);

  await db.insert(adminLogsTable).values({
    adminEmail,
    action: `set_plan_${plan}`,
    metadata: { userId: id, email: user.email, plan },
  });

  res.json({ success: true, plan });
});

router.post("/admin/users/:id/add-credits", adminAuthMiddleware, async (req: Request, res) => {
  const id = req.params["id"] as string;
  const adminEmail = (req as AdminRequest).adminEmail;
  const { amount } = req.body as { amount: number };

  if (!Number.isInteger(amount) || amount <= 0 || amount > 100000) {
    res.status(400).json({ error: "Amount must be a positive integer (max 100,000)." });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const newBalance = await addCredits(id, amount, "admin_grant");

  await db.insert(adminLogsTable).values({
    adminEmail,
    action: "add_credits",
    metadata: { userId: id, email: user.email, amount, newBalance },
  });

  res.json({ success: true, amount, newBalance });
});

export default router;

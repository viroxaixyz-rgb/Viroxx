import { Router, type IRouter } from "express";
import { db, creditTransactionsTable } from "@workspace/db";
import { eq, desc, sum } from "drizzle-orm";

const router: IRouter = Router();

router.get("/credits/usage", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const transactions = await db
    .select()
    .from(creditTransactionsTable)
    .where(eq(creditTransactionsTable.userId, req.user.id))
    .orderBy(desc(creditTransactionsTable.createdAt))
    .limit(200);

  const byTool: Record<string, number> = {};
  let totalUsed = 0;

  for (const tx of transactions) {
    if (tx.type === "deduct") {
      byTool[tx.tool] = (byTool[tx.tool] ?? 0) + tx.creditsUsed;
      totalUsed += tx.creditsUsed;
    }
  }

  res.json({
    totalUsed,
    byTool,
    transactions: transactions.map((tx) => ({
      id: tx.id,
      tool: tx.tool,
      creditsUsed: tx.creditsUsed,
      creditsBefore: tx.creditsBefore,
      creditsAfter: tx.creditsAfter,
      type: tx.type,
      createdAt: tx.createdAt,
    })),
  });
});

export default router;

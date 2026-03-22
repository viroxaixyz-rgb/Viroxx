import { db, subscriptionsTable, creditTransactionsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { logger } from "./logger";

export const WELCOME_CREDITS = 100;

export const TOOL_COSTS = {
  "text-to-video": 20,
  "image-to-video": 15,
  "video-to-video": 10,
  "speech-to-video": 10,
  "lip-sync": 10,
  "video-editing": 5,
  "text-to-image": 5,
  "image-to-image": 5,
  "image-editing": 5,
  "text-to-music": 5,
  "text-to-speech": 3,
  "audio-effects": 3,
  "speech-to-text": 2,
} as const;

export type ToolKey = keyof typeof TOOL_COSTS;

export async function ensureSubscription(userId: string) {
  const [existing] = await db
    .select()
    .from(subscriptionsTable)
    .where(eq(subscriptionsTable.userId, userId));

  if (existing) return existing;

  const [created] = await db
    .insert(subscriptionsTable)
    .values({ userId, plan: "free", credits: 0 })
    .returning();

  return created;
}

export async function grantWelcomeCreditsIfNeeded(userId: string): Promise<{ granted: boolean; credits: number }> {
  const sub = await ensureSubscription(userId);

  if (sub.creditsGrantedAt) {
    return { granted: false, credits: sub.credits };
  }

  const [updated] = await db
    .update(subscriptionsTable)
    .set({
      credits: sql`${subscriptionsTable.credits} + ${WELCOME_CREDITS}`,
      creditsGrantedAt: new Date(),
    })
    .where(eq(subscriptionsTable.userId, userId))
    .returning();

  await db.insert(creditTransactionsTable).values({
    userId,
    tool: "welcome-bonus",
    creditsUsed: WELCOME_CREDITS,
    creditsBefore: 0,
    creditsAfter: updated.credits,
    type: "welcome",
  }).catch(() => {});

  logger.info({ userId, credits: updated.credits }, "Welcome credits granted");
  return { granted: true, credits: updated.credits };
}

export interface DeductResult {
  success: boolean;
  remaining: number;
  error?: string;
}

export async function deductCredits(userId: string, tool: ToolKey): Promise<DeductResult> {
  const sub = await ensureSubscription(userId);

  if (sub.plan === "pro") {
    return { success: true, remaining: sub.credits };
  }

  const cost = TOOL_COSTS[tool];

  if (sub.credits < cost) {
    return {
      success: false,
      remaining: sub.credits,
      error: `Not enough credits. This action costs ${cost} credits but you only have ${sub.credits}.`,
    };
  }

  const [updated] = await db
    .update(subscriptionsTable)
    .set({ credits: sql`${subscriptionsTable.credits} - ${cost}` })
    .where(eq(subscriptionsTable.userId, userId))
    .returning();

  await db.insert(creditTransactionsTable).values({
    userId,
    tool,
    creditsUsed: cost,
    creditsBefore: sub.credits,
    creditsAfter: updated.credits,
    type: "deduct",
  }).catch(() => {});

  logger.info({ userId, tool, cost, remaining: updated.credits }, "Credits deducted");
  return { success: true, remaining: updated.credits };
}

export async function getCredits(userId: string): Promise<number> {
  const sub = await ensureSubscription(userId);
  return sub.credits;
}

export async function addCredits(userId: string, amount: number, label = "purchase"): Promise<number> {
  const sub = await ensureSubscription(userId);

  const [updated] = await db
    .update(subscriptionsTable)
    .set({ credits: sql`${subscriptionsTable.credits} + ${amount}` })
    .where(eq(subscriptionsTable.userId, userId))
    .returning();

  await db.insert(creditTransactionsTable).values({
    userId,
    tool: label,
    creditsUsed: amount,
    creditsBefore: sub.credits,
    creditsAfter: updated.credits,
    type: "add",
  }).catch(() => {});

  logger.info({ userId, amount, newBalance: updated.credits }, "Credits added");
  return updated.credits;
}

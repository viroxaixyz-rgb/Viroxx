import { Router, type IRouter } from "express";
import Stripe from "stripe";
import { db, usersTable, videosTable, subscriptionsTable } from "@workspace/db";
import { eq, and, gte, sql } from "drizzle-orm";
import { logger } from "../lib/logger";
import { grantWelcomeCreditsIfNeeded, TOOL_COSTS } from "../lib/credits";

const router: IRouter = Router();

function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  return new Stripe(key, { apiVersion: "2026-02-25.clover" });
}

async function getOrCreateSubscription(userId: string) {
  const [existing] = await db
    .select()
    .from(subscriptionsTable)
    .where(eq(subscriptionsTable.userId, userId));

  if (existing) return existing;

  const [created] = await db
    .insert(subscriptionsTable)
    .values({ userId, plan: "free" })
    .returning();

  return created;
}

router.get("/subscription", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { credits } = await grantWelcomeCreditsIfNeeded(req.user.id);
  const subscription = await getOrCreateSubscription(req.user.id);
  const plan = subscription.plan === "pro" ? "pro" : "free";

  res.json({
    plan,
    credits: plan === "pro" ? null : credits,
    isPro: plan === "pro",
    toolCosts: TOOL_COSTS,
    stripeCustomerId: subscription.stripeCustomerId ?? null,
    stripeSubscriptionId: subscription.stripeSubscriptionId ?? null,
    currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() ?? null,
  });
});

router.post("/subscription/checkout", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const stripe = getStripe();
  if (!stripe) {
    res.status(503).json({ error: "Payment processing not configured. Please add STRIPE_SECRET_KEY." });
    return;
  }

  const priceId = process.env.STRIPE_PRICE_ID;
  if (!priceId) {
    res.status(503).json({ error: "Stripe price not configured. Please set STRIPE_PRICE_ID." });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user.id));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const subscription = await getOrCreateSubscription(req.user.id);

  const origin = `${req.headers["x-forwarded-proto"] || "https"}://${req.headers["x-forwarded-host"] || req.headers["host"]}`;

  let customerId = subscription.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email ?? undefined,
      name: [user.firstName, user.lastName].filter(Boolean).join(" ") || undefined,
      metadata: { userId: req.user.id },
    });
    customerId = customer.id;
    await db
      .update(subscriptionsTable)
      .set({ stripeCustomerId: customerId })
      .where(eq(subscriptionsTable.userId, req.user.id));
  }

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${origin}/?upgraded=1`,
    cancel_url: `${origin}/upgrade`,
    metadata: { userId: req.user.id },
  });

  res.json({ url: session.url });
});

router.post("/subscription/portal", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const stripe = getStripe();
  if (!stripe) {
    res.status(503).json({ error: "Payment processing not configured" });
    return;
  }

  const subscription = await getOrCreateSubscription(req.user.id);

  if (!subscription.stripeCustomerId) {
    res.status(400).json({ error: "No billing account found" });
    return;
  }

  const origin = `${req.headers["x-forwarded-proto"] || "https"}://${req.headers["x-forwarded-host"] || req.headers["host"]}`;

  const session = await stripe.billingPortal.sessions.create({
    customer: subscription.stripeCustomerId,
    return_url: `${origin}/dashboard`,
  });

  res.json({ url: session.url });
});

router.post("/subscription/checkout/elements", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const stripe = getStripe();
  if (!stripe) {
    res.status(503).json({ error: "Payment processing not configured. Please add STRIPE_SECRET_KEY." });
    return;
  }

  const priceId = process.env.STRIPE_PRICE_ID;
  if (!priceId) {
    res.status(503).json({ error: "Stripe price not configured. Please set STRIPE_PRICE_ID." });
    return;
  }

  const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY;
  if (!publishableKey) {
    res.status(503).json({ error: "Stripe publishable key not configured. Please set STRIPE_PUBLISHABLE_KEY." });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user.id));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const subscription = await getOrCreateSubscription(req.user.id);

  const origin = `${req.headers["x-forwarded-proto"] || "https"}://${req.headers["x-forwarded-host"] || req.headers["host"]}`;

  let customerId = subscription.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email ?? undefined,
      name: [user.firstName, user.lastName].filter(Boolean).join(" ") || undefined,
      metadata: { userId: req.user.id },
    });
    customerId = customer.id;
    await db
      .update(subscriptionsTable)
      .set({ stripeCustomerId: customerId })
      .where(eq(subscriptionsTable.userId, req.user.id));
  }

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    ui_mode: "embedded",
    line_items: [{ price: priceId, quantity: 1 }],
    return_url: `${origin}/upgrade/success?session_id={CHECKOUT_SESSION_ID}`,
    metadata: { userId: req.user.id },
  });

  res.json({ clientSecret: session.client_secret, publishableKey });
});

router.post("/subscription/webhook", async (req, res) => {
  const stripe = getStripe();
  if (!stripe) {
    res.json({ success: true });
    return;
  }

  const sig = req.headers["stripe-signature"];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    logger.warn("STRIPE_WEBHOOK_SECRET not set, rejecting webhook");
    res.status(400).json({ error: "Webhook secret not configured" });
    return;
  }

  if (!sig) {
    res.status(400).json({ error: "Missing stripe-signature header" });
    return;
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    logger.error({ err }, "Webhook signature verification failed");
    res.status(400).json({ error: "Invalid signature" });
    return;
  }

  try {
    switch (event.type) {
      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const stripeSub = event.data.object as Stripe.Subscription;
        const customerId = stripeSub.customer as string;
        const isActive = stripeSub.status === "active" || stripeSub.status === "trialing";
        const periodEnd = (stripeSub as { current_period_end?: number }).current_period_end;
        const cancelAtPeriodEnd = (stripeSub as { cancel_at_period_end?: boolean }).cancel_at_period_end ?? false;

        const [existingSub] = await db
          .select({ userId: subscriptionsTable.userId })
          .from(subscriptionsTable)
          .where(eq(subscriptionsTable.stripeCustomerId, customerId));

        if (existingSub) {
          await db
            .update(subscriptionsTable)
            .set({
              stripeSubscriptionId: stripeSub.id,
              plan: isActive ? "pro" : "free",
              currentPeriodEnd: isActive && periodEnd ? new Date(periodEnd * 1000) : null,
              cancelAtPeriodEnd,
            })
            .where(eq(subscriptionsTable.stripeCustomerId, customerId));
        } else {
          logger.warn({ customerId }, "No subscription record found for stripe customer");
        }
        break;
      }
      case "customer.subscription.deleted": {
        const stripeSub = event.data.object as Stripe.Subscription;
        const customerId = stripeSub.customer as string;
        await db
          .update(subscriptionsTable)
          .set({ plan: "free", stripeSubscriptionId: null, currentPeriodEnd: null, cancelAtPeriodEnd: false })
          .where(eq(subscriptionsTable.stripeCustomerId, customerId));
        break;
      }
    }
  } catch (err) {
    logger.error({ err, eventType: event.type }, "Webhook processing error");
  }

  res.json({ success: true });
});

export default router;

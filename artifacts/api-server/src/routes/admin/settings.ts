import { Router, type IRouter } from "express";
import { db, appSettingsTable, adminLogsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { adminAuthMiddleware, type AdminRequest } from "../../middlewares/adminAuth";
import type { Request } from "express";

const router: IRouter = Router();

const DEFAULTS: Record<string, string> = {
  free_daily_limit: "2",
  watermark_enabled: "true",
  maintenance_mode: "false",
  video_generation_enabled: "true",
};

async function getSetting(key: string): Promise<string> {
  const [row] = await db.select().from(appSettingsTable).where(eq(appSettingsTable.key, key));
  return row?.value ?? DEFAULTS[key] ?? "";
}

router.get("/admin/settings", adminAuthMiddleware, async (_req, res) => {
  const keys = Object.keys(DEFAULTS);
  const rows = await db.select().from(appSettingsTable);
  const settingsMap = Object.fromEntries(rows.map((r) => [r.key, r.value]));

  const settings: Record<string, string | number | boolean> = {};
  for (const key of keys) {
    const raw = settingsMap[key] ?? DEFAULTS[key] ?? "";
    if (raw === "true" || raw === "false") {
      settings[key] = raw === "true";
    } else if (!isNaN(Number(raw)) && raw !== "") {
      settings[key] = Number(raw);
    } else {
      settings[key] = raw;
    }
  }

  res.json({ settings });
});

router.patch("/admin/settings", adminAuthMiddleware, async (req: Request, res) => {
  const adminEmail = (req as AdminRequest).adminEmail;
  const updates = req.body as Record<string, unknown>;
  const allowedKeys = Object.keys(DEFAULTS);

  for (const [key, value] of Object.entries(updates)) {
    if (!allowedKeys.includes(key)) continue;
    const strValue = String(value);
    await db
      .insert(appSettingsTable)
      .values({ key, value: strValue })
      .onConflictDoUpdate({ target: appSettingsTable.key, set: { value: strValue } });
  }

  await db.insert(adminLogsTable).values({
    adminEmail,
    action: "update_settings",
    metadata: updates as Record<string, unknown>,
  });

  res.json({ success: true });
});

export default router;

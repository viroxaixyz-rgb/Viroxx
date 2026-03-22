import { pgTable, varchar, text, timestamp, boolean, jsonb } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const adminLogsTable = pgTable("admin_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  adminEmail: varchar("admin_email").notNull(),
  action: varchar("action").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type InsertAdminLog = typeof adminLogsTable.$inferInsert;
export type AdminLog = typeof adminLogsTable.$inferSelect;

export const appSettingsTable = pgTable("app_settings", {
  key: varchar("key").primaryKey(),
  value: text("value").notNull(),
});

export type InsertAppSetting = typeof appSettingsTable.$inferInsert;
export type AppSetting = typeof appSettingsTable.$inferSelect;

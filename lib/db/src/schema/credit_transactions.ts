import { pgTable, varchar, timestamp, integer } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { usersTable } from "./auth";

export const creditTransactionsTable = pgTable("credit_transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  tool: varchar("tool").notNull(),
  creditsUsed: integer("credits_used").notNull(),
  creditsBefore: integer("credits_before").notNull(),
  creditsAfter: integer("credits_after").notNull(),
  type: varchar("type", { enum: ["deduct", "add", "welcome"] }).notNull().default("deduct"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CreditTransaction = typeof creditTransactionsTable.$inferSelect;
export type InsertCreditTransaction = typeof creditTransactionsTable.$inferInsert;

import { pgTable, varchar, text, timestamp } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { usersTable } from "./auth";

export const imagesTable = pgTable("images", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  prompt: text("prompt").notNull(),
  style: varchar("style", {
    enum: ["photo-realistic", "illustration", "cinematic", "abstract"],
  }).notNull().default("photo-realistic"),
  imageUrl: text("image_url"),
  imageObjectPath: text("image_object_path"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type InsertImage = typeof imagesTable.$inferInsert;
export type Image = typeof imagesTable.$inferSelect;

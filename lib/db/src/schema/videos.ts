import { pgTable, varchar, text, timestamp, boolean, integer, real } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const videosTable = pgTable("videos", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  topic: text("topic").notNull(),
  format: varchar("format", { enum: ["shorts", "long"] }).notNull(),
  tone: varchar("tone", { enum: ["motivational", "storytelling", "educational", "funny", "hinglish"] }).notNull(),
  status: varchar("status", {
    enum: ["pending", "generating_script", "generating_voice", "fetching_clips", "rendering", "adding_subtitles", "completed", "failed"]
  }).notNull().default("pending"),
  useViralHook: boolean("use_viral_hook").notNull().default(true),
  customScript: text("custom_script"),
  visualStyle: varchar("visual_style", {
    enum: ["cinematic", "minimal", "documentary", "vibrant", "commercial"],
  }).default("cinematic"),
  language: varchar("language", {
    enum: ["en", "es", "fr", "hi", "pt", "de", "ja", "ar"],
  }).default("en"),
  script: text("script"),
  viralHook: text("viral_hook"),
  voiceId: varchar("voice_id"),
  templateId: varchar("template_id"),
  videoUrl: text("video_url"),
  thumbnailUrl: text("thumbnail_url"),
  videoObjectPath: text("video_object_path"),
  durationSeconds: real("duration_seconds"),
  hasWatermark: boolean("has_watermark").notNull().default(false),
  errorMessage: text("error_message"),
  progressStep: varchar("progress_step"),
  progressPercent: integer("progress_percent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type InsertVideo = typeof videosTable.$inferInsert;
export type Video = typeof videosTable.$inferSelect;

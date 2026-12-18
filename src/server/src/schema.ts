import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  nickname: text("nickname").notNull().default(""),
  cottageName: text("cottage_name").notNull().default(""),
  favoriteTheme: text("favorite_theme").notNull().default("hobbit"),
  onboarded: integer("onboarded").notNull().default(0),
});
export const state = sqliteTable("state", {
  id: integer("id").primaryKey(),
  coins: integer("coins").notNull().default(600),
  pulls: integer("pulls").notNull().default(0),
  theme: text("theme").notNull().default("hobbit"),
  weather: text("weather").notNull().default("sunny"),
  season: text("season").notNull().default("auto"),
  lastClaim: text("last_claim").notNull().default(""),
  englishDone: text("english_done").notNull().default(""),
});
export const notes = sqliteTable("notes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  text: text("text").notNull(),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
export const collection = sqliteTable("collection", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  item: text("item").notNull(),
  rarity: text("rarity").notNull(),
  emoji: text("emoji").notNull().default("🎁"),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

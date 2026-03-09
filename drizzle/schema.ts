import { bigint, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Poop check-in events.
 * Each row = one poop event logged by a user.
 */
export const poopCheckins = mysqlTable("poop_checkins", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  /** UTC timestamp in milliseconds */
  checkinAt: bigint("checkinAt", { mode: "number" }).notNull(),
  /** Optional emoji mood */
  mood: varchar("mood", { length: 16 }).default("💩"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PoopCheckin = typeof poopCheckins.$inferSelect;

/**
 * Water drinking check-in events.
 * Each row = one glass of water logged by a user.
 */
export const waterCheckins = mysqlTable("water_checkins", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  /** UTC timestamp in milliseconds */
  checkinAt: bigint("checkinAt", { mode: "number" }).notNull(),
  /** Number of glasses (default 1) */
  glasses: int("glasses").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type WaterCheckin = typeof waterCheckins.$inferSelect;

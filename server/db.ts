import { eq, desc, and, gte, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, poopCheckins, waterCheckins } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ─── Poop Check-in Helpers ───

export async function createPoopCheckin(userId: number, mood?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const now = Date.now();
  await db.insert(poopCheckins).values({
    userId,
    checkinAt: now,
    mood: mood || "💩",
  });

  return { userId, checkinAt: now, mood: mood || "💩" };
}

export async function getPoopCheckins(userId: number, since?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const conditions = [eq(poopCheckins.userId, userId)];
  if (since) {
    conditions.push(gte(poopCheckins.checkinAt, since));
  }

  return db
    .select()
    .from(poopCheckins)
    .where(and(...conditions))
    .orderBy(desc(poopCheckins.checkinAt));
}

// ─── Water Check-in Helpers ───

export async function createWaterCheckin(userId: number, glasses: number = 1) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const now = Date.now();
  await db.insert(waterCheckins).values({
    userId,
    checkinAt: now,
    glasses,
  });

  return { userId, checkinAt: now, glasses };
}

export async function getWaterCheckins(userId: number, since?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const conditions = [eq(waterCheckins.userId, userId)];
  if (since) {
    conditions.push(gte(waterCheckins.checkinAt, since));
  }

  return db
    .select()
    .from(waterCheckins)
    .where(and(...conditions))
    .orderBy(desc(waterCheckins.checkinAt));
}

// ─── Activity Feed ───

export async function getActivityFeed(limit: number = 50) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Get recent poop events with user info
  const poopEvents = await db
    .select({
      id: poopCheckins.id,
      userId: poopCheckins.userId,
      userName: users.name,
      checkinAt: poopCheckins.checkinAt,
      mood: poopCheckins.mood,
    })
    .from(poopCheckins)
    .innerJoin(users, eq(poopCheckins.userId, users.id))
    .orderBy(desc(poopCheckins.checkinAt))
    .limit(limit);

  // Get recent water events with user info
  const waterEvents = await db
    .select({
      id: waterCheckins.id,
      userId: waterCheckins.userId,
      userName: users.name,
      checkinAt: waterCheckins.checkinAt,
      glasses: waterCheckins.glasses,
    })
    .from(waterCheckins)
    .innerJoin(users, eq(waterCheckins.userId, users.id))
    .orderBy(desc(waterCheckins.checkinAt))
    .limit(limit);

  // Merge and sort by time
  const feed = [
    ...poopEvents.map((e) => ({
      ...e,
      type: "poop" as const,
      detail: e.mood || "💩",
    })),
    ...waterEvents.map((e) => ({
      ...e,
      type: "water" as const,
      detail: `${e.glasses} glass${e.glasses > 1 ? "es" : ""}`,
    })),
  ].sort((a, b) => b.checkinAt - a.checkinAt);

  return feed.slice(0, limit);
}

// ─── Stats Helpers ───

export async function getUserStats(userId: number, sinceMs: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const poopCount = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(poopCheckins)
    .where(and(eq(poopCheckins.userId, userId), gte(poopCheckins.checkinAt, sinceMs)));

  const waterTotal = await db
    .select({ total: sql<number>`COALESCE(SUM(glasses), 0)` })
    .from(waterCheckins)
    .where(and(eq(waterCheckins.userId, userId), gte(waterCheckins.checkinAt, sinceMs)));

  return {
    poopCount: Number(poopCount[0]?.count ?? 0),
    waterGlasses: Number(waterTotal[0]?.total ?? 0),
  };
}

export async function getLeaderboard(sinceMs: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const results = await db
    .select({
      userId: waterCheckins.userId,
      userName: users.name,
      totalGlasses: sql<number>`COALESCE(SUM(${waterCheckins.glasses}), 0)`,
    })
    .from(waterCheckins)
    .innerJoin(users, eq(waterCheckins.userId, users.id))
    .where(gte(waterCheckins.checkinAt, sinceMs))
    .groupBy(waterCheckins.userId, users.name)
    .orderBy(sql`COALESCE(SUM(${waterCheckins.glasses}), 0) DESC`);

  return results.map((r) => ({
    userId: r.userId,
    userName: r.userName || "Anonymous",
    totalGlasses: Number(r.totalGlasses),
  }));
}

export async function getAllUsers() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.select({ id: users.id, name: users.name, openId: users.openId }).from(users);
}

// ─── Water Heatmap (daily aggregation) ───

/**
 * Returns daily water totals for a user over a date range.
 * The client sends a timezone offset (in minutes) so we can group by the user's local date.
 * Returns an array of { date: "YYYY-MM-DD", glasses: number }.
 */
export async function getWaterHeatmap(userId: number, sinceMs: number, tzOffsetMinutes: number = 0) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Convert ms timestamp to local date by adjusting for timezone offset
  // checkinAt is in UTC ms. We convert to seconds, adjust by tz offset, then format as date.
  // Use sql.raw for the offset value since Drizzle parameterizes it otherwise, causing MySQL issues
  const offsetSeconds = Math.round(tzOffsetMinutes * 60);
  const dateExpr = sql`DATE(FROM_UNIXTIME(${waterCheckins.checkinAt} / 1000 + ${sql.raw(String(offsetSeconds))}))`;

  const results = await db
    .select({
      date: sql<string>`${dateExpr}`,
      glasses: sql<number>`COALESCE(SUM(${waterCheckins.glasses}), 0)`,
    })
    .from(waterCheckins)
    .where(and(eq(waterCheckins.userId, userId), gte(waterCheckins.checkinAt, sinceMs)))
    .groupBy(dateExpr)
    .orderBy(sql`${dateExpr} ASC`);

  return results.map((r) => ({
    date: String(r.date),
    glasses: Number(r.glasses),
  }));
}

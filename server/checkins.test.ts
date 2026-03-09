import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock the db module
vi.mock("./db", () => ({
  createPoopCheckin: vi.fn().mockResolvedValue({
    userId: 1,
    checkinAt: Date.now(),
    mood: "💩",
  }),
  createWaterCheckin: vi.fn().mockResolvedValue({
    userId: 1,
    checkinAt: Date.now(),
    glasses: 1,
  }),
  getPoopCheckins: vi.fn().mockResolvedValue([
    { id: 1, userId: 1, checkinAt: Date.now(), mood: "💩", createdAt: new Date() },
  ]),
  getWaterCheckins: vi.fn().mockResolvedValue([
    { id: 1, userId: 1, checkinAt: Date.now(), glasses: 1, createdAt: new Date() },
  ]),
  getActivityFeed: vi.fn().mockResolvedValue([
    {
      id: 1,
      userId: 1,
      userName: "Test User",
      checkinAt: Date.now(),
      type: "poop",
      detail: "💩",
    },
    {
      id: 2,
      userId: 1,
      userName: "Test User",
      checkinAt: Date.now() - 1000,
      type: "water",
      detail: "1 glass",
    },
  ]),
  getUserStats: vi.fn().mockResolvedValue({
    poopCount: 3,
    waterGlasses: 8,
  }),
  getLeaderboard: vi.fn().mockResolvedValue([
    { userId: 1, userName: "Test User", totalGlasses: 12 },
    { userId: 2, userName: "Friend", totalGlasses: 8 },
  ]),
  getAllUsers: vi.fn().mockResolvedValue([
    { id: 1, name: "Test User", openId: "test-open-id" },
    { id: 2, name: "Friend", openId: "friend-open-id" },
  ]),
  getWaterHeatmap: vi.fn().mockResolvedValue([
    { date: "2026-03-09", glasses: 5 },
    { date: "2026-03-08", glasses: 3 },
  ]),
  upsertUser: vi.fn(),
  getUserByOpenId: vi.fn(),
}));

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user-123",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

function createUnauthContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("poop router", () => {
  it("allows authenticated user to check in poop", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.poop.checkin({});
    expect(result).toBeDefined();
    expect(result.userId).toBe(1);
    expect(result.mood).toBe("💩");
  });

  it("allows authenticated user to check in poop with custom mood", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.poop.checkin({ mood: "🎉" });
    expect(result).toBeDefined();
  });

  it("rejects unauthenticated poop checkin", async () => {
    const ctx = createUnauthContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.poop.checkin({})).rejects.toThrow();
  });

  it("returns poop history for authenticated user", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.poop.myHistory({});
    expect(result).toBeInstanceOf(Array);
    expect(result.length).toBeGreaterThan(0);
  });

  it("rejects unauthenticated poop history", async () => {
    const ctx = createUnauthContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.poop.myHistory({})).rejects.toThrow();
  });
});

describe("water router", () => {
  it("allows authenticated user to check in water", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.water.checkin({});
    expect(result).toBeDefined();
    expect(result.userId).toBe(1);
    expect(result.glasses).toBe(1);
  });

  it("rejects unauthenticated water checkin", async () => {
    const ctx = createUnauthContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.water.checkin({})).rejects.toThrow();
  });

  it("returns water history for authenticated user", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.water.myHistory({});
    expect(result).toBeInstanceOf(Array);
    expect(result.length).toBeGreaterThan(0);
  });
});

describe("feed router", () => {
  it("returns activity feed for authenticated user", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.feed.recent({ limit: 10 });
    expect(result).toBeInstanceOf(Array);
    expect(result.length).toBe(2);
    expect(result[0].type).toBe("poop");
    expect(result[1].type).toBe("water");
  });

  it("rejects unauthenticated feed access", async () => {
    const ctx = createUnauthContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.feed.recent({ limit: 10 })).rejects.toThrow();
  });
});

describe("stats router", () => {
  it("returns user stats for authenticated user", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.stats.my({ sinceMs: Date.now() - 86400000 });
    expect(result).toBeDefined();
    expect(result.poopCount).toBe(3);
    expect(result.waterGlasses).toBe(8);
  });

  it("returns leaderboard for authenticated user", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.stats.leaderboard({ sinceMs: Date.now() - 604800000 });
    expect(result).toBeInstanceOf(Array);
    expect(result.length).toBe(2);
    expect(result[0].totalGlasses).toBeGreaterThanOrEqual(result[1].totalGlasses);
  });

  it("returns all users for authenticated user", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.stats.allUsers();
    expect(result).toBeInstanceOf(Array);
    expect(result.length).toBe(2);
  });

  it("rejects unauthenticated stats access", async () => {
    const ctx = createUnauthContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.stats.my({ sinceMs: Date.now() })).rejects.toThrow();
  });

  it("rejects unauthenticated leaderboard access", async () => {
    const ctx = createUnauthContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.stats.leaderboard({ sinceMs: Date.now() })).rejects.toThrow();
  });
});

describe("water heatmap", () => {
  it("returns heatmap data for authenticated user", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.water.heatmap({ userId: 1, sinceMs: Date.now() - 86400000 * 30, tzOffsetMinutes: -480 });
    expect(result).toBeInstanceOf(Array);
    expect(result.length).toBe(2);
    expect(result[0].date).toBe("2026-03-09");
    expect(result[0].glasses).toBe(5);
  });

  it("rejects unauthenticated heatmap access", async () => {
    const ctx = createUnauthContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.water.heatmap({ userId: 1, sinceMs: Date.now(), tzOffsetMinutes: 0 })).rejects.toThrow();
  });
});

import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import {
  createPoopCheckin,
  createWaterCheckin,
  getPoopCheckins,
  getWaterCheckins,
  getActivityFeed,
  getUserStats,
  getLeaderboard,
  getAllUsers,
  getWaterHeatmap,
} from "./db";

export const appRouter = router({
  system: systemRouter,

  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  poop: router({
    checkin: protectedProcedure
      .input(z.object({ mood: z.string().optional() }).optional())
      .mutation(async ({ ctx, input }) => {
        const result = await createPoopCheckin(ctx.user.id, input?.mood);
        return result;
      }),

    myHistory: protectedProcedure
      .input(z.object({ since: z.number().optional() }).optional())
      .query(async ({ ctx, input }) => {
        return getPoopCheckins(ctx.user.id, input?.since);
      }),
  }),

  water: router({
    checkin: protectedProcedure
      .input(z.object({ glasses: z.number().min(1).max(10).default(1) }).optional())
      .mutation(async ({ ctx, input }) => {
        const result = await createWaterCheckin(ctx.user.id, input?.glasses ?? 1);
        return result;
      }),

    myHistory: protectedProcedure
      .input(z.object({ since: z.number().optional() }).optional())
      .query(async ({ ctx, input }) => {
        return getWaterCheckins(ctx.user.id, input?.since);
      }),

    heatmap: protectedProcedure
      .input(
        z.object({
          userId: z.number(),
          sinceMs: z.number(),
          tzOffsetMinutes: z.number().default(0),
        })
      )
      .query(async ({ input }) => {
        return getWaterHeatmap(input.userId, input.sinceMs, input.tzOffsetMinutes);
      }),
  }),

  feed: router({
    recent: protectedProcedure
      .input(z.object({ limit: z.number().min(1).max(100).default(30) }).optional())
      .query(async ({ input }) => {
        return getActivityFeed(input?.limit ?? 30);
      }),
  }),

  stats: router({
    my: protectedProcedure
      .input(z.object({ sinceMs: z.number() }))
      .query(async ({ ctx, input }) => {
        return getUserStats(ctx.user.id, input.sinceMs);
      }),

    leaderboard: protectedProcedure
      .input(z.object({ sinceMs: z.number() }))
      .query(async ({ input }) => {
        return getLeaderboard(input.sinceMs);
      }),

    allUsers: protectedProcedure.query(async () => {
      return getAllUsers();
    }),
  }),
});

export type AppRouter = typeof appRouter;

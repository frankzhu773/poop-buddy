import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { ScrollArea } from "@/components/ui/scroll-area";
import { trpc } from "@/lib/trpc";
import { getLoginUrl } from "@/const";
import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Droplets, Trophy, Activity, LogOut, Sparkles, CalendarDays } from "lucide-react";
import WaterHeatmap from "@/components/WaterHeatmap";
import { toast } from "sonner";

// ─── Time helpers ───
function getStartOfDay(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function getStartOfWeek(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay());
  return d.getTime();
}

function timeAgo(ms: number): string {
  const diff = Date.now() - ms;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// ─── Floating emoji animation ───
function FloatingEmoji({ emoji, onComplete }: { emoji: string; onComplete: () => void }) {
  return (
    <motion.div
      className="fixed text-5xl pointer-events-none z-50"
      style={{ left: "50%", top: "50%" }}
      initial={{ scale: 0, opacity: 1, x: "-50%", y: "-50%" }}
      animate={{
        scale: [0, 1.4, 1],
        opacity: [1, 1, 0],
        y: ["-50%", "-200%"],
      }}
      transition={{ duration: 1.2, ease: "easeOut" }}
      onAnimationComplete={onComplete}
    >
      {emoji}
    </motion.div>
  );
}

// ─── Poop Button ───
function PoopCheckinButton() {
  const utils = trpc.useUtils();
  const [showEmoji, setShowEmoji] = useState(false);
  const [isPressed, setIsPressed] = useState(false);

  const checkin = trpc.poop.checkin.useMutation({
    onSuccess: () => {
      setShowEmoji(true);
      toast.success("Poop logged! Great job! 💩", { duration: 2000 });
      utils.feed.recent.invalidate();
      utils.stats.my.invalidate();
      utils.stats.leaderboard.invalidate();
      utils.poop.myHistory.invalidate();
    },
    onError: () => {
      toast.error("Failed to log poop. Try again!");
    },
  });

  return (
    <>
      <AnimatePresence>
        {showEmoji && <FloatingEmoji emoji="💩" onComplete={() => setShowEmoji(false)} />}
      </AnimatePresence>
      <motion.div
        whileTap={{ scale: 0.92 }}
        whileHover={{ scale: 1.03 }}
        onTapStart={() => setIsPressed(true)}
        onTap={() => setIsPressed(false)}
        onTapCancel={() => setIsPressed(false)}
      >
        <button
          onClick={() => checkin.mutate({})}
          disabled={checkin.isPending}
          className="relative w-36 h-36 rounded-full bg-gradient-to-br from-amber-100 to-amber-200 border-4 border-amber-300/50 shadow-lg hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center gap-1 disabled:opacity-70 cursor-pointer group"
        >
          <motion.span
            className="text-5xl"
            animate={isPressed ? { rotate: [0, -10, 10, 0] } : {}}
            transition={{ duration: 0.3 }}
          >
            💩
          </motion.span>
          <span className="text-xs font-bold text-amber-800/80 tracking-wide uppercase">
            {checkin.isPending ? "Logging..." : "Poop!"}
          </span>
          <div className="absolute inset-0 rounded-full bg-amber-400/0 group-hover:bg-amber-400/10 transition-colors" />
        </button>
      </motion.div>
    </>
  );
}

// ─── Water Button ───
function WaterCheckinButton() {
  const utils = trpc.useUtils();
  const [showEmoji, setShowEmoji] = useState(false);

  const checkin = trpc.water.checkin.useMutation({
    onSuccess: () => {
      setShowEmoji(true);
      toast.success("Water logged! Stay hydrated! 💧", { duration: 2000 });
      utils.feed.recent.invalidate();
      utils.stats.my.invalidate();
      utils.stats.leaderboard.invalidate();
      utils.water.myHistory.invalidate();
      utils.water.heatmap.invalidate();
    },
    onError: () => {
      toast.error("Failed to log water. Try again!");
    },
  });

  return (
    <>
      <AnimatePresence>
        {showEmoji && <FloatingEmoji emoji="💧" onComplete={() => setShowEmoji(false)} />}
      </AnimatePresence>
      <motion.div
        whileTap={{ scale: 0.92 }}
        whileHover={{ scale: 1.03 }}
      >
        <button
          onClick={() => checkin.mutate({})}
          disabled={checkin.isPending}
          className="relative w-36 h-36 rounded-full bg-gradient-to-br from-sky-100 to-sky-200 border-4 border-sky-300/50 shadow-lg hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center gap-1 disabled:opacity-70 cursor-pointer group"
        >
          <span className="text-5xl">💧</span>
          <span className="text-xs font-bold text-sky-800/80 tracking-wide uppercase">
            {checkin.isPending ? "Logging..." : "Water!"}
          </span>
          <div className="absolute inset-0 rounded-full bg-sky-400/0 group-hover:bg-sky-400/10 transition-colors" />
        </button>
      </motion.div>
    </>
  );
}

// ─── Activity Feed ───
function ActivityFeed() {
  const { data: feed, isLoading } = trpc.feed.recent.useQuery(
    { limit: 30 },
    { refetchInterval: 10000 }
  );

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Spinner className="size-6 text-muted-foreground" />
      </div>
    );
  }

  if (!feed || feed.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p className="text-3xl mb-2">🌟</p>
        <p className="text-sm">No activity yet. Be the first to check in!</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-[360px]">
      <div className="space-y-2 pr-3">
        <AnimatePresence initial={false}>
          {feed.map((event, i) => (
            <motion.div
              key={`${event.type}-${event.id}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
            >
              <div className="flex items-center gap-3 p-3 rounded-xl bg-card hover:bg-muted/50 transition-colors border border-border/50">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-lg shrink-0 ${
                    event.type === "poop"
                      ? "bg-amber-100"
                      : "bg-sky-100"
                  }`}
                >
                  {event.type === "poop" ? "💩" : "💧"}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">
                    {event.userName || "Anonymous"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {event.type === "poop" ? "Logged a poop" : `Drank ${event.detail}`}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {timeAgo(event.checkinAt)}
                </span>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ScrollArea>
  );
}

// ─── Stats Card ───
function StatsView() {
  const [period, setPeriod] = useState<"today" | "week">("today");
  const sinceMs = useMemo(
    () => (period === "today" ? getStartOfDay() : getStartOfWeek()),
    [period]
  );

  const { data: myStats, isLoading } = trpc.stats.my.useQuery(
    { sinceMs },
    { refetchInterval: 15000 }
  );

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button
          variant={period === "today" ? "default" : "outline"}
          size="sm"
          onClick={() => setPeriod("today")}
          className="rounded-full text-xs"
        >
          Today
        </Button>
        <Button
          variant={period === "week" ? "default" : "outline"}
          size="sm"
          onClick={() => setPeriod("week")}
          className="rounded-full text-xs"
        >
          This Week
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-6">
          <Spinner className="size-5" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="p-4 rounded-2xl bg-gradient-to-br from-amber-50 to-amber-100/50 border border-amber-200/50"
          >
            <p className="text-3xl mb-1">💩</p>
            <p className="text-3xl font-extrabold text-amber-900">
              {myStats?.poopCount ?? 0}
            </p>
            <p className="text-xs text-amber-700/70 font-medium">
              {period === "today" ? "poops today" : "poops this week"}
            </p>
          </motion.div>
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.05 }}
            className="p-4 rounded-2xl bg-gradient-to-br from-sky-50 to-sky-100/50 border border-sky-200/50"
          >
            <p className="text-3xl mb-1">💧</p>
            <p className="text-3xl font-extrabold text-sky-900">
              {myStats?.waterGlasses ?? 0}
            </p>
            <p className="text-xs text-sky-700/70 font-medium">
              {period === "today" ? "glasses today" : "glasses this week"}
            </p>
          </motion.div>
        </div>
      )}
    </div>
  );
}

// ─── Leaderboard ───
function Leaderboard() {
  const [period, setPeriod] = useState<"today" | "week">("week");
  const sinceMs = useMemo(
    () => (period === "today" ? getStartOfDay() : getStartOfWeek()),
    [period]
  );

  const { data: leaderboard, isLoading } = trpc.stats.leaderboard.useQuery(
    { sinceMs },
    { refetchInterval: 15000 }
  );
  const { user } = useAuth();

  const medals = ["🥇", "🥈", "🥉"];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="size-4 text-amber-500" />
          <span className="text-sm font-bold">Water Challenge</span>
        </div>
        <div className="flex gap-2">
          <Button
            variant={period === "today" ? "default" : "outline"}
            size="sm"
            onClick={() => setPeriod("today")}
            className="rounded-full text-xs h-7"
          >
            Today
          </Button>
          <Button
            variant={period === "week" ? "default" : "outline"}
            size="sm"
            onClick={() => setPeriod("week")}
            className="rounded-full text-xs h-7"
          >
            Week
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-6">
          <Spinner className="size-5" />
        </div>
      ) : !leaderboard || leaderboard.length === 0 ? (
        <div className="text-center py-6 text-muted-foreground">
          <p className="text-2xl mb-2">🏆</p>
          <p className="text-sm">No water logged yet. Start drinking!</p>
        </div>
      ) : (
        <div className="space-y-2">
          {leaderboard.map((entry, i) => {
            const isMe = entry.userId === user?.id;
            return (
              <motion.div
                key={entry.userId}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.08 }}
                className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                  isMe
                    ? "bg-sky-50 border-sky-200"
                    : "bg-card border-border/50 hover:bg-muted/50"
                }`}
              >
                <span className="text-xl w-8 text-center">
                  {medals[i] || `#${i + 1}`}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">
                    {entry.userName}
                    {isMe && (
                      <Badge variant="secondary" className="ml-2 text-[10px] py-0">
                        You
                      </Badge>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-lg font-extrabold text-sky-700">
                    {entry.totalGlasses}
                  </span>
                  <span className="text-xs text-muted-foreground">💧</span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Login Screen ───
function LoginScreen() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-gradient-to-b from-amber-50/80 via-white to-sky-50/80">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 20 }}
        className="text-center"
      >
        <div className="text-7xl mb-4">💩</div>
        <h1 className="text-3xl font-extrabold text-foreground mb-2 tracking-tight">
          Poop Buddy
        </h1>
        <p className="text-muted-foreground mb-8 text-sm max-w-xs mx-auto">
          Track your daily habits with your buddy. Log poops, drink water, and compete!
        </p>
        <Button
          size="lg"
          className="rounded-full px-8 shadow-lg text-base font-bold"
          onClick={() => {
            window.location.href = getLoginUrl();
          }}
        >
          <Sparkles className="size-4 mr-1" />
          Sign In to Start
        </Button>
      </motion.div>
    </div>
  );
}

// ─── Main Page ───
export default function Home() {
  const { user, loading, isAuthenticated, logout } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-amber-50/80 via-white to-sky-50/80">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center gap-3"
        >
          <motion.div
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="text-5xl"
          >
            💩
          </motion.div>
          <Spinner className="size-5 text-muted-foreground" />
        </motion.div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/60 via-white to-sky-50/60">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-border/50">
        <div className="container flex items-center justify-between h-14">
          <div className="flex items-center gap-2">
            <span className="text-xl">💩</span>
            <h1 className="text-lg font-extrabold tracking-tight">Poop Buddy</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground font-medium hidden sm:block">
              Hi, {user?.name || "Buddy"}!
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => logout()}
              className="text-muted-foreground hover:text-foreground"
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container py-6 space-y-6 pb-24">
        {/* Check-in Section */}
        <section className="text-center">
          <motion.p
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-sm text-muted-foreground mb-5 font-medium"
          >
            Tap to check in!
          </motion.p>
          <div className="flex items-center justify-center gap-6 sm:gap-10">
            <PoopCheckinButton />
            <WaterCheckinButton />
          </div>
        </section>

        {/* Tabs: Feed / Stats / Leaderboard */}
        <Tabs defaultValue="feed" className="w-full">
          <TabsList className="w-full grid grid-cols-4 h-10 rounded-xl">
            <TabsTrigger value="feed" className="rounded-lg text-xs font-semibold gap-1">
              <Activity className="size-3.5" />
              Feed
            </TabsTrigger>
            <TabsTrigger value="stats" className="rounded-lg text-xs font-semibold gap-1">
              <Sparkles className="size-3.5" />
              Stats
            </TabsTrigger>
            <TabsTrigger value="leaderboard" className="rounded-lg text-xs font-semibold gap-1">
              <Trophy className="size-3.5" />
              Board
            </TabsTrigger>
            <TabsTrigger value="heatmap" className="rounded-lg text-xs font-semibold gap-1">
              <CalendarDays className="size-3.5" />
              Map
            </TabsTrigger>
          </TabsList>

          <TabsContent value="feed" className="mt-4">
            <Card className="border-border/50 shadow-sm">
              <CardContent className="pt-2">
                <ActivityFeed />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="stats" className="mt-4">
            <Card className="border-border/50 shadow-sm">
              <CardContent className="pt-2">
                <StatsView />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="leaderboard" className="mt-4">
            <Card className="border-border/50 shadow-sm">
              <CardContent className="pt-2">
                <Leaderboard />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="heatmap" className="mt-4">
            <Card className="border-border/50 shadow-sm">
              <CardContent className="pt-2">
                <WaterHeatmap />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

import { trpc } from "@/lib/trpc";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { useAuth } from "@/_core/hooks/useAuth";
import { useMemo, useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Droplets } from "lucide-react";
import { Button } from "@/components/ui/button";

// ─── Helpers ───

function getDateRange(startDate: Date, endDate: Date): string[] {
  const dates: string[] = [];
  const d = new Date(startDate);
  d.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);
  while (d <= end) {
    dates.push(formatDate(d));
    d.setDate(d.getDate() + 1);
  }
  return dates;
}

function formatDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDateDisplay(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function getWeeksForRange(dates: string[]): string[][] {
  if (dates.length === 0) return [];
  const firstDate = new Date(dates[0] + "T00:00:00");
  const lastDate = new Date(dates[dates.length - 1] + "T00:00:00");
  const startDay = new Date(firstDate);
  const dayOfWeek = startDay.getDay();
  const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  startDay.setDate(startDay.getDate() - mondayOffset);
  const weeks: string[][] = [];
  const current = new Date(startDay);
  while (current <= lastDate || weeks.length === 0) {
    const week: string[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(formatDate(current));
      current.setDate(current.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

function getIntensityLevel(glasses: number): number {
  if (glasses === 0) return 0;
  if (glasses <= 2) return 1;
  if (glasses <= 4) return 2;
  if (glasses <= 7) return 3;
  return 4;
}

const intensityColors: Record<number, string> = {
  0: "bg-sky-100/80 border-sky-200/60",
  1: "bg-sky-300 border-sky-400",
  2: "bg-sky-400 border-sky-500",
  3: "bg-sky-600 border-sky-700",
  4: "bg-sky-800 border-sky-900",
};

const DAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""];
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ─── Heatmap Grid ───

function HeatmapGrid({
  weeks,
  dataMap,
  validDates,
}: {
  weeks: string[][];
  dataMap: Map<string, number>;
  validDates: Set<string>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [cellSize, setCellSize] = useState(14);

  // Dynamically calculate cell size to fill the container width
  useEffect(() => {
    function updateSize() {
      if (!containerRef.current) return;
      const containerWidth = containerRef.current.offsetWidth;
      const dayLabelWidth = 32; // space for day labels on the left
      const availableWidth = containerWidth - dayLabelWidth;
      const gap = 3; // gap between cells
      const numWeeks = weeks.length;
      if (numWeeks === 0) return;
      // availableWidth = numWeeks * cellSize + (numWeeks - 1) * gap
      const computed = Math.floor((availableWidth - (numWeeks - 1) * gap) / numWeeks);
      setCellSize(Math.max(8, Math.min(computed, 20))); // clamp between 8 and 20
    }
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, [weeks.length]);

  // Find month boundaries for labels
  const monthLabels: { label: string; weekIndex: number }[] = [];
  let lastMonth = -1;
  weeks.forEach((week, wi) => {
    for (const day of week) {
      if (validDates.has(day)) {
        const d = new Date(day + "T00:00:00");
        const month = d.getMonth();
        if (month !== lastMonth) {
          monthLabels.push({ label: MONTH_NAMES[month], weekIndex: wi });
          lastMonth = month;
        }
        break;
      }
    }
  });

  const gap = 3;

  return (
    <div ref={containerRef} className="w-full">
      {/* Month labels */}
      <div className="flex mb-1.5" style={{ paddingLeft: 32, gap }}>
        {weeks.map((_, wi) => {
          const label = monthLabels.find((m) => m.weekIndex === wi);
          return (
            <div key={wi} style={{ width: cellSize, flexShrink: 0 }} className="text-center">
              {label && (
                <span className="text-[10px] text-muted-foreground font-semibold">
                  {label.label}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Grid rows */}
      {[0, 1, 2, 3, 4, 5, 6].map((dayIndex) => (
        <div key={dayIndex} className="flex items-center" style={{ gap, marginBottom: gap }}>
          <span
            className="text-[10px] text-muted-foreground font-medium shrink-0 text-right pr-1"
            style={{ width: 28 }}
          >
            {DAY_LABELS[dayIndex]}
          </span>

          {weeks.map((week, wi) => {
            const dateStr = week[dayIndex];
            const isValid = validDates.has(dateStr);
            const glasses = dataMap.get(dateStr) || 0;
            const level = isValid ? getIntensityLevel(glasses) : -1;

            if (!isValid) {
              return (
                <div
                  key={wi}
                  style={{ width: cellSize, height: cellSize, flexShrink: 0 }}
                />
              );
            }

            const isToday = dateStr === formatDate(new Date());

            return (
              <Tooltip key={wi}>
                <TooltipTrigger asChild>
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{
                      delay: (wi * 7 + dayIndex) * 0.002,
                      type: "spring",
                      stiffness: 400,
                      damping: 20,
                    }}
                    style={{ width: cellSize, height: cellSize, flexShrink: 0 }}
                    className={`rounded-sm border cursor-default transition-colors ${intensityColors[level]} ${
                      isToday ? "ring-2 ring-sky-500 ring-offset-1" : ""
                    }`}
                  />
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs">
                  <span className="font-semibold">
                    {glasses} glass{glasses !== 1 ? "es" : ""}
                  </span>
                  <span className="text-muted-foreground ml-1">
                    on {formatDateDisplay(dateStr)}
                  </span>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      ))}

      {/* Legend */}
      <div className="flex items-center justify-end gap-2 mt-3 text-[11px] text-muted-foreground">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((level) => (
          <div
            key={level}
            style={{ width: cellSize, height: cellSize }}
            className={`rounded-sm border ${intensityColors[level]}`}
          />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}

// ─── Main Component ───

export default function WaterHeatmap() {
  const { user } = useAuth();
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  const { data: allUsers } = trpc.stats.allUsers.useQuery(undefined, {
    enabled: !!user,
  });

  const activeUserId = selectedUserId ?? user?.id;

  // Calculate date range: last 16 weeks (~4 months)
  const { sinceMs, startDate, endDate, tzOffset } = useMemo(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 16 * 7);
    start.setHours(0, 0, 0, 0);
    return {
      sinceMs: start.getTime(),
      startDate: start,
      endDate: end,
      tzOffset: new Date().getTimezoneOffset(),
    };
  }, []);

  const { data: heatmapData, isLoading } = trpc.water.heatmap.useQuery(
    {
      userId: activeUserId!,
      sinceMs,
      tzOffsetMinutes: tzOffset,
    },
    {
      enabled: !!activeUserId,
      refetchInterval: 30000,
    }
  );

  const { weeks, dataMap, validDates, totalGlasses, activeDays } = useMemo(() => {
    const allDates = getDateRange(startDate, endDate);
    const validSet = new Set(allDates);
    const wks = getWeeksForRange(allDates);

    const dMap = new Map<string, number>();
    let total = 0;
    let active = 0;

    if (heatmapData) {
      for (const entry of heatmapData) {
        dMap.set(entry.date, entry.glasses);
        total += entry.glasses;
        if (entry.glasses > 0) active++;
      }
    }

    return { weeks: wks, dataMap: dMap, validDates: validSet, totalGlasses: total, activeDays: active };
  }, [heatmapData, startDate, endDate]);

  if (!user) return null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Droplets className="size-4 text-sky-500" />
          <span className="text-sm font-bold">Water Heatmap</span>
        </div>
        {allUsers && allUsers.length > 1 && (
          <div className="flex gap-1">
            {allUsers.map((u) => (
              <Button
                key={u.id}
                variant={activeUserId === u.id ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedUserId(u.id)}
                className="rounded-full text-xs h-7 px-3"
              >
                {u.name?.split(" ")[0] || "User"}
                {u.id === user.id && " (Me)"}
              </Button>
            ))}
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span>
          <span className="font-bold text-sky-700 text-sm">{totalGlasses}</span>{" "}
          glasses in {Math.ceil((endDate.getTime() - startDate.getTime()) / 86400000)} days
        </span>
        <span>
          <span className="font-bold text-sky-700 text-sm">{activeDays}</span> active days
        </span>
      </div>

      {/* Heatmap */}
      {isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner className="size-5" />
        </div>
      ) : (
        <HeatmapGrid weeks={weeks} dataMap={dataMap} validDates={validDates} />
      )}
    </div>
  );
}

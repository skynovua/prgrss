import { ArrowDown, ArrowUp } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/shared/lib";
import { Card, CardContent, CardHeader, CardTitle, LoadingNotice, Skeleton } from "@/shared/ui";

import type { useDashboard } from "../model/use-dashboard";
import { WeekCalendar } from "./week-calendar";

const LOCALE = "uk-UA";
const STAT_LABELS = ["Тренування", "Об’єм", "Підходи"];

function StatDiff({ current, previous }: { current: number; previous: number }) {
  if (previous === 0 || current === previous) return null;
  const diff = Math.round(((current - previous) / previous) * 100);
  const Icon = diff > 0 ? ArrowUp : ArrowDown;
  return (
    <span
      className={cn(
        "flex items-center gap-0.5 text-xs",
        diff > 0 ? "text-primary" : "text-muted-foreground"
      )}
    >
      <Icon className="size-3" />
      {Math.abs(diff)}%
    </span>
  );
}

function WeekStat({ value, label, diff }: { value: string; label: string; diff: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 px-3 first:pl-0 last:pr-0 sm:px-5">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-2xl font-medium tracking-tight tabular-nums">{value}</span>
        {diff}
      </div>
      <span className="text-muted-foreground text-xs">{label}</span>
    </div>
  );
}

export function DashboardData({
  data,
  todayKey,
}: {
  data: NonNullable<ReturnType<typeof useDashboard>["data"]>;
  todayKey: string;
}) {
  const { weekStats, prevWeekStats, calendarWorkouts, streak } = data;
  const volume =
    weekStats.volume >= 1000
      ? `${(weekStats.volume / 1000).toLocaleString(LOCALE, { maximumFractionDigits: 1 })} т`
      : `${Math.round(weekStats.volume)} кг`;

  return (
    <>
      <section className="flex flex-col gap-4" aria-labelledby="week-stats-title">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="week-stats-title" className="text-base font-semibold">
            Цього тижня
          </h2>
          <span className="text-muted-foreground text-xs">до минулого тижня</span>
        </div>
        <div className="divide-border grid grid-cols-3 divide-x">
          <WeekStat
            value={`${weekStats.workouts}`}
            label="Тренування"
            diff={<StatDiff current={weekStats.workouts} previous={prevWeekStats.workouts} />}
          />
          <WeekStat
            value={volume}
            label="Об’єм"
            diff={<StatDiff current={weekStats.volume} previous={prevWeekStats.volume} />}
          />
          <WeekStat
            value={`${weekStats.sets}`}
            label="Підходи"
            diff={<StatDiff current={weekStats.sets} previous={prevWeekStats.sets} />}
          />
        </div>
      </section>

      <WeekCalendar workouts={calendarWorkouts} streak={streak} todayKey={todayKey} />
    </>
  );
}

export function DashboardDataLoading({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col gap-7">
      <LoadingNotice onRetry={onRetry} />
      <section className="flex flex-col gap-4" aria-busy="true" aria-labelledby="week-stats-title">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="week-stats-title" className="text-base font-semibold">
            Цього тижня
          </h2>
          <span className="text-muted-foreground text-xs">до минулого тижня</span>
        </div>
        <div className="divide-border grid grid-cols-3 divide-x">
          {STAT_LABELS.map((label) => (
            <div
              key={label}
              className="flex min-w-0 flex-col gap-2 px-3 first:pl-0 last:pr-0 sm:px-5"
            >
              <Skeleton className="h-8 w-16 max-w-full" aria-hidden="true" />
              <span className="text-muted-foreground text-xs">{label}</span>
            </div>
          ))}
        </div>
      </section>
      <Card className="gap-4 py-5" aria-busy="true">
        <CardHeader className="px-5">
          <CardTitle>Мій тиждень</CardTitle>
        </CardHeader>
        <CardContent className="px-3 sm:px-5" aria-hidden="true">
          <div className="grid grid-cols-7 gap-0.5 sm:gap-2">
            {Array.from({ length: 7 }, (_, index) => (
              <div key={index} className="flex min-w-0 flex-col items-center gap-2">
                <Skeleton className="h-4 w-6" />
                <Skeleton className="h-11 w-full rounded-xl" />
                <span className="size-1" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

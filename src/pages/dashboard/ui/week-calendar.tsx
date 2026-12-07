import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Dumbbell, Zap } from "lucide-react";

import { cn, getWeekDays, getWeekStartsOn, toLocalDateKey } from "@/shared/lib";
import {
  buttonVariants,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/shared/ui";

const LOCALE = "uk-UA";
const weekPluralRules = new Intl.PluralRules(LOCALE);
const WEEK_LABELS = {
  zero: "тижнів",
  one: "тиждень",
  two: "тижні",
  few: "тижні",
  many: "тижнів",
  other: "тижня",
} satisfies Record<Intl.LDMLPluralRule, string>;

export interface DashboardCalendarWorkout {
  id: string;
  name: string | null;
  started_at: string;
  setsCount: number;
}

export function WeekCalendar({
  workouts,
  streak,
  todayKey,
}: {
  workouts: DashboardCalendarWorkout[];
  streak: number;
  todayKey: string;
}) {
  const navigate = useNavigate();
  const today = new Date(`${todayKey}T12:00:00`);
  const days = getWeekDays(today, {
    locale: LOCALE,
    weekStartsOn: getWeekStartsOn(LOCALE),
    weekdayFormat: "short",
  });
  const workoutsByDate = workouts.reduce((map, workout) => {
    if (!workout.started_at) return map;
    const key = toLocalDateKey(workout.started_at);
    map.set(key, [...(map.get(key) ?? []), workout]);
    return map;
  }, new Map<string, DashboardCalendarWorkout[]>());

  return (
    <Card className="gap-4 py-5">
      <CardHeader className="flex items-center justify-between px-5">
        <CardTitle>Мій тиждень</CardTitle>
        <Link
          to="/calendar"
          aria-label="Відкрити календар"
          className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "-my-2 -mr-2")}
        >
          <ChevronRight />
        </Link>
      </CardHeader>
      <CardContent className="px-3 sm:px-5">
        <div className="grid grid-cols-7 gap-0.5 sm:gap-2">
          {days.map((day) => {
            const dayWorkouts = workoutsByDate.get(day.key) ?? [];
            const isToday = day.key === todayKey;
            const classes = cn(
              "flex h-11 w-full items-center justify-center rounded-xl text-sm font-medium tabular-nums",
              isToday
                ? "bg-primary text-primary-foreground"
                : dayWorkouts.length
                  ? "bg-accent text-accent-foreground"
                  : "text-foreground",
              dayWorkouts.length > 0 &&
                "hover:bg-secondary hover:text-secondary-foreground transition-colors"
            );
            const label = `${day.dayNumber}, ${day.label}`;
            return (
              <div key={day.key} className="flex min-w-0 flex-col items-center gap-2">
                <span className="text-muted-foreground text-xs">{day.label}</span>
                {dayWorkouts.length === 1 ? (
                  <Link
                    to="/workout/$id"
                    params={{ id: dayWorkouts[0].id }}
                    aria-label={`Відкрити тренування за ${label}`}
                    aria-current={isToday ? "date" : undefined}
                    className={classes}
                  >
                    {day.dayNumber}
                  </Link>
                ) : dayWorkouts.length > 1 ? (
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger
                      render={
                        <button
                          type="button"
                          className={classes}
                          aria-label={`Обрати тренування за ${label}`}
                          aria-current={isToday ? "date" : undefined}
                        />
                      }
                    >
                      {day.dayNumber}
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="center" sideOffset={8}>
                      <DropdownMenuGroup>
                        <DropdownMenuLabel>Тренування за день</DropdownMenuLabel>
                        {dayWorkouts.map((workout) => (
                          <DropdownMenuItem
                            key={workout.id}
                            onClick={() =>
                              navigate({ to: "/workout/$id", params: { id: workout.id } })
                            }
                          >
                            <Dumbbell />
                            <span className="flex min-w-0 flex-col">
                              <span className="truncate">{workout.name ?? "Тренування"}</span>
                              <span className="text-muted-foreground text-xs">
                                {new Date(workout.started_at).toLocaleTimeString(LOCALE, {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}{" "}
                                · {workout.setsCount} підх.
                              </span>
                            </span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <span className={classes} aria-current={isToday ? "date" : undefined}>
                    {day.dayNumber}
                  </span>
                )}
                <span
                  className={cn(
                    "size-1 rounded-full",
                    dayWorkouts.length > 0 ? "bg-primary" : "bg-transparent"
                  )}
                />
              </div>
            );
          })}
        </div>
        {streak > 0 && (
          <p className="text-muted-foreground mt-4 flex items-center gap-2 border-t pt-4 text-sm">
            <Zap className="text-primary size-4" />
            {streak} {WEEK_LABELS[weekPluralRules.select(streak)]} поспіль. Продовжуй у своєму
            темпі.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

import { supabase } from "@/shared/api";
import type { Database } from "@/shared/db";

export type Period = "7d" | "30d" | "90d" | "all";

type ProgressPeriodSummaryRpc =
  Database["public"]["Functions"]["get_progress_period_summary"]["Returns"];
type ProgressPeriodStatsRpc = Database["public"]["CompositeTypes"]["progress_period_stats"];
type ProgressMuscleTonnageRpc = Database["public"]["CompositeTypes"]["progress_muscle_tonnage"];
type ProgressTopExerciseRpc = Database["public"]["CompositeTypes"]["progress_top_exercise"];
type ProgressExerciseProgressEntryRpc =
  Database["public"]["CompositeTypes"]["progress_exercise_progress_entry"];
type ProgressExerciseProgressPointRpc =
  Database["public"]["CompositeTypes"]["progress_exercise_progress_point"];

const PERIOD_DAYS: Record<Period, number | null> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  all: null,
};

export function periodToDate(period: Period): string | null {
  const days = PERIOD_DAYS[period];
  if (!days) return null;
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function mapPeriodStats(stats: ProgressPeriodStatsRpc | null | undefined) {
  return {
    totalWorkouts: stats?.total_workouts ?? 0,
    avgDuration: stats?.avg_duration ?? null,
  };
}

function mapMuscleTonnage(entry: ProgressMuscleTonnageRpc) {
  return {
    muscleGroup: entry.muscle_group ?? "other",
    label: entry.label ?? "other",
    volume: entry.volume ?? 0,
  };
}

function mapTopExercise(entry: ProgressTopExerciseRpc) {
  return {
    exerciseId: entry.exercise_id ?? "",
    exerciseName: entry.exercise_name ?? "Невідома",
    volume: entry.volume ?? 0,
    sets: entry.sets ?? 0,
  };
}

function mapExerciseProgressPoint(point: ProgressExerciseProgressPointRpc) {
  if (!point.date) return null;

  return {
    date: point.date,
    bestWeight: point.best_weight ?? 0,
    totalVolume: point.total_volume ?? 0,
    estimated1RM: point.estimated_1rm ?? 0,
  };
}

function mapExerciseProgressEntry(entry: ProgressExerciseProgressEntryRpc) {
  return {
    exerciseId: entry.exercise_id ?? "",
    exerciseName: entry.exercise_name ?? "Невідома",
    data:
      entry.data
        ?.map(mapExerciseProgressPoint)
        .filter(
          (point): point is NonNullable<ReturnType<typeof mapExerciseProgressPoint>> =>
            point !== null
        ) ?? [],
  };
}

function mapPeriodSummary(summary: ProgressPeriodSummaryRpc | null | undefined) {
  return {
    stats: mapPeriodStats(summary?.stats),
    muscleTonnage: summary?.muscle_tonnage?.map(mapMuscleTonnage) ?? [],
    topExercises: summary?.top_exercises?.map(mapTopExercise) ?? [],
  };
}

export type PeriodStats = ReturnType<typeof mapPeriodStats>;
export type MuscleGroupTonnage = ReturnType<typeof mapMuscleTonnage>;
export type TopExercise = ReturnType<typeof mapTopExercise>;
export type ExerciseProgressPoint = NonNullable<ReturnType<typeof mapExerciseProgressPoint>>;
export type ExerciseProgressData = ReturnType<typeof mapExerciseProgressEntry>;
export type PeriodProgressSummary = ReturnType<typeof mapPeriodSummary>;

export async function fetchPeriodSummary(
  since: string | null,
  signal?: AbortSignal
): Promise<PeriodProgressSummary> {
  const query = supabase.rpc("get_progress_period_summary", since ? { period_since: since } : {});
  const { data, error } = await (signal && "abortSignal" in query
    ? query.abortSignal(signal)
    : query);

  if (error) {
    throw error;
  }

  return mapPeriodSummary(data);
}

// --- Прогрес конкретної вправи ---

async function fetchAllExerciseProgress(
  since: string | null,
  signal?: AbortSignal
): Promise<ExerciseProgressData[]> {
  const clientTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const query = supabase.rpc("get_progress_exercise_progress", {
    client_timezone: clientTimezone,
    ...(since ? { period_since: since } : {}),
  });
  const { data, error } = await (signal && "abortSignal" in query
    ? query.abortSignal(signal)
    : query);

  if (error) {
    throw error;
  }

  return (data ?? []).map(mapExerciseProgressEntry);
}

export async function fetchExerciseProgress(
  since: string | null,
  signal?: AbortSignal
): Promise<ExerciseProgressData[]> {
  const progress = await fetchAllExerciseProgress(since, signal);

  return progress.filter((entry) => entry.data.length >= 2).slice(0, 10);
}

export async function fetchExerciseProgressById(
  exerciseId: string,
  since: string | null,
  signal?: AbortSignal
): Promise<ExerciseProgressData | null> {
  // Після застосування міграції 00041 і `pnpm db:types` тут варто передавати `target_exercise_id: exerciseId`.
  const allExerciseProgress = await fetchAllExerciseProgress(since, signal);

  return allExerciseProgress.find((entry) => entry.exerciseId === exerciseId) ?? null;
}

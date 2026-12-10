import { orderWorkoutSets } from "@/entities/workout";
import { supabase } from "@/shared/api";

import {
  computeDurationMinutes,
  type ExportBodyMeasurement,
  type ExportBundle,
  type ExportWorkout,
  type ExportWorkoutSet,
} from "../model/export-data";

const WORKOUT_PAGE_SIZE = 500;
const ROW_PAGE_SIZE = 1000;

async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => Promise<T[]>,
  pageSize: number
): Promise<T[]> {
  const results: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const page = await fetchPage(from, from + pageSize - 1);
    results.push(...page);
    if (page.length < pageSize) return results;
  }
}

export async function fetchExportWorkouts(signal?: AbortSignal): Promise<ExportWorkout[]> {
  const workouts = await fetchAllPages(async (from, to) => {
    let query = supabase
      .from("workouts")
      .select("id, name, started_at, finished_at, notes, exercise_order")
      .not("finished_at", "is", null)
      .order("started_at", { ascending: false, nullsFirst: false })
      .order("id", { ascending: false })
      .range(from, to);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  }, WORKOUT_PAGE_SIZE);

  if (workouts.length === 0) return [];

  const finishedIds = new Set(workouts.map((workout) => workout.id));
  const rawSets = await fetchAllPages(async (from, to) => {
    let query = supabase
      .from("sets")
      .select(
        "id, workout_id, exercise_id, set_number, is_warmup, weight, reps, rpe, duration_s, notes, exercises(name, muscle_group, equipment)"
      )
      .order("workout_id", { ascending: true })
      .order("exercise_id", { ascending: true })
      .order("set_number", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  }, ROW_PAGE_SIZE);

  const setsByWorkout = new Map<string, typeof rawSets>();
  for (const set of rawSets) {
    if (!finishedIds.has(set.workout_id)) continue;
    const list = setsByWorkout.get(set.workout_id);
    if (list) list.push(set);
    else setsByWorkout.set(set.workout_id, [set]);
  }

  return workouts.map((workout) => {
    const ordered = orderWorkoutSets(setsByWorkout.get(workout.id) ?? [], workout.exercise_order);
    const sets: ExportWorkoutSet[] = ordered.map((set) => ({
      exerciseId: set.exercise_id,
      exerciseName: set.exercises?.name ?? "Невідома вправа",
      muscleGroup: set.exercises?.muscle_group ?? null,
      equipment: set.exercises?.equipment ?? null,
      setNumber: set.set_number,
      isWarmup: set.is_warmup,
      weightKg: set.weight == null ? null : Number(set.weight),
      reps: set.reps,
      rpe: set.rpe == null ? null : Number(set.rpe),
      durationS: set.duration_s,
      notes: set.notes,
    }));

    return {
      id: workout.id,
      name: workout.name,
      startedAt: workout.started_at,
      finishedAt: workout.finished_at,
      durationMin: computeDurationMinutes(workout.started_at, workout.finished_at),
      notes: workout.notes,
      sets,
    };
  });
}

export async function fetchExportBodyMeasurements(
  signal?: AbortSignal
): Promise<ExportBodyMeasurement[]> {
  const rows = await fetchAllPages(async (from, to) => {
    let query = supabase
      .from("body_measurements")
      .select("id, measured_at, body_weight, body_fat, chest, waist, hips, arms, legs, notes")
      .order("measured_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  }, ROW_PAGE_SIZE);

  return rows.map((row) => ({
    measuredAt: row.measured_at,
    bodyWeightKg: row.body_weight == null ? null : Number(row.body_weight),
    bodyFatPct: row.body_fat == null ? null : Number(row.body_fat),
    chestCm: row.chest == null ? null : Number(row.chest),
    waistCm: row.waist == null ? null : Number(row.waist),
    hipsCm: row.hips == null ? null : Number(row.hips),
    armsCm: row.arms == null ? null : Number(row.arms),
    legsCm: row.legs == null ? null : Number(row.legs),
    notes: row.notes,
  }));
}

export async function fetchExportBundle(signal?: AbortSignal): Promise<ExportBundle> {
  const [workouts, bodyMeasurements] = await Promise.all([
    fetchExportWorkouts(signal),
    fetchExportBodyMeasurements(signal),
  ]);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    workouts,
    bodyMeasurements,
  };
}

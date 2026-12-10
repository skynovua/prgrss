import { supabase } from "@/shared/api";

import {
  type ExercisePersonalRecord,
  isPersonalRecordType,
  type WorkoutPersonalRecord,
} from "../model/personal-records";

function toNullableNumber(value: number | null | undefined): number | null {
  return value == null ? null : Number(value);
}

export async function fetchWorkoutPersonalRecords(
  workoutId: string,
  signal?: AbortSignal
): Promise<WorkoutPersonalRecord[]> {
  const query = supabase.rpc("get_workout_personal_records", {
    target_workout_id: workoutId,
  });
  const { data, error } = await (signal && "abortSignal" in query
    ? query.abortSignal(signal)
    : query);

  if (error) throw error;

  const records: WorkoutPersonalRecord[] = [];
  for (const row of data ?? []) {
    if (!isPersonalRecordType(row.record_type)) continue;
    records.push({
      setId: row.set_id,
      exerciseId: row.exercise_id,
      recordType: row.record_type,
      value: Number(row.value),
      previousValue: Number(row.previous_value),
    });
  }
  return records;
}

export async function fetchExercisePersonalRecords(
  exerciseId: string,
  signal?: AbortSignal
): Promise<ExercisePersonalRecord[]> {
  const clientTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const query = supabase.rpc("get_exercise_personal_records", {
    target_exercise_id: exerciseId,
    client_timezone: clientTimezone,
  });
  const { data, error } = await (signal && "abortSignal" in query
    ? query.abortSignal(signal)
    : query);

  if (error) throw error;

  const records: ExercisePersonalRecord[] = [];
  for (const row of data ?? []) {
    if (!isPersonalRecordType(row.record_type)) continue;
    records.push({
      recordType: row.record_type,
      value: Number(row.value),
      weight: toNullableNumber(row.weight),
      reps: toNullableNumber(row.reps),
      durationS: toNullableNumber(row.duration_s),
      achievedDate: row.achieved_date,
      workoutId: row.workout_id,
    });
  }
  return records;
}

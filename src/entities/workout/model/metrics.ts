import type { Exercise, LocalSet, SetData, WorkoutExercise } from "./types";
import { isSetValid } from "./workout-logging";

type ExerciseWithEquipment = Pick<Exercise, "equipment"> | null | undefined;
type WeightedSet =
  | (Pick<LocalSet, "weight" | "reps"> & Partial<Pick<LocalSet, "isWarmup">>)
  | (Pick<SetData, "weight" | "reps"> & Partial<Pick<SetData, "is_warmup">>);

export function calc1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}

export function usesDoubleWeight(exercise: ExerciseWithEquipment): boolean {
  return exercise?.equipment === "dumbbell";
}

export function getWeightPlaceholder(previousWeight?: number | null): string {
  return previousWeight != null ? `${previousWeight}` : "кг";
}

export function getSetVolume(set: WeightedSet, exercise: ExerciseWithEquipment): number {
  if (("isWarmup" in set && set.isWarmup) || ("is_warmup" in set && set.is_warmup)) {
    return 0;
  }
  const weight = set.weight ?? 0;
  const reps = set.reps ?? 0;
  const multiplier = usesDoubleWeight(exercise) ? 2 : 1;

  return weight * reps * multiplier;
}

export function getWorkoutVolume(workoutExercises: WorkoutExercise[]): number {
  return workoutExercises.reduce(
    (total, workoutExercise) =>
      total +
      workoutExercise.sets
        .filter((set) => set.completed && isSetValid(set, workoutExercise.trackingType))
        .reduce(
          (exerciseTotal, set) => exerciseTotal + getSetVolume(set, workoutExercise.exercise),
          0
        ),
    0
  );
}

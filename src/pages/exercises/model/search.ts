import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS, type MuscleGroup } from "@/shared/config";

export interface ExercisesSearch {
  q?: string;
  group?: MuscleGroup;
  equipment?: string;
  all?: true;
  search?: true;
}

const MAX_QUERY_LENGTH = 120;

export function normalizeExerciseQuery(value: string): string | undefined {
  const trimmed = value.trim().slice(0, MAX_QUERY_LENGTH);
  return trimmed || undefined;
}

export function validateExercisesSearch(search: Record<string, unknown>): ExercisesSearch {
  const q = typeof search.q === "string" ? normalizeExerciseQuery(search.q) : undefined;
  const group =
    typeof search.group === "string" && Object.hasOwn(MUSCLE_GROUP_LABELS, search.group)
      ? (search.group as MuscleGroup)
      : undefined;
  const equipment =
    typeof search.equipment === "string" && Object.hasOwn(EQUIPMENT_LABELS, search.equipment)
      ? search.equipment
      : undefined;
  const isSearchOpen = search.search === true || search.search === "true";
  const isAll = search.all === true || search.all === "true";

  return {
    q,
    group,
    equipment,
    all: isAll && !group && !equipment ? true : undefined,
    search: isSearchOpen ? true : undefined,
  };
}

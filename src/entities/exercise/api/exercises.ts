import { supabase } from "@/shared/api";

import { combineTricepsTargets, isTricepsHead } from "../model/anatomy-targets";
import type {
  CreateExerciseInput,
  ExerciseCatalogItem,
  ExerciseMuscleInput,
} from "../model/exercise-catalog";

async function getCurrentUserId() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) throw new Error(error.message);
  if (!session?.user) throw new Error("Не авторизовано");

  return session.user.id;
}

function validateExerciseMuscles(muscles: ExerciseMuscleInput[]) {
  if (muscles.length === 0) {
    throw new Error("Обери хоча б один м’яз");
  }

  if (new Set(muscles.map((muscle) => muscle.muscleKey)).size !== muscles.length) {
    throw new Error("М’язи у вправі не мають повторюватися");
  }

  if (
    muscles.some(
      (muscle) =>
        !Number.isInteger(muscle.activationScore) ||
        muscle.activationScore < 1 ||
        muscle.activationScore > 10
    )
  ) {
    throw new Error("Оцінка залучення має бути від 1 до 10");
  }

  if (!muscles.some((muscle) => muscle.activationScore >= 8)) {
    throw new Error("Основний м’яз повинен мати оцінку щонайменше 8");
  }
}

export async function fetchExercises(
  exerciseId?: string,
  signal?: AbortSignal
): Promise<ExerciseCatalogItem[]> {
  const baseQuery = supabase
    .from("exercises")
    .select(
      "*, exercise_muscles(activation_score, anatomical_muscles(key, name, muscle_group, sort_order))"
    );
  const filteredQuery = (
    exerciseId ? baseQuery.eq("id", exerciseId) : baseQuery.eq("is_active", true)
  )
    .order("muscle_group")
    .order("name");
  const { data, error } = await (signal && "abortSignal" in filteredQuery
    ? filteredQuery.abortSignal(signal)
    : filteredQuery);

  if (error) throw new Error(error.message);

  return (data ?? []).map(({ exercise_muscles, ...exercise }) => ({
    ...exercise,
    muscles: combineTricepsTargets(
      exercise_muscles.flatMap(({ activation_score, anatomical_muscles }) =>
        anatomical_muscles
          ? [
              {
                muscleKey: anatomical_muscles.key,
                name: anatomical_muscles.name,
                muscleGroup: anatomical_muscles.muscle_group,
                sortOrder: anatomical_muscles.sort_order,
                activationScore: activation_score,
              },
            ]
          : []
      )
    ).sort(
      (left, right) =>
        right.activationScore - left.activationScore || left.sortOrder - right.sortOrder
    ),
  }));
}

export async function fetchAnatomicalMuscles(signal?: AbortSignal) {
  const query = supabase
    .from("anatomical_muscles")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");
  const { data, error } = await (signal && "abortSignal" in query
    ? query.abortSignal(signal)
    : query);

  if (error) throw new Error(error.message);
  return (data ?? []).filter((muscle) => !isTricepsHead(muscle.key));
}

export async function createExercise(formData: CreateExerciseInput) {
  const name = formData.name.trim();
  if (!name) throw new Error("Укажи назву вправи");
  validateExerciseMuscles(formData.muscles);

  const { error } = await supabase.rpc("create_custom_exercise", {
    payload: {
      name,
      equipment: formData.equipment,
      muscles: formData.muscles.map(({ muscleKey, activationScore }) => ({
        muscle_key: muscleKey,
        activation_score: activationScore,
      })),
    },
  });

  if (error) throw new Error(error.message);
}

export async function archiveExercise(exerciseId: string) {
  const userId = await getCurrentUserId();

  const { data, error } = await supabase
    .from("exercises")
    .update({ is_active: false })
    .eq("id", exerciseId)
    .eq("user_id", userId)
    .eq("is_custom", true)
    .eq("is_active", true)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Вправу не знайдено або її неможливо видалити");
}

// --- Популярні вправи ---

export async function fetchPopularExerciseIds(signal?: AbortSignal): Promise<string[]> {
  const query = supabase.rpc("get_popular_exercises", { lim: 20 });
  const { data, error } = await (signal && "abortSignal" in query
    ? query.abortSignal(signal)
    : query);

  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => r.exercise_id);
}

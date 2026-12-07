import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { withQueryTimeout } from "@/shared/api";
import { useAuth } from "@/shared/auth";

import {
  archiveExercise,
  createExercise,
  fetchAnatomicalMuscles,
  fetchExercises,
  fetchPopularExerciseIds,
} from "../api/exercises";

const EXERCISE_CATALOG_QUERY_KEY = ["exercise", "catalog"] as const;

const exerciseQueryKeys = {
  catalog: (userId: string | undefined) => [...EXERCISE_CATALOG_QUERY_KEY, userId] as const,
  anatomicalMuscles: ["exercise", "anatomical-muscles"] as const,
  popular: (userId: string | undefined) => ["exercise", "popular", userId] as const,
};

interface ExerciseQueryOptions {
  enabled?: boolean;
}

export const exerciseCatalogOptions = (userId: string) =>
  queryOptions({
    queryKey: exerciseQueryKeys.catalog(userId),
    queryFn: ({ signal }) =>
      withQueryTimeout(
        (timeoutSignal) => fetchExercises(undefined, timeoutSignal),
        undefined,
        signal
      ),
    staleTime: 30 * 60 * 1000,
  });

export function useExercises({ enabled = true }: ExerciseQueryOptions = {}) {
  const { user } = useAuth();
  return useQuery({ ...exerciseCatalogOptions(user?.id ?? ""), enabled: enabled && Boolean(user) });
}

export function useArchivedExercise(exerciseId: string, enabled: boolean) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["exercise", "details", user?.id, exerciseId],
    queryFn: async ({ signal }) =>
      (
        await withQueryTimeout(
          (timeoutSignal) => fetchExercises(exerciseId, timeoutSignal),
          undefined,
          signal
        )
      )[0] ?? null,
    enabled: enabled && Boolean(user),
    staleTime: 30 * 60 * 1000,
  });
}

export const anatomicalMusclesQueryOptions = queryOptions({
  queryKey: exerciseQueryKeys.anatomicalMuscles,
  queryFn: ({ signal }) => withQueryTimeout(fetchAnatomicalMuscles, undefined, signal),
  staleTime: 30 * 60 * 1000,
});

export function useAnatomicalMuscles() {
  const { user } = useAuth();

  return useQuery({
    ...anatomicalMusclesQueryOptions,
    enabled: Boolean(user),
  });
}

export function useCreateExercise() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createExercise,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: EXERCISE_CATALOG_QUERY_KEY });
      toast.success("Вправу додано");
    },
    onError: (err) => {
      toast.error("Не вдалося додати вправу", {
        description: err instanceof Error ? err.message : "Спробуй ще раз",
      });
    },
  });
}

export function useArchiveExercise() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: archiveExercise,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: EXERCISE_CATALOG_QUERY_KEY });
      toast.success("Вправу видалено");
    },
    onError: (err) => {
      toast.error("Не вдалося видалити вправу", {
        description: err instanceof Error ? err.message : "Спробуй ще раз",
      });
    },
  });
}

export const popularExerciseIdsQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: exerciseQueryKeys.popular(userId),
    queryFn: ({ signal }) => withQueryTimeout(fetchPopularExerciseIds, undefined, signal),
    staleTime: 5 * 60 * 1000, // 5 хвилин
    retryOnMount: false,
  });

export function usePopularExerciseIds({ enabled = true }: ExerciseQueryOptions = {}) {
  const { user } = useAuth();

  return useQuery({
    ...popularExerciseIdsQueryOptions(user?.id ?? ""),
    enabled: enabled && Boolean(user),
  });
}

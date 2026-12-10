import {
  type QueryClient,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";

import { withQueryTimeout } from "@/shared/api";

import { fetchExercisePersonalRecords, fetchWorkoutPersonalRecords } from "../api/personal-records";
import { toWorkoutOperationError } from "../api/workout-rpc";
import {
  deleteWorkout,
  fetchPreviousSets,
  fetchWorkoutDetail,
  updateWorkout,
} from "../api/workouts";
import type { WorkoutExercise } from "../model/types";

export function invalidateWorkoutQueries(
  queryClient: QueryClient,
  options: { includeWorkoutDetail?: boolean; workoutId?: string } = {}
) {
  const keys: readonly (readonly unknown[])[] = [
    ["dashboard"],
    ["calendar"],
    ["achievements"],
    ["previousSets"],
    ["progress"],
    ["exercise", "popular"],
    ["workoutPersonalRecords"],
    ["exercisePersonalRecords"],
    ...(options.workoutId
      ? [["workout", options.workoutId]]
      : options.includeWorkoutDetail
        ? [["workout"]]
        : []),
  ];

  return Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}

export function useWorkoutDetail(id: string | undefined) {
  return useQuery({
    queryKey: ["workout", id],
    queryFn: ({ signal }) => withQueryTimeout((s) => fetchWorkoutDetail(id!, s), undefined, signal),
    enabled: !!id,
  });
}

export function workoutPersonalRecordsQueryOptions(workoutId: string) {
  return queryOptions({
    queryKey: ["workoutPersonalRecords", workoutId],
    queryFn: ({ signal }) =>
      withQueryTimeout((s) => fetchWorkoutPersonalRecords(workoutId, s), undefined, signal),
  });
}

export function useWorkoutPersonalRecords(workoutId: string | undefined) {
  return useQuery({
    ...workoutPersonalRecordsQueryOptions(workoutId ?? ""),
    enabled: !!workoutId,
  });
}

export function useExercisePersonalRecords(exerciseId: string | undefined) {
  return useQuery({
    queryKey: ["exercisePersonalRecords", exerciseId],
    queryFn: ({ signal }) =>
      withQueryTimeout((s) => fetchExercisePersonalRecords(exerciseId!, s), undefined, signal),
    enabled: !!exerciseId,
  });
}

export const previousSetsQueryOptions = queryOptions({
  queryKey: ["previousSets"],
  queryFn: ({ signal }) => withQueryTimeout(fetchPreviousSets, undefined, signal),
});

export function usePreviousSets() {
  return useQuery(previousSetsQueryOptions);
}

export function useDeleteWorkout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteWorkout,
    onSuccess: (_data, workoutId) => {
      void invalidateWorkoutQueries(queryClient, { workoutId });
    },
    onError: (err) => {
      const mappedError = toWorkoutOperationError(err, "delete");
      toast.error("Не вдалося видалити тренування", {
        description: mappedError.message,
      });
    },
  });
}

export function useUpdateWorkout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      workoutId,
      exercises,
      notes,
      name,
    }: {
      workoutId: string;
      exercises: WorkoutExercise[];
      notes?: string | null;
      name?: string;
    }) => updateWorkout(workoutId, exercises, notes, name),
    onSuccess: (_data, variables) => {
      void invalidateWorkoutQueries(queryClient, { workoutId: variables.workoutId });
    },
    onError: (err) => {
      const mappedError = toWorkoutOperationError(err, "update");
      toast.error("Не вдалося оновити тренування", {
        description: mappedError.message,
      });
    },
  });
}

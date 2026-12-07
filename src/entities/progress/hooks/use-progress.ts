import { useQuery } from "@tanstack/react-query";

import { withQueryTimeout } from "@/shared/api";

import { fetchExerciseProgressById, type Period, periodToDate } from "../api/stats";

export function useExerciseProgress(exerciseId: string, period: Period) {
  return useQuery({
    queryKey: ["progress", "exercise", exerciseId, period],
    queryFn: ({ signal }) =>
      withQueryTimeout(
        (timeoutSignal) =>
          fetchExerciseProgressById(exerciseId, periodToDate(period), timeoutSignal),
        undefined,
        signal
      ),
    enabled: Boolean(exerciseId),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === exerciseId ? previous : undefined,
  });
}

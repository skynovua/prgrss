import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { fetchExerciseProgress, fetchPeriodSummary, type Period } from "@/entities/progress";
import { withQueryTimeout } from "@/shared/api";

import { fetchTrainingDays } from "../api/training-days";
import { getStatisticsSince } from "./statistics";

export function useStatistics(period: Period) {
  return useQuery({
    queryKey: ["progress", "statistics", period],
    queryFn: ({ signal }) =>
      withQueryTimeout(
        async (timeoutSignal) => {
          const now = new Date();
          const since = getStatisticsSince(period, now);
          const [summary, exercises, workouts] = await Promise.all([
            fetchPeriodSummary(since, timeoutSignal),
            fetchExerciseProgress(since, timeoutSignal),
            fetchTrainingDays(since),
          ]);
          return { period, asOf: now.toISOString(), ...summary, exercises, workouts };
        },
        undefined,
        signal
      ),
    placeholderData: keepPreviousData,
  });
}

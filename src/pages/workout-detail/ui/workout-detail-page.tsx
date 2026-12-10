import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useState } from "react";

import { combineTricepsTargets, ExerciseDetailsById } from "@/entities/exercise";
import {
  type ExerciseData,
  useWorkoutDetail,
  useWorkoutPersonalRecords,
  WorkoutLoading,
} from "@/entities/workout";
import { PageError, RefreshNotice } from "@/shared/ui";

import { WorkoutDetail } from "./workout-detail";
import { WorkoutMuscleDetails } from "./workout-muscle-details";

export default function WorkoutDetailPage() {
  const [detailsTarget, setDetailsTarget] = useState<ExerciseData | null>(null);
  const { id } = useParams({ strict: false });
  const navigate = useNavigate();
  const { from } = useSearch({ from: "/app/workout/$id" });

  const { data, isPending, isError, refetch } = useWorkoutDetail(id);
  const { data: personalRecords = [] } = useWorkoutPersonalRecords(
    data?.workout.finished_at ? id : undefined
  );

  if (!id)
    return (
      <PageError title="Тренування не знайдено" description="Перевір посилання на тренування." />
    );
  if (isPending) return <WorkoutLoading key={id} view="detail" onRetry={() => void refetch()} />;
  if (isError && !data)
    return <PageError title="Тренування не завантажилося" onRetry={() => void refetch()} />;

  if (!data) {
    return (
      <PageError
        title="Тренування не знайдено"
        description="Його видалено або воно недоступне для цього акаунта."
      />
    );
  }

  const calendarParams = from ? new URL(from, "https://prgrss.local").searchParams : null;
  return (
    <>
      {isError && <RefreshNotice onRetry={() => void refetch()} />}
      <WorkoutDetail
        key={id}
        workout={data.workout}
        exercises={data.exercises}
        personalRecords={personalRecords}
        onOpenExerciseDetails={setDetailsTarget}
        returnSearch={{ from }}
        onCreateProgram={() => void navigate({ to: "/programs", search: { fromWorkout: id } })}
        onBack={
          calendarParams
            ? () => {
                void navigate({
                  to: "/calendar",
                  search: {
                    date: calendarParams.get("date") ?? undefined,
                    view: calendarParams.get("view") === "week" ? "week" : undefined,
                    day: calendarParams.get("day") === "true" ? true : undefined,
                  },
                });
              }
            : undefined
        }
      >
        <WorkoutMuscleDetails
          muscles={combineTricepsTargets(data.muscles)}
          hasUnmappedExercises={data.hasUnmappedExercises}
        />
      </WorkoutDetail>
      {detailsTarget && (
        <ExerciseDetailsById exercise={detailsTarget} onClose={() => setDetailsTarget(null)} />
      )}
    </>
  );
}

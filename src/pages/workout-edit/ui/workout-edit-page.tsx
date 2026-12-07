import { useParams, useSearch } from "@tanstack/react-router";
import { useState } from "react";

import { ExerciseDetailsById, useExercises } from "@/entities/exercise";
import { useProfile } from "@/entities/profile";
import {
  type ExerciseData,
  usePreviousSets,
  useWorkoutDetail,
  WorkoutLoading,
} from "@/entities/workout";
import { PageError, RefreshNotice } from "@/shared/ui";

import { WorkoutEditor } from "./workout-editor";

export default function WorkoutEditPage() {
  const [detailsTarget, setDetailsTarget] = useState<ExerciseData | null>(null);
  const { id } = useParams({ strict: false });
  const { from } = useSearch({ from: "/app/workout/$id/edit" });

  const {
    data,
    isPending: isWorkoutPending,
    isError: isWorkoutError,
    refetch: refetchWorkout,
  } = useWorkoutDetail(id);
  const {
    data: allExercises,
    isPending: isExercisesPending,
    isError: isExercisesError,
    refetch: refetchExercises,
  } = useExercises();
  const { data: previousSets } = usePreviousSets();
  const { data: profile } = useProfile();

  if (!id)
    return (
      <PageError title="Тренування не знайдено" description="Перевір посилання на тренування." />
    );
  if (isWorkoutPending)
    return <WorkoutLoading key={id} view="edit" onRetry={() => void refetchWorkout()} />;
  if (isWorkoutError && !data)
    return <PageError title="Тренування не завантажилося" onRetry={() => void refetchWorkout()} />;

  if (!data) {
    return (
      <PageError
        title="Тренування не знайдено"
        description="Його видалено або воно недоступне для цього акаунта."
      />
    );
  }

  if (isExercisesPending) {
    return <WorkoutLoading key={id} view="edit" onRetry={() => void refetchExercises()} />;
  }

  if (!allExercises)
    return <PageError title="Вправи не завантажилися" onRetry={() => void refetchExercises()} />;

  return (
    <>
      {(isWorkoutError || isExercisesError) && (
        <RefreshNotice
          onRetry={() => {
            void refetchWorkout();
            void refetchExercises();
          }}
        />
      )}
      <WorkoutEditor
        key={id}
        workout={data.workout}
        exercises={data.exercises}
        allExercises={allExercises}
        previousSets={previousSets ?? {}}
        autoRestTimer={profile?.autoRestTimer ?? true}
        returnSearch={{ from }}
        onOpenExerciseDetails={setDetailsTarget}
      />
      {detailsTarget && (
        <ExerciseDetailsById exercise={detailsTarget} onClose={() => setDetailsTarget(null)} />
      )}
    </>
  );
}

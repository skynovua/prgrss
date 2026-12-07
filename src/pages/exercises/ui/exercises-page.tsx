import { ExerciseLibraryLoading, useExercises } from "@/entities/exercise";
import { PageError, RefreshNotice } from "@/shared/ui";

import { ExerciseLibrary } from "./exercise-library";

export default function ExercisesPage() {
  const { data: exercises, isPending, isError, refetch } = useExercises();

  if (isPending) return <ExerciseLibraryLoading onRetry={() => void refetch()} />;

  if (!exercises)
    return <PageError title="Вправи не завантажилися" onRetry={() => void refetch()} />;

  return (
    <>
      {isError && <RefreshNotice onRetry={() => void refetch()} />}
      <ExerciseLibrary exercises={exercises} />
    </>
  );
}

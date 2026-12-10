import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useReducer, useRef } from "react";
import { toast } from "sonner";

import {
  clearActiveWorkoutDraft,
  createInitialState,
  type Exercise,
  fetchWorkoutPersonalRecords,
  finishWorkout,
  formatNewRecordsSummary,
  getExerciseLogPreferences,
  getWorkoutReview,
  getWorkoutVolume,
  invalidateWorkoutQueries,
  isSetValid,
  type PreviousSetsMap,
  restoreActiveWorkoutDraft,
  saveActiveWorkoutDraft,
  type SavedWorkoutContext,
  toWorkoutOperationError,
  type WorkoutPersonalRecord,
  workoutPersonalRecordsQueryOptions,
  workoutReducer,
} from "@/entities/workout";
import { withQueryTimeout } from "@/shared/api";
import { useAuth } from "@/shared/auth";

export function useWorkout(
  previousSets?: PreviousSetsMap,
  onWorkoutSaved?: (context: SavedWorkoutContext) => boolean
) {
  const { user } = useAuth();
  const userId = user?.id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(workoutReducer, undefined, () => {
    const initialState = createInitialState();
    const draft = restoreActiveWorkoutDraft(userId);

    if (!draft) {
      return initialState;
    }

    return {
      ...initialState,
      exercises: draft.exercises,
      startedAt: draft.startedAt,
      workoutId: draft.workoutId,
      restClock: draft.restClock,
      name: draft.name,
      notes: draft.notes,
      programSource: draft.programSource,
    };
  });
  const draftClosed = useRef(false);
  const {
    exercises: workoutExercises,
    startedAt,
    workoutId,
    timerOpen,
    restClock,
    saving,
    name,
    notes,
    programSource,
  } = state;

  useEffect(() => {
    if (draftClosed.current) return;
    saveActiveWorkoutDraft({
      userId,
      exercises: workoutExercises,
      startedAt,
      workoutId,
      restClock,
      name,
      notes,
      programSource,
    });
  }, [userId, startedAt, workoutExercises, workoutId, restClock, name, notes, programSource]);

  const addExercise = useCallback(
    (exercise: Exercise) => {
      dispatch({
        type: "ADD_EXERCISE",
        exercise,
        previousSets: previousSets?.[exercise.id],
        preferences: getExerciseLogPreferences(userId, exercise.id),
      });
    },
    [previousSets, userId]
  );

  const cancelWorkout = () => {
    if (saving) return;
    if (!clearActiveWorkoutDraft(userId, workoutId)) {
      toast.error("Не вдалося скасувати тренування", {
        description: "Перевір доступ до сховища або онови тренування на цьому пристрої.",
      });
      return;
    }
    draftClosed.current = true;
    void navigate({ to: "/dashboard" });
  };

  const handleFinish = async (details?: { name?: string; notes?: string }) => {
    const review = getWorkoutReview(workoutExercises);
    if (saving || review.completedSets === 0 || review.invalidSets.length > 0) return;

    dispatch({ type: "SET_SAVING", saving: true });

    try {
      const result = await finishWorkout(
        userId,
        workoutExercises,
        startedAt,
        workoutId,
        details,
        programSource?.id
      );

      if (!result.success) {
        navigate({ to: result.redirectTo });
        return;
      }

      draftClosed.current = true;

      let personalRecords: WorkoutPersonalRecord[] | null = null;
      const invalidation = invalidateWorkoutQueries(queryClient, { workoutId });
      try {
        personalRecords = await withQueryTimeout(
          (signal) => fetchWorkoutPersonalRecords(workoutId, signal),
          3000
        );
      } catch {
        // Помилка підрахунку PR не повинна впливати на успішне збереження тренування.
      }

      await invalidation;
      if (personalRecords !== null) {
        queryClient.setQueryData(
          workoutPersonalRecordsQueryOptions(workoutId).queryKey,
          personalRecords
        );
      }

      toast.success(
        "Тренування збережено",
        personalRecords && personalRecords.length > 0
          ? { description: formatNewRecordsSummary(personalRecords.length) }
          : undefined
      );
      if (programSource && !result.programLinked) {
        toast.warning("Тренування збережено без зв’язку з шаблоном", {
          description: "Шаблон видалено або він тимчасово недоступний.",
        });
      }

      if (
        !onWorkoutSaved?.({
          workoutId,
          exercises: workoutExercises,
          programSource: result.programLinked ? programSource : null,
        })
      ) {
        navigate({ to: result.redirectTo });
      }
    } catch (error) {
      const mappedError = toWorkoutOperationError(error, "save");
      toast.error("Не вдалося зберегти тренування", {
        description: mappedError.message,
      });
    } finally {
      dispatch({ type: "SET_SAVING", saving: false });
    }
  };

  const totalSets = workoutExercises.reduce(
    (acc, we) =>
      acc +
      we.sets.filter((s) => s.completed && !s.isWarmup && isSetValid(s, we.trackingType)).length,
    0
  );

  const totalVolume = getWorkoutVolume(workoutExercises);

  return {
    state,
    dispatch,
    workoutExercises,
    startedAt,
    timerOpen,
    restClock,
    saving,
    totalSets,
    totalVolume,
    addExercise,
    cancelWorkout,
    handleFinish,
  };
}

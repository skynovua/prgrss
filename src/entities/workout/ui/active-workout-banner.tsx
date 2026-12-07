import { Link, useLocation } from "@tanstack/react-router";
import { Dumbbell } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/shared/auth";

import {
  ACTIVE_WORKOUT_DRAFT_EVENT,
  type ActiveWorkoutDraft,
  restoreActiveWorkoutDraft,
} from "../model/workout-draft";
import { getElapsedSeconds } from "../model/workout-duration";
import { WorkoutDurationDisplay } from "./workout-duration-display";

function getActiveSetText(draft: ActiveWorkoutDraft) {
  const activeExercise =
    draft.exercises.find((exercise) => exercise.sets.some((set) => !set.completed)) ??
    draft.exercises[draft.exercises.length - 1];
  const nextSet = activeExercise?.sets.find((set) => !set.completed);

  if (!activeExercise) {
    return { title: "Активне тренування", subtitle: "Повернутися до тренування" };
  }

  return {
    title: activeExercise.exercise.name,
    subtitle: nextSet?.durationS
      ? `Далі: ${nextSet.durationS} с`
      : nextSet?.reps
        ? `Далі: ${nextSet.reps} повт.`
        : "Повернутися до тренування",
  };
}

export function ActiveWorkoutBanner({
  onVisibilityChange,
}: {
  onVisibilityChange?: (visible: boolean) => void;
}) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const userId = user?.id;
  const [draft, setDraft] = useState<ActiveWorkoutDraft | null>(() =>
    restoreActiveWorkoutDraft(userId)
  );
  const [now, setNow] = useState(() => Date.now());
  const hiddenOnCurrentRoute = pathname === "/workout/new";
  const hasActiveDraft = Boolean(draft);
  const visible = hasActiveDraft && !hiddenOnCurrentRoute;

  useEffect(() => {
    const syncDraft = () => {
      setDraft(restoreActiveWorkoutDraft(userId));
      setNow(Date.now());
    };

    window.addEventListener(ACTIVE_WORKOUT_DRAFT_EVENT, syncDraft);
    window.addEventListener("storage", syncDraft);
    window.addEventListener("focus", syncDraft);

    return () => {
      window.removeEventListener(ACTIVE_WORKOUT_DRAFT_EVENT, syncDraft);
      window.removeEventListener("storage", syncDraft);
      window.removeEventListener("focus", syncDraft);
    };
  }, [userId]);

  useEffect(() => {
    if (!visible) return;

    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, [visible]);

  useEffect(() => {
    onVisibilityChange?.(visible);
  }, [onVisibilityChange, visible]);

  const content = useMemo(() => (draft ? getActiveSetText(draft) : null), [draft]);
  const elapsedSeconds = visible && draft ? getElapsedSeconds(draft.startedAt, now) : 0;

  if (!visible || !draft || !content) {
    return null;
  }

  return (
    <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 px-4">
      <div className="mx-auto max-w-lg">
        <Link
          to="/workout/new"
          className="border-border/80 bg-card/94 supports-backdrop-filter:bg-card/86 flex h-16 items-center gap-3 rounded-full border pr-4 pl-2 shadow-sm backdrop-blur-xl transition-transform active:scale-[0.99]"
          aria-label="Повернутися до активного тренування"
        >
          <div className="bg-primary/10 text-primary flex size-11 shrink-0 items-center justify-center rounded-full">
            <Dumbbell className="h-5 w-5" />
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{content.title}</p>
            <p className="text-muted-foreground truncate text-sm">{content.subtitle}</p>
          </div>

          <WorkoutDurationDisplay
            seconds={elapsedSeconds}
            className="flex shrink-0 text-xl tracking-tight"
          />
        </Link>
      </div>
    </div>
  );
}

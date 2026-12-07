import { ChevronRight, Dumbbell, Trash2 } from "lucide-react";

import type { ExerciseCatalogItem } from "@/entities/exercise";
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS, type MuscleGroup } from "@/shared/config";
import { Badge, Button, MuscleGroupIcon } from "@/shared/ui";

interface ExerciseListItemProps {
  exercise: ExerciseCatalogItem;
  canArchive: boolean;
  onSelect: (exercise: ExerciseCatalogItem) => void;
  onArchive: (exercise: ExerciseCatalogItem) => void;
}

export function ExerciseListItem({
  exercise,
  canArchive,
  onSelect,
  onArchive,
}: ExerciseListItemProps) {
  const primaryMuscles = exercise.muscles
    .filter((muscle) => muscle.activationScore >= 8)
    .slice(0, 2)
    .map((muscle) => muscle.name)
    .join(" · ");
  const muscleLabel =
    primaryMuscles ||
    (exercise.muscle_group && MUSCLE_GROUP_LABELS[exercise.muscle_group as MuscleGroup]);

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className="hover:bg-muted focus-visible:ring-ring -mx-2 flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 py-2 text-left outline-none focus-visible:ring-2"
        onClick={() => onSelect(exercise)}
      >
        <div
          className="bg-muted flex size-12 shrink-0 items-center justify-center rounded-2xl [&_svg]:size-6 [&>div]:bg-transparent"
          aria-hidden="true"
        >
          {exercise.muscle_group ? (
            <MuscleGroupIcon group={exercise.muscle_group as MuscleGroup} size="md" />
          ) : (
            <Dumbbell className="text-muted-foreground" />
          )}
        </div>
        <span className="min-w-0 flex-1">
          <span className="block text-sm leading-snug font-medium">{exercise.name}</span>
          <span className="text-muted-foreground mt-1 flex flex-wrap items-center gap-1.5 text-xs">
            {muscleLabel && <span>{muscleLabel}</span>}
            {muscleLabel && exercise.equipment && <span aria-hidden="true">·</span>}
            {exercise.equipment && <span>{EQUIPMENT_LABELS[exercise.equipment]}</span>}
            {exercise.is_custom && <Badge variant="secondary">Власна</Badge>}
          </span>
        </span>
        <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
      </button>
      {canArchive && (
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-destructive shrink-0"
          onClick={() => onArchive(exercise)}
          aria-label={`Видалити вправу ${exercise.name}`}
        >
          <Trash2 />
        </Button>
      )}
    </div>
  );
}

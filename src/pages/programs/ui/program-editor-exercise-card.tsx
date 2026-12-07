import { Plus, Trash2 } from "lucide-react";

import { ExerciseCardActions, type WorkoutExercise } from "@/entities/workout";
import { Button, Card, CardContent, Field, FieldLabel, Input } from "@/shared/ui";

interface ProgramEditorExerciseCardProps {
  exercise: WorkoutExercise;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onOpenSettings: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  onUpdateSet: (setIndex: number, field: "weight" | "reps" | "durationS", value: string) => void;
  onDeleteSet: (setIndex: number) => void;
  onAddSet: () => void;
}

export function ProgramEditorExerciseCard({
  exercise,
  canMoveUp,
  canMoveDown,
  onOpenSettings,
  onMoveUp,
  onMoveDown,
  onDelete,
  onUpdateSet,
  onDeleteSet,
  onAddSet,
}: ProgramEditorExerciseCardProps) {
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-start gap-2">
          <h3 className="min-w-0 flex-1 text-sm font-semibold">{exercise.exercise.name}</h3>
          <ExerciseCardActions
            exerciseId={exercise.exercise.id}
            exerciseName={exercise.exercise.name}
            onSettings={onOpenSettings}
            onMoveUp={canMoveUp ? onMoveUp : undefined}
            onMoveDown={canMoveDown ? onMoveDown : undefined}
            onDelete={onDelete}
          />
        </div>
        {exercise.sets.map((set, setIndex) => (
          <div key={set.id} className="flex items-end gap-2">
            <span className="text-muted-foreground flex h-11 w-7 shrink-0 items-center justify-center text-sm tabular-nums">
              {setIndex + 1}
            </span>
            {exercise.trackingType === "duration" ? (
              <Field className="min-w-0">
                <FieldLabel htmlFor={`${set.id}-duration`}>Секунди</FieldLabel>
                <Input
                  id={`${set.id}-duration`}
                  type="number"
                  min="1"
                  max="86400"
                  step="1"
                  value={set.durationS ?? ""}
                  onChange={(event) => onUpdateSet(setIndex, "durationS", event.target.value)}
                />
              </Field>
            ) : (
              <>
                <Field className="min-w-0">
                  <FieldLabel htmlFor={`${set.id}-weight`}>Кг</FieldLabel>
                  <Input
                    id={`${set.id}-weight`}
                    type="number"
                    min="0"
                    max="9999.99"
                    step="0.01"
                    value={set.weight ?? ""}
                    onChange={(event) => onUpdateSet(setIndex, "weight", event.target.value)}
                  />
                </Field>
                <Field className="min-w-0">
                  <FieldLabel htmlFor={`${set.id}-reps`}>Повторення</FieldLabel>
                  <Input
                    id={`${set.id}-reps`}
                    type="number"
                    min="1"
                    max="999"
                    step="1"
                    value={set.reps ?? ""}
                    onChange={(event) => onUpdateSet(setIndex, "reps", event.target.value)}
                  />
                </Field>
              </>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={exercise.sets.length === 1}
              aria-label={`Видалити підхід ${setIndex + 1} вправи ${exercise.exercise.name}`}
              onClick={() => onDeleteSet(setIndex)}
            >
              <Trash2 />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" onClick={onAddSet}>
          <Plus data-icon="inline-start" /> Додати підхід
        </Button>
      </CardContent>
    </Card>
  );
}

import { useBlocker } from "@tanstack/react-router";
import { ArrowLeft, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { useExercises } from "@/entities/exercise";
import {
  createWorkoutSet,
  ExerciseOptionsForm,
  getExerciseLogPreferences,
  type LocalSet,
  parseWorkoutNumber,
  type WorkoutExercise,
} from "@/entities/workout";
import { exerciseForProgram } from "@/features/program";
import { useAuth } from "@/shared/auth";
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Field,
  FieldLabel,
  Input,
  PageHeader,
} from "@/shared/ui";
import { ExercisePicker } from "@/widgets/exercise-picker";

import { moveProgramExercise, updateProgramExerciseOptions } from "../model/program-editor";
import { ProgramEditorExerciseCard } from "./program-editor-exercise-card";
import { ProgramMuscles } from "./program-muscles";

interface ProgramEditorProps {
  initialName?: string;
  initialExercises?: WorkoutExercise[];
  editing?: boolean;
  saving: boolean;
  onSave: (name: string, exercises: WorkoutExercise[]) => Promise<void>;
  onBack: () => void;
}

export function ProgramEditor({
  initialName = "",
  initialExercises = [],
  editing = false,
  saving,
  onSave,
  onBack,
}: ProgramEditorProps) {
  const { user } = useAuth();
  const [name, setName] = useState(initialName);
  const [exercises, setExercises] = useState(initialExercises);
  const [initialState] = useState(() =>
    JSON.stringify({ name: initialName, exercises: initialExercises })
  );
  const [closeRequested, setCloseRequested] = useState(false);
  const [optionsTarget, setOptionsTarget] = useState<string | null>(null);
  const [optionsDirty, setOptionsDirty] = useState(false);
  const allowExit = useRef(false);
  const currentSnapshot = useMemo(() => JSON.stringify({ name, exercises }), [name, exercises]);
  const isDirty = optionsDirty || currentSnapshot !== initialState;
  const blocker = useBlocker({
    shouldBlockFn: () => (isDirty || saving) && !allowExit.current,
    enableBeforeUnload: () => (isDirty || saving) && !allowExit.current,
    disabled: !isDirty && !saving,
    withResolver: true,
  });
  const blockerRef = useRef(blocker);
  useEffect(() => {
    blockerRef.current = blocker;
  }, [blocker]);
  const catalog = useExercises();
  const optionsExercise = exercises.find((exercise) => exercise.instanceId === optionsTarget);
  const closeEditor = () => {
    allowExit.current = true;
    if (blockerRef.current.status === "blocked") blockerRef.current.reset();
    onBack();
  };
  const updateSet = (
    exerciseIndex: number,
    setIndex: number,
    field: "weight" | "reps" | "durationS",
    value: string
  ) => {
    setExercises((current) =>
      current.map((exercise, index) =>
        index !== exerciseIndex
          ? exercise
          : {
              ...exercise,
              sets: exercise.sets.map((set, i) =>
                i !== setIndex ? set : { ...set, [field]: parseWorkoutNumber(value) }
              ),
            }
      )
    );
  };
  const updateSets = (
    exerciseIndex: number,
    update: (sets: LocalSet[], exercise: WorkoutExercise) => LocalSet[]
  ) => {
    setExercises((current) =>
      current.map((exercise, index) =>
        index !== exerciseIndex
          ? exercise
          : {
              ...exercise,
              sets: update(exercise.sets, exercise),
            }
      )
    );
  };

  return (
    <div className="flex flex-1 flex-col gap-6 px-5 pb-8 md:px-8">
      <PageHeader className="flex items-center gap-3">
        <Button
          variant="secondary"
          size="icon"
          className="rounded-full"
          onClick={() => (isDirty ? setCloseRequested(true) : onBack())}
          disabled={saving}
          aria-label="Повернутися"
        >
          <ArrowLeft />
        </Button>
        <h1 className="text-xl font-medium tracking-tight">
          {editing ? "Редагування шаблону" : "Новий шаблон"}
        </h1>
      </PageHeader>
      <form
        className="flex flex-col gap-6"
        aria-busy={saving}
        inert={saving}
        onSubmit={async (event) => {
          event.preventDefault();
          if (!name.trim() || !exercises.length || saving) return;
          try {
            await onSave(name, exercises);
            closeEditor();
          } catch {
            // Помилка збереження показується мутацією; введені дані залишаються у формі.
          }
        }}
      >
        <Field>
          <FieldLabel htmlFor="program-name">Назва шаблону</FieldLabel>
          <Input
            id="program-name"
            placeholder="Наприклад, Верх тіла"
            required
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <div className="flex flex-col gap-3">
          <div>
            <h2 className="text-base font-semibold">Вправи та підходи</h2>
            <p className="text-muted-foreground text-sm">
              Значення підходів можна заповнити пізніше, під час тренування.
            </p>
          </div>
          {exercises.map((exercise, exerciseIndex) => (
            <ProgramEditorExerciseCard
              key={exercise.instanceId}
              exercise={exercise}
              canMoveUp={exerciseIndex > 0}
              canMoveDown={exerciseIndex < exercises.length - 1}
              onOpenSettings={() => setOptionsTarget(exercise.instanceId)}
              onMoveUp={() =>
                setExercises((current) =>
                  moveProgramExercise(current, exerciseIndex, exerciseIndex - 1)
                )
              }
              onMoveDown={() =>
                setExercises((current) =>
                  moveProgramExercise(current, exerciseIndex, exerciseIndex + 1)
                )
              }
              onDelete={() =>
                setExercises((current) => current.filter((_, i) => i !== exerciseIndex))
              }
              onUpdateSet={(setIndex, field, value) =>
                updateSet(exerciseIndex, setIndex, field, value)
              }
              onDeleteSet={(setIndex) =>
                updateSets(exerciseIndex, (sets) =>
                  sets
                    .filter((_, i) => i !== setIndex)
                    .map((item, i) => ({ ...item, setNumber: i + 1 }))
                )
              }
              onAddSet={() =>
                updateSets(exerciseIndex, (sets, item) => [
                  ...sets,
                  createWorkoutSet(item.trackingType, sets.length + 1, sets.at(-1)),
                ])
              }
            />
          ))}
          <ExercisePicker
            trigger={
              <Button type="button" variant="outline" className="w-full">
                <Plus data-icon="inline-start" /> Додати вправу
              </Button>
            }
            exercises={catalog.data ?? []}
            isLoading={catalog.isPending}
            isUnavailable={catalog.isError && !catalog.data}
            onRetry={() => void catalog.refetch()}
            onSelect={(items) =>
              setExercises((current) => {
                const existing = new Set(current.map((entry) => entry.exercise.id));
                return [
                  ...current,
                  ...items
                    .filter((item) => !existing.has(item.id))
                    .map((item) => {
                      const exercise = exerciseForProgram(item);
                      const preferences = getExerciseLogPreferences(user?.id, item.id);
                      return updateProgramExerciseOptions(
                        exercise,
                        preferences.trackingType ?? exercise.trackingType,
                        preferences.restSeconds ?? exercise.restSeconds
                      );
                    }),
                ];
              })
            }
          />
        </div>
        <ProgramMuscles exercises={exercises} />
        <Button
          type="submit"
          variant="primary"
          disabled={saving || !name.trim() || exercises.length === 0}
        >
          {saving ? "Зберігаю..." : "Зберегти шаблон"}
        </Button>
      </form>
      {saving && <p role="status">Зберігаємо шаблон...</p>}
      {optionsExercise && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setOptionsTarget(null);
              setOptionsDirty(false);
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Налаштування вправи</DialogTitle>
              <DialogDescription>{optionsExercise.exercise.name}</DialogDescription>
            </DialogHeader>
            <ExerciseOptionsForm
              key={optionsExercise.instanceId}
              exercise={optionsExercise}
              submitLabel="Зберегти налаштування"
              onDirtyChange={setOptionsDirty}
              onSave={(trackingType, restSeconds) => {
                setExercises((current) =>
                  current.map((item) =>
                    item.instanceId === optionsExercise.instanceId
                      ? updateProgramExerciseOptions(item, trackingType, restSeconds)
                      : item
                  )
                );
                setOptionsTarget(null);
                setOptionsDirty(false);
              }}
            />
          </DialogContent>
        </Dialog>
      )}
      <ConfirmDialog
        open={closeRequested || blocker.status === "blocked"}
        onOpenChange={(open) => {
          if (!open) {
            setCloseRequested(false);
            if (blocker.status === "blocked") blocker.reset();
          }
        }}
        title="Вийти без збереження?"
        description="Зміни в шаблоні буде втрачено."
        confirmText="Вийти"
        isDestructive
        isLoading={saving}
        onConfirm={() => {
          if (blocker.status === "blocked") blocker.proceed();
          else closeEditor();
        }}
      />
    </div>
  );
}

import { Clock3, Disc3, Plus, Settings2 } from "lucide-react";
import { memo, useState } from "react";
import { toast } from "sonner";

import {
  ExerciseCardActions,
  ExerciseCardHeading,
  type ExerciseData,
  ExerciseOptionsForm,
  formatRestTime,
  getWorkingSetNumber,
  pickDefaultPlateSet,
  type PreviousSetData,
  saveExerciseLogPreferences,
  SET_ROW_GRID,
  SetRow,
  TIMED_SET_ROW_GRID,
  usesDoubleWeight,
  type WorkoutAction,
  type WorkoutExercise,
} from "@/entities/workout";
import { useAuth } from "@/shared/auth";
import { cn } from "@/shared/lib";
import {
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui";

import { PlateCalculatorDialog } from "./plate-calculator-dialog";

interface WorkoutExerciseCardProps {
  we: WorkoutExercise;
  exerciseIndex: number;
  previousSets?: PreviousSetData[];
  autoRestTimer: boolean;
  isCollapsed: boolean;
  collapseImmediately?: boolean;
  onToggleCollapse: (id: string) => void;
  onOpenExerciseDetails: (exercise: ExerciseData) => void;
  dispatch: React.ActionDispatch<[action: WorkoutAction]>;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
}

export const WorkoutExerciseCard = memo(function WorkoutExerciseCard({
  we,
  exerciseIndex,
  previousSets,
  autoRestTimer,
  isCollapsed,
  collapseImmediately = false,
  onToggleCollapse,
  onOpenExerciseDetails,
  dispatch,
  canMoveUp = false,
  canMoveDown = false,
}: WorkoutExerciseCardProps) {
  const { user } = useAuth();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [plateDialogOpen, setPlateDialogOpen] = useState(false);
  const [plateTargetSetId, setPlateTargetSetId] = useState<string | null>(null);
  const [weightRevisions, setWeightRevisions] = useState<Record<string, number>>({});
  const timed = we.trackingType === "duration";
  const showPlateCalculator =
    we.exercise.equipment === "barbell" && we.trackingType === "weight-reps";
  const plateTargetIndex = plateTargetSetId
    ? we.sets.findIndex((set) => set.id === plateTargetSetId)
    : -1;
  const plateTargetSet = plateTargetIndex >= 0 ? we.sets[plateTargetIndex] : undefined;
  const plateTargetWorkingNumber =
    plateTargetIndex >= 0 ? getWorkingSetNumber(we.sets, plateTargetIndex) : null;
  const openPlateCalculator = (setId: string | null) => {
    setPlateTargetSetId(setId);
    setPlateDialogOpen(true);
  };
  const panelId = `exercise-panel-${we.instanceId}`;
  const weightLabel =
    we.trackingType === "bodyweight"
      ? "Дод. кг"
      : usesDoubleWeight(we.exercise)
        ? "кг / гантель"
        : "кг";

  return (
    <Card size="sm" className="gap-0 rounded-2xl data-[size=sm]:gap-0 data-[size=sm]:py-2">
      <ExerciseCardHeading
        name={we.exercise.name}
        timed={timed}
        expanded={!isCollapsed}
        instantTransition={collapseImmediately}
        panelId={panelId}
        sets={we.sets.map((set) => set.completed)}
        onOpenDetails={() => onOpenExerciseDetails(we.exercise)}
        onToggle={() => onToggleCollapse(we.instanceId)}
        actions={
          <ExerciseCardActions
            exerciseId={we.exercise.id}
            exerciseName={we.exercise.name}
            onDelete={() => setConfirmOpen(true)}
            onSettings={() => setOptionsOpen(true)}
            onMoveUp={
              canMoveUp
                ? () =>
                    dispatch({
                      type: "REORDER_EXERCISE",
                      instanceId: we.instanceId,
                      toIndex: exerciseIndex - 1,
                    })
                : undefined
            }
            onMoveDown={
              canMoveDown
                ? () =>
                    dispatch({
                      type: "REORDER_EXERCISE",
                      instanceId: we.instanceId,
                      toIndex: exerciseIndex + 1,
                    })
                : undefined
            }
          />
        }
      />
      <div
        id={panelId}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-250 ease-out motion-reduce:transition-none",
          collapseImmediately && "transition-none",
          isCollapsed ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"
        )}
        aria-hidden={isCollapsed}
        inert={isCollapsed}
      >
        <div className="min-h-0 overflow-hidden">
          <CardContent className="flex flex-col gap-1 pt-3 group-data-[size=sm]/card:px-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1">
              <span className="text-muted-foreground text-xs">
                {timed
                  ? "Тривалість у секундах"
                  : we.trackingType === "bodyweight"
                    ? "Додаткова вага необов’язкова"
                    : usesDoubleWeight(we.exercise)
                      ? "Вага однієї гантелі"
                      : "Вага снаряда"}
              </span>
              <div className="flex items-center gap-1.5">
                {showPlateCalculator && (
                  <Button
                    variant="secondary"
                    size="icon-sm"
                    className="rounded-full"
                    onClick={() => openPlateCalculator(pickDefaultPlateSet(we.sets)?.id ?? null)}
                    aria-label={`Калькулятор блінів · ${we.exercise.name}`}
                    title="Калькулятор блінів"
                  >
                    <Disc3 />
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  className="rounded-full"
                  onClick={() => setOptionsOpen(true)}
                  aria-label={`Налаштувати відпочинок · ${we.exercise.name}`}
                >
                  <Clock3 data-icon="inline-start" />
                  {we.restSeconds > 0 ? formatRestTime(we.restSeconds) : "Без таймера"}
                </Button>
              </div>
            </div>
            <div
              className={cn(
                timed ? TIMED_SET_ROW_GRID : SET_ROW_GRID,
                "text-muted-foreground px-1 text-center text-xs font-medium"
              )}
              aria-hidden="true"
            >
              <span>Сет</span>
              <span>{timed ? "Час, с" : weightLabel}</span>
              {!timed && <span>Повт.</span>}
              <span className="sr-only">Виконано</span>
            </div>
            {we.sets.map((set, index) => {
              const workingSetNumber = getWorkingSetNumber(we.sets, index);
              return (
                <SetRow
                  key={`${set.id}-${we.trackingType}-${weightRevisions[set.id] ?? 0}`}
                  set={set}
                  workingSetNumber={workingSetNumber}
                  trackingType={we.trackingType}
                  exerciseName={we.exercise.name}
                  previousSet={
                    workingSetNumber != null
                      ? previousSets?.find((previous) => previous.setNumber === workingSetNumber)
                      : undefined
                  }
                  onUpdate={(updated) =>
                    dispatch({ type: "UPDATE_SET", exerciseIndex, set: updated })
                  }
                  onComplete={(updated) =>
                    dispatch({
                      type: "COMPLETE_SET",
                      exerciseIndex,
                      set: updated,
                      autoTimer: autoRestTimer,
                      now: Date.now(),
                    })
                  }
                  onOpenPlateCalculator={
                    showPlateCalculator ? () => openPlateCalculator(set.id) : undefined
                  }
                  onDelete={() => {
                    dispatch({ type: "DELETE_SET", exerciseIndex, setId: set.id });
                    toast("Підхід видалено", {
                      action: {
                        label: "Скасувати",
                        onClick: () =>
                          dispatch({ type: "RESTORE_SET", exercise: we, exerciseIndex, set }),
                      },
                    });
                  }}
                />
              );
            })}
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-11 flex-1 rounded-full"
                onClick={() => dispatch({ type: "ADD_SET", exerciseIndex })}
              >
                <Plus data-icon="inline-start" />
                Додати підхід
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-11 rounded-full"
                onClick={() => setOptionsOpen(true)}
                aria-label={`Налаштування вправи ${we.exercise.name}`}
              >
                <Settings2 />
              </Button>
            </div>
          </CardContent>
        </div>
      </div>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Видалити вправу?"
        description={`Вправа «${we.exercise.name}» буде видалена з усіма її підходами.`}
        confirmText="Видалити"
        isDestructive
        onConfirm={() => {
          dispatch({ type: "REMOVE_EXERCISE", index: exerciseIndex });
          setConfirmOpen(false);
        }}
      />
      <Dialog open={optionsOpen} onOpenChange={setOptionsOpen}>
        {optionsOpen && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Налаштування вправи</DialogTitle>
              <DialogDescription>{we.exercise.name}</DialogDescription>
            </DialogHeader>
            <ExerciseOptionsForm
              exercise={we}
              lockTrackingType={we.sets.some((set) => set.completed)}
              onSave={(trackingType, restSeconds) => {
                saveExerciseLogPreferences(user?.id, we.exercise.id, { trackingType, restSeconds });
                dispatch({
                  type: "SET_EXERCISE_OPTIONS",
                  exerciseIndex,
                  preferences: { trackingType, restSeconds },
                });
                setOptionsOpen(false);
              }}
            />
          </DialogContent>
        )}
      </Dialog>
      <PlateCalculatorDialog
        open={plateDialogOpen}
        onOpenChange={setPlateDialogOpen}
        initialWeight={plateTargetSet?.weight ?? null}
        subtitle={we.exercise.name}
        applyLabel={
          plateTargetSet
            ? plateTargetSet.isWarmup
              ? "У розминковий підхід"
              : `У підхід ${plateTargetWorkingNumber ?? plateTargetSet.setNumber}`
            : undefined
        }
        onApplyWeight={
          plateTargetSet
            ? (weight) => {
                dispatch({
                  type: "UPDATE_SET",
                  exerciseIndex,
                  set: {
                    ...plateTargetSet,
                    weight,
                    inputValues: { ...plateTargetSet.inputValues, weight: String(weight) },
                  },
                });
                setWeightRevisions((current) => ({
                  ...current,
                  [plateTargetSet.id]: (current[plateTargetSet.id] ?? 0) + 1,
                }));
              }
            : undefined
        }
      />
    </Card>
  );
});

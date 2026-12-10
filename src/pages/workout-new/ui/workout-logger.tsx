import { Disc3, Dumbbell, Ellipsis, Flag, Layers3, Plus, Settings2, Timer, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";

import {
  type Exercise,
  type ExerciseData,
  formatElapsedDuration,
  getElapsedSeconds,
  getWorkoutReview,
  type PreviousSetsMap,
  type SavedWorkoutContext,
  WorkoutDurationDisplay,
  type WorkoutExercise,
  type WorkoutProgramSource,
} from "@/entities/workout";
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  PageHeader,
  Switch,
} from "@/shared/ui";
import { ExercisePicker } from "@/widgets/exercise-picker";
import {
  PlateCalculatorDialog,
  RestTimer,
  WorkoutExerciseList,
  WorkoutFinishDialog,
} from "@/widgets/workout-session";

import { useWorkout } from "../model/use-workout";

const volumeFormatter = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 1 });

function WorkoutDurationTimer({ startedAt }: { startedAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  const seconds = getElapsedSeconds(startedAt, now);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <WorkoutDurationDisplay
      seconds={seconds}
      ariaLabel={`Тривалість ${formatElapsedDuration(seconds)}`}
    />
  );
}

interface WorkoutLoggerProps {
  exercises?: Exercise[];
  exercisesPending: boolean;
  onRetryExercises: () => void;
  previousSets?: PreviousSetsMap;
  historyUnavailable?: boolean;
  autoRestTimer?: boolean;
  profileLoading?: boolean;
  profilePaused?: boolean;
  autoRestUpdating?: boolean;
  onAutoRestTimerChange?: (checked: boolean) => void;
  onRetryProfile?: () => void;
  onOpenExerciseDetails: (exercise: ExerciseData) => void;
  onWorkoutSaved?: (context: SavedWorkoutContext) => boolean;
  renderTemplatePicker?: (props: WorkoutTemplatePickerProps) => ReactNode;
}

export interface WorkoutTemplatePickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasExercises: boolean;
  onSelect: (template: {
    name: string;
    exercises: WorkoutExercise[];
    programSource: WorkoutProgramSource;
  }) => void;
}

export function WorkoutLogger({
  exercises,
  exercisesPending,
  onRetryExercises,
  previousSets,
  historyUnavailable = false,
  autoRestTimer,
  profileLoading = false,
  profilePaused = false,
  autoRestUpdating = false,
  onAutoRestTimerChange,
  onRetryProfile,
  onOpenExerciseDetails,
  onWorkoutSaved,
  renderTemplatePicker,
}: WorkoutLoggerProps) {
  const {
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
  } = useWorkout(previousSets, onWorkoutSaved);
  const [collapsedCards, setCollapsedCards] = useState<Record<string, boolean>>({});
  const [reviewOpen, setReviewOpen] = useState(false);
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [plateCalculatorOpen, setPlateCalculatorOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const hasExercises = workoutExercises.length > 0;
  const profileLoaded = autoRestTimer !== undefined;
  const resolvedAutoRest = autoRestTimer ?? true;

  const toggleCollapse = useCallback((id: string) => {
    setCollapsedCards((current) => ({ ...current, [id]: !current[id] }));
  }, []);

  const collapseAll = useCallback(() => {
    setCollapsedCards(Object.fromEntries(workoutExercises.map((we) => [we.instanceId, true])));
  }, [workoutExercises]);

  const handleAddExercises = (selectedExercises: Exercise[]) => {
    const previousExercise = workoutExercises.at(-1);
    if (previousExercise?.sets.every((set) => set.completed)) {
      setCollapsedCards((current) => ({ ...current, [previousExercise.instanceId]: true }));
    }
    selectedExercises.forEach(addExercise);
  };
  const exercisePicker = (
    <ExercisePicker
      exercises={exercises ?? []}
      isLoading={exercisesPending}
      isUnavailable={!exercises && !exercisesPending}
      onRetry={onRetryExercises}
      onSelect={handleAddExercises}
      trigger={
        hasExercises ? undefined : (
          <Button variant="primary" size="lg">
            <Plus data-icon="inline-start" />
            Додати вправу
          </Button>
        )
      }
    />
  );
  const returnToWorkout = () => {
    setReviewOpen(false);
    const issues = getWorkoutReview(workoutExercises).invalidSets;
    if (issues.length > 0) {
      setCollapsedCards((current) => ({
        ...current,
        ...Object.fromEntries(
          issues.map((issue) => [workoutExercises[issue.exerciseIndex].instanceId, false])
        ),
      }));
      window.requestAnimationFrame(() => {
        const row = document.getElementById(`workout-set-${issues[0].setId}`);
        row?.scrollIntoView({ block: "center", behavior: "smooth" });
        row?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')?.focus();
      });
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-5 px-4 pb-[calc(11rem+env(safe-area-inset-bottom))] sm:px-5 md:px-8">
      <PageHeader className="-mx-4 justify-between gap-3 px-4 sm:-mx-5 sm:px-5 md:-mx-8 md:px-8">
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger
            render={
              <Button
                variant="secondary"
                size="icon-lg"
                className="rounded-full"
                aria-label="Меню тренування"
                disabled={saving}
              />
            }
          >
            <Ellipsis />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuGroup>
              {renderTemplatePicker && (
                <DropdownMenuItem onClick={() => setTemplatePickerOpen(true)}>
                  <Layers3 /> Обрати шаблон
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => dispatch({ type: "SET_TIMER_OPEN", open: true })}>
                <Timer /> Таймер відпочинку
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPlateCalculatorOpen(true)}>
                <Disc3 /> Калькулятор блінів
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSettingsOpen(true)}>
                <Settings2 /> Налаштування
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setCancelOpen(true)}>
                <X /> Скасувати тренування
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <h1 className="text-muted-foreground text-xs font-medium">Тренування</h1>
          <div className="h-8 overflow-hidden text-2xl leading-8 tracking-tight">
            <WorkoutDurationTimer startedAt={startedAt} />
          </div>
        </div>
        <Button
          variant="secondary"
          size="icon-lg"
          className="rounded-full"
          onClick={() => setReviewOpen(true)}
          disabled={saving || !hasExercises}
          aria-label="Перевірити й завершити тренування"
        >
          <Flag />
        </Button>
      </PageHeader>
      {historyUnavailable && (
        <p role="status" className="text-muted-foreground text-sm">
          Історію підходів не вдалося завантажити. Можна записати тренування вручну.
        </p>
      )}
      {!hasExercises ? (
        <Empty className="px-4 py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Dumbbell />
            </EmptyMedia>
            <EmptyTitle>Твоє наступне тренування</EmptyTitle>
            <EmptyDescription>Додай вправи або обери готовий шаблон.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            {exercisePicker}
            {renderTemplatePicker && (
              <Button variant="outline" onClick={() => setTemplatePickerOpen(true)}>
                <Layers3 data-icon="inline-start" /> Обрати шаблон
              </Button>
            )}
          </EmptyContent>
        </Empty>
      ) : (
        <>
          <div
            className="text-muted-foreground flex items-center justify-between gap-3 px-1 text-xs"
            aria-label="Підсумок сесії"
          >
            <span>
              Вправи: {workoutExercises.length} · Підходи: {totalSets}
            </span>
            <span className="tabular-nums">{volumeFormatter.format(totalVolume)} кг об’єму</span>
          </div>
          <WorkoutExerciseList
            exercises={workoutExercises}
            previousSets={previousSets}
            autoRestTimer={resolvedAutoRest}
            collapsedCards={collapsedCards}
            onToggleCollapse={toggleCollapse}
            onOpenExerciseDetails={onOpenExerciseDetails}
            onCollapseAll={collapseAll}
            dispatch={dispatch}
          />
          {exercisePicker}
          <p className="text-muted-foreground px-1 text-center text-xs leading-relaxed">
            Чернетка зберігається на цьому пристрої
          </p>
        </>
      )}
      <RestTimer open={timerOpen} clock={restClock} dispatch={dispatch} />
      <PlateCalculatorDialog open={plateCalculatorOpen} onOpenChange={setPlateCalculatorOpen} />
      {templatePickerOpen &&
        renderTemplatePicker?.({
          open: templatePickerOpen,
          onOpenChange: setTemplatePickerOpen,
          hasExercises,
          onSelect: (template) => {
            dispatch({ type: "APPLY_TEMPLATE", ...template });
            setCollapsedCards({});
            setTemplatePickerOpen(false);
          },
        })}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Налаштування тренувань</DialogTitle>
            <DialogDescription>
              Це налаштування зберігається у профілі для наступних тренувань.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="workout-auto-rest" className="text-sm font-medium">
              Автоматичний таймер відпочинку
            </label>
            <Switch
              id="workout-auto-rest"
              checked={resolvedAutoRest}
              disabled={!profileLoaded || autoRestUpdating || !onAutoRestTimerChange}
              onCheckedChange={(checked) => onAutoRestTimerChange?.(checked)}
            />
          </div>
          {!profileLoaded && (
            <div className="flex flex-col items-start gap-3">
              <p className="text-muted-foreground text-sm">
                {profileLoading && !profilePaused
                  ? "Завантажуємо налаштування..."
                  : "Не вдалося завантажити налаштування."}
              </p>
              {(!profileLoading || profilePaused) && onRetryProfile && (
                <Button variant="outline" size="sm" onClick={onRetryProfile}>
                  Спробувати ще
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Скасувати тренування?"
        description="Чернетку й записані підходи буде видалено без збереження."
        confirmText="Скасувати"
        cancelText="Продовжити"
        isDestructive
        onConfirm={cancelWorkout}
      />
      <WorkoutFinishDialog
        key={state.workoutId}
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        exercises={workoutExercises}
        saving={saving}
        onSave={(details) => void handleFinish(details)}
        onReturn={returnToWorkout}
        initialName={state.name}
        initialNotes={state.notes}
        onDetailsChange={(details) => dispatch({ type: "SET_WORKOUT_DETAILS", ...details })}
      />
    </div>
  );
}

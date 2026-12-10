import { Link, useNavigate } from "@tanstack/react-router";
import {
  Check,
  ChevronLeft,
  Ellipsis,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
} from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { toast } from "sonner";

import {
  buildWorkoutExercisesFromHistory,
  calc1RM,
  ExerciseCardActions,
  ExerciseCardHeading,
  type ExerciseData,
  formatNewRecordsSummary,
  formatPersonalRecordDelta,
  formatPersonalRecordValue,
  getExerciseLogPreferences,
  getExerciseTrackingType,
  getSetVolume,
  getWorkingSetNumber,
  groupWorkoutPersonalRecords,
  hasActiveWorkoutDraftContent,
  PERSONAL_RECORD_LABELS,
  restoreActiveWorkoutDraft,
  saveActiveWorkoutDraft,
  SET_ROW_GRID,
  type SetData,
  TIMED_SET_ROW_GRID,
  useDeleteWorkout,
  usesDoubleWeight,
  type WorkoutPersonalRecord,
  type WorkoutWithSets,
} from "@/entities/workout";
import { useAuth } from "@/shared/auth";
import { cn } from "@/shared/lib";
import {
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  PageHeader,
} from "@/shared/ui";

const numberFormatter = new Intl.NumberFormat("uk-UA");

interface WorkoutDetailProps {
  workout: WorkoutWithSets;
  exercises: ExerciseData[];
  personalRecords?: WorkoutPersonalRecord[];
  onOpenExerciseDetails: (exercise: ExerciseData) => void;
  onBack?: () => void;
  onCreateProgram: () => void;
  returnSearch?: { from?: string };
  children?: ReactNode;
}

export function WorkoutDetail({
  workout,
  exercises,
  personalRecords = [],
  onOpenExerciseDetails,
  onBack,
  onCreateProgram,
  returnSearch,
  children,
}: WorkoutDetailProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const deleteWorkoutMutation = useDeleteWorkout();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [repeatDialogOpen, setRepeatDialogOpen] = useState(false);
  const [expandedExercises, setExpandedExercises] = useState<Set<string>>(() => new Set());
  const panelIdPrefix = useId();

  // Групуємо сети по вправах
  const exerciseMap = new Map(exercises.map((e) => [e.id, e]));
  const grouped = new Map<string, SetData[]>();
  for (const set of workout.sets) {
    const existing = grouped.get(set.exercise_id) ?? [];
    existing.push(set);
    grouped.set(set.exercise_id, existing);
  }

  const { bySetId: recordsBySetId, byExerciseId: recordsByExerciseId } =
    groupWorkoutPersonalRecords(personalRecords);
  const orderedExerciseRecords = Array.from(grouped.keys()).flatMap((exerciseId) => {
    const records = recordsByExerciseId.get(exerciseId);
    if (!records?.length) return [];
    return [
      {
        exerciseId,
        exerciseName: exerciseMap.get(exerciseId)?.name ?? "Невідома вправа",
        records,
      },
    ];
  });
  const totalPersonalRecords = orderedExerciseRecords.reduce(
    (sum, entry) => sum + entry.records.length,
    0
  );

  // Статистика (робочі підходи)
  const hasAnySets = workout.sets.length > 0;
  const warmupSetsCount = workout.sets.filter((set) => set.is_warmup).length;
  const totalSets = workout.sets.length - warmupSetsCount;
  const totalVolume = workout.sets.reduce((acc, set) => {
    const exercise = exerciseMap.get(set.exercise_id);
    return acc + getSetVolume(set, exercise);
  }, 0);

  const duration =
    workout.started_at && workout.finished_at
      ? Math.round(
          (new Date(workout.finished_at).getTime() - new Date(workout.started_at).getTime()) / 60000
        )
      : null;

  const handleDelete = () => {
    deleteWorkoutMutation.mutate(workout.id, {
      onSuccess: () => (onBack ? onBack() : navigate({ to: "/dashboard" })),
    });
  };

  const startRepeatedWorkout = () => {
    const draftExercises = buildWorkoutExercisesFromHistory(
      workout,
      exercises,
      (exerciseId) => getExerciseLogPreferences(user?.id, exerciseId).restSeconds
    );
    if (!user?.id || draftExercises.length === 0) return;
    const workoutId = crypto.randomUUID();
    saveActiveWorkoutDraft({
      userId: user.id,
      workoutId,
      exercises: draftExercises,
      startedAt: new Date().toISOString(),
      restClock: null,
      name: workout.name ?? "",
      notes: "",
      programSource: null,
    });
    if (restoreActiveWorkoutDraft(user.id)?.workoutId !== workoutId) {
      toast.error("Не вдалося почати тренування", {
        description: "Перевір доступ до сховища на пристрої.",
      });
      return;
    }
    setRepeatDialogOpen(false);
    void navigate({ to: "/workout/new" });
  };

  const handleRepeatClick = () => {
    if (!user?.id || !hasAnySets) return;
    if (hasActiveWorkoutDraftContent(restoreActiveWorkoutDraft(user.id))) {
      setRepeatDialogOpen(true);
      return;
    }
    startRepeatedWorkout();
  };

  return (
    <div className="flex flex-1 flex-col gap-5 p-4">
      <PageHeader className="-mx-4 -mt-4 grid grid-cols-[5.5rem_minmax(0,1fr)_5.5rem] px-4 md:-mx-4 md:px-4">
        <Button
          variant="secondary"
          size="icon-lg"
          className="rounded-full"
          aria-label={onBack ? "Повернутися до календаря" : "На головну"}
          onClick={() => (onBack ? onBack() : navigate({ to: "/dashboard" }))}
        >
          <ChevronLeft />
        </Button>
        <span className="text-center text-lg font-medium">Тренування</span>
        <div className="flex justify-end">
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon" aria-label="Дії з тренуванням" />}
            >
              <Ellipsis />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                <DropdownMenuItem disabled={!hasAnySets} onClick={handleRepeatClick}>
                  <RotateCcw /> Повторити тренування
                </DropdownMenuItem>
                <DropdownMenuItem
                  render={
                    <Link
                      to="/workout/$id/edit"
                      params={{ id: workout.id }}
                      search={returnSearch}
                    />
                  }
                >
                  <Pencil /> Редагувати
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onCreateProgram}>
                  <Plus /> Створити шаблон
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => setDeleteDialogOpen(true)}>
                  <Trash2 /> Видалити
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </PageHeader>

      {/* Назва та дата */}
      <div className="space-y-1">
        <p className="text-muted-foreground text-sm">
          {workout.started_at &&
            new Date(workout.started_at).toLocaleDateString("uk-UA", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
        </p>
        <h1 className="text-lg leading-tight font-bold tracking-tight">
          {workout.name ?? "Тренування"}
        </h1>
      </div>

      {/* Статистика */}
      <div className="grid grid-cols-3 gap-3">
        {duration !== null && (
          <Card className="p-0">
            <CardContent className="flex flex-col items-center px-3 py-4">
              <span className="text-xl font-bold tabular-nums">{duration}</span>
              <span className="text-muted-foreground text-xs">хв</span>
            </CardContent>
          </Card>
        )}
        <Card className="p-0">
          <CardContent className="flex flex-col items-center px-3 py-4">
            <span className="text-xl font-bold tabular-nums">{totalSets}</span>
            <span className="text-muted-foreground text-xs">
              {warmupSetsCount > 0 ? `підх. (+${warmupSetsCount} р.)` : "підходів"}
            </span>
          </CardContent>
        </Card>
        <Card className="p-0">
          <CardContent className="flex flex-col items-center px-3 py-4">
            <span className="text-xl font-bold tabular-nums">
              {totalVolume > 1000 ? `${(totalVolume / 1000).toFixed(1)}` : Math.round(totalVolume)}
            </span>
            <span className="text-muted-foreground text-xs">{totalVolume > 1000 ? "т" : "кг"}</span>
          </CardContent>
        </Card>
      </div>

      {/* Нові рекорди сесії */}
      {orderedExerciseRecords.length > 0 && (
        <Card size="sm" className="gap-0 rounded-2xl py-4">
          <CardContent className="flex flex-col gap-2.5 px-4">
            <div className="flex items-center gap-2">
              <Trophy className="text-primary size-4 shrink-0" aria-hidden="true" />
              <h2 className="text-sm font-semibold">
                {formatNewRecordsSummary(totalPersonalRecords)}
              </h2>
            </div>
            <ul className="divide-border divide-y">
              {orderedExerciseRecords.map(({ exerciseId, exerciseName, records }) => (
                <li key={exerciseId} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0">
                  <p className="truncate text-sm font-medium">{exerciseName}</p>
                  <div className="flex flex-col gap-0.5">
                    {records.map((record) => (
                      <div
                        key={record.recordType}
                        className="flex items-baseline justify-between gap-3 text-xs"
                      >
                        <span className="text-muted-foreground">
                          {PERSONAL_RECORD_LABELS[record.recordType].label}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          <span className="text-foreground font-semibold">
                            {formatPersonalRecordValue(record.recordType, record.value)}
                          </span>{" "}
                          <span className="text-primary font-medium">
                            (
                            {formatPersonalRecordDelta(
                              record.recordType,
                              record.value,
                              record.previousValue
                            )}
                            )
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {hasAnySets && (
        <Button variant="outline" className="w-full" onClick={handleRepeatClick}>
          <RotateCcw data-icon="inline-start" /> Повторити тренування
        </Button>
      )}

      {/* Вправи з підходами */}
      <div className="flex flex-col gap-3">
        {Array.from(grouped.entries()).map(([exerciseId, sets]) => {
          const exercise = exerciseMap.get(exerciseId);
          const exerciseName = exercise?.name ?? "Невідома вправа";
          const isExpanded = expandedExercises.has(exerciseId);
          const panelId = `${panelIdPrefix}-${exerciseId}`;
          const sortedSets = [...sets].sort((a, b) => a.set_number - b.set_number);
          const trackingType = getExerciseTrackingType(
            { equipment: exercise?.equipment ?? null, catalog_key: null },
            sortedSets.map((set) => ({ durationS: set.duration_s }))
          );
          const workingSetsCount = sortedSets.filter((set) => !set.is_warmup).length;
          const bestSet = sortedSets.reduce(
            (best, s) => {
              if (s.is_warmup) return best;
              const rm = s.weight && s.reps ? calc1RM(s.weight, s.reps) : 0;
              return rm > (best.rm ?? 0) ? { set: s, rm } : best;
            },
            { set: null as SetData | null, rm: 0 }
          );

          return (
            <Card
              key={exerciseId}
              size="sm"
              className="gap-0 rounded-2xl data-[size=sm]:gap-0 data-[size=sm]:py-2"
            >
              <ExerciseCardHeading
                name={exerciseName}
                timed={trackingType === "duration"}
                expanded={isExpanded}
                panelId={panelId}
                sets={sets.map(() => true)}
                prCount={recordsByExerciseId.get(exerciseId)?.length ?? 0}
                onOpenDetails={() =>
                  onOpenExerciseDetails(
                    exercise ?? {
                      id: exerciseId,
                      name: exerciseName,
                      equipment: null,
                      muscle_group: null,
                    }
                  )
                }
                onToggle={() =>
                  setExpandedExercises((previous) => {
                    const next = new Set(previous);
                    if (next.has(exerciseId)) next.delete(exerciseId);
                    else next.add(exerciseId);
                    return next;
                  })
                }
                actions={
                  <ExerciseCardActions exerciseId={exerciseId} exerciseName={exerciseName} />
                }
              />
              <div
                id={panelId}
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-250 ease-out motion-reduce:transition-none",
                  isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                )}
                aria-hidden={!isExpanded}
                inert={!isExpanded}
              >
                <div className="min-h-0 overflow-hidden">
                  <CardContent className="flex flex-col gap-1 pt-3 group-data-[size=sm]/card:px-3">
                    <div
                      className={cn(
                        trackingType === "duration" ? TIMED_SET_ROW_GRID : SET_ROW_GRID,
                        "text-muted-foreground px-1 text-center text-xs font-medium"
                      )}
                      aria-hidden="true"
                    >
                      <span>Сет</span>
                      <span>
                        {trackingType === "duration"
                          ? "Час, с"
                          : trackingType === "bodyweight"
                            ? "Дод. кг"
                            : usesDoubleWeight(exercise)
                              ? "кг / гантель"
                              : "кг"}
                      </span>
                      {trackingType !== "duration" && <span>Повт.</span>}
                      <span className="sr-only">Виконано</span>
                    </div>

                    {sortedSets.map((set, index) => {
                      const workingNumber = getWorkingSetNumber(sortedSets, index);
                      const setRecords = recordsBySetId.get(set.id) ?? [];
                      const estimated1RM =
                        !set.is_warmup && trackingType === "weight-reps" && set.weight && set.reps
                          ? Math.round(calc1RM(set.weight, set.reps))
                          : null;
                      const isBest =
                        !set.is_warmup && bestSet.set?.id === set.id && workingSetsCount > 1;
                      const weight = set.weight == null ? "—" : numberFormatter.format(set.weight);
                      const cell =
                        "bg-background/60 border-border flex h-11 min-w-0 items-center justify-center rounded-lg border px-2 text-center text-sm font-medium tabular-nums";

                      return (
                        <div key={set.id} className="bg-accent/50 rounded-xl px-1 py-2">
                          <div
                            className={
                              trackingType === "duration" ? TIMED_SET_ROW_GRID : SET_ROW_GRID
                            }
                          >
                            <span
                              className={cn(
                                cell,
                                set.is_warmup && "bg-muted/60 text-muted-foreground border-dashed"
                              )}
                              aria-label={
                                set.is_warmup
                                  ? "Розминковий підхід"
                                  : `Підхід ${workingNumber ?? set.set_number}`
                              }
                            >
                              {set.is_warmup ? "Р" : (workingNumber ?? set.set_number)}
                            </span>
                            {trackingType === "duration" ? (
                              <span
                                className={cell}
                                aria-label={`Тривалість: ${set.duration_s ?? "немає даних"} секунд`}
                              >
                                {set.duration_s ?? "—"}
                              </span>
                            ) : (
                              <>
                                <span className={cell} aria-label={`Вага: ${weight} кг`}>
                                  {weight}
                                </span>
                                <span
                                  className={cell}
                                  aria-label={`Повторення: ${set.reps ?? "немає даних"}`}
                                >
                                  {set.reps ?? "—"}
                                </span>
                              </>
                            )}
                            <span
                              className="bg-foreground text-background flex size-11 items-center justify-center rounded-lg"
                              role="img"
                              aria-label="Виконано"
                            >
                              <Check className="size-4" aria-hidden="true" />
                            </span>
                          </div>
                          {setRecords.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 px-1 pt-2">
                              {setRecords.map((record) => (
                                <span
                                  key={record.recordType}
                                  className="bg-primary/12 text-primary inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums"
                                >
                                  <Trophy className="size-3 shrink-0" aria-hidden="true" />
                                  <span>
                                    PR · {PERSONAL_RECORD_LABELS[record.recordType].shortLabel} (
                                    {formatPersonalRecordDelta(
                                      record.recordType,
                                      record.value,
                                      record.previousValue
                                    )}
                                    )
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}
                          {(set.is_warmup || isBest || set.rpe != null || estimated1RM != null) && (
                            <p className="text-muted-foreground px-1 pt-1.5 text-xs leading-relaxed">
                              {[
                                set.is_warmup ? "Розминка" : null,
                                isBest ? "Найкращий підхід" : null,
                                set.rpe != null ? `RPE ${numberFormatter.format(set.rpe)}` : null,
                                estimated1RM != null ? `Оц. 1ПМ: ${estimated1RM} кг` : null,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}
                          {set.notes && (
                            <p className="text-muted-foreground px-1 pt-1 text-xs leading-relaxed whitespace-pre-wrap">
                              {set.notes}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </CardContent>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Нотатки */}
      {workout.notes && (
        <Card size="sm" className="py-4">
          <CardContent className="px-4">
            <p className="text-muted-foreground text-sm">{workout.notes}</p>
          </CardContent>
        </Card>
      )}

      {children}

      {/* Діалог заміни чернетки при повторі */}
      <ConfirmDialog
        open={repeatDialogOpen}
        onOpenChange={setRepeatDialogOpen}
        title="Почати нове тренування?"
        description="Поточну незавершену чернетку буде замінено вправами з цього тренування."
        confirmText="Почати"
        isDestructive
        onConfirm={startRepeatedWorkout}
      />

      {/* Діалог видалення */}
      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Видалити тренування?"
        description="Це видалить тренування та всі підходи. Цю дію неможливо скасувати."
        confirmText="Видалити"
        isDestructive
        isLoading={deleteWorkoutMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}

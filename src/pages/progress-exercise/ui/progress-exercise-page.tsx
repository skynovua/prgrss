import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Loader2,
  Minus,
  Scale,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { useState } from "react";

import { useExercises } from "@/entities/exercise";
import {
  ExerciseProgressChart,
  formatProgressNumber as number,
  formatProgressVolume as volume,
  type Period,
  PROGRESS_PERIODS as PERIODS,
  useExerciseProgress,
} from "@/entities/progress";
import {
  type ExercisePersonalRecord,
  formatExerciseRecordContext,
  formatPersonalRecordValue,
  PERSONAL_RECORD_LABELS,
  useExercisePersonalRecords,
} from "@/entities/workout";
import { cn } from "@/shared/lib";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  LoadingBlocks,
  LoadingNotice,
  PageError,
  PageHeader,
  RefreshNotice,
  Skeleton,
  ToggleGroup,
  ToggleGroupItem,
} from "@/shared/ui";

export default function ExerciseProgressPage() {
  const navigate = useNavigate();
  const { exerciseId } = useParams({ strict: false });
  const search = useSearch({ strict: false });
  const [period, setPeriod] = useState<Period>("30d");
  const {
    data: exerciseProgress,
    isPending,
    isFetching,
    isError,
    isPlaceholderData,
    refetch,
  } = useExerciseProgress(exerciseId ?? "", period);
  const { data: exercises } = useExercises({ enabled: Boolean(exerciseId) });
  const { data: personalRecords = [] } = useExercisePersonalRecords(exerciseId);

  if (!exerciseId)
    return <PageError title="Вправу не знайдено" description="Перевір посилання на вправу." />;

  const exerciseName =
    exerciseProgress?.exerciseName ??
    exercises?.find((exercise) => exercise.id === exerciseId)?.name;
  const points = [...(exerciseProgress?.data ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const bestWeight = points.reduce((max, point) => Math.max(max, point.bestWeight), 0);
  const bestEstimated1RM = points.reduce((max, point) => Math.max(max, point.estimated1RM), 0);
  const totalVolume = points.reduce((sum, point) => sum + point.totalVolume, 0);
  const latestPoint = points.at(-1);
  const previousPoint = points.at(-2);

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6 px-5 pb-6 md:px-8">
      <PageHeader className="gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="-ml-2 shrink-0"
          aria-label="Повернутися назад"
          onClick={() => void navigate({ to: search.from || "/progress" })}
        >
          <ChevronLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <h1
            className="text-xl leading-tight font-medium tracking-tight wrap-break-word"
            aria-label={!exerciseName && isPending ? "Статистика вправи" : undefined}
          >
            {exerciseName ?? (isPending ? <Skeleton className="h-6 w-full max-w-80" /> : "Вправа")}
          </h1>
        </div>
      </PageHeader>

      <div className="flex flex-col gap-2">
        <div className="scrollbar-none overflow-x-auto">
          <ToggleGroup
            value={[period]}
            spacing={1}
            aria-label="Період статистики вправи"
            onValueChange={(values) => {
              const next = PERIODS.find((entry) => entry.value === values[0]);
              if (next) setPeriod(next.value);
            }}
          >
            {PERIODS.map((entry) => (
              <ToggleGroupItem key={entry.value} value={entry.value}>
                {entry.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <p role="status" className="text-muted-foreground flex min-h-5 items-center gap-2 text-xs">
          {isFetching && (
            <Loader2
              className="size-3 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          )}
          {isPlaceholderData
            ? "Оновлюємо період. Нижче — попередні дані."
            : exerciseProgress
              ? "Показники за обраний період"
              : null}
        </p>
      </div>

      {isPending ? (
        <>
          <LoadingNotice onRetry={() => void refetch()} />
          <LoadingBlocks layout="exercise-stats" />
        </>
      ) : isError && !exerciseProgress ? (
        <PageError title="Статистика не завантажилася" onRetry={() => void refetch()} />
      ) : !exerciseProgress || points.length === 0 ? (
        <div className="flex min-w-0 flex-col gap-6">
          {personalRecords.length > 0 && <PersonalRecordsCard records={personalRecords} />}
          <Empty className={cn("px-0", personalRecords.length > 0 ? "py-6" : "py-10")}>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Dumbbell />
              </EmptyMedia>
              <EmptyTitle>Немає записів за цей період</EmptyTitle>
              <EmptyDescription>
                Статистика з’явиться, коли запишеш вагу та повторення цієї вправи.
              </EmptyDescription>
            </EmptyHeader>
            {period !== "all" && (
              <EmptyContent>
                <Button variant="outline" onClick={() => setPeriod("all")}>
                  Подивитися за весь час
                </Button>
              </EmptyContent>
            )}
          </Empty>
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-6" aria-busy={isFetching}>
          {isError && <RefreshNotice onRetry={() => void refetch()} />}
          <section aria-label="Підсумок періоду">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
              <SummaryMetric
                icon={TrendingUp}
                label="Розрахунковий 1ПМ"
                value={`${number(bestEstimated1RM)} кг`}
              />
              <SummaryMetric
                icon={Dumbbell}
                label="Максимальна вага"
                value={`${number(bestWeight)} кг`}
              />
              <SummaryMetric icon={Scale} label="Загальний об’єм" value={volume(totalVolume)} />
              <SummaryMetric
                icon={CalendarDays}
                label="Днів із записами"
                value={number(points.length)}
              />
            </dl>
          </section>

          {points.length >= 2 ? (
            <ExerciseProgressChart data={[exerciseProgress]} showExercisePicker={false} />
          ) : (
            <p className="text-muted-foreground text-sm">
              Динаміка з’явиться після записів ще одного тренувального дня.
            </p>
          )}

          {personalRecords.length > 0 && <PersonalRecordsCard records={personalRecords} />}

          {latestPoint && (
            <Card className="gap-4 py-5">
              <CardHeader className="gap-1 px-5">
                <CardTitle>Останній запис</CardTitle>
                <CardDescription>{formatFullDate(latestPoint.date)}</CardDescription>
                {previousPoint && (
                  <p className="text-muted-foreground pt-1 text-xs">
                    Порівняно з {formatFullDate(previousPoint.date)}
                  </p>
                )}
              </CardHeader>
              <CardContent className="px-5">
                <dl className="divide-border divide-y">
                  <LatestStat
                    label="Розрахунковий 1ПМ"
                    value={`${number(latestPoint.estimated1RM)} кг`}
                    diff={
                      previousPoint ? latestPoint.estimated1RM - previousPoint.estimated1RM : null
                    }
                  />
                  <LatestStat
                    label="Максимальна вага"
                    value={`${number(latestPoint.bestWeight)} кг`}
                    diff={previousPoint ? latestPoint.bestWeight - previousPoint.bestWeight : null}
                  />
                  <LatestStat
                    label="Об’єм за день"
                    value={volume(latestPoint.totalVolume)}
                    diff={
                      previousPoint ? latestPoint.totalVolume - previousPoint.totalVolume : null
                    }
                  />
                </dl>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function SummaryMetric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Dumbbell;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <dt className="text-muted-foreground flex min-h-10 items-start gap-1.5 text-xs leading-5 sm:min-h-5">
        <Icon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {label}
      </dt>
      <dd className="text-2xl font-medium tracking-tight tabular-nums">{value}</dd>
    </div>
  );
}

function LatestStat({ label, value, diff }: { label: string; value: string; diff: number | null }) {
  const Icon = diff === null || diff === 0 ? Minus : diff > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0">
      <dt className="text-muted-foreground pt-1 text-sm">{label}</dt>
      <dd className="text-right text-xl font-medium tabular-nums">{value}</dd>
      <dd
        className={cn(
          "col-start-2 flex items-center justify-end gap-1 text-xs tabular-nums",
          diff !== null && diff > 0 ? "text-primary" : "text-muted-foreground"
        )}
      >
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        <span>
          {diff === null
            ? "Без попереднього запису"
            : diff === 0
              ? "Без змін"
              : `${diff > 0 ? "+" : ""}${number(diff)} кг`}
        </span>
      </dd>
    </div>
  );
}

function PersonalRecordsCard({ records }: { records: readonly ExercisePersonalRecord[] }) {
  return (
    <Card className="gap-4 py-5">
      <CardHeader className="gap-1 px-5">
        <CardTitle className="flex items-center gap-2">
          <Trophy className="text-primary size-4 shrink-0" aria-hidden="true" />
          Особисті рекорди
        </CardTitle>
        <CardDescription>За весь час</CardDescription>
      </CardHeader>
      <CardContent className="px-5">
        <ul className="divide-border divide-y">
          {records.map((record) => {
            const context = formatExerciseRecordContext(record);
            return (
              <li key={record.recordType}>
                <Link
                  to="/workout/$id"
                  params={{ id: record.workoutId }}
                  className="hover:bg-accent/50 focus-visible:ring-ring -mx-2 flex min-h-11 items-center justify-between gap-3 rounded-xl px-2 py-2.5 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      {PERSONAL_RECORD_LABELS[record.recordType].label}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {formatFullDate(record.achievedDate)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="text-right tabular-nums">
                      <p className="text-base font-semibold">
                        {formatPersonalRecordValue(record.recordType, record.value)}
                      </p>
                      {context && <p className="text-muted-foreground text-xs">{context}</p>}
                    </div>
                    <ChevronRight
                      className="text-muted-foreground size-4 shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

function formatFullDate(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("uk-UA", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

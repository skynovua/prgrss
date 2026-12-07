import { ArrowRight } from "lucide-react";

import type { ExerciseCatalogItem } from "@/entities/exercise";
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS, type MuscleGroup } from "@/shared/config";
import { Button, MuscleGroupIcon } from "@/shared/ui";

import { ExerciseListItem } from "./exercise-list-item";

const exercisePluralRules = new Intl.PluralRules("uk-UA");
const exerciseCountLabels = { one: "вправа", few: "вправи", many: "вправ", other: "вправ" };
const MUSCLE_GROUPS = Object.keys(MUSCLE_GROUP_LABELS) as MuscleGroup[];
const EQUIPMENT_KEYS = Object.keys(EQUIPMENT_LABELS);

interface ExerciseOverviewProps {
  popularExercises: ExerciseCatalogItem[];
  groupCounts: Map<string, number>;
  currentUserId?: string;
  onShowAll: () => void;
  onSelectGroup: (group: MuscleGroup) => void;
  onSelectEquipment: (equipment: string) => void;
  onSelectExercise: (exercise: ExerciseCatalogItem) => void;
  onArchiveExercise: (exercise: ExerciseCatalogItem) => void;
}

export function ExerciseOverview({
  popularExercises,
  groupCounts,
  currentUserId,
  onShowAll,
  onSelectGroup,
  onSelectEquipment,
  onSelectExercise,
  onArchiveExercise,
}: ExerciseOverviewProps) {
  return (
    <div className="flex flex-col gap-8">
      {popularExercises.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="popular-exercises-title">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="popular-exercises-title" className="text-lg font-semibold">
                Твої вправи
              </h2>
              <p className="text-muted-foreground text-xs">Ті, які ти виконуєш найчастіше</p>
            </div>
            <Button variant="ghost" size="sm" onClick={onShowAll}>
              Усі <ArrowRight data-icon="inline-end" />
            </Button>
          </div>
          <div className="divide-border divide-y">
            {popularExercises.map((exercise) => (
              <ExerciseListItem
                key={exercise.id}
                exercise={exercise}
                canArchive={Boolean(exercise.is_custom && exercise.user_id === currentUserId)}
                onSelect={onSelectExercise}
                onArchive={onArchiveExercise}
              />
            ))}
          </div>
        </section>
      )}
      <section className="flex flex-col gap-3" aria-labelledby="muscle-groups-title">
        <div>
          <h2 id="muscle-groups-title" className="text-lg font-semibold">
            За групою м’язів
          </h2>
          <p className="text-muted-foreground text-sm">Обери, що хочеш тренувати</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {MUSCLE_GROUPS.map((group) => {
            const count = groupCounts.get(group) ?? 0;
            return (
              <button
                key={group}
                type="button"
                onClick={() => onSelectGroup(group)}
                className="bg-secondary hover:bg-accent focus-visible:ring-ring relative flex min-h-28 min-w-0 flex-col items-start justify-end overflow-hidden rounded-2xl p-4 text-left outline-none focus-visible:ring-2"
              >
                <div
                  className="text-muted-foreground pointer-events-none absolute top-1 right-1 opacity-50 [&_svg]:size-14 [&_svg]:stroke-[18] [&>div]:size-20 [&>div]:bg-transparent"
                  aria-hidden="true"
                >
                  <MuscleGroupIcon group={group} />
                </div>
                <span className="relative text-base font-semibold">
                  {MUSCLE_GROUP_LABELS[group]}
                </span>
                <span className="text-muted-foreground relative text-xs">
                  {count}{" "}
                  {exerciseCountLabels[
                    exercisePluralRules.select(count) as keyof typeof exerciseCountLabels
                  ] ?? "вправ"}
                </span>
              </button>
            );
          })}
        </div>
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="equipment-title">
        <div>
          <h2 id="equipment-title" className="text-lg font-semibold">
            За обладнанням
          </h2>
          <p className="text-muted-foreground text-sm">Знайди вправи під свій простір</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {EQUIPMENT_KEYS.map((equipment) => (
            <Button
              key={equipment}
              variant="secondary"
              onClick={() => onSelectEquipment(equipment)}
            >
              {EQUIPMENT_LABELS[equipment]}
            </Button>
          ))}
        </div>
      </section>
      <Button variant="outline" className="w-full" onClick={onShowAll}>
        Переглянути всі вправи <ArrowRight data-icon="inline-end" />
      </Button>
    </div>
  );
}

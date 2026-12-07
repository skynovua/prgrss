import { Plus, Trash2 } from "lucide-react";

import { AnatomyPreview, type ExerciseMuscleTarget } from "@/entities/exercise";
import {
  Button,
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";

export interface AdditionalMuscle {
  id: string;
  muscleKey: string;
  activationScore: number;
}

interface MuscleOption {
  value: string;
  label: string;
}

const SCORE_ITEMS = Array.from({ length: 10 }, (_, index) => {
  const value = String(index + 1);
  return { value, label: `${value}/10` };
});
const PRIMARY_SCORE_ITEMS = SCORE_ITEMS.slice(7);

interface ExerciseMusclesSectionProps {
  muscleItems: MuscleOption[];
  hasMuscles: boolean;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  primaryMuscleKey: string;
  primaryScore: number;
  additionalMuscles: AdditionalMuscle[];
  highlights: ExerciseMuscleTarget[];
  usedMuscleKeys: Set<string>;
  canAddMuscle: boolean;
  hasIncompleteMuscle: boolean;
  onPrimaryMuscleChange: (muscleKey: string) => void;
  onPrimaryScoreChange: (score: number) => void;
  onAddMuscle: () => void;
  onRemoveMuscle: (id: string) => void;
  onAdditionalMuscleChange: (id: string, muscleKey: string) => void;
  onAdditionalScoreChange: (id: string, score: number) => void;
}

export function ExerciseMusclesSection({
  muscleItems,
  hasMuscles,
  isPending,
  isError,
  onRetry,
  primaryMuscleKey,
  primaryScore,
  additionalMuscles,
  highlights,
  usedMuscleKeys,
  canAddMuscle,
  hasIncompleteMuscle,
  onPrimaryMuscleChange,
  onPrimaryScoreChange,
  onAddMuscle,
  onRemoveMuscle,
  onAdditionalMuscleChange,
  onAdditionalScoreChange,
}: ExerciseMusclesSectionProps) {
  return (
    <section
      className="flex flex-col gap-4"
      aria-labelledby="exercise-muscles-title"
      aria-busy={isPending}
    >
      <div className="flex flex-col gap-1">
        <h2 id="exercise-muscles-title" className="text-lg font-semibold">
          Залучені м’язи
        </h2>
        <p className="text-muted-foreground text-sm">
          Обери м’язи та вкажи, наскільки активно вони працюють.
        </p>
      </div>

      {isError && !hasMuscles && (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p className="text-muted-foreground text-sm">Не вдалося завантажити список м’язів.</p>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            Спробувати ще
          </Button>
        </div>
      )}
      {isPending && (
        <p role="status" className="sr-only">
          Завантажуємо м’язи…
        </p>
      )}

      <FieldGroup className="gap-3">
        <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
          <Field>
            <FieldLabel htmlFor="custom-exercise-primary-muscle">Основний м’яз</FieldLabel>
            <Select
              items={muscleItems}
              value={primaryMuscleKey || null}
              onValueChange={(value) => {
                if (value) onPrimaryMuscleChange(value);
              }}
            >
              <SelectTrigger id="custom-exercise-primary-muscle" disabled={!hasMuscles}>
                <SelectValue placeholder="Обери м’яз" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {muscleItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="primary-muscle-score">Оцінка</FieldLabel>
            <Select
              items={PRIMARY_SCORE_ITEMS}
              value={String(primaryScore)}
              onValueChange={(value) => value && onPrimaryScoreChange(Number(value))}
            >
              <SelectTrigger id="primary-muscle-score" aria-label="Навантаження основного м’яза">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {PRIMARY_SCORE_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        </div>
        <FieldDescription>Основний м’яз має оцінку від 8 до 10.</FieldDescription>
      </FieldGroup>

      <div className="bg-muted flex flex-col gap-3 rounded-3xl p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold">Карта навантаження</h3>
            <p className="text-muted-foreground text-xs">Темніший відтінок — вища оцінка.</p>
          </div>
          <span className="text-muted-foreground shrink-0 text-xs tabular-nums">1–10</span>
        </div>
        <div className="mx-auto w-full max-w-56">
          <AnatomyPreview highlights={highlights} />
          <div
            className="text-muted-foreground mt-2 grid grid-cols-2 gap-3 text-center text-xs"
            aria-hidden="true"
          >
            <span>Спереду</span>
            <span>Ззаду</span>
          </div>
        </div>
        {highlights.length === 0 && (
          <p className="text-muted-foreground text-center text-xs">
            Обери м’яз, щоб побачити його на схемі
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold">Додаткові м’язи</h3>
          <p className="text-muted-foreground text-xs">
            Необов’язково. Оцінки 8–10 позначають основні м’язи в деталях вправи.
          </p>
        </div>
        {additionalMuscles.map((target, index) => {
          const availableItems = muscleItems.filter(
            (item) => item.value === target.muscleKey || !usedMuscleKeys.has(item.value)
          );
          return (
            <div
              key={target.id}
              className="bg-card border-border flex flex-col gap-2 rounded-2xl border p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">М’яз {index + 1}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => onRemoveMuscle(target.id)}
                  aria-label={`Прибрати додатковий м’яз ${index + 1}`}
                >
                  <Trash2 />
                </Button>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
                <Select
                  items={availableItems}
                  value={target.muscleKey || null}
                  onValueChange={(value) => {
                    if (value) onAdditionalMuscleChange(target.id, value);
                  }}
                >
                  <SelectTrigger aria-label={`Додатковий м’яз ${index + 1}`}>
                    <SelectValue placeholder="Обери м’яз" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {availableItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <Select
                  items={SCORE_ITEMS}
                  value={String(target.activationScore)}
                  onValueChange={(value) => {
                    if (value) onAdditionalScoreChange(target.id, Number(value));
                  }}
                >
                  <SelectTrigger aria-label={`Навантаження додаткового м’яза ${index + 1}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {SCORE_ITEMS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>
          );
        })}
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={onAddMuscle}
          disabled={!primaryMuscleKey || !canAddMuscle || hasIncompleteMuscle}
        >
          <Plus data-icon="inline-start" /> Додати м’яз
        </Button>
      </div>
      <p className="text-muted-foreground text-xs">
        Оцінки орієнтовні: навантаження залежить від техніки та індивідуальних особливостей.
      </p>
    </section>
  );
}

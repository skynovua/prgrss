import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";

import { useAnatomicalMuscles, useCreateExercise } from "@/entities/exercise";
import { EQUIPMENT_LABELS } from "@/shared/config";
import {
  Button,
  Field,
  FieldGroup,
  FieldLabel,
  Input,
  PageHeader,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";

import { type AdditionalMuscle, ExerciseMusclesSection } from "./exercise-muscles-section";

const equipmentItems = Object.entries(EQUIPMENT_LABELS).map(([value, label]) => ({ value, label }));

export default function ExerciseNewPage() {
  const navigate = useNavigate();
  const createMutation = useCreateExercise();
  const { data: muscles, isPending, isError, refetch } = useAnatomicalMuscles();
  const [name, setName] = useState("");
  const [equipment, setEquipment] = useState("barbell");
  const [primaryMuscleKey, setPrimaryMuscleKey] = useState("");
  const [primaryScore, setPrimaryScore] = useState(10);
  const [additionalMuscles, setAdditionalMuscles] = useState<AdditionalMuscle[]>([]);
  const anatomicalMuscles = muscles ?? [];
  const muscleItems = anatomicalMuscles.map((muscle) => ({
    value: muscle.key,
    label: muscle.name,
  }));
  const selectedTargets = [
    ...(primaryMuscleKey ? [{ muscleKey: primaryMuscleKey, activationScore: primaryScore }] : []),
    ...additionalMuscles.filter((muscle) => muscle.muscleKey),
  ];
  const highlights = selectedTargets.flatMap((target) => {
    const muscle = anatomicalMuscles.find((item) => item.key === target.muscleKey);
    return muscle
      ? [
          {
            ...target,
            name: muscle.name,
            muscleGroup: muscle.muscle_group,
            sortOrder: muscle.sort_order,
          },
        ]
      : [];
  });
  const usedMuscleKeys = new Set(selectedTargets.map((target) => target.muscleKey));
  const canAddMuscle = anatomicalMuscles.some((muscle) => !usedMuscleKeys.has(muscle.key));
  const hasIncompleteMuscle = additionalMuscles.some((muscle) => !muscle.muscleKey);
  const canSave = Boolean(
    name.trim() && primaryMuscleKey && !hasIncompleteMuscle && muscles?.length
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave || createMutation.isPending) return;
    createMutation.mutate(
      { name: name.trim(), equipment, muscles: selectedTargets },
      { onSuccess: () => void navigate({ to: "/exercises" }) }
    );
  };

  return (
    <div className="flex flex-1 flex-col gap-6 px-5 pb-8 md:px-8">
      <PageHeader className="flex items-center gap-3">
        <Button
          variant="secondary"
          size="icon"
          className="rounded-full"
          render={<Link to="/exercises" />}
          nativeButton={false}
          aria-label="Повернутися до вправ"
        >
          <ArrowLeft />
        </Button>
        <div className="min-w-0">
          <h1 className="text-xl font-medium tracking-tight">Нова вправа</h1>
        </div>
      </PageHeader>

      <form onSubmit={handleSubmit} className="flex flex-col gap-7">
        <FieldGroup className="gap-4">
          <Field>
            <FieldLabel htmlFor="custom-exercise-name">Назва вправи</FieldLabel>
            <Input
              id="custom-exercise-name"
              placeholder="Наприклад, жим гантелей"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="custom-exercise-equipment">Обладнання</FieldLabel>
            <Select
              items={equipmentItems}
              value={equipment}
              onValueChange={(value) => value && setEquipment(value)}
            >
              <SelectTrigger id="custom-exercise-equipment">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {equipmentItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        </FieldGroup>

        <ExerciseMusclesSection
          muscleItems={muscleItems}
          hasMuscles={Boolean(muscles?.length)}
          isPending={isPending}
          isError={isError}
          onRetry={() => void refetch()}
          primaryMuscleKey={primaryMuscleKey}
          primaryScore={primaryScore}
          additionalMuscles={additionalMuscles}
          highlights={highlights}
          usedMuscleKeys={usedMuscleKeys}
          canAddMuscle={canAddMuscle}
          hasIncompleteMuscle={hasIncompleteMuscle}
          onPrimaryMuscleChange={(value) => {
            setPrimaryMuscleKey(value);
            setAdditionalMuscles((current) =>
              current.filter((muscle) => muscle.muscleKey !== value)
            );
          }}
          onPrimaryScoreChange={setPrimaryScore}
          onAddMuscle={() =>
            setAdditionalMuscles((current) => [
              ...current,
              { id: crypto.randomUUID(), muscleKey: "", activationScore: 5 },
            ])
          }
          onRemoveMuscle={(id) =>
            setAdditionalMuscles((current) => current.filter((muscle) => muscle.id !== id))
          }
          onAdditionalMuscleChange={(id, value) =>
            setAdditionalMuscles((current) =>
              current.map((muscle) => (muscle.id === id ? { ...muscle, muscleKey: value } : muscle))
            )
          }
          onAdditionalScoreChange={(id, score) =>
            setAdditionalMuscles((current) =>
              current.map((muscle) =>
                muscle.id === id ? { ...muscle, activationScore: score } : muscle
              )
            )
          }
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          disabled={!canSave || createMutation.isPending}
        >
          {createMutation.isPending ? "Зберігаємо…" : "Зберегти вправу"}
        </Button>
      </form>
    </div>
  );
}

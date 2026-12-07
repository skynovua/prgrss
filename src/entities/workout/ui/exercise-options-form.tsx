import { useId, useMemo, useState } from "react";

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

import { formatRestTime } from "../model/rest-clock";
import type { ExerciseTrackingType, WorkoutExercise } from "../model/types";
import { TRACKING_TYPES } from "../model/workout-logging";

const BASE_REST_SECONDS = [0, 60, 90, 120, 180, 300, 600];

interface ExerciseOptionsFormProps {
  exercise: WorkoutExercise;
  lockTrackingType?: boolean;
  submitLabel?: string;
  onDirtyChange?: (dirty: boolean) => void;
  onSave: (trackingType: ExerciseTrackingType, restSeconds: number) => void;
}

export function ExerciseOptionsForm({
  exercise,
  lockTrackingType = false,
  submitLabel = "Застосувати",
  onDirtyChange,
  onSave,
}: ExerciseOptionsFormProps) {
  const idPrefix = useId();
  const [trackingType, setTrackingType] = useState(exercise.trackingType);
  const [restSeconds, setRestSeconds] = useState(exercise.restSeconds);

  const trackingOptions = useMemo(
    () =>
      TRACKING_TYPES.filter(
        (item) =>
          item.value === "duration" ||
          item.value === exercise.trackingType ||
          item.value ===
            (exercise.exercise.equipment === "bodyweight" ? "bodyweight" : "weight-reps")
      ),
    [exercise.exercise.equipment, exercise.trackingType]
  );

  const restOptions = useMemo(
    () =>
      [...new Set([...BASE_REST_SECONDS, exercise.restSeconds])]
        .sort((left, right) => left - right)
        .map((seconds) => ({
          value: seconds,
          label: seconds === 0 ? "Без автоматичного таймера" : formatRestTime(seconds),
        })),
    [exercise.restSeconds]
  );

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(trackingType, restSeconds);
      }}
    >
      <FieldGroup>
        <Field data-disabled={lockTrackingType || undefined}>
          <FieldLabel htmlFor={`${idPrefix}-tracking`}>Формат запису</FieldLabel>
          <Select
            items={trackingOptions}
            value={trackingType}
            onValueChange={(value) => {
              if (!value) return;
              setTrackingType(value);
              onDirtyChange?.(
                value !== exercise.trackingType || restSeconds !== exercise.restSeconds
              );
            }}
            disabled={lockTrackingType}
          >
            <SelectTrigger id={`${idPrefix}-tracking`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {trackingOptions.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {lockTrackingType && (
            <FieldDescription>Формат можна змінити до виконання підходів.</FieldDescription>
          )}
        </Field>
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-rest`}>Відпочинок після підходу</FieldLabel>
          <Select
            items={restOptions}
            value={restSeconds}
            onValueChange={(value) => {
              if (value == null) return;
              setRestSeconds(value);
              onDirtyChange?.(
                trackingType !== exercise.trackingType || value !== exercise.restSeconds
              );
            }}
          >
            <SelectTrigger id={`${idPrefix}-rest`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {restOptions.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <FieldDescription>
            Цей час використовується, коли автоматичний таймер увімкнений у профілі.
          </FieldDescription>
        </Field>
      </FieldGroup>
      <Button type="submit">{submitLabel}</Button>
    </form>
  );
}

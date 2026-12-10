export const PERSONAL_RECORD_TYPES = [
  "weight",
  "estimated_1rm",
  "set_volume",
  "reps",
  "duration",
] as const;

export type PersonalRecordType = (typeof PERSONAL_RECORD_TYPES)[number];

export interface WorkoutPersonalRecord {
  setId: string;
  exerciseId: string;
  recordType: PersonalRecordType;
  value: number;
  previousValue: number;
}

export interface ExercisePersonalRecord {
  recordType: PersonalRecordType;
  value: number;
  weight: number | null;
  reps: number | null;
  durationS: number | null;
  achievedDate: string;
  workoutId: string;
}

export const PERSONAL_RECORD_LABELS: Record<
  PersonalRecordType,
  { label: string; shortLabel: string }
> = {
  weight: { label: "Максимальна вага", shortLabel: "Вага" },
  estimated_1rm: { label: "Розрахунковий 1ПМ", shortLabel: "1ПМ" },
  set_volume: { label: "Об’єм підходу", shortLabel: "Об’єм" },
  reps: { label: "Макс. повторень", shortLabel: "Повт." },
  duration: { label: "Макс. тривалість", shortLabel: "Час" },
};

const weightFormatter = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 2 });
const oneRmFormatter = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 1 });
const intFormatter = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 });
const pluralRules = new Intl.PluralRules("uk-UA");

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function formatDurationSeconds(seconds: number): string {
  const total = Math.round(Math.abs(seconds));
  if (total < 60) return `${intFormatter.format(total)} с`;
  const minutes = Math.floor(total / 60);
  const remaining = total % 60;
  return remaining === 0 ? `${minutes} хв` : `${minutes} хв ${remaining} с`;
}

export function isPersonalRecordType(value: string): value is PersonalRecordType {
  return (PERSONAL_RECORD_TYPES as readonly string[]).includes(value);
}

export function formatPersonalRecordValue(type: PersonalRecordType, value: number): string {
  switch (type) {
    case "weight":
    case "set_volume":
      return `${weightFormatter.format(roundTo(value, 2))} кг`;
    case "estimated_1rm":
      return `${oneRmFormatter.format(roundTo(value, 1))} кг`;
    case "reps":
      return `${intFormatter.format(Math.round(value))} повт.`;
    case "duration":
      return formatDurationSeconds(value);
  }
}

export function formatPersonalRecordDelta(
  type: PersonalRecordType,
  value: number,
  previousValue: number
): string {
  const rawDiff = value - previousValue;
  switch (type) {
    case "weight":
    case "set_volume": {
      const diff = roundTo(rawDiff, 2);
      return `${diff > 0 ? "+" : ""}${weightFormatter.format(diff)} кг`;
    }
    case "estimated_1rm": {
      const diff = roundTo(rawDiff, 1);
      return `${diff > 0 ? "+" : ""}${oneRmFormatter.format(diff)} кг`;
    }
    case "reps": {
      const diff = Math.round(rawDiff);
      return `${diff > 0 ? "+" : ""}${intFormatter.format(diff)}`;
    }
    case "duration": {
      const diff = Math.round(rawDiff);
      const prefix = diff > 0 ? "+" : diff < 0 ? "-" : "";
      return `${prefix}${formatDurationSeconds(diff)}`;
    }
  }
}

export function formatExerciseRecordContext(
  record: Pick<ExercisePersonalRecord, "recordType" | "weight" | "reps">
): string | null {
  if (record.recordType === "duration") return null;
  if (record.recordType === "reps") {
    return record.weight != null && record.weight > 0
      ? `+${weightFormatter.format(roundTo(record.weight, 2))} кг`
      : null;
  }
  if (record.weight != null && record.weight > 0 && record.reps != null && record.reps > 0) {
    return `${weightFormatter.format(roundTo(record.weight, 2))} кг × ${intFormatter.format(record.reps)}`;
  }
  return null;
}

export function formatNewRecordsSummary(count: number): string {
  const category = pluralRules.select(count);
  if (category === "one") return `${count} новий рекорд`;
  if (category === "few") return `${count} нові рекорди`;
  return `${count} нових рекордів`;
}

export function groupWorkoutPersonalRecords(records: readonly WorkoutPersonalRecord[]) {
  const bySetId = new Map<string, WorkoutPersonalRecord[]>();
  const byExerciseId = new Map<string, WorkoutPersonalRecord[]>();

  for (const record of records) {
    const setList = bySetId.get(record.setId);
    if (setList) setList.push(record);
    else bySetId.set(record.setId, [record]);

    const exerciseList = byExerciseId.get(record.exerciseId);
    if (exerciseList) exerciseList.push(record);
    else byExerciseId.set(record.exerciseId, [record]);
  }

  return { bySetId, byExerciseId };
}

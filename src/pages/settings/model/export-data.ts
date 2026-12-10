export interface ExportWorkoutSet {
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string | null;
  equipment: string | null;
  setNumber: number;
  isWarmup: boolean;
  weightKg: number | null;
  reps: number | null;
  rpe: number | null;
  durationS: number | null;
  notes: string | null;
}

export interface ExportWorkout {
  id: string;
  name: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  durationMin: number | null;
  notes: string | null;
  sets: ExportWorkoutSet[];
}

export interface ExportBodyMeasurement {
  measuredAt: string;
  bodyWeightKg: number | null;
  bodyFatPct: number | null;
  chestCm: number | null;
  waistCm: number | null;
  hipsCm: number | null;
  armsCm: number | null;
  legsCm: number | null;
  notes: string | null;
}

export interface ExportBundle {
  version: 1;
  exportedAt: string;
  workouts: ExportWorkout[];
  bodyMeasurements: ExportBodyMeasurement[];
}

type CsvCell = string | number | boolean | null | undefined;

const UTF8_BOM = "\uFEFF";
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

const WORKOUT_CSV_HEADERS = [
  "workout_id",
  "started_at",
  "finished_at",
  "duration_min",
  "workout_name",
  "workout_notes",
  "exercise_name",
  "muscle_group",
  "equipment",
  "set_number",
  "is_warmup",
  "weight_kg",
  "reps",
  "rpe",
  "duration_s",
  "set_notes",
] as const;

const MEASUREMENT_CSV_HEADERS = [
  "measured_at",
  "body_weight_kg",
  "body_fat_pct",
  "chest_cm",
  "waist_cm",
  "hips_cm",
  "arms_cm",
  "legs_cm",
  "notes",
] as const;

export function escapeCsvCell(value: CsvCell): string {
  if (value == null) return "";
  if (typeof value === "number" || typeof value === "boolean") return String(value);

  // Префіксуємо потенційні формули, щоб Excel / Google Sheets не виконували текст із нотаток.
  const safe = FORMULA_PREFIX_RE.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

function toCsv(headers: readonly string[], rows: readonly (readonly CsvCell[])[]): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return `${UTF8_BOM}${lines.join("\r\n")}\r\n`;
}

export function serializeWorkoutsToCsv(workouts: readonly ExportWorkout[]): string {
  const rows: CsvCell[][] = [];
  for (const workout of workouts) {
    const base: CsvCell[] = [
      workout.id,
      workout.startedAt,
      workout.finishedAt,
      workout.durationMin,
      workout.name,
      workout.notes,
    ];
    if (workout.sets.length === 0) {
      rows.push([...base, "", "", "", "", "", "", "", "", "", ""]);
      continue;
    }
    for (const set of workout.sets) {
      rows.push([
        ...base,
        set.exerciseName,
        set.muscleGroup,
        set.equipment,
        set.setNumber,
        set.isWarmup,
        set.weightKg,
        set.reps,
        set.rpe,
        set.durationS,
        set.notes,
      ]);
    }
  }
  return toCsv(WORKOUT_CSV_HEADERS, rows);
}

export function serializeMeasurementsToCsv(measurements: readonly ExportBodyMeasurement[]): string {
  const rows = measurements.map((entry) => [
    entry.measuredAt,
    entry.bodyWeightKg,
    entry.bodyFatPct,
    entry.chestCm,
    entry.waistCm,
    entry.hipsCm,
    entry.armsCm,
    entry.legsCm,
    entry.notes,
  ]);
  return toCsv(MEASUREMENT_CSV_HEADERS, rows);
}

export function serializeExportBundleToJson(bundle: ExportBundle): string {
  return `${JSON.stringify(bundle, null, 2)}\n`;
}

export function computeDurationMinutes(startedAt: string | null, finishedAt: string | null) {
  if (!startedAt || !finishedAt) return null;
  const started = new Date(startedAt).getTime();
  const finished = new Date(finishedAt).getTime();
  if (!Number.isFinite(started) || !Number.isFinite(finished)) return null;
  return Math.max(0, Math.round((finished - started) / 60000));
}

export function buildExportFilename(
  prefix: "prgrss-backup" | "prgrss-workouts" | "prgrss-measurements",
  extension: "json" | "csv",
  dateKey: string
): string {
  return `${prefix}-${dateKey}.${extension}`;
}

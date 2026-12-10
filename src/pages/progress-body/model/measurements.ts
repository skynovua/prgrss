import type { Database } from "@/shared/db";

export type BodyMeasurement = Database["public"]["Tables"]["body_measurements"]["Row"];

export type BodyMetricKey =
  "body_weight" | "body_fat" | "chest" | "waist" | "hips" | "arms" | "legs";
export type BodyMeasurementField = "measuredAt" | "notes" | BodyMetricKey;
export type BodyPeriod = "30d" | "90d" | "1y" | "all";

export interface BodyProgressSearch {
  metric?: BodyMetricKey;
  period?: BodyPeriod;
  new?: true;
  edit?: string;
}

export interface BodyMetricConfig {
  key: BodyMetricKey;
  label: string;
  shortLabel: string;
  unit: string;
  decimals: 1 | 2;
  min: number;
  max: number;
  group: "primary" | "circumference";
}

export interface BodyMeasurementPayload {
  measured_at: string;
  body_weight: number | null;
  body_fat: number | null;
  chest: number | null;
  waist: number | null;
  hips: number | null;
  arms: number | null;
  legs: number | null;
  notes: string | null;
}

export type MeasurementFormValues = {
  measuredAt: string;
  notes: string;
} & Record<BodyMetricKey, string>;

export interface MetricSnapshot {
  value: number;
  date: string;
}

export interface MetricCardSummary {
  config: BodyMetricConfig;
  latest: MetricSnapshot | null;
  previous: MetricSnapshot | null;
  delta: number | null;
}

export interface MetricSeriesPoint {
  date: string;
  value: number;
}

export interface MetricSeries {
  points: MetricSeriesPoint[];
  first: MetricSeriesPoint | null;
  latest: MetricSeriesPoint | null;
  delta: number | null;
  min: number | null;
  max: number | null;
  hasAnyOutsidePeriod: boolean;
}

export type MeasurementValidationResult =
  | {
      ok: true;
      payload: BodyMeasurementPayload;
      targetId: string | null;
    }
  | {
      ok: false;
      errors: Partial<Record<BodyMeasurementField, string>>;
      formError: string | null;
    };

export const DEFAULT_BODY_PERIOD: BodyPeriod = "90d";
export const BODY_NOTES_MAX_LENGTH = 300;
export const HISTORY_PAGE_SIZE = 20;

export const BODY_METRICS: readonly BodyMetricConfig[] = [
  {
    key: "body_weight",
    label: "Вага тіла",
    shortLabel: "Вага",
    unit: "кг",
    decimals: 2,
    min: 0.01,
    max: 500,
    group: "primary",
  },
  {
    key: "body_fat",
    label: "Відсоток жиру",
    shortLabel: "Жир",
    unit: "%",
    decimals: 1,
    min: 1,
    max: 80,
    group: "primary",
  },
  {
    key: "chest",
    label: "Груди",
    shortLabel: "Груди",
    unit: "см",
    decimals: 1,
    min: 0.1,
    max: 300,
    group: "circumference",
  },
  {
    key: "waist",
    label: "Талія",
    shortLabel: "Талія",
    unit: "см",
    decimals: 1,
    min: 0.1,
    max: 300,
    group: "circumference",
  },
  {
    key: "hips",
    label: "Стегна",
    shortLabel: "Стегна",
    unit: "см",
    decimals: 1,
    min: 0.1,
    max: 300,
    group: "circumference",
  },
  {
    key: "arms",
    label: "Руки",
    shortLabel: "Руки",
    unit: "см",
    decimals: 1,
    min: 0.1,
    max: 300,
    group: "circumference",
  },
  {
    key: "legs",
    label: "Ноги",
    shortLabel: "Ноги",
    unit: "см",
    decimals: 1,
    min: 0.1,
    max: 300,
    group: "circumference",
  },
];

export const BODY_METRIC_MAP = Object.fromEntries(
  BODY_METRICS.map((config) => [config.key, config])
) as Record<BodyMetricKey, BodyMetricConfig>;

export const BODY_PERIODS: readonly { value: BodyPeriod; label: string; days: number | null }[] = [
  { value: "30d", label: "30 днів", days: 30 },
  { value: "90d", label: "90 днів", days: 90 },
  { value: "1y", label: "Рік", days: 365 },
  { value: "all", label: "Весь час", days: null },
];

const BODY_PERIOD_DAYS = Object.fromEntries(
  BODY_PERIODS.map((period) => [period.value, period.days])
) as Record<BodyPeriod, number | null>;

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DECIMAL_INPUT_RE = /^\d+(?:\.(\d+))?$/;

const oneDecimalFormatter = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 1 });
const twoDecimalFormatter = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 2 });
const shortDateFormatter = new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "short" });
const fullDateFormatter = new Intl.DateTimeFormat("uk-UA", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

function roundTo(value: number, decimals: 1 | 2): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = DATE_KEY_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1970 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export function validateBodyProgressSearch(search: Record<string, unknown>): BodyProgressSearch {
  const metric =
    typeof search.metric === "string" && Object.hasOwn(BODY_METRIC_MAP, search.metric)
      ? (search.metric as BodyMetricKey)
      : undefined;
  const period =
    typeof search.period === "string" && Object.hasOwn(BODY_PERIOD_DAYS, search.period)
      ? (search.period as BodyPeriod)
      : undefined;

  if (isValidDateKey(search.edit)) {
    return { metric, period, edit: search.edit };
  }

  if (search.new === true || search.new === "true") {
    return { metric, period, new: true };
  }

  return { metric, period };
}

export function getBodyPeriodSinceKey(period: BodyPeriod, todayKey: string): string | null {
  const days = BODY_PERIOD_DAYS[period];
  if (days === null || !isValidDateKey(todayKey)) return null;
  const [year, month, day] = todayKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day - days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(
    date.getUTCDate()
  ).padStart(2, "0")}`;
}

export function sortMeasurementsDesc(measurements: readonly BodyMeasurement[]): BodyMeasurement[] {
  return [...measurements].sort((a, b) => b.measured_at.localeCompare(a.measured_at));
}

export function summarizeMetricCards(
  measurements: readonly BodyMeasurement[]
): MetricCardSummary[] {
  const sorted = sortMeasurementsDesc(measurements);
  return BODY_METRICS.map((config) => {
    let latest: MetricSnapshot | null = null;
    let previous: MetricSnapshot | null = null;
    for (const row of sorted) {
      const value = row[config.key];
      if (value === null) continue;
      if (!latest) {
        latest = { value, date: row.measured_at };
      } else {
        previous = { value, date: row.measured_at };
        break;
      }
    }
    return {
      config,
      latest,
      previous,
      delta: latest && previous ? roundTo(latest.value - previous.value, config.decimals) : null,
    };
  });
}

export function resolveActiveMetric(
  requested: BodyMetricKey | undefined,
  cards: readonly MetricCardSummary[]
): BodyMetricKey {
  if (requested) return requested;
  const weightCard = cards.find((card) => card.config.key === "body_weight");
  if (weightCard?.latest) return "body_weight";
  return cards.find((card) => card.latest)?.config.key ?? "body_weight";
}

export function buildMetricSeries(
  measurements: readonly BodyMeasurement[],
  metric: BodyMetricKey,
  period: BodyPeriod,
  todayKey: string
): MetricSeries {
  const config = BODY_METRIC_MAP[metric];
  const sinceKey = getBodyPeriodSinceKey(period, todayKey);
  const allPoints = measurements
    .flatMap((row) => {
      const value = row[metric];
      return value === null ? [] : [{ date: row.measured_at, value }];
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const points =
    sinceKey === null ? allPoints : allPoints.filter((point) => point.date >= sinceKey);
  const first = points[0] ?? null;
  const latest = points.at(-1) ?? null;

  let min: number | null = null;
  let max: number | null = null;
  for (const point of points) {
    min = min === null ? point.value : Math.min(min, point.value);
    max = max === null ? point.value : Math.max(max, point.value);
  }

  return {
    points,
    first,
    latest,
    delta:
      points.length >= 2 && first && latest
        ? roundTo(latest.value - first.value, config.decimals)
        : null,
    min,
    max,
    hasAnyOutsidePeriod: allPoints.length > points.length,
  };
}

export function formatMetricNumber(value: number, decimals: 1 | 2): string {
  return (decimals === 2 ? twoDecimalFormatter : oneDecimalFormatter).format(value);
}

export function formatMetricValue(value: number, metric: BodyMetricKey): string {
  const config = BODY_METRIC_MAP[metric];
  return `${formatMetricNumber(value, config.decimals)}\u00a0${config.unit}`;
}

export function formatMetricDelta(delta: number, metric: BodyMetricKey): string {
  const config = BODY_METRIC_MAP[metric];
  const absFormatted = formatMetricNumber(Math.abs(delta), config.decimals);
  const sign = delta > 0 ? "+" : delta < 0 ? "−" : "";
  return `${sign}${absFormatted}\u00a0${config.unit}`;
}

export function formatShortDateKey(dateKey: string): string {
  return shortDateFormatter.format(new Date(`${dateKey}T12:00:00`));
}

export function formatFullDateKey(dateKey: string): string {
  return fullDateFormatter.format(new Date(`${dateKey}T12:00:00`));
}

export function formatInputNumber(value: number | null): string {
  return value === null ? "" : String(value).replace(".", ",");
}

export function createFormValues(
  measurement: BodyMeasurement | null | undefined,
  fallbackDate: string
): MeasurementFormValues {
  return {
    measuredAt: measurement?.measured_at ?? fallbackDate,
    body_weight: formatInputNumber(measurement?.body_weight ?? null),
    body_fat: formatInputNumber(measurement?.body_fat ?? null),
    chest: formatInputNumber(measurement?.chest ?? null),
    waist: formatInputNumber(measurement?.waist ?? null),
    hips: formatInputNumber(measurement?.hips ?? null),
    arms: formatInputNumber(measurement?.arms ?? null),
    legs: formatInputNumber(measurement?.legs ?? null),
    notes: measurement?.notes ?? "",
  };
}

export function mergeExistingIntoForm(
  current: MeasurementFormValues,
  touched: ReadonlySet<BodyMeasurementField>,
  existing: BodyMeasurement | null,
  nextDate: string
): MeasurementFormValues {
  const base = createFormValues(existing, nextDate);
  const next: MeasurementFormValues = { ...base, measuredAt: nextDate };
  for (const config of BODY_METRICS) {
    if (touched.has(config.key)) {
      next[config.key] = current[config.key];
    }
  }
  if (touched.has("notes")) {
    next.notes = current.notes;
  }
  return next;
}

export function validateMeasurementForm(
  values: MeasurementFormValues,
  options: {
    todayKey: string;
    editingId: string | null;
    existingByDate: ReadonlyMap<string, BodyMeasurement>;
  }
): MeasurementValidationResult {
  const errors: Partial<Record<BodyMeasurementField, string>> = {};
  const existingForDate = options.existingByDate.get(values.measuredAt) ?? null;

  if (!isValidDateKey(values.measuredAt)) {
    errors.measuredAt = "Обери коректну дату.";
  } else if (values.measuredAt > options.todayKey) {
    errors.measuredAt = "Не можна додати замір на майбутню дату.";
  } else if (options.editingId && existingForDate && existingForDate.id !== options.editingId) {
    errors.measuredAt = "За цю дату вже є замір — обери іншу дату або відредагуй його.";
  }

  const parsedMetrics = {} as Record<BodyMetricKey, number | null>;
  let filledCount = 0;

  for (const config of BODY_METRICS) {
    const raw = values[config.key].trim();
    if (!raw) {
      parsedMetrics[config.key] = null;
      continue;
    }
    const normalized = raw.replace(",", ".");
    const match = DECIMAL_INPUT_RE.exec(normalized);
    if (!match) {
      errors[config.key] = "Введи додатне число.";
      parsedMetrics[config.key] = null;
      continue;
    }
    const fractionDigits = match[1]?.length ?? 0;
    if (fractionDigits > config.decimals) {
      errors[config.key] =
        config.decimals === 1 ? "Не більше 1 знаку після коми." : "Не більше 2 знаків після коми.";
      parsedMetrics[config.key] = null;
      continue;
    }
    const numeric = Number(normalized);
    if (!Number.isFinite(numeric) || numeric < config.min || numeric > config.max) {
      errors[config.key] =
        `Допустимо від ${formatMetricNumber(config.min, config.decimals)} до ${config.max} ${config.unit}.`;
      parsedMetrics[config.key] = null;
      continue;
    }
    parsedMetrics[config.key] = numeric;
    filledCount += 1;
  }

  const trimmedNotes = values.notes.trim();
  if (trimmedNotes.length > BODY_NOTES_MAX_LENGTH) {
    errors.notes = `Нотатка не довша за ${BODY_NOTES_MAX_LENGTH} символів.`;
  }

  const hasFieldErrors = Object.keys(errors).length > 0;
  const formError = !hasFieldErrors && filledCount === 0 ? "Вкажи хоча б один показник." : null;

  if (hasFieldErrors || formError) {
    return { ok: false, errors, formError };
  }

  return {
    ok: true,
    payload: {
      measured_at: values.measuredAt,
      ...parsedMetrics,
      notes: trimmedNotes || null,
    },
    targetId: options.editingId ?? existingForDate?.id ?? null,
  };
}

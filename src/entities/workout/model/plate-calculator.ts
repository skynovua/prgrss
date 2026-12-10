import type { LocalSet } from "./types";

export const DEFAULT_BAR_WEIGHT = 20;
export const BAR_WEIGHT_PRESETS = [20, 15, 10, 7.5, 0] as const;
export const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25] as const;
export const PLATE_STEP_KG = 2.5;

const STORAGE_KEY = "prgrss.plateCalculator";
const plateNumberFormatter = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 2 });

export interface PlateCount {
  weight: number;
  count: number;
}

export type PlateCalculationStatus = "empty" | "below-bar" | "bar-only" | "exact" | "partial";

export interface PlateBreakdown {
  status: PlateCalculationStatus;
  barWeight: number;
  targetWeight: number;
  achievedWeight: number;
  perSideWeight: number;
  remainderTotal: number;
  platesPerSide: PlateCount[];
}

export interface PlateCalculatorPreferences {
  barWeight: number;
  enabledPlates: number[];
}

function toGrams(kg: number): number {
  return Math.round(kg * 1000);
}

function fromGrams(grams: number): number {
  return grams / 1000;
}

function storageKey(userId: string): string {
  return `${STORAGE_KEY}:${userId}`;
}

export function formatPlateWeight(weight: number): string {
  return plateNumberFormatter.format(fromGrams(toGrams(weight)));
}

export function calculateBarbellPlates(
  targetWeight: number | null,
  barWeight: number,
  availablePlates: readonly number[] = DEFAULT_PLATES
): PlateBreakdown {
  const safeBarGrams = Number.isFinite(barWeight) && barWeight > 0 ? toGrams(barWeight) : 0;
  const safeBarWeight = fromGrams(safeBarGrams);

  if (targetWeight == null || !Number.isFinite(targetWeight) || targetWeight <= 0) {
    return {
      status: "empty",
      barWeight: safeBarWeight,
      targetWeight: 0,
      achievedWeight: safeBarWeight,
      perSideWeight: 0,
      remainderTotal: 0,
      platesPerSide: [],
    };
  }

  const targetGrams = toGrams(targetWeight);
  const safeTargetWeight = fromGrams(targetGrams);

  if (targetGrams < safeBarGrams) {
    return {
      status: "below-bar",
      barWeight: safeBarWeight,
      targetWeight: safeTargetWeight,
      achievedWeight: safeBarWeight,
      perSideWeight: 0,
      remainderTotal: fromGrams(targetGrams - safeBarGrams),
      platesPerSide: [],
    };
  }

  if (targetGrams === safeBarGrams) {
    return {
      status: "bar-only",
      barWeight: safeBarWeight,
      targetWeight: safeTargetWeight,
      achievedWeight: safeBarWeight,
      perSideWeight: 0,
      remainderTotal: 0,
      platesPerSide: [],
    };
  }

  // Працюємо в грамах, щоб уникнути похибок дробових номіналів (1,25 / 2,5 / 7,5 кг).
  const sortedPlateGrams = Array.from(
    new Set(
      availablePlates
        .filter((plate) => Number.isFinite(plate) && plate > 0)
        .map((plate) => toGrams(plate))
    )
  ).sort((a, b) => b - a);

  let remainingSideGrams = Math.floor((targetGrams - safeBarGrams) / 2);
  let loadedSideGrams = 0;
  const platesPerSide: PlateCount[] = [];

  for (const plateGrams of sortedPlateGrams) {
    const count = Math.floor(remainingSideGrams / plateGrams);
    if (count <= 0) continue;
    platesPerSide.push({ weight: fromGrams(plateGrams), count });
    loadedSideGrams += plateGrams * count;
    remainingSideGrams -= plateGrams * count;
  }

  const achievedGrams = safeBarGrams + loadedSideGrams * 2;
  const remainderTotalGrams = targetGrams - achievedGrams;

  return {
    status: remainderTotalGrams === 0 ? "exact" : "partial",
    barWeight: safeBarWeight,
    targetWeight: safeTargetWeight,
    achievedWeight: fromGrams(achievedGrams),
    perSideWeight: fromGrams(loadedSideGrams),
    remainderTotal: fromGrams(remainderTotalGrams),
    platesPerSide,
  };
}

export function pickDefaultPlateSet<T extends Pick<LocalSet, "weight" | "completed">>(
  sets: readonly T[]
): T | undefined {
  return (
    sets.find((set) => !set.completed && set.weight != null && set.weight > 0) ??
    [...sets].reverse().find((set) => set.weight != null && set.weight > 0) ??
    sets.find((set) => !set.completed) ??
    sets.at(-1)
  );
}

export function getPlateCalculatorPreferences(
  userId: string | undefined
): PlateCalculatorPreferences {
  const fallback: PlateCalculatorPreferences = {
    barWeight: DEFAULT_BAR_WEIGHT,
    enabledPlates: [...DEFAULT_PLATES],
  };
  if (!userId) return fallback;

  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fallback;

    const record = parsed as Record<string, unknown>;
    const barWeight =
      typeof record.barWeight === "number" &&
      (BAR_WEIGHT_PRESETS as readonly number[]).includes(record.barWeight)
        ? record.barWeight
        : DEFAULT_BAR_WEIGHT;

    const rawPlates = record.enabledPlates;
    const enabledPlates = Array.isArray(rawPlates)
      ? DEFAULT_PLATES.filter((plate) => rawPlates.includes(plate))
      : [...DEFAULT_PLATES];

    return { barWeight, enabledPlates };
  } catch {
    return fallback;
  }
}

export function savePlateCalculatorPreferences(
  userId: string | undefined,
  preferences: PlateCalculatorPreferences
) {
  if (!userId) return;
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(preferences));
  } catch {
    // Калькулятор працює з поточним станом і без доступу до browser storage.
  }
}

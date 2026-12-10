import { Minus, Plus, SlidersHorizontal } from "lucide-react";
import { useState } from "react";

import {
  BAR_WEIGHT_PRESETS,
  calculateBarbellPlates,
  DEFAULT_PLATES,
  formatPlateWeight,
  getPlateCalculatorPreferences,
  parseWorkoutNumber,
  PLATE_STEP_KG,
  type PlateCount,
  savePlateCalculatorPreferences,
} from "@/entities/workout";
import { useAuth } from "@/shared/auth";
import { cn } from "@/shared/lib";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  ToggleGroup,
  ToggleGroupItem,
} from "@/shared/ui";

const MAX_PLATES_PER_SIDE = 8;

interface PlateTone {
  height: string;
  width: string;
  compactWidth: string;
  plate: string;
  dot: string;
}

// Приглушені мінеральні IPF-відтінки, узгоджені з --primary, --destructive і нейтральною шкалою.
const PLATE_TONES: Record<number, PlateTone> = {
  25: {
    height: "h-22",
    width: "w-3.5",
    compactWidth: "w-2.5",
    plate: "bg-[#9e4a44] border-[#7d3833]/50 dark:bg-[#c9857f] dark:border-[#e6b3ae]/30",
    dot: "bg-[#9e4a44] dark:bg-[#c9857f]",
  },
  20: {
    height: "h-20",
    width: "w-3.5",
    compactWidth: "w-2.5",
    plate: "bg-[#425b73] border-[#304457]/50 dark:bg-[#8fa8bf] dark:border-[#bed0e0]/30",
    dot: "bg-[#425b73] dark:bg-[#8fa8bf]",
  },
  15: {
    height: "h-17",
    width: "w-3",
    compactWidth: "w-2",
    plate: "bg-[#a68a46] border-[#826a32]/50 dark:bg-[#cbb57c] dark:border-[#e3d4ad]/30",
    dot: "bg-[#a68a46] dark:bg-[#cbb57c]",
  },
  10: {
    height: "h-14",
    width: "w-3",
    compactWidth: "w-2",
    plate: "bg-primary border-[#274534]/50 dark:bg-[#9eb892] dark:border-[#c8dbc0]/30",
    dot: "bg-primary dark:bg-[#9eb892]",
  },
  5: {
    height: "h-12",
    width: "w-2.5",
    compactWidth: "w-2",
    plate: "bg-white border-neutral-300 dark:bg-neutral-200 dark:border-white/40",
    dot: "bg-white ring-1 ring-inset ring-neutral-400/80 dark:bg-neutral-200 dark:ring-neutral-400/60",
  },
  2.5: {
    height: "h-9",
    width: "w-2",
    compactWidth: "w-1.5",
    plate: "bg-neutral-700 border-neutral-900/30 dark:bg-neutral-500 dark:border-neutral-300/25",
    dot: "bg-neutral-700 dark:bg-neutral-400",
  },
  1.25: {
    height: "h-7",
    width: "w-2",
    compactWidth: "w-1.5",
    plate: "bg-neutral-400 border-neutral-500/45 dark:bg-neutral-600 dark:border-neutral-400/30",
    dot: "bg-neutral-400 dark:bg-neutral-500",
  },
};

function getPlateTone(weight: number): PlateTone {
  return PLATE_TONES[weight] ?? PLATE_TONES[5];
}

interface PlateCalculatorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialWeight?: number | null;
  subtitle?: string;
  applyLabel?: string;
  onApplyWeight?: (weight: number) => void;
}

function SymmetricBarbellPreview({
  platesPerSide,
  hasBar,
}: {
  platesPerSide: readonly PlateCount[];
  hasBar: boolean;
}) {
  const expanded = platesPerSide.flatMap((entry) =>
    Array.from({ length: entry.count }, () => entry.weight)
  );
  const visible = expanded.slice(0, MAX_PLATES_PER_SIDE);
  const overflow = expanded.length - visible.length;
  const compact = visible.length > 5;

  const renderSleeve = (side: "left" | "right") => {
    const ordered = side === "left" ? [...visible].reverse() : visible;
    return (
      <div
        className={cn(
          "relative flex min-w-0 flex-1 items-center gap-0.5",
          side === "left" ? "justify-end" : "justify-start"
        )}
      >
        <span
          className={cn(
            "absolute inset-x-0 h-2.5",
            side === "left" ? "rounded-l-full" : "rounded-r-full",
            hasBar ? "bg-neutral-300 dark:bg-neutral-700" : "bg-neutral-300/55 dark:bg-neutral-700/55"
          )}
        />
        {side === "left" && overflow > 0 && (
          <span className="bg-popover border-border text-muted-foreground relative z-10 mr-0.5 rounded-full border px-1 py-0.5 text-[10px] leading-none font-medium tabular-nums">
            +{overflow}
          </span>
        )}
        {side === "right" && hasBar && (
          <span className="relative z-10 mr-0.5 h-7 w-1.5 shrink-0 rounded-[2px] bg-neutral-400 dark:bg-neutral-500" />
        )}
        {ordered.map((weight, index) => {
          const tone = getPlateTone(weight);
          return (
            <span
              key={`${side}-${weight}-${index}`}
              className={cn(
                "relative z-10 shrink-0 rounded-[3px] border shadow-xs",
                tone.height,
                compact ? tone.compactWidth : tone.width,
                tone.plate
              )}
            />
          );
        })}
        {side === "left" && hasBar && (
          <span className="relative z-10 ml-0.5 h-7 w-1.5 shrink-0 rounded-[2px] bg-neutral-400 dark:bg-neutral-500" />
        )}
        {side === "right" && overflow > 0 && (
          <span className="bg-popover border-border text-muted-foreground relative z-10 ml-0.5 rounded-full border px-1 py-0.5 text-[10px] leading-none font-medium tabular-nums">
            +{overflow}
          </span>
        )}
      </div>
    );
  };

  return (
    <div
      className="bg-secondary/60 border-border/80 flex h-28 items-center justify-center rounded-2xl border px-3"
      aria-hidden="true"
    >
      <div className="flex w-full items-center">
        {renderSleeve("left")}
        {hasBar ? (
          <span className="flex h-2 w-9 shrink-0 items-center justify-center gap-2 bg-neutral-400/85 sm:w-11 dark:bg-neutral-500/85">
            <span className="h-full w-2 bg-neutral-500/45 dark:bg-neutral-300/30" />
            <span className="h-full w-2 bg-neutral-500/45 dark:bg-neutral-300/30" />
          </span>
        ) : (
          <span className="border-muted-foreground/30 mx-1.5 w-4 shrink-0 border-t-2 border-dashed" />
        )}
        {renderSleeve("right")}
      </div>
    </div>
  );
}

function PlateCalculatorBody({
  initialWeight,
  applyLabel,
  onApplyWeight,
  onClose,
}: {
  initialWeight?: number | null;
  applyLabel?: string;
  onApplyWeight?: (weight: number) => void;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState(() => getPlateCalculatorPreferences(user?.id));
  const [weightInput, setWeightInput] = useState(() =>
    initialWeight != null && initialWeight > 0 ? String(initialWeight) : ""
  );
  const [settingsOpen, setSettingsOpen] = useState(false);

  const { barWeight, enabledPlates } = preferences;
  const parsedTarget = parseWorkoutNumber(weightInput);
  const breakdown = calculateBarbellPlates(parsedTarget, barWeight, enabledPlates);
  const hiddenCount = DEFAULT_PLATES.length - enabledPlates.length;
  const barSummary = barWeight > 0 ? `Гриф ${formatPlateWeight(barWeight)} кг` : "Без грифа";
  const settingsLabel =
    hiddenCount > 0
      ? `${barSummary} · ${enabledPlates.length}/${DEFAULT_PLATES.length}`
      : barSummary;

  const updatePreferences = (nextBarWeight: number, nextEnabledPlates: number[]) => {
    const next = { barWeight: nextBarWeight, enabledPlates: nextEnabledPlates };
    setPreferences(next);
    savePlateCalculatorPreferences(user?.id, next);
  };

  const handleStep = (delta: number) => {
    const base = parsedTarget != null && parsedTarget > 0 ? parsedTarget : barWeight;
    const next = Math.max(barWeight, Math.round((base + delta) * 100) / 100);
    setWeightInput(next > 0 ? String(next) : "");
  };

  const toggleEnabledPlate = (plate: number) => {
    const exists = enabledPlates.includes(plate);
    const next = exists
      ? enabledPlates.filter((item) => item !== plate)
      : DEFAULT_PLATES.filter((item) => item === plate || enabledPlates.includes(item));
    updatePreferences(barWeight, next);
  };

  const formulaText = (() => {
    if (breakdown.status === "empty") return "Введи загальну вагу";
    if (breakdown.status === "below-bar") {
      return `Менше за вагу грифа (${formatPlateWeight(barWeight)} кг)`;
    }
    if (breakdown.status === "bar-only") return barSummary;
    if (breakdown.status === "partial") {
      return `Зібрано ${formatPlateWeight(breakdown.achievedWeight)} кг · залишок ${formatPlateWeight(breakdown.remainderTotal)} кг`;
    }
    return barWeight > 0
      ? `2 × ${formatPlateWeight(breakdown.perSideWeight)} кг + гриф ${formatPlateWeight(barWeight)} кг`
      : `2 × ${formatPlateWeight(breakdown.perSideWeight)} кг`;
  })();

  const canApply =
    Boolean(onApplyWeight) &&
    breakdown.achievedWeight > 0 &&
    parsedTarget != null &&
    parsedTarget > 0;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {/* Головне число ваги */}
      <div className="flex min-w-0 flex-col items-center gap-1.5 pt-1">
        <div className="flex w-full items-center justify-center gap-4">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11 shrink-0 rounded-full"
            onClick={() => handleStep(-PLATE_STEP_KG)}
            disabled={parsedTarget == null || parsedTarget <= barWeight}
            aria-label={`Зменшити вагу на ${formatPlateWeight(PLATE_STEP_KG)} кг`}
          >
            <Minus className="size-4" aria-hidden="true" />
          </Button>
          <div className="flex w-36 items-baseline justify-center gap-1">
            <label htmlFor="plate-calculator-target" className="sr-only">
              Цільова вага, кг
            </label>
            <span className="inline-grid max-w-28 min-w-10 items-center justify-items-center">
              <span
                aria-hidden="true"
                className="invisible col-start-1 row-start-1 px-0.5 text-4xl font-semibold tracking-tight whitespace-pre tabular-nums"
              >
                {weightInput || formatPlateWeight(barWeight)}
              </span>
              <input
                id="plate-calculator-target"
                type="text"
                inputMode="decimal"
                size={1}
                placeholder={formatPlateWeight(barWeight)}
                value={weightInput}
                maxLength={7}
                onChange={(event) => setWeightInput(event.target.value)}
                onFocus={(event) => event.target.select()}
                className="placeholder:text-muted-foreground/45 hover:border-border focus:border-input col-start-1 row-start-1 w-full min-w-0 border-b-2 border-transparent bg-transparent text-center text-4xl font-semibold tracking-tight tabular-nums transition-colors focus:outline-none"
              />
            </span>
            <span className="text-muted-foreground shrink-0 text-base font-medium">кг</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11 shrink-0 rounded-full"
            onClick={() => handleStep(PLATE_STEP_KG)}
            aria-label={`Збільшити вагу на ${formatPlateWeight(PLATE_STEP_KG)} кг`}
          >
            <Plus className="size-4" aria-hidden="true" />
          </Button>
        </div>
        <p
          role="status"
          aria-live="polite"
          className="text-muted-foreground h-4 max-w-full truncate text-center text-xs leading-4 tabular-nums"
        >
          {formulaText}
        </p>
      </div>

      {/* Симетрична штанга */}
      <SymmetricBarbellPreview platesPerSide={breakdown.platesPerSide} hasBar={barWeight > 0} />

      {/* Чистий підсумок потрібних дисків на сторону + згорнуті параметри */}
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground text-xs font-medium">На кожну сторону</span>
          <button
            type="button"
            aria-expanded={settingsOpen}
            aria-controls="plate-settings-panel"
            onClick={() => setSettingsOpen((open) => !open)}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-xs font-medium tabular-nums transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <SlidersHorizontal className="size-3" aria-hidden="true" />
            {settingsLabel}
          </button>
        </div>

        <div className="flex min-h-14 items-center justify-center py-1">
          {breakdown.platesPerSide.length > 0 ? (
            <ul
              className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2"
              aria-label="Бліни на кожну сторону"
            >
              {breakdown.platesPerSide.map(({ weight, count }) => {
                const tone = getPlateTone(weight);
                return (
                  <li key={weight} className="inline-flex items-center gap-1.5 tabular-nums">
                    <span
                      className={cn("size-2.5 shrink-0 rounded-full", tone.dot)}
                      aria-hidden="true"
                    />
                    <span className="text-base font-semibold">{formatPlateWeight(weight)}</span>
                    {count > 1 && (
                      <span className="text-muted-foreground text-sm font-medium">×{count}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-muted-foreground text-center text-sm">
              {breakdown.status === "partial" && enabledPlates.length === 0
                ? "Увімкни доступні диски в налаштуваннях"
                : breakdown.status === "partial"
                  ? "Без додаткових дисків"
                  : barWeight > 0
                    ? "Лише порожній гриф"
                    : "Диски не вибрано"}
            </p>
          )}
        </div>

        {/* Сховані налаштування грифа й наявних у залі дисків */}
        <div
          id="plate-settings-panel"
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-250 ease-out motion-reduce:transition-none",
            settingsOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          )}
          aria-hidden={!settingsOpen}
          inert={!settingsOpen}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="bg-secondary/50 border-border/80 flex flex-col gap-3.5 rounded-2xl border p-3.5">
              <div className="flex flex-col gap-1.5">
                <span id="plate-bar-weight-label" className="text-muted-foreground text-xs">
                  Гриф, кг
                </span>
                <ToggleGroup
                  variant="outline"
                  value={[String(barWeight)]}
                  aria-labelledby="plate-bar-weight-label"
                  className="w-full"
                  onValueChange={(values) => {
                    const next = BAR_WEIGHT_PRESETS.find((preset) => String(preset) === values[0]);
                    if (next != null) updatePreferences(next, enabledPlates);
                  }}
                >
                  {BAR_WEIGHT_PRESETS.map((preset) => (
                    <ToggleGroupItem
                      key={preset}
                      value={String(preset)}
                      className="h-9 flex-1 px-1 text-xs tabular-nums"
                    >
                      {preset === 0 ? "Без" : formatPlateWeight(preset)}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-muted-foreground text-xs">Доступні диски, кг</span>
                <div className="flex flex-wrap gap-1.5">
                  {DEFAULT_PLATES.map((plate) => {
                    const active = enabledPlates.includes(plate);
                    const tone = getPlateTone(plate);
                    return (
                      <button
                        key={plate}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleEnabledPlate(plate)}
                        className={cn(
                          "focus-visible:ring-ring inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium tabular-nums transition-colors focus-visible:ring-2 focus-visible:outline-none",
                          active
                            ? "bg-card text-foreground border-foreground/35 shadow-2xs"
                            : "text-muted-foreground border-border/70 bg-transparent opacity-55 hover:opacity-85"
                        )}
                      >
                        <span
                          className={cn("size-2 shrink-0 rounded-full", tone.dot)}
                          aria-hidden="true"
                        />
                        {formatPlateWeight(plate)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {onApplyWeight && (
        <Button
          type="button"
          className="h-11 w-full"
          disabled={!canApply}
          onClick={() => {
            onApplyWeight(breakdown.achievedWeight);
            onClose();
          }}
        >
          {canApply
            ? `${applyLabel ?? "Підставити"} · ${formatPlateWeight(breakdown.achievedWeight)} кг`
            : (applyLabel ?? "Підставити вагу")}
        </Button>
      )}
    </div>
  );
}

export function PlateCalculatorDialog({
  open,
  onOpenChange,
  initialWeight,
  subtitle,
  applyLabel,
  onApplyWeight,
}: PlateCalculatorDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] gap-5 overflow-y-auto sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Калькулятор блінів</DialogTitle>
            <DialogDescription>
              {subtitle ?? "Розрахунок на кожну сторону штанги."}
            </DialogDescription>
          </DialogHeader>
          <PlateCalculatorBody
            initialWeight={initialWeight}
            applyLabel={applyLabel}
            onApplyWeight={onApplyWeight}
            onClose={() => onOpenChange(false)}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

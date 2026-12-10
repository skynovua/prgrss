import { Plus } from "lucide-react";

import { cn } from "@/shared/lib";

import {
  type BodyMetricKey,
  formatMetricDelta,
  formatMetricValue,
  formatShortDateKey,
  type MetricCardSummary,
} from "../model/measurements";

interface BodyMetricCardsProps {
  cards: readonly MetricCardSummary[];
  activeMetric: BodyMetricKey;
  onSelectMetric: (metric: BodyMetricKey) => void;
  onAddMeasurement: () => void;
}

export function BodyMetricCards({
  cards,
  activeMetric,
  onSelectMetric,
  onAddMeasurement,
}: BodyMetricCardsProps) {
  const filledCards = cards.filter((card) => card.latest !== null);
  const emptyCards = cards.filter((card) => card.latest === null);

  return (
    <section className="flex flex-col gap-4" aria-labelledby="body-metrics-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="body-metrics-title" className="text-base font-semibold">
          Поточні показники
        </h2>
        <span className="text-muted-foreground text-xs">до попереднього заміру</span>
      </div>

      {filledCards.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {filledCards.map(({ config, latest, delta }) => {
            if (!latest) return null;
            const isActive = config.key === activeMetric;
            return (
              <button
                key={config.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectMetric(config.key)}
                className={cn(
                  "bg-card border-border hover:bg-accent/50 focus-visible:ring-ring flex min-w-0 flex-col gap-1.5 rounded-xl border p-4 text-left transition-colors outline-none focus-visible:ring-2",
                  isActive && "border-foreground/50 ring-foreground/15 ring-1"
                )}
              >
                <span className="text-muted-foreground truncate text-xs font-medium">
                  {config.label}
                </span>
                <span className="text-lg font-semibold tracking-tight tabular-nums">
                  {formatMetricValue(latest.value, config.key)}
                </span>
                <span className="text-muted-foreground flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs tabular-nums">
                  <span>{formatShortDateKey(latest.date)}</span>
                  {delta !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatMetricDelta(delta, config.key)}</span>
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {emptyCards.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-xs">Ще без замірів</p>
          <div className="flex flex-wrap gap-2">
            {emptyCards.map(({ config }) => (
              <button
                key={config.key}
                type="button"
                onClick={onAddMeasurement}
                className="bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>{config.label}</span>
                <span aria-hidden="true">—</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

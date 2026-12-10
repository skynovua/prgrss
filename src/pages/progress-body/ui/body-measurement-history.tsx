import { Ellipsis, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";

import {
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui";

import {
  BODY_METRICS,
  type BodyMeasurement,
  formatFullDateKey,
  formatMetricValue,
  HISTORY_PAGE_SIZE,
} from "../model/measurements";

interface BodyMeasurementHistoryProps {
  measurements: readonly BodyMeasurement[];
  deleting: boolean;
  onEdit: (measuredAt: string) => void;
  onDelete: (id: string) => Promise<void>;
}

export function BodyMeasurementHistory({
  measurements,
  deleting,
  onEdit,
  onDelete,
}: BodyMeasurementHistoryProps) {
  const [visibleCount, setVisibleCount] = useState(HISTORY_PAGE_SIZE);
  const [deleteTarget, setDeleteTarget] = useState<BodyMeasurement | null>(null);

  const visibleMeasurements = measurements.slice(0, visibleCount);
  const remaining = measurements.length - visibleMeasurements.length;

  return (
    <section className="flex flex-col gap-3" aria-labelledby="body-history-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="body-history-title" className="text-base font-semibold">
          Історія замірів
        </h2>
        <span className="text-muted-foreground text-xs tabular-nums">{measurements.length}</span>
      </div>

      <div className="flex flex-col gap-2">
        {visibleMeasurements.map((entry) => {
          const filledValues = BODY_METRICS.flatMap((config) => {
            const value = entry[config.key];
            return value === null
              ? []
              : [
                  {
                    key: config.key,
                    label: config.shortLabel,
                    text: formatMetricValue(value, config.key),
                  },
                ];
          });
          const formattedDate = formatFullDateKey(entry.measured_at);
          return (
            <Card key={entry.id} size="sm" className="py-3">
              <CardContent className="flex items-start gap-2">
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <p className="text-sm leading-snug font-semibold">{formattedDate}</p>
                  <dl className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                    {filledValues.map((item) => (
                      <div key={item.key} className="inline-flex items-baseline gap-1">
                        <dt className="text-muted-foreground">{item.label}</dt>
                        <dd className="text-foreground font-medium tabular-nums">{item.text}</dd>
                      </div>
                    ))}
                  </dl>
                  {entry.notes && (
                    <p className="text-muted-foreground text-xs leading-relaxed break-words">
                      {entry.notes}
                    </p>
                  )}
                </div>
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Дії для заміру за ${formattedDate}`}
                      />
                    }
                  >
                    <Ellipsis />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuGroup>
                      <DropdownMenuItem onClick={() => onEdit(entry.measured_at)}>
                        <Pencil /> Редагувати
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setDeleteTarget(entry)}
                      >
                        <Trash2 /> Видалити
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {remaining > 0 && (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => setVisibleCount((count) => count + HISTORY_PAGE_SIZE)}
        >
          Показати ще ({Math.min(remaining, HISTORY_PAGE_SIZE)} із {remaining})
        </Button>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Видалити замір?"
        description={
          deleteTarget
            ? `Запис за ${formatFullDateKey(deleteTarget.measured_at)} буде видалено без можливості відновлення.`
            : ""
        }
        confirmText="Видалити"
        isDestructive
        isLoading={deleting}
        onConfirm={() => {
          if (!deleteTarget) return;
          void onDelete(deleteTarget.id)
            .then(() => setDeleteTarget(null))
            .catch(() => {
              // Помилку показує тост у мутації.
            });
        }}
      />
    </section>
  );
}

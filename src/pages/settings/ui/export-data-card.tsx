import { FileDown, FileJson, FileSpreadsheet, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { withQueryTimeout } from "@/shared/api";
import { toDateKey } from "@/shared/lib";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui";

import {
  fetchExportBodyMeasurements,
  fetchExportBundle,
  fetchExportWorkouts,
} from "../api/export-data";
import {
  buildExportFilename,
  serializeExportBundleToJson,
  serializeMeasurementsToCsv,
  serializeWorkoutsToCsv,
} from "../model/export-data";

type ExportKind = "json" | "workouts-csv" | "measurements-csv";

const EXPORT_TIMEOUT_MS = 30000;

function downloadTextFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const EXPORT_OPTIONS: readonly {
  kind: ExportKind;
  title: string;
  description: string;
  icon: typeof FileJson;
}[] = [
  {
    kind: "json",
    title: "Повний архів (JSON)",
    description: "Тренування, підходи та заміри тіла",
    icon: FileJson,
  },
  {
    kind: "workouts-csv",
    title: "Тренування (CSV)",
    description: "Таблиця підходів для Excel і Google Sheets",
    icon: FileSpreadsheet,
  },
  {
    kind: "measurements-csv",
    title: "Заміри тіла (CSV)",
    description: "Вага, відсоток жиру та обхвати",
    icon: FileSpreadsheet,
  },
];

export function ExportDataCard() {
  const [activeExport, setActiveExport] = useState<ExportKind | null>(null);

  const handleExport = async (kind: ExportKind) => {
    if (activeExport !== null) return;
    setActiveExport(kind);
    const dateKey = toDateKey(new Date());

    try {
      if (kind === "json") {
        const bundle = await withQueryTimeout(fetchExportBundle, EXPORT_TIMEOUT_MS);
        if (bundle.workouts.length === 0 && bundle.bodyMeasurements.length === 0) {
          toast("Немає даних для експорту");
          return;
        }
        downloadTextFile(
          serializeExportBundleToJson(bundle),
          buildExportFilename("prgrss-backup", "json", dateKey),
          "application/json;charset=utf-8"
        );
        toast.success("Архів JSON завантажено");
        return;
      }

      if (kind === "workouts-csv") {
        const workouts = await withQueryTimeout(fetchExportWorkouts, EXPORT_TIMEOUT_MS);
        if (workouts.length === 0) {
          toast("Немає завершених тренувань для експорту");
          return;
        }
        downloadTextFile(
          serializeWorkoutsToCsv(workouts),
          buildExportFilename("prgrss-workouts", "csv", dateKey),
          "text/csv;charset=utf-8"
        );
        toast.success("Тренування експортовано в CSV");
        return;
      }

      const measurements = await withQueryTimeout(fetchExportBodyMeasurements, EXPORT_TIMEOUT_MS);
      if (measurements.length === 0) {
        toast("Немає замірів тіла для експорту");
        return;
      }
      downloadTextFile(
        serializeMeasurementsToCsv(measurements),
        buildExportFilename("prgrss-measurements", "csv", dateKey),
        "text/csv;charset=utf-8"
      );
      toast.success("Заміри тіла експортовано в CSV");
    } catch {
      toast.error("Не вдалося експортувати дані", {
        description: "Перевір з’єднання та спробуй ще раз.",
      });
    } finally {
      setActiveExport(null);
    }
  };

  return (
    <Card className="gap-3 p-0">
      <CardHeader className="px-4 pt-4">
        <CardTitle className="flex items-center gap-2">
          <FileDown className="text-muted-foreground size-4" aria-hidden="true" />
          Експорт даних
        </CardTitle>
        <CardDescription>
          Завантаж копію завершених тренувань і замірів на пристрій.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 p-4 pt-0">
        {EXPORT_OPTIONS.map(({ kind, title, description, icon: Icon }) => {
          const isLoading = activeExport === kind;
          return (
            <button
              key={kind}
              type="button"
              disabled={activeExport !== null}
              onClick={() => void handleExport(kind)}
              className="hover:bg-muted/70 focus-visible:ring-ring flex min-h-14 w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-60"
            >
              <div className="bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-full">
                {isLoading ? (
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                ) : (
                  <Icon className="size-4" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{title}</p>
                <p className="text-muted-foreground mt-0.5 text-xs">{description}</p>
              </div>
            </button>
          );
        })}
      </CardContent>
    </Card>
  );
}

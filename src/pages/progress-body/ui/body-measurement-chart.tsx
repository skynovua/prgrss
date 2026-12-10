import { ArrowDownRight, ArrowUpRight, Minus, Plus } from "lucide-react";
import { useMemo } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  ToggleGroup,
  ToggleGroupItem,
} from "@/shared/ui";

import {
  BODY_METRIC_MAP,
  BODY_PERIODS,
  type BodyMetricKey,
  type BodyPeriod,
  formatFullDateKey,
  formatMetricDelta,
  formatMetricNumber,
  formatMetricValue,
  formatShortDateKey,
  type MetricSeries,
} from "../model/measurements";

const axisDateFormatter = new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "short" });
const tooltipDateFormatter = new Intl.DateTimeFormat("uk-UA", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

function getYAxisDomain(min: number, max: number, decimals: 1 | 2): [number, number] {
  if (min === max) {
    const pad = decimals === 2 ? Math.max(0.5, min * 0.01) : 1;
    return [
      Math.max(0, Number((min - pad).toFixed(decimals))),
      Number((max + pad).toFixed(decimals)),
    ];
  }
  const pad = (max - min) * 0.15;
  return [
    Math.max(0, Number((min - pad).toFixed(decimals))),
    Number((max + pad).toFixed(decimals)),
  ];
}

interface BodyMeasurementChartProps {
  metric: BodyMetricKey;
  period: BodyPeriod;
  series: MetricSeries;
  onPeriodChange: (period: BodyPeriod) => void;
  onAddMeasurement: () => void;
}

export function BodyMeasurementChart({
  metric,
  period,
  series,
  onPeriodChange,
  onAddMeasurement,
}: BodyMeasurementChartProps) {
  const config = BODY_METRIC_MAP[metric];
  const chartData = useMemo(
    () =>
      series.points.map((point) => ({
        ...point,
        timestamp: new Date(`${point.date}T12:00:00`).getTime(),
      })),
    [series.points]
  );

  const DeltaIcon =
    series.delta === null || series.delta === 0
      ? Minus
      : series.delta > 0
        ? ArrowUpRight
        : ArrowDownRight;

  return (
    <Card className="gap-4 py-5">
      <CardHeader className="gap-3 px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <CardTitle>{config.label}</CardTitle>
            {series.latest && (
              <p className="text-2xl font-medium tracking-tight tabular-nums">
                {formatMetricValue(series.latest.value, metric)}
              </p>
            )}
          </div>
          {series.delta !== null && (
            <div className="flex min-w-0 flex-col items-start gap-1 sm:items-end">
              <p className="text-muted-foreground inline-flex items-center gap-1 text-sm tabular-nums">
                <DeltaIcon className="size-4 shrink-0" aria-hidden="true" />
                <span>{formatMetricDelta(series.delta, metric)}</span>
              </p>
              <p className="text-muted-foreground text-xs sm:text-right">
                від першого запису за період
              </p>
            </div>
          )}
        </div>
        <div className="scrollbar-none overflow-x-auto">
          <ToggleGroup
            value={[period]}
            spacing={1}
            aria-label="Період графіка замірів"
            onValueChange={(values) => {
              const next = BODY_PERIODS.find((entry) => entry.value === values[0]);
              if (next) onPeriodChange(next.value);
            }}
          >
            {BODY_PERIODS.map((entry) => (
              <ToggleGroupItem key={entry.value} value={entry.value}>
                {entry.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </CardHeader>

      <CardContent className="flex min-w-0 flex-col gap-3 px-5">
        {series.points.length >= 2 && series.min !== null && series.max !== null ? (
          <ResponsiveContainer width="100%" height={200} minWidth={0}>
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 10, bottom: 0, left: -12 }}
              accessibilityLayer
            >
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis
                dataKey="timestamp"
                type="number"
                scale="time"
                domain={["dataMin", "dataMax"]}
                axisLine={false}
                tickLine={false}
                tickMargin={10}
                minTickGap={24}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                tickFormatter={(value) => axisDateFormatter.format(new Date(Number(value)))}
              />
              <YAxis
                width={54}
                domain={getYAxisDomain(series.min, series.max, config.decimals)}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                tickFormatter={(value: number) => formatMetricNumber(value, config.decimals)}
              />
              <Tooltip
                itemStyle={{ color: "var(--popover-foreground)" }}
                contentStyle={{
                  background: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: 12,
                  fontSize: 12,
                  color: "var(--popover-foreground)",
                }}
                labelFormatter={(value) => tooltipDateFormatter.format(new Date(Number(value)))}
                formatter={(value) => [formatMetricValue(Number(value), metric), config.label]}
              />
              <Line
                type="linear"
                dataKey="value"
                stroke="var(--chart-1)"
                strokeWidth={2}
                dot={{ r: 3, fill: "var(--chart-1)", strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : series.points.length === 1 && series.latest ? (
          <div className="bg-muted/50 flex flex-col items-start gap-3 rounded-xl p-4">
            <p className="text-muted-foreground text-sm">
              Один запис за {formatFullDateKey(series.latest.date)}. Додай ще один замір, щоб
              побачити графік.
            </p>
            <div className="flex flex-wrap gap-2">
              {series.hasAnyOutsidePeriod && period !== "all" && (
                <Button variant="outline" size="sm" onClick={() => onPeriodChange("all")}>
                  Подивитися за весь час
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={onAddMeasurement}>
                <Plus data-icon="inline-start" /> Додати замір
              </Button>
            </div>
          </div>
        ) : (
          <div className="bg-muted/50 flex flex-col items-start gap-3 rounded-xl p-4">
            <p className="text-muted-foreground text-sm">
              За обраний період немає записів для показника «{config.label}».
            </p>
            <div className="flex flex-wrap gap-2">
              {series.hasAnyOutsidePeriod && period !== "all" ? (
                <Button variant="outline" size="sm" onClick={() => onPeriodChange("all")}>
                  Подивитися за весь час
                </Button>
              ) : (
                <Button variant="secondary" size="sm" onClick={onAddMeasurement}>
                  <Plus data-icon="inline-start" /> Додати замір
                </Button>
              )}
            </div>
          </div>
        )}
      </CardContent>

      {series.points.length >= 2 &&
        series.min !== null &&
        series.max !== null &&
        series.first &&
        series.latest && (
          <CardFooter className="px-5">
            <p className="text-muted-foreground text-xs tabular-nums">
              Мін {formatMetricValue(series.min, metric)} · Макс{" "}
              {formatMetricValue(series.max, metric)} · {formatShortDateKey(series.first.date)} —{" "}
              {formatShortDateKey(series.latest.date)} ({series.points.length})
            </p>
          </CardFooter>
        )}
    </Card>
  );
}

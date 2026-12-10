import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Award, Plus, Ruler } from "lucide-react";
import { useMemo } from "react";

import { ProgressSectionSwitch } from "@/entities/progress";
import { useTodayKey } from "@/shared/lib";
import {
  Button,
  buttonVariants,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  PageError,
  PageHeader,
  RefreshNotice,
} from "@/shared/ui";

import {
  type BodyProgressSearch,
  buildMetricSeries,
  DEFAULT_BODY_PERIOD,
  formatFullDateKey,
  resolveActiveMetric,
  sortMeasurementsDesc,
  summarizeMetricCards,
} from "../model/measurements";
import {
  useBodyMeasurements,
  useDeleteBodyMeasurement,
  useSaveBodyMeasurement,
} from "../model/use-body-measurements";
import { BodyMeasurementChart } from "./body-measurement-chart";
import { BodyMeasurementForm } from "./body-measurement-form";
import { BodyMeasurementHistory } from "./body-measurement-history";
import { BodyMetricCards } from "./body-metric-cards";
import { ProgressBodyLoading } from "./progress-body-loading";

export default function ProgressBodyPage() {
  const search = useSearch({ from: "/app/progress/body" });
  const navigate = useNavigate({ from: "/progress/body" });
  const todayKey = useTodayKey();
  const query = useBodyMeasurements();
  const saveMutation = useSaveBodyMeasurement();
  const deleteMutation = useDeleteBodyMeasurement();

  const measurements = useMemo(() => sortMeasurementsDesc(query.data ?? []), [query.data]);
  const existingByDate = useMemo(
    () => new Map(measurements.map((item) => [item.measured_at, item])),
    [measurements]
  );
  const cards = useMemo(() => summarizeMetricCards(measurements), [measurements]);
  const activeMetric = resolveActiveMetric(search.metric, cards);
  const period = search.period ?? DEFAULT_BODY_PERIOD;
  const series = useMemo(
    () => buildMetricSeries(measurements, activeMetric, period, todayKey),
    [activeMetric, measurements, period, todayKey]
  );

  const viewSearch: BodyProgressSearch = {
    metric: search.metric,
    period: search.period,
  };
  const updateViewSearch = (next: BodyProgressSearch) => {
    void navigate({ search: next, replace: true, resetScroll: false });
  };
  const openNewForm = () => {
    void navigate({ search: { ...viewSearch, new: true } });
  };
  const openEditForm = (measuredAt: string) => {
    void navigate({ search: { ...viewSearch, edit: measuredAt } });
  };
  const closeForm = () => {
    void navigate({ search: viewSearch, replace: true });
  };

  if (query.isPending && query.fetchStatus !== "paused") {
    return <ProgressBodyLoading onRetry={() => void query.refetch()} />;
  }

  if (query.isPending && query.fetchStatus === "paused") {
    return (
      <div className="flex flex-1 flex-col gap-6 px-5 pb-6 md:px-8">
        <ProgressBodyHeader />
        <ProgressSectionSwitch active="body" />
        <PageError
          title="Немає з’єднання"
          description="Заміри тіла завантажаться, коли з’єднання відновиться."
        />
      </div>
    );
  }

  if (!query.data) {
    return (
      <div className="flex flex-1 flex-col gap-6 px-5 pb-6 md:px-8">
        <ProgressBodyHeader />
        <ProgressSectionSwitch active="body" />
        <PageError title="Заміри не завантажилися" onRetry={() => void query.refetch()} />
      </div>
    );
  }

  if (search.edit) {
    const editingRecord = existingByDate.get(search.edit) ?? null;
    if (!editingRecord) {
      return (
        <div className="flex flex-1 flex-col gap-4 px-5 py-6 md:px-8">
          <PageError
            title="Замір не знайдено"
            description={`Запису за ${formatFullDateKey(search.edit)} немає або його видалено.`}
          />
          <Button variant="outline" className="w-fit" onClick={closeForm}>
            До замірів
          </Button>
        </div>
      );
    }
    return (
      <BodyMeasurementForm
        key={editingRecord.id}
        todayKey={todayKey}
        editingRecord={editingRecord}
        existingByDate={existingByDate}
        cards={cards}
        saving={saveMutation.isPending}
        deleting={deleteMutation.isPending}
        onSave={async (payload, targetId) => {
          await saveMutation.mutateAsync({ payload, targetId });
        }}
        onDelete={(id) => deleteMutation.mutateAsync(id)}
        onBack={closeForm}
      />
    );
  }

  if (search.new) {
    return (
      <BodyMeasurementForm
        key="new"
        todayKey={todayKey}
        editingRecord={null}
        existingByDate={existingByDate}
        cards={cards}
        saving={saveMutation.isPending}
        deleting={deleteMutation.isPending}
        onSave={async (payload, targetId) => {
          await saveMutation.mutateAsync({ payload, targetId });
        }}
        onBack={closeForm}
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-6 px-5 pb-6 md:px-8">
      <ProgressBodyHeader onAdd={openNewForm} />
      <ProgressSectionSwitch active="body" />
      {query.isError && <RefreshNotice onRetry={() => void query.refetch()} />}

      {measurements.length === 0 ? (
        <Empty className="px-0 py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Ruler />
            </EmptyMedia>
            <EmptyTitle>Поки немає замірів тіла</EmptyTitle>
            <EmptyDescription>
              Записуй вагу, відсоток жиру чи обхвати у зручному темпі — тут з’явиться динаміка.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="primary" onClick={openNewForm}>
              <Plus data-icon="inline-start" /> Додати перший замір
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-6">
          <BodyMeasurementChart
            metric={activeMetric}
            period={period}
            series={series}
            onPeriodChange={(nextPeriod) =>
              updateViewSearch({
                metric: search.metric,
                period: nextPeriod === DEFAULT_BODY_PERIOD ? undefined : nextPeriod,
              })
            }
            onAddMeasurement={openNewForm}
          />
          <BodyMetricCards
            cards={cards}
            activeMetric={activeMetric}
            onSelectMetric={(nextMetric) =>
              updateViewSearch({ metric: nextMetric, period: search.period })
            }
            onAddMeasurement={openNewForm}
          />
          <BodyMeasurementHistory
            measurements={measurements}
            deleting={deleteMutation.isPending}
            onEdit={openEditForm}
            onDelete={(id) => deleteMutation.mutateAsync(id)}
          />
        </div>
      )}
    </div>
  );
}

function ProgressBodyHeader({ onAdd }: { onAdd?: () => void }) {
  return (
    <PageHeader className="justify-between gap-3">
      <h1 className="text-xl font-medium tracking-tight">Статистика</h1>
      <div className="flex items-center gap-1">
        {onAdd && (
          <Button size="icon" variant="secondary" aria-label="Додати замір" onClick={onAdd}>
            <Plus />
          </Button>
        )}
        <Link
          to="/achievements"
          className={buttonVariants({ variant: "ghost", size: "icon" })}
          aria-label="Досягнення"
        >
          <Award />
        </Link>
      </div>
    </PageHeader>
  );
}

import { useBlocker } from "@tanstack/react-router";
import { ArrowLeft, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  Button,
  ConfirmDialog,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  PageHeader,
  Textarea,
} from "@/shared/ui";

import {
  BODY_METRICS,
  BODY_NOTES_MAX_LENGTH,
  type BodyMeasurement,
  type BodyMeasurementField,
  type BodyMeasurementPayload,
  type BodyMetricKey,
  createFormValues,
  formatFullDateKey,
  formatInputNumber,
  isValidDateKey,
  type MeasurementFormValues,
  mergeExistingIntoForm,
  type MetricCardSummary,
  validateMeasurementForm,
} from "../model/measurements";

const PRIMARY_METRICS = BODY_METRICS.filter((metric) => metric.group === "primary");
const CIRCUMFERENCE_METRICS = BODY_METRICS.filter((metric) => metric.group === "circumference");

interface BodyMeasurementFormProps {
  todayKey: string;
  editingRecord: BodyMeasurement | null;
  existingByDate: ReadonlyMap<string, BodyMeasurement>;
  cards: readonly MetricCardSummary[];
  saving: boolean;
  deleting: boolean;
  onSave: (payload: BodyMeasurementPayload, targetId: string | null) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onBack: () => void;
}

export function BodyMeasurementForm({
  todayKey,
  editingRecord,
  existingByDate,
  cards,
  saving,
  deleting,
  onSave,
  onDelete,
  onBack,
}: BodyMeasurementFormProps) {
  const initialRecord = editingRecord ?? existingByDate.get(todayKey) ?? null;
  const [initialSnapshot] = useState(() =>
    JSON.stringify(createFormValues(initialRecord, todayKey))
  );
  const [values, setValues] = useState<MeasurementFormValues>(() =>
    createFormValues(initialRecord, todayKey)
  );
  const [touchedFields, setTouchedFields] = useState<Set<BodyMeasurementField>>(() => new Set());
  const [errors, setErrors] = useState<Partial<Record<BodyMeasurementField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [closeRequested, setCloseRequested] = useState(false);
  const [deleteRequested, setDeleteRequested] = useState(false);
  const allowExit = useRef(false);

  const busy = saving || deleting;
  const currentSnapshot = useMemo(() => JSON.stringify(values), [values]);
  const isDirty = currentSnapshot !== initialSnapshot;
  const occupiedRecord = !editingRecord ? (existingByDate.get(values.measuredAt) ?? null) : null;
  const isUpdating = Boolean(editingRecord || occupiedRecord);

  const placeholders = useMemo(
    () =>
      Object.fromEntries(
        cards.map((card) => [card.config.key, formatInputNumber(card.latest?.value ?? null)])
      ) as Record<BodyMetricKey, string>,
    [cards]
  );

  const blocker = useBlocker({
    shouldBlockFn: () => (isDirty || busy) && !allowExit.current,
    enableBeforeUnload: () => (isDirty || busy) && !allowExit.current,
    disabled: !isDirty && !busy,
    withResolver: true,
  });
  const blockerRef = useRef(blocker);
  useEffect(() => {
    blockerRef.current = blocker;
  }, [blocker]);

  const closeForm = () => {
    allowExit.current = true;
    if (blockerRef.current.status === "blocked") blockerRef.current.reset();
    onBack();
  };

  const clearFieldError = (field: BodyMeasurementField) => {
    setFormError(null);
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleDateChange = (nextDate: string) => {
    clearFieldError("measuredAt");
    if (editingRecord) {
      setValues((current) => ({ ...current, measuredAt: nextDate }));
      return;
    }
    const existing = existingByDate.get(nextDate) ?? null;
    setValues((current) => mergeExistingIntoForm(current, touchedFields, existing, nextDate));
  };

  const handleFieldChange = (field: BodyMetricKey | "notes", nextValue: string) => {
    clearFieldError(field);
    setTouchedFields((current) => {
      if (current.has(field)) return current;
      const next = new Set(current);
      next.add(field);
      return next;
    });
    setValues((current) => ({ ...current, [field]: nextValue }));
  };

  const renderMetricInput = (metric: (typeof BODY_METRICS)[number]) => {
    const inputId = `measurement-${metric.key}`;
    const error = errors[metric.key];
    return (
      <Field key={metric.key} className="min-w-0" data-invalid={Boolean(error) || undefined}>
        <FieldLabel htmlFor={inputId}>
          {metric.label}, {metric.unit}
        </FieldLabel>
        <Input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder={placeholders[metric.key] || "—"}
          value={values[metric.key]}
          aria-invalid={Boolean(error) || undefined}
          onChange={(event) => handleFieldChange(metric.key, event.target.value)}
        />
        {error && <FieldError>{error}</FieldError>}
      </Field>
    );
  };

  return (
    <div className="flex flex-1 flex-col gap-6 px-5 pb-8 md:px-8">
      <PageHeader className="flex items-center gap-3">
        <Button
          variant="secondary"
          size="icon"
          className="rounded-full"
          disabled={busy}
          aria-label="Повернутися до замірів"
          onClick={() => (isDirty ? setCloseRequested(true) : onBack())}
        >
          <ArrowLeft />
        </Button>
        <h1 className="text-xl font-medium tracking-tight">
          {editingRecord ? "Редагування заміру" : "Новий замір"}
        </h1>
      </PageHeader>

      <form
        noValidate
        className="flex flex-col gap-6"
        aria-busy={busy}
        inert={busy}
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          const result = validateMeasurementForm(values, {
            todayKey,
            editingId: editingRecord?.id ?? null,
            existingByDate,
          });
          if (!result.ok) {
            setErrors(result.errors);
            setFormError(result.formError);
            return;
          }
          try {
            await onSave(result.payload, result.targetId);
            closeForm();
          } catch {
            // Помилку показує тост у мутації; введені дані зберігаються у формі.
          }
        }}
      >
        <FieldGroup className="gap-4">
          <Field data-invalid={Boolean(errors.measuredAt) || undefined}>
            <FieldLabel htmlFor="measurement-date">Дата</FieldLabel>
            <Input
              id="measurement-date"
              type="date"
              max={todayKey}
              value={values.measuredAt}
              aria-invalid={Boolean(errors.measuredAt) || undefined}
              onChange={(event) => handleDateChange(event.target.value)}
            />
            {errors.measuredAt && <FieldError>{errors.measuredAt}</FieldError>}
          </Field>

          {occupiedRecord && isValidDateKey(values.measuredAt) && (
            <p
              role="status"
              className="bg-muted text-muted-foreground rounded-xl px-4 py-3 text-sm"
            >
              За {formatFullDateKey(values.measuredAt)} вже є замір — збереження оновить його.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">{PRIMARY_METRICS.map(renderMetricInput)}</div>
        </FieldGroup>

        <section className="flex flex-col gap-3" aria-labelledby="circumferences-title">
          <div>
            <h2 id="circumferences-title" className="text-base font-semibold">
              Обхвати
            </h2>
            <p className="text-muted-foreground text-xs">
              Усі поля необов’язкові — заповнюй лише те, що міряв.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {CIRCUMFERENCE_METRICS.map(renderMetricInput)}
          </div>
        </section>

        <Field data-invalid={Boolean(errors.notes) || undefined}>
          <div className="flex items-baseline justify-between gap-2">
            <FieldLabel htmlFor="measurement-notes">Нотатка</FieldLabel>
            <span className="text-muted-foreground text-xs tabular-nums">
              {values.notes.trim().length}/{BODY_NOTES_MAX_LENGTH}
            </span>
          </div>
          <Textarea
            id="measurement-notes"
            rows={3}
            maxLength={BODY_NOTES_MAX_LENGTH}
            placeholder="Наприклад, зранку натще"
            value={values.notes}
            aria-invalid={Boolean(errors.notes) || undefined}
            onChange={(event) => handleFieldChange("notes", event.target.value)}
          />
          {errors.notes && <FieldError>{errors.notes}</FieldError>}
        </Field>

        {formError && (
          <p role="alert" className="text-destructive text-sm">
            {formError}
          </p>
        )}

        <div className="flex flex-col gap-3">
          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
            {saving ? "Зберігаю…" : isUpdating ? "Оновити замір" : "Зберегти замір"}
          </Button>
          {editingRecord && onDelete && (
            <Button
              type="button"
              variant="outline"
              className="text-destructive hover:text-destructive w-full"
              disabled={busy}
              onClick={() => setDeleteRequested(true)}
            >
              <Trash2 data-icon="inline-start" /> Видалити замір
            </Button>
          )}
        </div>
      </form>

      <ConfirmDialog
        open={closeRequested || blocker.status === "blocked"}
        onOpenChange={(open) => {
          if (!open) {
            setCloseRequested(false);
            if (blocker.status === "blocked") blocker.reset();
          }
        }}
        title="Вийти без збереження?"
        description="Зміни в замірі буде втрачено."
        confirmText="Вийти"
        isDestructive
        isLoading={busy}
        onConfirm={() => {
          if (blocker.status === "blocked") blocker.proceed();
          else closeForm();
        }}
      />

      {editingRecord && onDelete && (
        <ConfirmDialog
          open={deleteRequested}
          onOpenChange={setDeleteRequested}
          title="Видалити замір?"
          description={`Запис за ${formatFullDateKey(editingRecord.measured_at)} буде видалено без можливості відновлення.`}
          confirmText="Видалити"
          isDestructive
          isLoading={deleting}
          onConfirm={() => {
            allowExit.current = true;
            void onDelete(editingRecord.id)
              .then(() => {
                setDeleteRequested(false);
                closeForm();
              })
              .catch(() => {
                allowExit.current = false;
                // Помилку показує тост у мутації.
              });
          }}
        />
      )}
    </div>
  );
}

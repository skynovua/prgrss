import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildMetricSeries,
  createFormValues,
  formatMetricDelta,
  formatMetricValue,
  mergeExistingIntoForm,
  resolveActiveMetric,
  summarizeMetricCards,
  validateBodyProgressSearch,
  validateMeasurementForm,
} from "./measurements.ts";

const row = (measured_at, overrides = {}) => ({
  id: `id-${measured_at}`,
  user_id: "user-1",
  measured_at,
  body_weight: null,
  body_fat: null,
  chest: null,
  waist: null,
  hips: null,
  arms: null,
  legs: null,
  notes: null,
  created_at: `${measured_at}T08:00:00Z`,
  updated_at: `${measured_at}T08:00:00Z`,
  ...overrides,
});

test("validateBodyProgressSearch валідує метрику, період, реальні дати й пріоритет edit > new", () => {
  assert.deepEqual(
    validateBodyProgressSearch({
      metric: "waist",
      period: "1y",
      edit: "2026-12-08",
      new: true,
    }),
    { metric: "waist", period: "1y", edit: "2026-12-08" }
  );
  assert.deepEqual(validateBodyProgressSearch({ edit: "2026-02-30", new: "true" }), {
    metric: undefined,
    period: undefined,
    new: true,
  });
  assert.deepEqual(validateBodyProgressSearch({ metric: "toString", period: "7d" }), {
    metric: undefined,
    period: undefined,
  });
});

test("summarizeMetricCards і resolveActiveMetric коректно рахують часткові заміри без похибок float", () => {
  const rows = [
    row("2026-10-01", { body_weight: 80.2, waist: 85 }),
    row("2026-12-05", { body_weight: 79.6 }),
    row("2026-12-08", { body_weight: 79.4 }),
  ];
  const cards = summarizeMetricCards(rows);
  const weight = cards.find((item) => item.config.key === "body_weight");
  const waist = cards.find((item) => item.config.key === "waist");
  const chest = cards.find((item) => item.config.key === "chest");

  assert.deepEqual(weight?.latest, { value: 79.4, date: "2026-12-08" });
  assert.equal(weight?.delta, -0.2);
  assert.deepEqual(waist?.latest, { value: 85, date: "2026-10-01" });
  assert.equal(waist?.delta, null);
  assert.equal(chest?.latest, null);

  assert.equal(resolveActiveMetric(undefined, cards), "body_weight");
  assert.equal(
    resolveActiveMetric(
      undefined,
      summarizeMetricCards([row("2026-12-01", { chest: 102, arms: 38 })])
    ),
    "chest"
  );
  assert.equal(resolveActiveMetric("arms", cards), "arms");
});

test("buildMetricSeries фільтрує за періодом і позначає наявність старіших записів", () => {
  const rows = [
    row("2026-01-10", { body_weight: 84 }),
    row("2026-11-15", { body_weight: 80.5 }),
    row("2026-12-08", { body_weight: 79.25 }),
  ];

  const monthSeries = buildMetricSeries(rows, "body_weight", "30d", "2026-12-08");
  assert.equal(monthSeries.points.length, 2);
  assert.equal(monthSeries.delta, -1.25);
  assert.equal(monthSeries.hasAnyOutsidePeriod, true);
  assert.equal(monthSeries.min, 79.25);
  assert.equal(monthSeries.max, 80.5);

  const allSeries = buildMetricSeries(rows, "body_weight", "all", "2026-12-08");
  assert.equal(allSeries.points.length, 3);
  assert.equal(allSeries.delta, -4.75);
  assert.equal(allSeries.hasAnyOutsidePeriod, false);

  const single = buildMetricSeries(
    [row("2026-12-08", { waist: 83 })],
    "waist",
    "90d",
    "2026-12-08"
  );
  assert.equal(single.points.length, 1);
  assert.equal(single.delta, null);
});

test("mergeExistingIntoForm підставляє наявні дані за дату й не затирає змінені поля", () => {
  const yesterday = row("2026-12-07", { body_weight: 79.5, waist: 84, notes: "Натще" });
  const initial = { ...createFormValues(null, "2026-12-08"), waist: "83,2" };
  const touched = new Set(["waist"]);

  const merged = mergeExistingIntoForm(initial, touched, yesterday, "2026-12-07");
  assert.equal(merged.measuredAt, "2026-12-07");
  assert.equal(merged.body_weight, "79,5");
  assert.equal(merged.waist, "83,2");
  assert.equal(merged.notes, "Натще");

  const movedToEmpty = mergeExistingIntoForm(merged, touched, null, "2026-12-06");
  assert.equal(movedToEmpty.body_weight, "");
  assert.equal(movedToEmpty.waist, "83,2");
  assert.equal(movedToEmpty.notes, "");
});

test("validateMeasurementForm підтримує кому, відхиляє майбутні дати, порожні форми та конфлікт при редагуванні", () => {
  const existing = row("2026-12-07", { body_weight: 79.5 });
  const another = row("2026-12-05", { body_weight: 80 });
  const existingByDate = new Map([
    [existing.measured_at, existing],
    [another.measured_at, another],
  ]);

  const validUpdateOnCreate = validateMeasurementForm(
    { ...createFormValues(null, "2026-12-07"), body_weight: "79,45", waist: "83,5", notes: " ОК " },
    { todayKey: "2026-12-08", editingId: null, existingByDate }
  );
  assert.equal(validUpdateOnCreate.ok, true);
  if (validUpdateOnCreate.ok) {
    assert.equal(validUpdateOnCreate.targetId, existing.id);
    assert.equal(validUpdateOnCreate.payload.body_weight, 79.45);
    assert.equal(validUpdateOnCreate.payload.waist, 83.5);
    assert.equal(validUpdateOnCreate.payload.notes, "ОК");
  }

  const editConflict = validateMeasurementForm(
    { ...createFormValues(existing, "2026-12-07"), measuredAt: "2026-12-05" },
    { todayKey: "2026-12-08", editingId: existing.id, existingByDate }
  );
  assert.equal(editConflict.ok, false);
  if (!editConflict.ok) assert.ok(editConflict.errors.measuredAt);

  const futureDate = validateMeasurementForm(
    { ...createFormValues(null, "2026-12-09"), body_weight: "80" },
    { todayKey: "2026-12-08", editingId: null, existingByDate }
  );
  assert.equal(futureDate.ok, false);
  if (!futureDate.ok) assert.ok(futureDate.errors.measuredAt);

  const emptyMetrics = validateMeasurementForm(
    { ...createFormValues(null, "2026-12-08"), notes: "Без чисел" },
    { todayKey: "2026-12-08", editingId: null, existingByDate }
  );
  assert.equal(emptyMetrics.ok, false);
  if (!emptyMetrics.ok) assert.ok(emptyMetrics.formError);

  const tooManyDecimals = validateMeasurementForm(
    { ...createFormValues(null, "2026-12-08"), waist: "83,45", body_fat: "0,5" },
    { todayKey: "2026-12-08", editingId: null, existingByDate }
  );
  assert.equal(tooManyDecimals.ok, false);
  if (!tooManyDecimals.ok) {
    assert.ok(tooManyDecimals.errors.waist);
    assert.ok(tooManyDecimals.errors.body_fat);
  }
});

test("formatMetricValue і formatMetricDelta форматують нейтрально з типографським мінусом", () => {
  assert.equal(formatMetricValue(79.45, "body_weight"), "79,45\u00a0кг");
  assert.equal(formatMetricDelta(-0.2, "body_weight"), "−0,2\u00a0кг");
  assert.equal(formatMetricDelta(1.5, "chest"), "+1,5\u00a0см");
  assert.equal(formatMetricDelta(0, "waist"), "0\u00a0см");
});

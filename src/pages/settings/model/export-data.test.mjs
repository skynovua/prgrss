import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildExportFilename,
  computeDurationMinutes,
  escapeCsvCell,
  serializeExportBundleToJson,
  serializeMeasurementsToCsv,
  serializeWorkoutsToCsv,
} from "./export-data.ts";

describe("export-data model", () => {
  it("екранує лапки, коми, переноси рядків і нейтралізує формули CSV", () => {
    assert.equal(escapeCsvCell(null), "");
    assert.equal(escapeCsvCell(undefined), "");
    assert.equal(escapeCsvCell(82.5), "82.5");
    assert.equal(escapeCsvCell(-2.5), "-2.5");
    assert.equal(escapeCsvCell(true), "true");
    assert.equal(escapeCsvCell('Жим "лежачи", пауза'), '"Жим ""лежачи"", пауза"');
    assert.equal(escapeCsvCell("рядок 1\nрядок 2"), '"рядок 1\nрядок 2"');
    assert.equal(escapeCsvCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
    assert.equal(escapeCsvCell("+10 кг"), "'+10 кг");
    assert.equal(escapeCsvCell("-боліло плече"), "'-боліло плече");
    assert.equal(escapeCsvCell("@mention"), "'@mention");
  });

  it("серіалізує тренування в CSV із UTF-8 BOM і не губить сесії без підходів", () => {
    const csv = serializeWorkoutsToCsv([
      {
        id: "w1",
        name: "Верх",
        startedAt: "2026-12-10T10:00:00Z",
        finishedAt: "2026-12-10T10:45:00Z",
        durationMin: 45,
        notes: null,
        sets: [
          {
            exerciseId: "e1",
            exerciseName: "Жим лежачи",
            muscleGroup: "chest",
            equipment: "barbell",
            setNumber: 1,
            isWarmup: true,
            weightKg: 40,
            reps: 10,
            rpe: null,
            durationS: null,
            notes: "легко, техніка",
          },
        ],
      },
      {
        id: "w2",
        name: "Нотатка",
        startedAt: "2026-12-09T09:00:00Z",
        finishedAt: "2026-12-09T09:10:00Z",
        durationMin: 10,
        notes: "=check",
        sets: [],
      },
    ]);

    assert.equal(csv.startsWith("\uFEFF"), true);
    const lines = csv.slice(1).trimEnd().split("\r\n");
    assert.equal(lines.length, 3);
    assert.equal(
      lines[1],
      'w1,2026-12-10T10:00:00Z,2026-12-10T10:45:00Z,45,Верх,,Жим лежачи,chest,barbell,1,true,40,10,,,"легко, техніка"'
    );
    assert.equal(
      lines[2],
      "w2,2026-12-09T09:00:00Z,2026-12-09T09:10:00Z,10,Нотатка,'=check,,,,,,,,,,"
    );
  });

  it("серіалізує заміри тіла в CSV та повний архів у JSON", () => {
    const measurements = [
      {
        measuredAt: "2026-12-10",
        bodyWeightKg: 81.4,
        bodyFatPct: 14.2,
        chestCm: 104,
        waistCm: 82,
        hipsCm: null,
        armsCm: 38.5,
        legsCm: null,
        notes: "зранку",
      },
    ];

    const csv = serializeMeasurementsToCsv(measurements);
    const lines = csv.slice(1).trimEnd().split("\r\n");
    assert.deepEqual(lines, [
      "measured_at,body_weight_kg,body_fat_pct,chest_cm,waist_cm,hips_cm,arms_cm,legs_cm,notes",
      "2026-12-10,81.4,14.2,104,82,,38.5,,зранку",
    ]);

    const bundle = {
      version: 1,
      exportedAt: "2026-12-10T18:00:00.000Z",
      workouts: [],
      bodyMeasurements: measurements,
    };
    assert.deepEqual(JSON.parse(serializeExportBundleToJson(bundle)), bundle);
  });

  it("обчислює тривалість і формує імена файлів", () => {
    assert.equal(computeDurationMinutes("2026-12-10T10:00:00Z", "2026-12-10T10:52:40Z"), 53);
    assert.equal(computeDurationMinutes("2026-12-10T11:00:00Z", "2026-12-10T10:00:00Z"), 0);
    assert.equal(computeDurationMinutes(null, "2026-12-10T10:00:00Z"), null);
    assert.equal(
      buildExportFilename("prgrss-backup", "json", "2026-12-10"),
      "prgrss-backup-2026-12-10.json"
    );
    assert.equal(
      buildExportFilename("prgrss-workouts", "csv", "2026-12-10"),
      "prgrss-workouts-2026-12-10.csv"
    );
  });
});

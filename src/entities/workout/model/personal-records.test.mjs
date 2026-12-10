import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  formatExerciseRecordContext,
  formatNewRecordsSummary,
  formatPersonalRecordDelta,
  formatPersonalRecordValue,
  groupWorkoutPersonalRecords,
  isPersonalRecordType,
} from "./personal-records.ts";

describe("personal-records model", () => {
  it("валідує підтримувані типи рекордів", () => {
    assert.equal(isPersonalRecordType("weight"), true);
    assert.equal(isPersonalRecordType("estimated_1rm"), true);
    assert.equal(isPersonalRecordType("set_volume"), true);
    assert.equal(isPersonalRecordType("reps"), true);
    assert.equal(isPersonalRecordType("duration"), true);
    assert.equal(isPersonalRecordType("unknown"), false);
  });

  it("форматує значення рекордів для всіх метрик", () => {
    assert.equal(formatPersonalRecordValue("weight", 82.5), "82,5 кг");
    assert.equal(formatPersonalRecordValue("estimated_1rm", 102.04), "102 кг");
    assert.equal(formatPersonalRecordValue("estimated_1rm", 93.34), "93,3 кг");
    assert.equal(formatPersonalRecordValue("set_volume", 1200), "1\u00a0200 кг");
    assert.equal(formatPersonalRecordValue("reps", 12), "12 повт.");
    assert.equal(formatPersonalRecordValue("duration", 45), "45 с");
    assert.equal(formatPersonalRecordValue("duration", 60), "1 хв");
    assert.equal(formatPersonalRecordValue("duration", 75), "1 хв 15 с");
  });

  it("форматує приріст без похибки чисел із плаваючою комою", () => {
    assert.equal(formatPersonalRecordDelta("weight", 82.5, 80), "+2,5 кг");
    assert.equal(formatPersonalRecordDelta("estimated_1rm", 102.0, 93.3), "+8,7 кг");
    assert.equal(formatPersonalRecordDelta("set_volume", 510, 400), "+110 кг");
    assert.equal(formatPersonalRecordDelta("reps", 12, 10), "+2");
    assert.equal(formatPersonalRecordDelta("duration", 75, 60), "+15 с");
    assert.equal(formatPersonalRecordDelta("duration", 130, 60), "+1 хв 10 с");
  });

  it("повертає контекст підходу лише коли він додає нову інформацію", () => {
    assert.equal(
      formatExerciseRecordContext({ recordType: "weight", weight: 85, reps: 6 }),
      "85 кг × 6"
    );
    assert.equal(formatExerciseRecordContext({ recordType: "reps", weight: null, reps: 12 }), null);
    assert.equal(
      formatExerciseRecordContext({ recordType: "reps", weight: 10, reps: 8 }),
      "+10 кг"
    );
    assert.equal(
      formatExerciseRecordContext({ recordType: "duration", weight: null, reps: null }),
      null
    );
  });

  it("узгоджує українську множину для кількості нових рекордів", () => {
    assert.equal(formatNewRecordsSummary(1), "1 новий рекорд");
    assert.equal(formatNewRecordsSummary(2), "2 нові рекорди");
    assert.equal(formatNewRecordsSummary(4), "4 нові рекорди");
    assert.equal(formatNewRecordsSummary(5), "5 нових рекордів");
    assert.equal(formatNewRecordsSummary(11), "11 нових рекордів");
    assert.equal(formatNewRecordsSummary(21), "21 новий рекорд");
  });

  it("групує рекорди сесії за підходом і вправою зі збереженням порядку", () => {
    const records = [
      { setId: "s2", exerciseId: "e1", recordType: "weight", value: 85, previousValue: 80 },
      {
        setId: "s2",
        exerciseId: "e1",
        recordType: "estimated_1rm",
        value: 102,
        previousValue: 93.3,
      },
      { setId: "s3", exerciseId: "e2", recordType: "reps", value: 12, previousValue: 10 },
    ];

    const { bySetId, byExerciseId } = groupWorkoutPersonalRecords(records);

    assert.deepEqual(
      bySetId.get("s2")?.map((record) => record.recordType),
      ["weight", "estimated_1rm"]
    );
    assert.deepEqual(
      byExerciseId.get("e1")?.map((record) => record.recordType),
      ["weight", "estimated_1rm"]
    );
    assert.equal(byExerciseId.get("e2")?.length, 1);
    assert.equal(bySetId.get("missing"), undefined);
  });
});

import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const exerciseOptionsUrl = new URL("../../../shared/config/exercise-options.ts", import.meta.url)
  .href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@/shared/config") {
      return { url: exerciseOptionsUrl, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const { normalizeExerciseQuery, validateExercisesSearch } = await import("./search.ts");

test("validateExercisesSearch приймає валідні фільтри, пошук і прапорці", () => {
  assert.deepEqual(
    validateExercisesSearch({
      q: "  жим лежачи ",
      group: "chest",
      equipment: "barbell",
      search: "true",
      all: true,
    }),
    {
      q: "жим лежачи",
      group: "chest",
      equipment: "barbell",
      all: undefined,
      search: true,
    }
  );
});

test("validateExercisesSearch відкидає невідомі ключі та поля прототипу", () => {
  assert.deepEqual(
    validateExercisesSearch({
      q: "   ",
      group: "toString",
      equipment: "constructor",
      all: "false",
      search: 1,
    }),
    {
      q: undefined,
      group: undefined,
      equipment: undefined,
      all: undefined,
      search: undefined,
    }
  );
});

test("validateExercisesSearch зберігає all разом із пошуком, коли немає фільтрів", () => {
  assert.deepEqual(validateExercisesSearch({ all: "true", search: true, q: "присід" }), {
    q: "присід",
    group: undefined,
    equipment: undefined,
    all: true,
    search: true,
  });
});

test("normalizeExerciseQuery обрізає пробіли та обмежує довжину до 120 символів", () => {
  assert.equal(normalizeExerciseQuery("   "), undefined);
  assert.equal(normalizeExerciseQuery(` ${"а".repeat(150)} `)?.length, 120);
});

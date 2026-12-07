import assert from "node:assert/strict";
import { test } from "node:test";

import { validateProgramDetailSearch, validateProgramsSearch } from "./search.ts";

test("validateProgramsSearch дотримується пріоритету fromWorkout > edit > create", () => {
  assert.deepEqual(validateProgramsSearch({ fromWorkout: " w-1 ", edit: "p-1", create: true }), {
    fromWorkout: "w-1",
  });
  assert.deepEqual(validateProgramsSearch({ edit: " p-2 ", create: "true" }), { edit: "p-2" });
  assert.deepEqual(validateProgramsSearch({ create: "true" }), { create: true });
  assert.deepEqual(validateProgramsSearch({ fromWorkout: "  ", edit: "", create: false }), {});
});

test("validateProgramDetailSearch зберігає from=dashboard і edit=true", () => {
  assert.deepEqual(validateProgramDetailSearch({ from: "dashboard", edit: "true" }), {
    from: "dashboard",
    edit: true,
  });
  assert.deepEqual(validateProgramDetailSearch({ from: "other", edit: "false" }), {
    from: undefined,
    edit: undefined,
  });
});

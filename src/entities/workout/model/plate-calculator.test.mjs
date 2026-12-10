import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  calculateBarbellPlates,
  DEFAULT_BAR_WEIGHT,
  DEFAULT_PLATES,
  formatPlateWeight,
  getPlateCalculatorPreferences,
  pickDefaultPlateSet,
  savePlateCalculatorPreferences,
} from "./plate-calculator.ts";

function withMockLocalStorage(run) {
  const store = new Map();
  const original = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };
  try {
    run(store);
  } finally {
    globalThis.localStorage = original;
  }
}

describe("plate-calculator model", () => {
  it("коректно обробляє порожню, меншу за гриф і рівну грифу вагу", () => {
    assert.equal(calculateBarbellPlates(null, 20).status, "empty");
    assert.equal(calculateBarbellPlates(0, 20).status, "empty");

    const below = calculateBarbellPlates(15, 20);
    assert.equal(below.status, "below-bar");
    assert.equal(below.remainderTotal, -5);
    assert.deepEqual(below.platesPerSide, []);

    const barOnly = calculateBarbellPlates(20, 20);
    assert.equal(barOnly.status, "bar-only");
    assert.equal(barOnly.achievedWeight, 20);
    assert.equal(barOnly.perSideWeight, 0);
  });

  it("підбирає точний набір блінів на сторону без похибки дробових значень", () => {
    const hundred = calculateBarbellPlates(100, 20);
    assert.equal(hundred.status, "exact");
    assert.equal(hundred.perSideWeight, 40);
    assert.deepEqual(hundred.platesPerSide, [
      { weight: 25, count: 1 },
      { weight: 15, count: 1 },
    ]);

    const fractional = calculateBarbellPlates(62.5, 20);
    assert.equal(fractional.status, "exact");
    assert.equal(fractional.perSideWeight, 21.25);
    assert.deepEqual(fractional.platesPerSide, [
      { weight: 20, count: 1 },
      { weight: 1.25, count: 1 },
    ]);

    const ezBar = calculateBarbellPlates(32.5, 7.5);
    assert.equal(ezBar.status, "exact");
    assert.equal(ezBar.perSideWeight, 12.5);
    assert.deepEqual(ezBar.platesPerSide, [
      { weight: 10, count: 1 },
      { weight: 2.5, count: 1 },
    ]);

    const sled = calculateBarbellPlates(120, 0);
    assert.equal(sled.status, "exact");
    assert.equal(sled.perSideWeight, 60);
    assert.deepEqual(sled.platesPerSide, [
      { weight: 25, count: 2 },
      { weight: 10, count: 1 },
    ]);
  });

  it("повертає частковий результат і точний залишок, якщо вагу не зібрати наявними дисками", () => {
    const partial = calculateBarbellPlates(81, 20);
    assert.equal(partial.status, "partial");
    assert.equal(partial.achievedWeight, 80);
    assert.equal(partial.remainderTotal, 1);

    const limited = calculateBarbellPlates(75, 20, [20, 10]);
    assert.equal(limited.status, "partial");
    assert.equal(limited.achievedWeight, 60);
    assert.equal(limited.remainderTotal, 15);
    assert.deepEqual(limited.platesPerSide, [{ weight: 20, count: 1 }]);

    const none = calculateBarbellPlates(60, 20, []);
    assert.equal(none.status, "partial");
    assert.equal(none.achievedWeight, 20);
    assert.equal(none.remainderTotal, 40);
    assert.deepEqual(none.platesPerSide, []);
  });

  it("форматує вагу блінів за українською локаллю", () => {
    assert.equal(formatPlateWeight(20), "20");
    assert.equal(formatPlateWeight(2.5), "2,5");
    assert.equal(formatPlateWeight(1.25), "1,25");
  });

  it("обирає типовий цільовий підхід для підстановки", () => {
    const sets = [
      { id: "1", weight: 60, completed: true },
      { id: "2", weight: null, completed: false },
      { id: "3", weight: 80, completed: false },
    ];
    assert.equal(pickDefaultPlateSet(sets)?.id, "3");

    const allDone = [
      { id: "1", weight: 60, completed: true },
      { id: "2", weight: 85, completed: true },
    ];
    assert.equal(pickDefaultPlateSet(allDone)?.id, "2");

    const empty = [
      { id: "1", weight: null, completed: true },
      { id: "2", weight: null, completed: false },
    ];
    assert.equal(pickDefaultPlateSet(empty)?.id, "2");
  });

  it("зберігає й валідує локальні налаштування калькулятора", () => {
    withMockLocalStorage((store) => {
      assert.deepEqual(getPlateCalculatorPreferences("user-1"), {
        barWeight: DEFAULT_BAR_WEIGHT,
        enabledPlates: [...DEFAULT_PLATES],
      });

      savePlateCalculatorPreferences("user-1", { barWeight: 15, enabledPlates: [20, 10, 5] });
      assert.deepEqual(getPlateCalculatorPreferences("user-1"), {
        barWeight: 15,
        enabledPlates: [20, 10, 5],
      });

      store.set("prgrss.plateCalculator:user-1", "{invalid json");
      assert.deepEqual(getPlateCalculatorPreferences("user-1"), {
        barWeight: DEFAULT_BAR_WEIGHT,
        enabledPlates: [...DEFAULT_PLATES],
      });

      store.set(
        "prgrss.plateCalculator:user-1",
        JSON.stringify({ barWeight: 999, enabledPlates: [10, 99, 25] })
      );
      assert.deepEqual(getPlateCalculatorPreferences("user-1"), {
        barWeight: DEFAULT_BAR_WEIGHT,
        enabledPlates: [25, 10],
      });
    });
  });
});

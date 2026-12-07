import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { checkFsdProject } from "./check-fsd.mjs";

function withTempSrc(files, run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "prgrss-fsd-"));
  try {
    for (const [relPath, content] of Object.entries(files)) {
      const fullPath = path.join(dir, relPath);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, content);
    }
    return run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("checkFsdProject пропускає коректні імпорти FSD і companion index.*.ts", () => {
  const violations = withTempSrc(
    {
      "shared/ui/index.ts": "export const Button = 1;",
      "shared/ui/drawer.ts": "export const Drawer = 1;",
      "entities/workout/model/types.ts": "export type W = string;",
      "entities/workout/index.ts": 'export type { W } from "./model/types";',
      "widgets/picker/ui/picker.tsx":
        'import { Drawer } from "@/shared/ui/drawer";\nimport type { W } from "@/entities/workout";\nexport const Picker = [Drawer] as unknown as W;',
      "widgets/picker/index.ts": 'export { Picker } from "./ui/picker";',
      "pages/home/index.loading.ts": "export const validate = () => ({});",
      "pages/home/ui/home.tsx":
        'import { Button } from "@/shared/ui";\nimport { Picker } from "@/widgets/picker";\nexport const Home = [Button, Picker];',
      "app/router.tsx":
        'import { validate } from "@/pages/home/index.loading";\n// import { bad } from "@/pages/home/ui/home";\nexport const r = validate;',
    },
    checkFsdProject
  );

  assert.deepEqual(violations, []);
});

test("checkFsdProject виявляє upward, cross-slice, self-barrel, deep-import, deep-shared і невідомі шари", () => {
  const violations = withTempSrc(
    {
      "misc/helper.ts": "export const x = 1;",
      "shared/lib/a.ts": 'import { y } from "@/entities/workout";\nexport const a = y;',
      "entities/workout/ui/a.tsx": [
        'import { p } from "@/entities/profile";',
        'import { w } from "@/entities/workout";',
        'import { c } from "@/shared/ui/components/drawer";',
        'import { r } from "../../profile/model/p";',
        "export const a = [p, w, c, r];",
      ].join("\n"),
      "pages/home/ui/home.tsx": [
        'import { internal } from "@/entities/workout/ui/a";',
        'import { outside } from "../../../../outside";',
        "export const h = [internal, outside];",
      ].join("\n"),
    },
    checkFsdProject
  );

  assert.deepEqual(violations.map((item) => item.kind).sort(), [
    "CROSS-SLICE",
    "CROSS-SLICE",
    "DEEP-IMPORT",
    "DEEP-SHARED",
    "OUTSIDE-SRC",
    "SELF-BARREL",
    "UNKNOWN-LAYER",
    "UPWARD",
  ]);
});

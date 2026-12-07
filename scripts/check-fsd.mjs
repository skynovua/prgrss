import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import ts from "typescript";

const LAYERS = ["shared", "entities", "features", "widgets", "pages", "app"];
const LAYER_RANK = Object.fromEntries(LAYERS.map((layer, index) => [layer, index]));
const SLICED_LAYERS = new Set(["entities", "features", "widgets", "pages"]);
const COMPANION_ENTRY_RE = /^index\.[^/]+$/;

function walkSourceFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(fullPath, files);
    } else if (/\.(?:ts|tsx)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

function stripQueryAndExt(parts) {
  if (parts.length === 0) return parts;
  const copy = [...parts];
  copy[copy.length - 1] = copy[copy.length - 1].replace(/\.(?:tsx?)$/, "");
  return copy;
}

function resolveImportTarget(srcDir, filePath, rawSpecifier) {
  const specifier = rawSpecifier.split("?")[0];
  if (specifier.startsWith("@/")) {
    return {
      isAlias: true,
      parts: stripQueryAndExt(specifier.slice(2).split("/").filter(Boolean)),
    };
  }
  if (specifier.startsWith(".")) {
    const resolved = path.resolve(path.dirname(filePath), specifier);
    const relative = path.relative(srcDir, resolved);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      return { isAlias: false, outsideSrc: true, parts: [] };
    }
    return {
      isAlias: false,
      parts: stripQueryAndExt(relative.split(path.sep).filter(Boolean)),
    };
  }
  return null;
}

export function checkFsdProject(srcDir) {
  const violations = [];
  const rootPath = path.resolve(srcDir);

  for (const entry of fs.readdirSync(rootPath, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || !entry.isDirectory()) continue;
    if (!(entry.name in LAYER_RANK)) {
      violations.push({
        kind: "UNKNOWN-LAYER",
        file: entry.name,
        specifier: entry.name,
        message: `UNKNOWN-LAYER: src/${entry.name} не належить до шарів FSD (${LAYERS.join(", ")})`,
      });
    }
  }

  for (const filePath of walkSourceFiles(rootPath)) {
    const relFile = path.relative(rootPath, filePath).split(path.sep).join("/");
    const fileParts = relFile.split("/");
    const fromLayer = fileParts.length === 1 ? "app" : fileParts[0];
    if (!(fromLayer in LAYER_RANK)) continue;
    const fromSlice = SLICED_LAYERS.has(fromLayer) ? (fileParts[1] ?? null) : null;

    const source = fs.readFileSync(filePath, "utf8");
    const { importedFiles } = ts.preProcessFile(source, true, true);

    for (const { fileName } of importedFiles) {
      const target = resolveImportTarget(rootPath, filePath, fileName);
      if (!target) continue;

      if (target.outsideSrc) {
        violations.push({
          kind: "OUTSIDE-SRC",
          file: relFile,
          specifier: fileName,
          message: `OUTSIDE-SRC: ${relFile} -> ${fileName}`,
        });
        continue;
      }

      const toLayer = target.parts[0];
      if (!toLayer || !(toLayer in LAYER_RANK)) continue;
      const toSlice = SLICED_LAYERS.has(toLayer) ? (target.parts[1] ?? null) : null;

      if (LAYER_RANK[toLayer] > LAYER_RANK[fromLayer]) {
        violations.push({
          kind: "UPWARD",
          file: relFile,
          specifier: fileName,
          message: `UPWARD: ${relFile} -> ${fileName}`,
        });
        continue;
      }

      if (toLayer === fromLayer && fromSlice && toSlice && toSlice !== fromSlice) {
        violations.push({
          kind: "CROSS-SLICE",
          file: relFile,
          specifier: fileName,
          message: `CROSS-SLICE: ${relFile} -> ${fileName}`,
        });
        continue;
      }

      if (target.isAlias && toLayer === fromLayer && fromSlice && toSlice === fromSlice) {
        violations.push({
          kind: "SELF-BARREL",
          file: relFile,
          specifier: fileName,
          message: `SELF-BARREL: ${relFile} -> ${fileName}`,
        });
        continue;
      }

      const sameSlice = toLayer === fromLayer && fromSlice === toSlice;
      if (toSlice && !sameSlice) {
        const isPublicRoot = target.parts.length === 2;
        const isCompanionEntry =
          target.parts.length === 3 && COMPANION_ENTRY_RE.test(target.parts[2]);
        if (!isPublicRoot && !isCompanionEntry) {
          violations.push({
            kind: "DEEP-IMPORT",
            file: relFile,
            specifier: fileName,
            message: `DEEP-IMPORT: ${relFile} -> ${fileName}`,
          });
        }
        continue;
      }

      if (toLayer === "shared" && (fromLayer !== "shared" || target.isAlias)) {
        const isSegmentRoot = target.parts.length === 2;
        const isUiSubEntry =
          target.parts[1] === "ui" && target.parts.length === 3 && target.parts[2] !== "components";
        if (!isSegmentRoot && !isUiSubEntry) {
          violations.push({
            kind: "DEEP-SHARED",
            file: relFile,
            specifier: fileName,
            message: `DEEP-SHARED: ${relFile} -> ${fileName}`,
          });
        }
      }
    }
  }

  return violations;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const targetDir = process.argv[2] ?? path.resolve(process.cwd(), "src");
  const violations = checkFsdProject(targetDir);
  if (violations.length > 0) {
    console.error(`Знайдено порушень FSD: ${violations.length}`);
    for (const violation of violations) {
      console.error(`  - ${violation.message}`);
    }
    process.exit(1);
  }
  console.log("FSD-межі в порядку (0 порушень).");
}

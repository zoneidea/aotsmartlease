import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = createRequire(import.meta.url), previous = load.extensions[".ts"];
try {
  load.extensions[".ts"] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, file);
  const { importSchemas, sampleImportSheets } = load("../src/lib/importSchemas.ts");
  const result = { schemaVersion: 1, demo: true, notes: "Sample values only. Preview against the current browser workspace before confirming. Existing keys require explicit update mode.", datasets: importSchemas, sheets: sampleImportSheets() };
  fs.writeFileSync(path.join(root, "data/seed/import-example.json"), JSON.stringify(result, null, 2) + "\n");
} finally { if (previous) load.extensions[".ts"] = previous; else delete load.extensions[".ts"]; }

import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const en = JSON.parse(fs.readFileSync("src/i18n/en.json", "utf8"));
const th = JSON.parse(fs.readFileSync("src/i18n/th.json", "utf8"));
const failures = [];
const placeholders = text => [...text.matchAll(/\{\d+\}/g)].map(match => match[0]).sort().join(",");
for (const key of new Set([...Object.keys(en), ...Object.keys(th)])) {
  if (en[key] !== key || typeof th[key] !== "string" || !th[key].trim()) failures.push(`Missing/invalid catalog entry: ${key}`);
  else if (/\uFFFD|^\?+$/.test(th[key])) failures.push(`Invalid translation encoding: ${key}`);
  else if (placeholders(key) !== placeholders(th[key])) failures.push(`Placeholder mismatch: ${key}`);
}
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
let literalCalls = 0;
for (const file of walk("src").filter(file => /\.tsx?$/.test(file) && !file.endsWith(".test.ts"))) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  function visit(node) {
    if (ts.isCallExpression(node) && /^(tr|t|translateCurrent|trFeedback)$/.test(node.expression.getText(source)) && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) {
      const key = node.arguments[0].text.trim();
      if (/[a-z]/i.test(key)) { literalCalls++; if (!(key in en)) failures.push(`${file}: missing marked message ${JSON.stringify(key)}`); }
    }
    // Record fields must never become UI translation keys. The facility preset
    // catalog is static tool metadata; user-created facility names stay raw.
    if (ts.isCallExpression(node) && /^(tr|t|translateCurrent)$/.test(node.expression.getText(source)) && node.arguments[0]) {
      const argument = node.arguments[0].getText(source);
      if (/\.(?:spaceCode|drawingCode|shopName|tenantName|contractNumber|contractStatus|status|zoning|building|floor|name)$/.test(argument)
        && !(file.endsWith(`${path.sep}FacilityShapeDialog.tsx`) && argument === "item.name")) failures.push(`${file}: record value passed to UI translator: ${argument}`);
      if (ts.isTemplateExpression(node.arguments[0])) failures.push(`${file}: use an explicit UI key and verbatim parameters instead of an assembled string`);
    }
    // Ignore business values, SVG geometry and technical attributes; static UI copy must opt in.
    if (file.endsWith(".tsx") && !file.includes(`${path.sep}i18n${path.sep}`) && ts.isJsxText(node) && /[A-Za-z]/.test(node.text) && node.text.trim() !== "DEMO DATA") failures.push(`${file}: unmarked UI text ${JSON.stringify(node.text.trim())}`);
    ts.forEachChild(node, visit);
  }
  visit(source);
}
if (failures.length) { console.error(failures.join("\n")); process.exitCode = 1; }
else console.log(`TH/EN catalogs verified: ${Object.keys(en).length} entries, ${literalCalls} marked literal uses, matching placeholders.`);

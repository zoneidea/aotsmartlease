import { describe, it, expect } from "vitest";
import ExcelJS from "exceljs";
import { parseCsv, parseImportFile, importTemplate } from "./importFiles";
import { sampleImportSheets } from "./importSchemas";
import { previewImport, commitImport, type ImportRequest } from "./importEngine";
import { seedDocument, seedBlock, blankFloorDocument } from "./seed";
import { mergeSpaces, splitSpaceGeometry } from "./spaceLineage";
import { importRequestSchema } from "./importEngine";
import { seedTenants } from "./commercialDemo";
import { emptyOperationalData } from "./operationalData";
import { commercialReport } from "./commercialWorkspace";
import { commercialDashboard } from "./commercialDashboard";
import { applyImportedInsights } from "./importProjections";
import fixture from "../../data/seed/floor-plan-insights.json";
import { floorPlanMockSchema } from "./floorPlanMock";
import { importWorkspaceSignature } from "./importSignature";

function input(dataset: ImportRequest["dataset"] = "Tenants_Contracts"): ImportRequest {
  return { dataset, mode: "insert", batchId: "demo-batch-0001", fileName: "demo.xlsx", fileHash: "a".repeat(64), sheet: structuredClone(sampleImportSheets().find(s => s.name === dataset)!), workspace: { plans: [seedDocument()], tenants: structuredClone(seedTenants), expiryDays: 90, operationalData: emptyOperationalData() }, skipErrors: false, acceptWarnings: true };
}
function commit(request: ImportRequest) { return commitImport({ ...request, fingerprint: previewImport(request).fingerprint }); }
function set(request: ImportRequest, column: string, value: string | number) { request.sheet.rows[0][request.sheet.headers.indexOf(column)] = value; }

describe("structured data imports", () => {
  it("reads RFC CSV, UTF-8 BOM, quoted multiline values, escaped quotes and leading zeros", () => {
    const s = parseCsv('\uFEFFID,Note\r\n001,"hello,\n""world"""\r\n');
    expect(s.rows).toEqual([["001", 'hello,\n"world"']]);
    expect(() => parseCsv('ID\n"unfinished')).toThrow();
    expect(() => parseCsv('ID\n"a"b')).toThrow();
  });
  it("creates a real three-sheet XLSX template and reads typed cells", async () => {
    const bytes = await importTemplate(), parsed = await parseImportFile("template.xlsx", bytes);
    expect(parsed.sheets).toHaveLength(3); expect(parsed.sheets[0].rows[0][4]).toBe("02-535-1234"); expect(parsed.sheets[0].rows[0][7]).toBe(40);
    expect(parsed.fileHash).toHaveLength(64);
    const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Monthly_Revenue"); ws.addRow(["Space_ID", "Period", "Amount_THB", "Currency"]); ws.addRow(["R04", "2026-12", { formula: "1+1", result: 2 }, "THB"]);
    const file = await parseImportFile("formula.xlsx", Buffer.from(await wb.xlsx.writeBuffer()));
    const request = input("Monthly_Revenue"); request.sheet = file.sheets[0];
    expect(previewImport(request).errors).toBe(1);
    await expect(parseImportFile("old.xls", Buffer.from("test"))).rejects.toThrow("Legacy");
    await expect(parseImportFile("fake.xlsx", Buffer.from("not a zip"))).rejects.toThrow();
  });
  it("previews without mutation, confirms contracts with signing snapshots and updates derived reports", () => {
    const r = input(), before = JSON.stringify(r.workspace), p = previewImport(r);
    expect(p.schemaErrors).toEqual([]); expect(p.errors).toBe(0); expect(p.valid).toBe(1); expect(JSON.stringify(r.workspace)).toBe(before);
    const result = commit(r), tenant = result.tenants.find(t => t.contractNumber === "IMPORT-DEMO-K5-2026")!;
    expect(tenant.signingGeometry).toHaveLength(1); expect(tenant.spaceCode).toBe("K5"); expect(result.statusChanges[0].status).toBe("Occupied");
    expect(commercialReport({ ...r.workspace, tenants: result.tenants }).rent - commercialReport(r.workspace).rent).toBe(20000);
  });
  it("rejects unknown/duplicate headers and keys, unknown spaces, invalid dates, negatives, numeric IDs and formulas", () => {
    for (const [column, value] of [["Space_ID", "Z99"], ["End_Date", "2026-01-01"], ["Start_Date", "2026-02-30"], ["Area_Sqm", -1], ["Contract_No", 123], ["Shop_Name", "=HYPERLINK(1)"]] as const) { const r = input(); set(r, column, value); expect(previewImport(r).errors, column).toBe(1); }
    const r = input(); r.sheet.rows.push([...r.sheet.rows[0]]); expect(previewImport(r).errors).toBe(2);
    r.sheet.headers[0] = "Unknown"; expect(previewImport(r).schemaErrors.length).toBeGreaterThan(0);
    const d = input(); d.sheet.headers.push("Space_ID"); expect(previewImport(d).schemaErrors).toContain("Duplicate column headers.");
  });
  it("requires explicit updates, keeps signing identity and rejects stale preview / reused batch payload", () => {
    const r = input(), first = commit(r); r.workspace.tenants = first.tenants; r.workspace.operationalData = first.ledger;
    expect(previewImport({ ...r, batchId: "next-batch-0002" }).errors).toBe(1);
    expect(commitImport({ ...r, fingerprint: "old" }).duplicate).toBe(true);
    const update = { ...r, batchId: "next-batch-0002", mode: "update" as const };
    const p = previewImport(update); expect(p.valid).toBe(1);
    set(update, "Space_ID", "K6"); expect(previewImport(update).errors).toBe(1);
    expect(() => commitImport({ ...update, fingerprint: p.fingerprint })).toThrow();
    const stale = input(); const finger = previewImport(stale).fingerprint; stale.workspace.tenants[0].rentalRate++;
    expect(() => commitImport({ ...stale, fingerprint: finger })).toThrow("Workspace changed");
    set(r, "Shop_Name", "Changed request"); expect(() => commit(r)).toThrow("Batch ID");
  });
  it("skips error rows only with an explicit selection and acknowledges warnings", () => {
    const r = input(); r.sheet.rows.push([...r.sheet.rows[0]]); r.sheet.rows[1][0] = "other-contract"; r.sheet.rows[1][1] = "Z99";
    expect(previewImport(r).valid).toBe(1); expect(() => commit(r)).toThrow();
    const result = commit({ ...r, skipErrors: true }); expect(result.batch.imported).toBe(1); expect(result.batch.skipped).toBe(1);
    const m = input("Utility_Meters"); expect(() => commit({ ...m, acceptWarnings: false })).toThrow();
  });
  it("reconciles imported revenue across report/dashboard/viewer without changing frozen history", () => {
    const r = input("Monthly_Revenue"), before = commercialReport(r.workspace), result = commit(r);
    const workspace = { ...r.workspace, operationalData: result.ledger, asOf: "2026-12-16" };
    const after = commercialReport(workspace), dash = commercialDashboard(workspace, { floor: "all", year: 2026 });
    expect(after.historicalSnapshots).toEqual(before.historicalSnapshots); expect(after.trend.at(-1)).toEqual({ period: "2026-12", amountThb: 90000 });
    expect(dash.months[11].billedThb).toBe(90000); expect(dash.months[11].vacantSqm).toBeNull();
    const insights = applyImportedInsights(floorPlanMockSchema.parse(fixture), workspace.plans[0], result.ledger);
    expect(insights.spaces.find(s => s.spaceId === workspace.plans[0].blocks.find(b => b.spaceCode === "R04")!.id)?.revenue.find(m => m.period === "2026-12")?.amountThb).toBe(90000);
    set(r, "Period", "2026-11"); const past = commit({ ...r, batchId: "past-month-0001" });
    const projected = commercialReport({ ...r.workspace, operationalData: past.ledger });
    const baseline = before.trend.find(p => p.period === "2026-11")!.amountThb;
    expect(projected.trend.find(p => p.period === "2026-11")!.amountThb).toBe(baseline - 86 * 980 + 90000);
  });
  it("validates cumulative meter order and assignment, and keeps imported readings without invented routes", () => {
    const r = input("Utility_Meters"), result = commit(r);
    const view = applyImportedInsights(floorPlanMockSchema.parse(fixture), r.workspace.plans[0], result.ledger);
    const meter = view.spaces.flatMap(s => s.utility?.systems ?? []).find(s => s.reference === "IMPORT-EL-R04")!;
    expect(meter.route).toEqual([]); expect(meter.readings).toEqual([{ date: "2026-12-01", reading: 1250 }]);
    r.batchId = "second-reading-0002"; r.workspace.operationalData = result.ledger; set(r, "Reading_Date", "2026-12-02"); set(r, "Reading", 1200); expect(previewImport(r).errors).toBe(1);
    set(r, "Reading", 1300); expect(previewImport(r).valid).toBe(1);
    set(r, "Space_ID", "K5"); expect(previewImport(r).errors).toBe(1);
    const file = input("Utility_Meters"); file.sheet.rows.push([...file.sheet.rows[0]]); file.sheet.rows[1][3] = "2026-12-02"; file.sheet.rows[1][4] = 1000; expect(previewImport(file).errors).toBe(2);
  });
  it("canonical signature survives schema parsing, ordering and seed timestamp changes", () => {
    const r = input(), next = structuredClone(r.workspace); next.plans[0].meta.updatedAt = "different";
    next.tenants.reverse(); expect(importWorkspaceSignature(r.workspace)).toBe(importWorkspaceSignature(next));
    expect(previewImport(r).fingerprint).toHaveLength(64);
    expect(previewImport(importRequestSchema.parse(JSON.parse(JSON.stringify(r)))).fingerprint).toBe(previewImport(r).fingerprint);
  });
  it("keeps original financial source IDs through merge and exact split restoration", () => {
    const plan = blankFloorDocument("Terminal 2", "Import Test");
    const a = seedBlock("IMP-A", "A", "Retail", "Vacant", "rectangle", 100, 100, 100, 100, "#d6e2bc");
    const b = seedBlock("IMP-B", "B", "Retail", "Vacant", "rectangle", 200, 100, 100, 100, "#d6e2bc"); plan.blocks = [a, b];
    const merged = mergeSpaces(plan, [a.spaceCode, b.spaceCode], { actor: "Demo Admin", reason: "Import projection test" }).plan;
    const ledger = emptyOperationalData();
    ledger.revenue = [a, b].map((space, i) => ({ batchId: "lineage-demo-01", row: i + 2, building: "Terminal 2", floor: "Import Test", spaceCode: space.spaceCode, spaceId: space.id, period: "2026-12", amountThb: (i + 1) * 100 }));
    const base = floorPlanMockSchema.parse({ ...fixture, spaces: [] });
    const view = applyImportedInsights(base, merged, ledger); expect(view.spaces.find(s => s.spaceId === merged.blocks[0].id)!.revenue[0].amountThb).toBe(300);
    expect(view.spaces.find(s => s.spaceId === a.id)!.revenue[0].amountThb).toBe(100);
    const restored = splitSpaceGeometry(merged, merged.blocks[0].spaceCode, { restore: true }, { actor: "Demo Admin", reason: "Restore original spaces" }).plan;
    const splitView = applyImportedInsights(base, restored, ledger);
    expect(splitView.spaces.find(s => s.spaceId === a.id)!.revenue[0].amountThb).toBe(100);
    expect(splitView.spaces.find(s => s.spaceId === b.id)!.revenue[0].amountThb).toBe(200);
    expect(ledger.revenue.map(r => r.spaceId)).toEqual([a.id, b.id]);
  });
});

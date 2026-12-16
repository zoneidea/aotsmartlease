import { createHash } from "node:crypto";
import { z } from "zod";
import { datasetSchema, importSchemas, importSheetSchema } from "./importSchemas";
import { emptyOperationalData, operationalSchema, type RevenueRecord, type MeterReading } from "./operationalData";
import { workspaceSchema, simulateTenantChange, type CommercialWorkspace } from "./commercialWorkspace";
import { tenantMatchesLocation, spaceCodeKey, tenantSchema, type Tenant } from "./commercialDemo";
import { knownSpaces, traceSpace } from "./spaceLineage";
import { importWorkspaceSignature } from "./importSignature";

export const importRequestSchema = z.object({ dataset: datasetSchema, mode: z.enum(["insert", "update"]), batchId: z.string().regex(/^[a-zA-Z0-9-]{8,100}$/),
  fileName: z.string().min(1).max(200), fileHash: z.string().regex(/^[a-f0-9]{64}$/), sheet: importSheetSchema, workspace: workspaceSchema,
  fingerprint: z.string().optional(), skipErrors: z.boolean().default(false), acceptWarnings: z.boolean().default(false) });
export type ImportRequest = z.infer<typeof importRequestSchema>;
export type ImportIssue = { column: string; message: string };
type Candidate = { tenant: Tenant } | { revenue: RevenueRecord } | { meter: MeterReading };
export type ImportRowResult = { row: number; values: Record<string, string | number | null>; errors: ImportIssue[]; warnings: ImportIssue[]; candidate?: Candidate };
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const key = (value: unknown) => spaceCodeKey(String(value ?? ""));
export const revenueKey = (r: RevenueRecord) => JSON.stringify([r.spaceId, r.period]);
export const meterKey = (r: MeterReading) => JSON.stringify([r.spaceId, r.meterId.toUpperCase(), r.date]);
export class ImportConflict extends Error {}

export function previewImport(input: ImportRequest) {
  const schema = importSchemas[input.dataset], headers = input.sheet.headers.map(h => h.trim());
  const schemaErrors: string[] = [];
  for (const f of schema.fields) if (f.required && !headers.includes(f.name)) schemaErrors.push(`Missing column: ${f.name}`);
  for (const h of headers) if (!schema.fields.some(f => f.name === h)) schemaErrors.push(`Unknown column: ${h || "(blank)"}`);
  if (new Set(headers).size !== headers.length) schemaErrors.push("Duplicate column headers.");
  if (!input.sheet.rows.length) schemaErrors.push("The selected sheet has no data rows.");
  const ledger = input.workspace.operationalData ?? emptyOperationalData();
  const staged: CommercialWorkspace = structuredClone(input.workspace);
  const records: ImportRowResult[] = input.sheet.rows.map((cells, index) => ({ row: index + 2,
    values: Object.fromEntries(headers.map((h, i) => [h, cells[i] ?? null])), errors: [], warnings: [] }));
  const rowKeys = records.map(r => input.dataset === "Tenants_Contracts" ? key(r.values.Contract_No) : input.dataset === "Monthly_Revenue" ? JSON.stringify([key(r.values.Space_ID), r.values.Period]) : JSON.stringify([key(r.values.Space_ID), key(r.values.Meter_ID), r.values.Reading_Date]));
  for (const [index, row] of records.entries()) {
    const fail = (column: string, message: string) => row.errors.push({ column, message });
    const warn = (column: string, message: string) => row.warnings.push({ column, message });
    for (const field of schema.fields) {
      const raw = row.values[field.name], blank = raw === null || raw === undefined || raw === "";
      if (blank) { if (field.required) fail(field.name, "Required value is missing."); continue; }
      if (typeof raw === "string" && (/^\s*[=@]/.test(raw) || raw.startsWith("[UNSUPPORTED CELL") || /^\s*[-+]/.test(raw) && field.name !== "Contact_Phone" && field.type !== "number")) fail(field.name, "Formulas and active cell content are not accepted.");
      if (field.type === "text" && typeof raw !== "string") fail(field.name, "Must be text; preserve leading zeros in Excel.");
      if (typeof raw === "string") row.values[field.name] = raw.trim();
      if (field.type === "number") {
        const n = typeof raw === "number" ? raw : /^\d+(\.\d{1,4})?$/.test(String(raw).trim()) ? Number(raw) : NaN;
        const precision = field.name === "Reading" ? 4 : field.name === "Area_Sqm" ? 3 : 2;
        if (!Number.isFinite(n) || n < 0 || n > 999999999.99) fail(field.name, "Use a nonnegative number up to 999,999,999.99, without currency signs or commas.");
        else if (Math.abs(n * 10 ** precision - Math.round(n * 10 ** precision)) > 0.0001) fail(field.name, `Maximum ${precision} decimal places.`);
        else row.values[field.name] = n;
      }
      if (field.type === "date" && !z.iso.date().safeParse(raw).success) fail(field.name, "Use a valid YYYY-MM-DD date.");
      if (field.type === "period" && !/^\d{4}-(0[1-9]|1[0-2])$/.test(String(raw))) fail(field.name, "Use YYYY-MM.");
    }
    if (input.sheet.rows[index].length > headers.length && input.sheet.rows[index].slice(headers.length).some(v => v !== null && v !== "")) fail("Row", "Extra cells without column headers.");
    if (rowKeys.filter(k => k === rowKeys[index]).length > 1) fail(schema.key, "Duplicate key within this file. Resolve all matching rows.");
    const found = input.workspace.plans.flatMap(plan => { const space = knownSpaces(plan).get(key(row.values.Space_ID)); return space ? [{ plan, space }] : []; });
    if (found.length !== 1) fail("Space_ID", found.length ? "Ambiguous Space ID across floors." : "Space ID does not exist in Floor Plan or retained history.");
    if (schemaErrors.length || row.errors.length || !found.length) continue;
    const { plan, space } = found[0], v = row.values;
    const text = (name: string) => String(v[name] ?? "");
    const number = (name: string) => Number(v[name]);
    const optionalNumber = (name: string) => v[name] === null || v[name] === undefined || v[name] === "" ? undefined : number(name);
    const origin = { batchId: input.batchId, row: row.row, spaceCode: space.spaceCode, spaceId: space.id, building: plan.meta.building, floor: plan.meta.floor };
    try {
      if (input.dataset === "Tenants_Contracts") {
        const old = staged.tenants.find(t => key(t.contractNumber) === key(v.Contract_No));
        if (input.mode === "insert" && old) fail("Contract_No", "Contract already exists. Select Update existing records to change it.");
        if (input.mode === "update" && !old) fail("Contract_No", "Update mode requires an existing contract.");
        if (old && (key(old.spaceCode) !== key(space.spaceCode) || !tenantMatchesLocation(old, plan.meta))) fail("Space_ID", "An existing contract keeps its original signing Space ID and location.");
        if (text("Start_Date") >= text("End_Date")) fail("End_Date", "End date must be after start date.");
        if (number("Area_Sqm") <= 0) fail("Area_Sqm", "Signing area must be positive.");
        const tenant = tenantSchema.parse({ ...old, id: old?.id ?? `import-${input.batchId}-${row.row}`, spaceCode: space.spaceCode,
          location: { building: plan.meta.building, floor: plan.meta.floor }, tenantName: text("Tenant_Company"), shopName: text("Shop_Name"), contact: text("Contact_Phone"),
          contractNumber: text("Contract_No"), contractStatus: text("Contract_Status"), startDate: text("Start_Date"), endDate: text("End_Date"),
          rentalRate: number("Rental_Rate_Per_Sqm"), areaSqm: number("Area_Sqm"), minGuaranteeRate: optionalNumber("Min_Guarantee_Per_Sqm"),
          ...(headers.includes("PTAX_Monthly_THB") ? { ptaxMonthlyThb: optionalNumber("PTAX_Monthly_THB") } : {}),
          ...(headers.includes("TSC_Monthly_THB") ? { tscMonthlyThb: optionalNumber("TSC_Monthly_THB") } : {}),
          ...(headers.includes("Rev_Share_Pct") ? { revenueSharePct: optionalNumber("Rev_Share_Pct") } : {}),
          ...(headers.includes("Concession_Rule") ? { concessionRule: text("Concession_Rule") || undefined } : {}),
          openingStatus: text("Opening_Status") || undefined, remark: text("Remark") });
        const currentIds = new Set(traceSpace(plan, space.spaceCode).currentSpaces.map(s => s.id));
        if (tenant.contractStatus !== "Expired" && staged.tenants.some(t => t.id !== tenant.id && t.contractStatus !== "Expired" && tenantMatchesLocation(t, plan.meta) && t.startDate <= tenant.endDate && t.endDate >= tenant.startDate && (t.spaceCodes ?? [t.spaceCode]).some(code => traceSpace(plan, code).currentSpaces.some(b => currentIds.has(b.id))))) fail("Contract_No", "Another current contract overlaps this space and lease period.");
        if (tenant.contractStatus === "Pending") warn("Contract_Status", "Contract is pending / on process; it does not earn active rent.");
        if (old) warn("Contract_No", "Existing contract details will be updated; signing identity and geometry are preserved.");
        if (!row.errors.length) {
          const result = simulateTenantChange(staged, { action: "save", tenant });
          row.candidate = { tenant: result.tenant! };
          staged.tenants = [...staged.tenants.filter(t => t.id !== tenant.id), result.tenant!];
        }
      } else if (input.dataset === "Monthly_Revenue") {
        if (text("Currency") !== "THB") fail("Currency", "Only THB is supported.");
        const contract = text("Contract_No") ? input.workspace.tenants.find(t => key(t.contractNumber) === key(v.Contract_No)) : undefined;
        if (text("Contract_No") && (!contract || !tenantMatchesLocation(contract, plan.meta) || !(contract.spaceCodes ?? [contract.spaceCode]).some(code => key(code) === key(space.spaceCode)) || text("Period") < contract.startDate.slice(0, 7) || text("Period") > contract.endDate.slice(0, 7))) fail("Contract_No", "Contract must reference this signing space and cover the revenue month.");
        const revenue: RevenueRecord = { ...origin, period: text("Period"), amountThb: number("Amount_THB"), paidThb: optionalNumber("Paid_THB"), grossSalesThb: optionalNumber("Gross_Sales_THB"), contractNumber: text("Contract_No") || undefined, sourceReference: text("Source_Reference") || undefined, remark: text("Remark") || undefined };
        const old = ledger.revenue.find(r => revenueKey(r) === revenueKey(revenue));
        if (input.mode === "insert" && old || input.mode === "update" && !old) fail("Period", old ? "Imported revenue already exists; use Update mode." : "No imported record exists to update.");
        if (old) warn("Amount_THB", "Replaces this imported monthly amount; the previous batch remains in import history.");
        if (!plan.blocks.some(s => s.id === space.id)) warn("Space_ID", "Historical Space ID retained. Viewer follows its current descendants.");
        row.candidate = { revenue };
      } else {
        const meter = { ...origin, meterId: text("Meter_ID").toUpperCase(), kind: text("Utility_Type"), date: text("Reading_Date"), reading: number("Reading"), unit: text("Unit"), status: text("Status") } as MeterReading;
        const parsed = operationalSchema.shape.meters.element.safeParse(meter);
        if (!parsed.success) fail("Utility_Type / Status", "Choose a supported utility type and status.");
        const unit = { power: "kWh", water: "m3", cooling: "RT", exhaust: "m3/h" }[meter.kind];
        if (unit !== meter.unit) fail("Unit", `Expected unit: ${unit ?? "supported utility type"}.`);
        const all = [...ledger.meters, ...records.flatMap(r => r !== row && r.candidate && "meter" in r.candidate ? [r.candidate.meter] : [])].filter(r => key(r.meterId) === key(meter.meterId));
        if (all.some(r => r.spaceId !== meter.spaceId || r.kind !== meter.kind)) fail("Meter_ID", "Meter is already assigned to another space or utility type.");
        const old = ledger.meters.find(r => meterKey(r) === meterKey(meter));
        if (input.mode === "insert" && old || input.mode === "update" && !old) fail("Reading_Date", old ? "Reading exists; use Update mode." : "No imported reading exists to update.");
        if (["power", "water"].includes(meter.kind) && all.some(r => r.date < meter.date && r.reading > meter.reading || r.date > meter.date && r.reading < meter.reading)) fail("Reading", "Cumulative reading would decrease. Meter resets require a separate reviewed workflow.");
        if (!all.some(r => r.date < meter.date)) warn("Reading", "First reading: consumption cannot be calculated yet.");
        if (old) warn("Reading", "Updates an existing reading; the prior batch remains in history.");
        row.candidate = { meter };
      }
    } catch (error) { fail("Record", error instanceof z.ZodError ? "Invalid status, date or numeric field. Check the schema." : error instanceof Error ? error.message : "Invalid record."); }
  }
  // Recheck meter order across the entire file, including later rows.
  const newMeters = records.flatMap(r => r.candidate && "meter" in r.candidate ? [{ row: r, meter: r.candidate.meter }] : []);
  for (const { row, meter } of newMeters) if (["power", "water"].includes(meter.kind) && newMeters.some(other => key(other.meter.meterId) === key(meter.meterId) && (other.meter.date < meter.date && other.meter.reading > meter.reading || other.meter.date > meter.date && other.meter.reading < meter.reading))) { row.errors.push({ column: "Reading", message: "Cumulative reading order conflicts with another row in this file." }); delete row.candidate; }
  for (const row of records) if (row.errors.length) delete row.candidate;
  const fingerprint = hash(importWorkspaceSignature(input.workspace));
  return { demo: true as const, schemaErrors, rows: records, fingerprint, total: records.length,
    valid: records.filter(r => r.candidate && !r.errors.length).length, warnings: records.filter(r => r.warnings.length && !r.errors.length).length, errors: records.filter(r => r.errors.length).length };
}

export function commitImport(input: ImportRequest) {
  const ledger = input.workspace.operationalData ?? emptyOperationalData();
  const requestHash = hash({ dataset: input.dataset, mode: input.mode, fileName: input.fileName, fileHash: input.fileHash, sheet: input.sheet, skipErrors: input.skipErrors });
  const previous = ledger.batches.find(b => b.id === input.batchId);
  if (previous) { if (previous.requestHash !== requestHash) throw new ImportConflict("Batch ID was used for another request."); return { demo: true as const, duplicate: true, ledger, tenants: input.workspace.tenants, statusChanges: [], batch: previous }; }
  const preview = previewImport(input);
  if (input.fingerprint !== preview.fingerprint) throw new ImportConflict("Workspace changed after preview. Validate the file again.");
  if (preview.schemaErrors.length || !preview.valid || preview.errors && !input.skipErrors || preview.warnings && !input.acceptWarnings) throw new Error("Resolve validation errors, or explicitly select skip errors and acknowledge warnings before confirming.");
  const next = structuredClone(ledger), tenants = [...input.workspace.tenants];
  const statusChanges: { building: string; floor: string; id: string; status: "Occupied" | "Vacant" | "On Process" }[] = [];
  for (const row of preview.rows) {
    if (row.errors.length || !row.candidate) continue;
    if ("tenant" in row.candidate) {
      const t = row.candidate.tenant, i = tenants.findIndex(old => old.id === t.id);
      if (i < 0) tenants.push(t); else tenants[i] = t;
      const plan = input.workspace.plans.find(p => tenantMatchesLocation(t, p.meta))!;
      for (const block of traceSpace(plan, t.spaceCode).currentSpaces) {
        const related = tenants.filter(other => tenantMatchesLocation(other, plan.meta) && (other.spaceCodes ?? [other.spaceCode]).some(code => traceSpace(plan, code).currentSpaces.some(b => b.id === block.id)));
        const status = related.some(other => ["Active", "Expiring"].includes(other.contractStatus)) ? "Occupied" : related.some(other => other.contractStatus === "Pending") ? "On Process" : "Vacant";
        statusChanges.push({ building: plan.meta.building, floor: plan.meta.floor, id: block.id, status });
      }
    } else if ("revenue" in row.candidate) { const revenue = row.candidate.revenue; next.revenue = [...next.revenue.filter(r => revenueKey(r) !== revenueKey(revenue)), revenue]; }
    else { const meter = row.candidate.meter; next.meters = [...next.meters.filter(r => meterKey(r) !== meterKey(meter)), meter]; }
  }
  const batch = { id: input.batchId, dataset: input.dataset, mode: input.mode, fileName: input.fileName, fileHash: input.fileHash, sheetName: input.sheet.name, at: new Date().toISOString(), actor: "Demo Admin", imported: preview.valid, skipped: preview.errors, requestHash, status: preview.errors ? "Completed with skips" as const : "Completed" as const,
    rows: preview.rows.map(row => {
      const c = row.candidate;
      const old = c && ("tenant" in c ? input.workspace.tenants.find(t => t.id === c.tenant.id) : "revenue" in c ? ledger.revenue.find(r => revenueKey(r) === revenueKey(c.revenue)) : ledger.meters.find(r => meterKey(r) === meterKey(c.meter)));
      return { row: row.row, status: row.errors.length ? "Skipped" as const : "Imported" as const, issues: [...row.errors, ...row.warnings].map(i => `${i.column}: ${i.message}`), before: old ? JSON.parse(JSON.stringify(old)) : null, after: c ? JSON.parse(JSON.stringify(c)) : null };
    }) };
  next.batches.unshift(batch); next.revision++;
  return { demo: true as const, duplicate: false, ledger: operationalSchema.parse(next), tenants, statusChanges, batch };
}

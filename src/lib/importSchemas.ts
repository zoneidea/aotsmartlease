import { z } from "zod";

export const datasetSchema = z.enum(["Tenants_Contracts", "Monthly_Revenue", "Utility_Meters"]);
export type ImportDataset = z.infer<typeof datasetSchema>;
export type ImportField = { name: string; type: "text" | "number" | "date" | "period"; required: boolean; rule: string; example: string };
const field = (name: string, type: ImportField["type"], required: boolean, rule: string, example: string): ImportField => ({ name, type, required, rule, example });
export const importSchemas: Record<ImportDataset, { label: string; key: string; fields: ImportField[] }> = {
  Tenants_Contracts: { label: "Tenants & Contracts", key: "Contract_No", fields: [
    field("Contract_No", "text", true, "Unique contract number; update mode preserves signing identity", "IMPORT-DEMO-K5-2026"),
    field("Space_ID", "text", true, "Existing active rentable Space ID", "K5"),
    field("Tenant_Company", "text", true, "Legal company name", "Demo Retail Co., Ltd."),
    field("Shop_Name", "text", true, "Storefront name", "Demo Store"),
    field("Contact_Phone", "text", true, "Text, preserve leading zero", "02-535-1234"),
    field("Start_Date", "date", true, "YYYY-MM-DD", "2026-12-01"),
    field("End_Date", "date", true, "YYYY-MM-DD; after start", "2027-12-31"),
    field("Area_Sqm", "number", true, "Signing area > 0; does not resize plan", "40"),
    field("Rental_Rate_Per_Sqm", "number", true, "THB / sqm / month, >= 0", "500"),
    field("Min_Guarantee_Per_Sqm", "number", false, "THB / sqm / month, >= 0", "1000"),
    field("Contract_Status", "text", true, "Active | Expiring | Pending | Expired", "Active"),
    field("Opening_Status", "text", false, "open | not-open", "not-open"),
    field("Remark", "text", false, "Optional note", "DEMO import sample"),
    field("PTAX_Monthly_THB", "number", false, "Signed monthly charge; blank=unknown, 0=zero", "500"),
    field("TSC_Monthly_THB", "number", false, "Signed monthly charge; blank=unknown, 0=zero", "500"),
    field("Rev_Share_Pct", "number", false, "0–100; use reported gross sales", "10"),
    field("Concession_Rule", "text", false, "fixed-only | max-share-minimum | share-only | minimum-only", "max-share-minimum"),
  ] },
  Monthly_Revenue: { label: "Monthly Revenue", key: "Space_ID + Period", fields: [
    field("Space_ID", "text", true, "Existing Space ID, including reserved historical identity", "R04"),
    field("Period", "period", true, "YYYY-MM", "2026-12"),
    field("Amount_THB", "number", true, "Reported billed revenue >= 0", "90000"),
    field("Paid_THB", "number", false, "Reported receipts >= 0", "85000"),
    field("Gross_Sales_THB", "number", false, "Reported sales >= 0", "400000"),
    field("Contract_No", "text", false, "Existing related contract covering this period", "DMK-2026-001"),
    field("Currency", "text", true, "THB", "THB"),
    field("Source_Reference", "text", false, "Invoice / external reference", "DEMO-INV-001"),
    field("Remark", "text", false, "Optional note", "DEMO import sample"),
  ] },
  Utility_Meters: { label: "Utility Meters", key: "Space_ID + Meter_ID + Reading_Date", fields: [
    field("Space_ID", "text", true, "Existing Space ID", "R04"),
    field("Meter_ID", "text", true, "Meter remains assigned to one space and utility type", "IMPORT-EL-R04"),
    field("Utility_Type", "text", true, "power | water | cooling | exhaust", "power"),
    field("Reading_Date", "date", true, "YYYY-MM-DD", "2026-12-01"),
    field("Reading", "number", true, ">= 0; power / water cumulative", "1250"),
    field("Unit", "text", true, "power=kWh, water=m3, cooling=RT, exhaust=m3/h", "kWh"),
    field("Status", "text", true, "Normal | Active | Available | Offline", "Normal"),
  ] },
};
export const importCellSchema = z.union([z.string().max(2000), z.number().finite(), z.null()]);
export const importSheetSchema = z.object({ name: z.string().max(100), headers: z.array(z.string().max(100)).max(40), rows: z.array(z.array(importCellSchema).max(40)).max(500) });
export type ImportSheet = z.infer<typeof importSheetSchema>;
export const importFileSchema = z.object({ fileName: z.string().min(1).max(200), fileHash: z.string().regex(/^[a-f0-9]{64}$/), sheets: z.array(importSheetSchema).min(1).max(16) });
export type ImportFile = z.infer<typeof importFileSchema>;
export function sampleImportSheets(): ImportSheet[] {
  return datasetSchema.options.map(name => ({ name, headers: importSchemas[name].fields.map(f => f.name), rows: [importSchemas[name].fields.map(f => f.type === "number" ? Number(f.example) : f.example)] }));
}

import { z } from "zod";
import { datasetSchema } from "./importSchemas";

const origin = { batchId: z.string(), row: z.number().int().min(2), building: z.string(), floor: z.string(), spaceCode: z.string(), spaceId: z.string() };
export const revenueRecordSchema = z.object({ ...origin, period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), amountThb: z.number().nonnegative(), paidThb: z.number().nonnegative().optional(), grossSalesThb: z.number().nonnegative().optional(), contractNumber: z.string().optional(), sourceReference: z.string().optional(), remark: z.string().optional() });
export const meterReadingSchema = z.object({ ...origin, meterId: z.string(), kind: z.enum(["power", "water", "cooling", "exhaust"]), date: z.iso.date(), reading: z.number().nonnegative(), unit: z.string(), status: z.enum(["Normal", "Active", "Available", "Offline"]) });
export const importBatchSchema = z.object({ id: z.string(), dataset: datasetSchema, mode: z.enum(["insert", "update"]), fileName: z.string(), fileHash: z.string(), sheetName: z.string(), at: z.iso.datetime(), actor: z.string(), imported: z.number().int(), skipped: z.number().int(), requestHash: z.string(), status: z.enum(["Completed", "Completed with skips"]),
  rows: z.array(z.object({ row: z.number().int(), status: z.enum(["Imported", "Skipped"]), issues: z.array(z.string()), before: z.json().nullable(), after: z.json().nullable() })).max(500).optional(),
});
export const operationalSchema = z.object({ schemaVersion: z.literal(1), revision: z.number().int().nonnegative(), revenue: z.array(revenueRecordSchema).max(10000), meters: z.array(meterReadingSchema).max(10000), batches: z.array(importBatchSchema).max(1000) });
export type OperationalData = z.infer<typeof operationalSchema>;
export type RevenueRecord = z.infer<typeof revenueRecordSchema>;
export type MeterReading = z.infer<typeof meterReadingSchema>;
export const operationalKey = "dmk-operational-data-v1";
export const emptyOperationalData = (): OperationalData => ({ schemaVersion: 1, revision: 0, revenue: [], meters: [], batches: [] });
export function loadOperationalData(): OperationalData {
  const raw = localStorage.getItem(operationalKey);
  if (!raw) return emptyOperationalData();
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error("Saved import data is invalid. It has been preserved; restore a valid backup before importing."); }
  const parsed = operationalSchema.safeParse(value);
  if (!parsed.success) throw new Error("Saved import data is invalid. It has been preserved; restore a valid backup before importing.");
  return parsed.data;
}

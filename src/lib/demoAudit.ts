import { createBlockId } from "./seed";
import { z } from "zod";

export const auditStorageKey = "dmk-audit-v1";
export const auditEntrySchema = z.object({
  id: z.string(), at: z.iso.datetime(), actor: z.string(), area: z.enum(["Admin", "Editor", "Tenants", "Reports"]),
  action: z.string(), target: z.string(), detail: z.string().optional(), ipAddress: z.union([z.ipv4(), z.ipv6()]).optional(),
});
const entries = z.array(auditEntrySchema);
export type AuditEntry = z.infer<typeof auditEntrySchema>;
export type AuditChange = Pick<AuditEntry, "area" | "action" | "target" | "detail">;

export function loadAudit(): AuditEntry[] {
  try { return entries.parse(JSON.parse(localStorage.getItem(auditStorageKey) ?? "[]")); }
  catch { return []; }
}

export function prepareAudit(changes: AuditChange[]) {
  const at = new Date().toISOString();
  return JSON.stringify([...changes.map(change => ({ ...change, id: createBlockId(), at, actor: "Demo Admin" })), ...loadAudit()]);
}

export function recordAudit(...changes: AuditChange[]) {
  if (changes.length) localStorage.setItem(auditStorageKey, prepareAudit(changes));
}

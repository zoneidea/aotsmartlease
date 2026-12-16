"use client";
import { commercialDemo } from "./commercialDemo";
import { storedFloorPlans, workspaceChanged } from "@/repositories/editorRepository";
import { blankFloorDocument } from "./seed";
import { registeredLocations } from "./adminMaster";
import { locationId } from "./floorPlanApi";
import { apiPath } from "./apiTransport";
import { auditStorageKey, prepareAudit } from "./demoAudit";
import { loadOperationalData, operationalKey } from "./operationalData";
import { importWorkspaceSignature } from "./importSignature";
import type { CommercialWorkspace } from "./commercialWorkspace";
import type { commitImport, ImportRequest, previewImport } from "./importEngine";

export function importWorkspace(): CommercialWorkspace {
  const admin = commercialDemo.loadAdmin(), plans = storedFloorPlans();
  for (const l of registeredLocations(admin.buildings)) if (!plans.some(p => p.meta.building === l.building && p.meta.floor === l.floor)) plans.push(blankFloorDocument(l.building, l.floor));
  return { plans, tenants: commercialDemo.loadTenants(), expiryDays: admin.expiryDays, operationalData: loadOperationalData() };
}
export function importWireWorkspace(workspace: CommercialWorkspace): CommercialWorkspace {
  return { ...workspace, plans: workspace.plans.map(p => ({ ...p, background: p.background ? { ...p.background, dataUrl: "" } : null })), tenants: workspace.tenants.map(t => ({ ...t, logoDataUrl: undefined })) };
}
export async function importRequest<T>(action: "preview" | "commit", input: ImportRequest): Promise<T> {
  const response = await fetch(apiPath(`/api/mock/imports/${action}`), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...input, workspace: importWireWorkspace(input.workspace) }) });
  const reply = await response.json();
  if (!response.ok) throw new Error(reply?.error?.message ?? "Import request failed.");
  return reply as T;
}
export type ImportPreview = ReturnType<typeof previewImport>;
export type ImportCommit = ReturnType<typeof commitImport>;
/** A synchronous journal restores all touched localStorage keys if a write fails. */
export function applyImportResult(workspace: CommercialWorkspace, result: ImportCommit) {
  const latest = importWorkspace();
  if (importWorkspaceSignature(latest) !== importWorkspaceSignature(workspace)) throw new Error("Workspace changed while confirming. Validate again.");
  if (result.duplicate) return;
  const writes = new Map<string, string>();
  const changes = result.statusChanges;
  if (result.batch.dataset === "Tenants_Contracts") {
    const tenants = result.tenants.map(t => ({ ...t, logoDataUrl: latest.tenants.find(old => old.id === t.id)?.logoDataUrl }));
    writes.set("dmk-tenants-v1", JSON.stringify(tenants));
    for (const plan of workspace.plans) {
      const updates = changes.filter(c => c.building === plan.meta.building && c.floor === plan.meta.floor);
      if (!updates.length) continue;
      const next = { ...plan, meta: { ...plan.meta, revision: (plan.meta.revision ?? 0) + 1, updatedAt: result.batch.at, published: false }, blocks: plan.blocks.map(b => ({ ...b, status: updates.filter(c => c.id === b.id).at(-1)?.status ?? b.status })) };
      const baseKey = "dmk-floorplan-document-v1";
      writes.set(`${baseKey}:${locationId(plan.meta.building)}:${locationId(plan.meta.floor)}`, JSON.stringify(next));
      const legacy = localStorage.getItem(baseKey);
      if (legacy) { const current = JSON.parse(legacy); if (current.meta.building === plan.meta.building && current.meta.floor === plan.meta.floor) writes.set(baseKey, JSON.stringify(next)); }
    }
  }
  writes.set(operationalKey, JSON.stringify(result.ledger));
  writes.set(auditStorageKey, prepareAudit([{ area: "Editor", action: "Data import", target: result.batch.dataset, detail: `${result.batch.fileName}: ${result.batch.imported} imported, ${result.batch.skipped} skipped; batch ${result.batch.id}` }]));
  const journal = [...writes.keys()].map(k => [k, localStorage.getItem(k)] as const);
  try { for (const [k, value] of writes) localStorage.setItem(k, value); }
  catch (error) { for (const [k, value] of journal) { if (value === null) localStorage.removeItem(k); else localStorage.setItem(k, value); } throw error; }
  workspaceChanged();
}
export async function confirmImport(input: ImportRequest) {
  const run = async () => { const workspace = importWorkspace(); if (importWorkspaceSignature(workspace) !== importWorkspaceSignature(input.workspace)) throw new Error("Workspace changed after preview. Validate again."); const reply = await importRequest<ImportCommit>("commit", { ...input, workspace }); applyImportResult(workspace, reply); return reply; };
  return navigator.locks ? navigator.locks.request("dmk-floorplan-document-v1", run) : run();
}

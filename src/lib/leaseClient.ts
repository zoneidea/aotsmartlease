"use client";
import { z } from "zod";
import { commercialDemo, type Tenant } from "./commercialDemo";
import { importWorkspace, importWireWorkspace } from "./importClient";
import { importWorkspaceSignature } from "./importSignature";
import { apiPath } from "./apiTransport";
import { leaseEventSchema, type executeLeaseCommand, type LeaseCommand, type LeaseEvent } from "./leaseWorkflows";
import { locationId } from "./floorPlanApi";
import { prepareAudit, auditStorageKey } from "./demoAudit";
import { workspaceChanged } from "@/repositories/editorRepository";
import type { LeaseDocument } from "./leaseMetadata";
export const leaseEventsKey = "dmk-lease-events-v1";
export function loadLeaseEvents(): LeaseEvent[] { return z.array(leaseEventSchema).parse(JSON.parse(localStorage.getItem(leaseEventsKey) ?? "[]")); }
export async function leaseRequest<T>(resource: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(apiPath(`/api/mock/leases/${resource}`), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message ?? "Lease request failed.");
  return result as T;
}
export async function commitLease(command: LeaseCommand, attachment?: { metadata: LeaseDocument; file: File }) {
  const run = async () => {
    const workspace = importWorkspace(), events = loadLeaseEvents();
    const reply = await leaseRequest<ReturnType<typeof executeLeaseCommand>>("commands", { workspace: importWireWorkspace(workspace), command: { ...command, tenant: { ...command.tenant, logoDataUrl: undefined }, expected: command.expected ? { ...command.expected, logoDataUrl: undefined } : undefined }, events });
    if (reply.duplicate) return reply.event.after;
    if (importWorkspaceSignature(importWorkspace()) !== importWorkspaceSignature(workspace) || JSON.stringify(loadLeaseEvents()) !== JSON.stringify(events)) throw new Error("Workspace changed while saving. Reopen the form.");
    let addedAsset = false;
    if (attachment) { await leaseAsset("put", attachment.metadata.id, attachment.file); addedAsset = true; }
    // No await between the final conflict check and this synchronous write journal.
    if (importWorkspaceSignature(importWorkspace()) !== importWorkspaceSignature(workspace)) { if (addedAsset) await leaseAsset("delete", attachment!.metadata.id); throw new Error("Workspace changed while saving. Reopen the form."); }
    const latestLogos = new Map(commercialDemo.loadTenants().map(t => [t.id, t.logoDataUrl]));
    const logoChanged = command.action !== "update" || command.tenant.logoDataUrl !== command.expected?.logoDataUrl;
    const tenants = reply.tenants.map(t => ({ ...t, logoDataUrl: t.id === command.tenant.id && logoChanged ? command.tenant.logoDataUrl : latestLogos.get(t.id) }));
    const writes = new Map<string, string>([["dmk-tenants-v1", JSON.stringify(tenants)], [leaseEventsKey, JSON.stringify([reply.event, ...events])], [auditStorageKey, prepareAudit([{ area: "Tenants", action: command.action === "renew" ? "Renew lease" : command.action === "create" ? "Create lease" : "Update lease", target: reply.event.after.contractNumber, detail: `${command.reason}; operation ${command.operationId}; ${reply.event.before?.contractNumber ?? "new"} -> ${reply.event.after.contractNumber}` }])]]);
    for (const plan of workspace.plans) {
      const updates = reply.statusChanges.filter(c => c.building === plan.meta.building && c.floor === plan.meta.floor);
      if (!updates.length) continue;
      const next = { ...plan, meta: { ...plan.meta, revision: (plan.meta.revision ?? 0) + 1, updatedAt: reply.event.at, published: false }, blocks: plan.blocks.map(b => ({ ...b, status: updates.find(c => c.id === b.id)?.status ?? b.status })) };
      const key = "dmk-floorplan-document-v1";
      writes.set(`${key}:${locationId(plan.meta.building)}:${locationId(plan.meta.floor)}`, JSON.stringify(next));
      const legacy = JSON.parse(localStorage.getItem(key) ?? "null");
      if (legacy?.meta.building === plan.meta.building && legacy.meta.floor === plan.meta.floor) writes.set(key, JSON.stringify(next));
    }
    const journal = [...writes.keys()].map(key => [key, localStorage.getItem(key)] as const);
    try { for (const [key, value] of writes) localStorage.setItem(key, value); }
    catch (error) { for (const [key, value] of journal) { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } if (addedAsset) await leaseAsset("delete", attachment!.metadata.id); throw error; }
    workspaceChanged();
    return tenants.find(t => t.id === reply.event.after.id)!;
  };
  return navigator.locks ? navigator.locks.request("dmk-floorplan-document-v1", run) : run();
}
export async function leaseAsset(action: "get" | "put" | "delete", id: string, blob?: Blob): Promise<Blob | undefined> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("dmk-lease-assets", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("pdfs");
    open.onerror = () => reject(new Error("Could not open PDF storage."));
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction("pdfs", action === "get" ? "readonly" : "readwrite"), store = tx.objectStore("pdfs");
      const req = action === "get" ? store.get(id) : action === "put" ? store.put(blob, id) : store.delete(id);
      tx.oncomplete = () => { db.close(); resolve(action === "get" ? req.result as Blob | undefined : undefined); };
      tx.onabort = tx.onerror = () => { db.close(); reject(new Error("Could not save/read this PDF. Check browser storage space.")); };
    };
  });
}
export function latestLease(id: string): Tenant | undefined { return commercialDemo.loadTenants().find(t => t.id === id); }

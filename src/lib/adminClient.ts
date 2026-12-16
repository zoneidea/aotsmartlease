"use client";
import { apiPath } from "./apiTransport";
import { commercialDemo, type AdminData } from "./commercialDemo";
import { importWorkspace, importWireWorkspace } from "./importClient";
import { importWorkspaceSignature } from "./importSignature";
import { recordAudit, type AuditChange } from "./demoAudit";
import type { previewExpiryEmail } from "./expiryEmail";
export async function adminRequest<T>(resource: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(apiPath(`/api/mock/admin/${resource}`), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  const result = await response.json(); if (!response.ok) throw new Error(result.error?.message ?? "Admin request failed."); return result as T;
}
export async function commitAdmin(next: AdminData, expected: AdminData, change: Omit<AuditChange, "area">) {
  const run = async () => {
    const current = commercialDemo.loadAdmin(), workspace = importWorkspace();
    if (JSON.stringify(current) !== JSON.stringify(expected)) throw new Error("Admin settings changed. Reload before saving.");
    const reply = await adminRequest<{ admin: AdminData }>("commands", { admin: current, next, workspace: importWireWorkspace(workspace) });
    if (importWorkspaceSignature(importWorkspace()) !== importWorkspaceSignature(workspace)) throw new Error("Workspace changed while saving Admin. Reload and retry.");
    return commercialDemo.saveAdmin(reply.admin, change, current);
  };
  return navigator.locks ? navigator.locks.request("dmk-floorplan-document-v1", run) : run();
}
export async function emailPreview(admin: AdminData, test = false, signal?: AbortSignal) {
  const result = await adminRequest<ReturnType<typeof previewExpiryEmail>>(test ? "email-test" : "email-preview", { admin, workspace: importWireWorkspace(importWorkspace()) }, signal);
  if (test) recordAudit({ area: "Admin", action: "Simulated expiry email", target: "Email notification preview", detail: `${result.recipients.length} recipients; ${result.rows.length} contracts; no mail sent` });
  return result;
}

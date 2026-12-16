import type { CommercialWorkspace } from "./commercialWorkspace";
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, canonical(v)]));
  return value;
}
/** Exclude render-only bytes and seed timestamps; retain all durable business state. */
export function importWorkspaceSignature(workspace: CommercialWorkspace) {
  return JSON.stringify(canonical({ plans: workspace.plans.map(p => ({ ...p, background: p.background ? { ...p.background, dataUrl: "" } : null, meta: { ...p.meta, updatedAt: "", readSource: undefined } })).sort((a, b) => (a.meta.building + a.meta.floor).localeCompare(b.meta.building + b.meta.floor)),
    tenants: workspace.tenants.map(t => ({ ...t, logoDataUrl: undefined })).sort((a, b) => a.id.localeCompare(b.id)), expiryDays: workspace.expiryDays, operationalData: workspace.operationalData }));
}

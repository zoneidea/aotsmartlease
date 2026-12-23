"use client";
import type { commercialAnalytics } from "./commercialAnalytics";
import type { AnalyticsFilters } from "./reportCatalog";
import { loadAudit } from "./demoAudit";
import type { commercialDashboard, DashboardFilters } from "./commercialDashboard";
import { apiMode, apiPath, fetchReadOnlyJson, readApiJson } from "./apiTransport";
import { loadOperationalData } from "./operationalData";


import { useEffect, useMemo, useState } from "react";
import { useWorkspaceData } from "@/hooks/useWorkspaceData";
import type { CommercialWorkspace, TenantChange, commercialReport, tenantDirectory, simulateTenantChange } from "./commercialWorkspace";
import { commercialDemo, type Tenant } from "./commercialDemo";
import { publishedPlan } from "@/repositories/editorRepository";
import { demoPlan } from "./demoDataset";
import { blankFloorDocument } from "./seed";
import { registeredLocations, seededLocations } from "./adminMaster";

type Results = {
  analytics: ReturnType<typeof commercialAnalytics>;
  dashboard: ReturnType<typeof commercialDashboard>;
  tenants: ReturnType<typeof tenantDirectory>;
  reports: ReturnType<typeof commercialReport>;
  "tenant-change": ReturnType<typeof simulateTenantChange>;
};

function withoutLogo(tenant: Tenant) {
  return { ...tenant, logoDataUrl: undefined };
}

async function request<K extends keyof Results>(resource: K, workspace: CommercialWorkspace, change?: TenantChange, signal?: AbortSignal, filters?: DashboardFilters | AnalyticsFilters): Promise<Results[K]> {
  const url = apiPath(`/api/mock/commercial/${resource}`);
  const init = {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workspace, change, filters }), signal,
  };
  const result = resource === "tenant-change" ? await readApiJson(await fetch(url, init)) : await fetchReadOnlyJson(url, init);
  if (apiMode === "mock" && result.demo !== true) throw new Error("Could not load demo commercial data.");
  return result as Results[K];
}

export function useCommercialResource<K extends "tenants" | "reports" | "dashboard" | "analytics">(resource: K, filters?: DashboardFilters) {
  const { documents, tenants, admin, ready, reload, error: workspaceError } = useWorkspaceData();
  const [retry, setRetry] = useState(0);
  const snapshot = useMemo(() => {
    if (!ready) return null;
    const plans = [...documents];
    for (const { building, floor } of [...seededLocations, ...registeredLocations(admin.buildings)]) {
      if (!plans.some(plan => plan.meta.building === building && plan.meta.floor === floor)) {
        plans.push(demoPlan(building,floor)??blankFloorDocument(building, floor));
      }
    }
    const savedTenants = tenants;
    let operationalData, snapshotError = workspaceError;
    try { const ledger = loadOperationalData(); operationalData = { ...ledger, batches: resource === "analytics" ? ledger.batches.map(batch => ({ ...batch, rows: undefined })) : [] }; } catch (e) { snapshotError = e instanceof Error ? e.message : "Could not read saved imports."; }
    const workspace = { plans: plans.map(source => {const plan=resource!=="tenants"?publishedPlan(source):source;return { ...plan, background: null };}), tenants: savedTenants.map(withoutLogo), expiryDays: admin.expiryDays, defaultRate: admin.defaultRate, auditEntries: resource === "analytics" ? loadAudit() : undefined, operationalData };
    return { plans, tenants: savedTenants, workspace, error: snapshotError };
  }, [documents, tenants, admin.expiryDays, admin.defaultRate, admin.buildings, ready, resource, workspaceError]);
  const [result, setResult] = useState<Results[K]>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!snapshot) return;
    if (snapshot.error) { setResult(undefined); setError(snapshot.error); setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void request(resource, snapshot.workspace, undefined, controller.signal, filters).then(data => {
      if (!controller.signal.aborted) { setResult(data); setLoading(false); }
    }).catch(cause => {
      if (!controller.signal.aborted) {
        setResult(undefined);
        setError(cause instanceof Error ? cause.message : "Could not load demo commercial data.");
        setLoading(false);
      }
    });
    return () => controller.abort();
  }, [snapshot, resource, retry, filters]);

  const changeTenant = async (change: TenantChange) => {
    if (!snapshot) throw new Error("Wait for the demo workspace to load.");
    if (snapshot.error) throw new Error(snapshot.error);
    const latest = commercialDemo.loadTenants();
    const reply = await request("tenant-change", { ...snapshot.workspace, tenants: latest.map(withoutLogo) },
      change.action === "save" ? { ...change, tenant: withoutLogo(change.tenant) } : change);
    if (reply.statusChange) {
      const { id, spaceCode, status } = reply.statusChange;
      const plan = await commercialDemo.loadDocument(reply.location.building, reply.location.floor);
      if (!plan.blocks.some(space => space.id === id && space.spaceCode === spaceCode)) {
        throw new Error("This space changed. Reload the workspace and try again.");
      }
      await commercialDemo.saveDocument({ ...plan, meta: { ...plan.meta, updatedAt: new Date().toISOString() },
        blocks: plan.blocks.map(space => space.id === id ? { ...space, status } : space) });
    }
    const records = latest.filter(tenant => tenant.id !== reply.previousId);
    if (reply.tenant && change.action === "save") {
      const next = { ...reply.tenant, logoDataUrl: change.tenant.logoDataUrl };
      const index = latest.findIndex(tenant => tenant.id === next.id);
      if (index >= 0) records.splice(index, 0, next);
      else records.push(next);
    }
    commercialDemo.saveTenants(records);
    await reload();
  };
  return { result, snapshot, admin, error, loading, changeTenant, retry: () => { reload(); setRetry(value => value + 1); } };
}

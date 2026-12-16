import { leaseEarning, leaseOperational, leaseStatus } from "./leaseLifecycle";
import { auditEntrySchema } from "./demoAudit";
import { rentableArea,geometryAreaSqm } from "./planDomain";
import { demoAsOf,historicalMetrics,sampleInsights } from "./demoDataset";
import { z } from "zod";
import { operationalSchema } from "./operationalData";
import { financialMonths } from "./importProjections";
import fixture from "../../data/seed/floor-plan-insights.json";
import trendFixture from "../../data/seed/commercial-report.json";
import billingFixture from "../../data/seed/lease-billing.json";
import { contractSpaceStatus, currentTenantsBySpace, spaceCodeKey, tenantMatchesLocation, tenantSchema, type Tenant } from "./commercialDemo";
import { isDefaultPlanLocation } from "./floorPlanApi";
import { floorPlanMockSchema } from "./floorPlanMock";
import { knownSpaces, traceSpace } from "./spaceLineage";
import { contractHistory, floorContracts } from "./spaceContracts";
import { documentSchema } from "./validation";
import type { DocumentData } from "@/types/editor";

export const workspaceSchema = z.object({
  plans: z.array(documentSchema).min(1).max(100), tenants: z.array(tenantSchema).max(10000),
  asOf:z.iso.date().optional(),
  expiryDays: z.number().int().min(1).max(365),
  operationalData: operationalSchema.optional(),
  auditEntries: z.array(auditEntrySchema).max(20000).optional(), defaultRate: z.number().nonnegative().optional(),
});
export const tenantChangeSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), tenant: tenantSchema }),
  z.object({ action: z.literal("remove"), id: z.string().min(1) }),
]);
export type CommercialWorkspace = z.infer<typeof workspaceSchema>;
export type TenantChange = z.infer<typeof tenantChangeSchema>;

const insights = floorPlanMockSchema.parse(fixture);
const billing = z.record(z.string(), z.object({
  contractNumber: z.string(),
  deposit: z.object({ status: z.enum(["Paid", "Pending"]), months: z.number().int().positive() }),
  latestInvoice: z.object({ number: z.string(), status: z.enum(["Open", "Settled"]) }),
  fireSafetyValidUntil: z.iso.date(),
})).parse(billingFixture);
const bangkokDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" });
const earnsRent = leaseEarning;
export const monthlyLeaseRent = (tenant: Tenant) => tenant.areaSqm * tenant.rentalRate;

export function leaseDaysUntilEnd(tenant: Tenant, asOf: string) {
  if (!tenant.endDate || !earnsRent(tenant, asOf)) return null;
  const days = (Date.parse(tenant.endDate) - Date.parse(asOf)) / 86_400_000;
  return Number.isFinite(days) ? days : null;
}

function directory(workspace: CommercialWorkspace, asOf = workspace.asOf??bangkokDate.format(new Date())) {
  const rows = workspace.plans.flatMap(plan => {
    const spaces = knownSpaces(plan);
    const location = { building: plan.meta.building, floor: plan.meta.floor };
    return workspace.tenants.filter(tenant => tenantMatchesLocation(tenant, location)).map(tenant => ({
      tenant, location, zoning: spaces.get(spaceCodeKey(tenant.spaceCode))?.zoning ?? null,
      daysUntilEnd: leaseDaysUntilEnd(tenant, asOf), monthlyRent: monthlyLeaseRent(tenant),
    }));
  });
  return { demo: true as const, asOf, rows, locations: workspace.plans.map(({ meta: { building, floor } }) => ({ building, floor })) };
}

export function tenantDirectory(workspace: CommercialWorkspace) {
  const base = directory(workspace);
  return { ...base, photos: insights.photos, rows: base.rows.map(row => {
    const sample = billing[row.tenant.id];
    return {
      ...row,
      photoId: insights.photoByZoning[row.zoning ?? "Others"] ?? "retail",
      billing: sample?.contractNumber === row.tenant.contractNumber ? sample : null,
    };
  }) };
}

function floorMetrics(plan: DocumentData, tenants: Tenant[], asOf: string) {
  const active = currentTenantsBySpace(tenants, asOf);
  const inherited = new Map<string, Tenant>();
  const allocated = new Map<string, string>();
  for (const tenant of active.values()) {
    const current=[...new Map([tenant.spaceCode,...(tenant.spaceCodes??[])].flatMap(code=>traceSpace(plan,code).currentSpaces).map(b=>[b.id,b])).values()];
    if (current.length) allocated.set(tenant.id, current[0].zoning);
    if (!leaseOperational(tenant, asOf)) continue;
    for (const space of current) {
      const code = spaceCodeKey(space.spaceCode);
      const prior = inherited.get(code);
      if (!prior || prior.contractStatus === "Pending") inherited.set(code, tenant);
    }
  }
  const spaces = plan.blocks.map(space => {
    const key = spaceCodeKey(space.spaceCode);
    const tenant = inherited.get(key) ?? active.get(key);
    return { id: space.id, name: space.name, spaceCode: space.spaceCode, zoning: space.zoning,
      status: tenant ? leaseStatus(tenant, asOf) : tenants.some(t => traceSpace(plan, t.spaceCode).currentSpaces.some(b => b.id === space.id)) ? "Vacant" as const : space.status,
      tenant: tenant ?? null, areaSqm:rentableArea(space), geometryAreaSqm:geometryAreaSqm(space),usage:space.usage??"rentable", building: plan.meta.building, floor: plan.meta.floor };
  });
  const rentable=spaces.filter(space=>space.usage==="rentable");
  const occupied = rentable.filter(space => space.status === "Occupied").length;
  const inProcess = rentable.filter(space => space.status === "On Process").length;
  return { spaces, occupied, inProcess, vacant: rentable.length - occupied - inProcess, allocated };
}

export function commercialReport(workspace: CommercialWorkspace, asOf = workspace.asOf ?? bangkokDate.format(new Date())) {
  const { rows } = directory(workspace, asOf);
  const zonings = new Map<string, { zoning: string; area: number; rent: number }>();
  const metrics = workspace.plans.map(plan => {
    const { spaces, occupied, inProcess, vacant, allocated } = floorMetrics(plan, workspace.tenants.filter(t => tenantMatchesLocation(t, plan.meta)), asOf);
    return { plan, spaces, occupied, inProcess, vacant, allocated };
  });
  const occupied = metrics.reduce((sum, floor) => sum + floor.occupied, 0);
  const vacant = metrics.reduce((sum, floor) => sum + floor.vacant, 0);
  const spaces = metrics.flatMap(floor => floor.spaces);
  const allocatedRentRows = rows.filter(row => earnsRent(row.tenant, asOf) && metrics.some(floor => floor.allocated.has(row.tenant.id)));
  const area = allocatedRentRows.reduce((sum, row) => sum + row.tenant.areaSqm, 0);
  const rent = allocatedRentRows.reduce((sum, row) => sum + row.monthlyRent, 0);
  const guaranteed = allocatedRentRows.filter(row => row.tenant.minGuaranteeRate !== undefined);
  const guaranteedArea = guaranteed.reduce((sum, row) => sum + row.tenant.areaSqm, 0);
  const minGuaranteeAverage = guaranteedArea ?
    guaranteed.reduce((sum, row) => sum + row.tenant.areaSqm * (row.tenant.minGuaranteeRate ?? 0), 0) / guaranteedArea : null;
  for (const row of allocatedRentRows) {
    const zoning = metrics.map(floor => floor.allocated.get(row.tenant.id)).find(Boolean) ?? row.zoning ?? "Others";
    const totals = zonings.get(zoning) ?? { zoning, area: 0, rent: 0 };
    zonings.set(zoning, { ...totals, area: totals.area + row.tenant.areaSqm, rent: totals.rent + row.monthlyRent });
  }
  const expiry = [30, 60, 90].map(window => {
    const matches = rows.filter(row => row.daysUntilEnd !== null && row.daysUntilEnd >= 0 && row.daysUntilEnd <= window);
    return { window, count: matches.length, rent: matches.reduce((sum, row) => sum + row.monthlyRent, 0) };
  });
  const expiryBands = [{ from: 0, to: 30 }, { from: 31, to: 60 }, { from: 61, to: 90 }].map(({ from, to }) => {
    const leases = rows.filter(row => row.daysUntilEnd !== null && row.daysUntilEnd >= from && row.daysUntilEnd <= to)
      .sort((a, b) => (a.daysUntilEnd ?? 0) - (b.daysUntilEnd ?? 0));
    return { from, to, count: leases.length, rent: leases.reduce((sum, row) => sum + row.monthlyRent, 0),
      leases: leases.map(({ tenant }) => ({ spaceCode: tenant.spaceCode, shopName: tenant.shopName })) };
  });
  const rentableSpaces=spaces.filter(s=>s.usage==="rentable");
  const rentableAreaSqm=rentableSpaces.reduce((n,s)=>n+s.areaSqm,0);
  const occupiedAreaSqm=rentableSpaces.filter(s=>s.status==="Occupied").reduce((n,s)=>n+s.areaSqm,0);
  const vacantAreaSqm=rentableSpaces.filter(s=>s.status==="Vacant").reduce((n,s)=>n+s.areaSqm,0);
  const historicalSnapshots=historicalMetrics(workspace.plans).filter(h=>workspace.plans.some(p=>p.meta.building===h.building&&p.meta.floor===h.floor&&(p.meta.datasetId||isDefaultPlanLocation(p.meta))));
  const financialHistory=financialMonths(workspace,historicalSnapshots);
  const monthly=new Map<string,number>();for(const p of financialHistory)monthly.set(p.period,(monthly.get(p.period)??0)+p.amountThb);
  const hasTrend = workspace.plans.some(plan => isDefaultPlanLocation(plan.meta));
  const contracts = workspace.plans.flatMap(plan => {
    const records = floorContracts(plan, workspace.tenants.filter(tenant => tenantMatchesLocation(tenant, plan.meta)), isDefaultPlanLocation(plan.meta) ? insights : floorPlanMockSchema.parse(sampleInsights(plan.meta.building,plan.meta.floor)??{...insights,spaces:[]}), asOf);
    return contractHistory(plan, records).map(entry => ({ ...entry, location: { building: plan.meta.building, floor: plan.meta.floor } }));
  });
  const attention = rows.filter(({ tenant, daysUntilEnd }) => leaseOperational(tenant, asOf) && (tenant.contractStatus === "Expiring" || tenant.contractStatus === "Pending") ||
    (daysUntilEnd !== null && daysUntilEnd >= 0 && daysUntilEnd <= workspace.expiryDays)).sort((a, b) => a.tenant.endDate.localeCompare(b.tenant.endDate));
  return { demo: true as const, asOf, rent, area, occupied, vacant, total: rentableSpaces.length, minGuaranteeAverage,rentableAreaSqm,occupiedAreaSqm,vacantAreaSqm,occupancyUnits:rentableSpaces.length?occupied/rentableSpaces.length*100:0,
    historicalSnapshots,financialHistory,importedRevenue:workspace.operationalData?.revenue??[],historicalAsOf:demoAsOf,readSources:[...new Set(workspace.plans.map(p=>p.meta.readSource??"legacy-preview"))],
    occupancy: rentableAreaSqm ? Math.round(occupiedAreaSqm / rentableAreaSqm * 1000)/10 : 0,
    spaces, rows, expiry, expiryBands, attention, contracts, zonings: [...zonings.values()].sort((a, b) => b.rent - a.rent),
    floors: metrics.map(({ plan, spaces, occupied, vacant, inProcess }) => ({
      building: plan.meta.building, floor: plan.meta.floor, total: spaces.filter(s=>s.usage==="rentable").length, occupied, vacant, inProcess,
      rentableAreaSqm:spaces.filter(s=>s.usage==="rentable").reduce((n,s)=>n+s.areaSqm,0),occupiedAreaSqm:spaces.filter(s=>s.usage==="rentable"&&s.status==="Occupied").reduce((n,s)=>n+s.areaSqm,0),
    })),
    trend:[...monthly].sort(([a],[b])=>a.localeCompare(b)).map(([period,amountThb])=>({period,amountThb})),
    legacyTrend:hasTrend?trendFixture.monthlyRevenue:[],trendSource:"DEMO billed snapshots with confirmed imported space/month replacements; periods without baseline contain imported rows only",
    trendYear: trendFixture.year,
    trendTargetThb: null as number|null,
  };
}

export function simulateTenantChange(workspace: CommercialWorkspace, change: TenantChange) {
  const previous = workspace.tenants.find(tenant => tenant.id === (change.action === "save" ? change.tenant.id : change.id));
  if (!previous && change.action === "remove") throw new Error("This tenant no longer exists.");
  const next = change.action === "save" ? { ...change.tenant, contractNumber: change.tenant.contractNumber.trim() } : undefined;
  const identity = previous ?? next!;
  const plan = workspace.plans.find(plan => tenantMatchesLocation(identity, plan.meta));
  if (!plan) throw new Error("This floor could not be found.");
  const key = spaceCodeKey(identity.spaceCode);
  const current = plan.blocks.find(space => spaceCodeKey(space.spaceCode) === key);
  if(!previous&&current&&(current.usage==="common"||current.usage==="closed"))throw new Error("Choose an active rentable space for a new contract.");
  if (!previous && !current) throw new Error("Choose an active space on this floor.");
  if (!next && (previous?.contractNumber||plan.spaceChanges?.some(event => [...event.before, ...event.after].some(space => spaceCodeKey(space.spaceCode) === key)))) {
    throw new Error("Contracts linked to Merge / Split history must be retained.");
  }
  if (next) {
    if(previous){next.spaceCodes=previous.spaceCodes;next.spaceId=previous.spaceId;next.signingSpaceIds=previous.signingSpaceIds;next.signingGeometry=previous.signingGeometry;}
    else if(current){next.spaceId=current.id;next.spaceCodes=[current.spaceCode];next.signingSpaceIds=[current.id];next.signingGeometry=[structuredClone(current)];}
    if (!next.id.trim() || !next.tenantName.trim() || !next.shopName.trim() ||
      (next.startDate && !z.iso.date().safeParse(next.startDate).success) ||
      (next.endDate && !z.iso.date().safeParse(next.endDate).success) ||
      (next.startDate && next.endDate && next.startDate > next.endDate)) throw new Error("Review the tenant information and lease dates.");
    if (previous && (spaceCodeKey(previous.spaceCode) !== spaceCodeKey(next.spaceCode) || !tenantMatchesLocation(next, plan.meta))) {
      throw new Error("A saved contract keeps its original space and floor.");
    }
    if (next.contractNumber && workspace.tenants.some(tenant => tenant.id !== next.id &&
      spaceCodeKey(tenant.contractNumber) === spaceCodeKey(next.contractNumber))) throw new Error("This contract number is already in use.");
    if (!previous && workspace.tenants.some(tenant => tenantMatchesLocation(tenant, plan.meta) && tenant.contractStatus !== "Expired" &&
      traceSpace(plan, tenant.spaceCode).currentSpaces.some(space => spaceCodeKey(space.spaceCode) === key))) {
      throw new Error("An existing contract is linked to this space.");
    }
  }
  const location = { building: plan.meta.building, floor: plan.meta.floor };
  const remaining = workspace.tenants.filter(tenant => tenant.id !== previous?.id);
  const status = next ? contractSpaceStatus(next.contractStatus) :
    remaining.some(tenant => tenantMatchesLocation(tenant, location) && spaceCodeKey(tenant.spaceCode) === key && earnsRent(tenant)) ? "Occupied" : "Vacant";
  return {
    demo: true as const, tenant: next ?? null, previousId: previous?.id ?? null, location,
    statusChange: current ? { id: current.id, spaceCode: current.spaceCode, status } : null,
  };
}

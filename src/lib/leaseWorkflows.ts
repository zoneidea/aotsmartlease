import { z } from "zod";
import { tenantSchema, tenantMatchesLocation, spaceCodeKey, type Tenant } from "./commercialDemo";
import { workspaceSchema, tenantDirectory, type CommercialWorkspace } from "./commercialWorkspace";
import { businessDate } from "./planDomain";
import { floorContracts } from "./spaceContracts";
import { sampleInsights } from "./demoDataset";
import { floorPlanMockSchema } from "./floorPlanMock";
import insightFixture from "../../data/seed/floor-plan-insights.json";
import { isDefaultPlanLocation } from "./floorPlanApi";
import { knownSpaces, traceSpace } from "./spaceLineage";
import { leaseEarning, leaseOperational, leasePhase, leaseStatus } from "./leaseLifecycle";

export const leaseCommandSchema = z.object({
  operationId: z.string().min(1).max(100), action: z.enum(["create", "update", "renew"]),
  tenant: tenantSchema, sourceId: z.string().optional(), expected: tenantSchema.optional(), reason: z.string().trim().min(1).max(1000),
});
export type LeaseCommand = z.infer<typeof leaseCommandSchema>;
export const leaseEventSchema = z.object({ id: z.string(), at: z.iso.datetime(), actor: z.string(), action: z.enum(["create", "update", "renew"]), reason: z.string(), request: z.string(), before: tenantSchema.nullable(), after: tenantSchema });
export type LeaseEvent = z.infer<typeof leaseEventSchema>;
export const leaseRequestSchema = z.object({ workspace: workspaceSchema, command: leaseCommandSchema, events: z.array(leaseEventSchema).max(10000).default([]) });
const wire = (t: Tenant) => ({ ...t, logoDataUrl: undefined });
const same = (a: unknown, b: unknown): boolean => {
  const stable = (v: unknown): unknown => Array.isArray(v) ? v.map(stable) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, val]) => val !== undefined).sort(([x], [y]) => x.localeCompare(y)).map(([k, val]) => [k, stable(val)])) : v;
  return JSON.stringify(stable(a)) === JSON.stringify(stable(b));
};
const codes = (p: CommercialWorkspace["plans"][number], t: Tenant) => new Set((t.spaceCodes?.length ? t.spaceCodes : [t.spaceCode]).flatMap(c => traceSpace(p, c).currentSpaces.map(b => b.id)));

/** Pure mock transaction. Original terms, documents, signing geometry and renewal links are retained. */
export function executeLeaseCommand(workspace: CommercialWorkspace, command: LeaseCommand, events: LeaseEvent[] = [], at = new Date().toISOString()) {
  const request = JSON.stringify({ ...command, tenant: wire(command.tenant), expected: command.expected ? wire(command.expected) : undefined });
  const receipt = events.find(e => e.id === command.operationId);
  if (receipt) {
    if (receipt.request !== request) throw new Error("This operation ID was already used for a different request.");
    return { demo: true as const, duplicate: true, tenants: workspace.tenants, event: receipt, statusChanges: [] as { building: string; floor: string; id: string; status: "Occupied" | "Vacant" | "On Process" }[] };
  }
  const source = workspace.tenants.find(t => t.id === (command.action === "update" ? command.tenant.id : command.sourceId));
  if (command.action !== "create" && !source) throw new Error("The source contract no longer exists.");
  if (source && (!command.expected || !same(wire(source), wire(command.expected)))) throw new Error("The contract changed while this form was open. Reopen it before saving.");
  let next = tenantSchema.parse({ ...command.tenant, tenantName: command.tenant.tenantName.trim(), shopName: command.tenant.shopName.trim(), contractNumber: command.tenant.contractNumber.trim() });
  if (next.historicalOnly) throw new Error("Historical fixture records are read-only.");
  if (!next.id || !next.tenantName || !next.shopName || !next.contractNumber || !z.iso.date().safeParse(next.startDate).success || !z.iso.date().safeParse(next.endDate).success || next.endDate <= next.startDate || next.areaSqm <= 0) throw new Error("Enter names, a unique contract number, positive area, and an end date after the start date.");
  if (workspace.tenants.some(t => t.id !== (command.action === "update" ? source!.id : "") && (t.id === next.id || spaceCodeKey(t.contractNumber) === spaceCodeKey(next.contractNumber)))) throw new Error("This contract number or record ID is already in use.");
  const plan = workspace.plans.find(p => tenantMatchesLocation(next, p.meta));
  if (!plan) throw new Error("Choose an existing floor.");
  const target = plan.blocks.find(b => spaceCodeKey(b.spaceCode) === spaceCodeKey(next.spaceCode));
  if (command.action === "update") {
    if (!tenantMatchesLocation(source!, plan.meta) || spaceCodeKey(next.spaceCode) !== spaceCodeKey(source!.spaceCode) || next.contractNumber !== source!.contractNumber) throw new Error("A saved contract retains its contract number, space and floor. Use renewal for a new term.");
    next = { ...next, spaceId: source!.spaceId, spaceCodes: source!.spaceCodes, signingSpaceIds: source!.signingSpaceIds, signingGeometry: source!.signingGeometry,
      renewedFromId: source!.renewedFromId, renewalRootId: source!.renewalRootId, renewalReason: source!.renewalReason,
      signingTenantName: source!.signingTenantName ?? source!.tenantName, signingShopName: source!.signingShopName ?? source!.shopName, createdAt: source!.createdAt };
    // Replacing an attachment adds a version; it cannot erase the original metadata.
    for (const doc of source!.documents ?? []) if (!next.documents?.some(d => same(d, doc))) throw new Error("Existing contract documents must be retained.");
  } else {
    if (!target?.visible || target.usage === "common" || target.usage === "closed") throw new Error("Choose a visible rentable space on this floor.");
    if (command.action === "renew") {
      if (!z.iso.date().safeParse(source!.endDate).success || next.startDate <= source!.endDate) throw new Error("A renewal must start after the original contract ends.");
      if (!tenantMatchesLocation(source!, plan.meta) || !codes(plan, source!).has(target.id)) throw new Error("A renewal must use a current descendant of its original space.");
      if (workspace.tenants.some(t => t.renewedFromId === source!.id)) throw new Error("This contract already has a renewal. Open the latest term.");
      next = { ...next, renewedFromId: source!.id, renewalRootId: source!.renewalRootId ?? source!.id, renewalReason: command.reason };
    } else {
      if (target.status !== "Vacant") throw new Error("Choose a vacant space for a new lease.");
      next = { ...next, renewedFromId: undefined, renewalRootId: undefined, renewalReason: undefined };
    }
    next = { ...next, spaceId: target.id, spaceCodes: [target.spaceCode], signingSpaceIds: [target.id], signingGeometry: [structuredClone(target)], signingTenantName: next.tenantName, signingShopName: next.shopName, createdAt: at };
  }
  next.updatedAt = at;
  const documents = next.documents ?? [];
  if (new Set(documents.map(d => d.id)).size !== documents.length) throw new Error("PDF document IDs must be unique.");
  for (const [index, doc] of documents.entries()) {
    if (doc.supersedesId && !documents.slice(0, index).some(d => d.id === doc.supersedesId)) throw new Error("A PDF replacement must reference an earlier document on the same lease.");
    if (workspace.tenants.some(t => t.id !== next.id && t.documents?.some(d => d.id === doc.id))) throw new Error("An attachment cannot be reassigned to another contract.");
  }
  const affected = codes(plan, next);
  const bookingChanged = command.action !== "update" || source!.startDate !== next.startDate || source!.endDate !== next.endDate || source!.contractStatus === "Expired" && next.contractStatus !== "Expired";
  for (const other of workspace.tenants) {
    if (!bookingChanged) continue; // Existing separate contracts can share a subsequently merged footprint.
    if (other.id === next.id || other.contractStatus === "Expired" || next.contractStatus === "Expired" || !tenantMatchesLocation(other, plan.meta)) continue;
    if (![...codes(plan, other)].some(id => affected.has(id))) continue;
    // Missing legacy dates cannot safely establish non-overlap.
    if (!other.startDate || !other.endDate || next.startDate <= other.endDate && next.endDate >= other.startDate) throw new Error(`Lease dates overlap contract ${other.contractNumber || other.id}.`);
  }
  const tenants = command.action === "update" ? workspace.tenants.map(t => t.id === next.id ? next : t) : [...workspace.tenants, next];
  const asOf = workspace.asOf ?? businessDate();
  const statusChanges = plan.blocks.filter(b => affected.has(b.id)).flatMap(b => {
    const owners = tenants.filter(t => tenantMatchesLocation(t, plan.meta) && leaseOperational(t, asOf) && codes(plan, t).has(b.id));
    const status = owners.some(t => leaseEarning(t, asOf)) ? "Occupied" as const : owners.length ? "On Process" as const : "Vacant" as const;
    return status === b.status ? [] : [{ building: plan.meta.building, floor: plan.meta.floor, id: b.id, status }];
  });
  const event: LeaseEvent = { id: command.operationId, at, actor: "Demo Admin", action: command.action, reason: command.reason, request, before: source ? wire(source) : null, after: wire(next) };
  return { demo: true as const, duplicate: false, tenants, event, statusChanges };
}

export const leaseDirectoryFiltersSchema = z.object({ query: z.string().max(200).default(""), buildings: z.array(z.string()).max(100).optional(), floor: z.string().default(""), status: z.string().default(""), zoning: z.string().default(""), expiry: z.union([z.literal(30), z.literal(60), z.literal(90)]).nullable().default(null), page: z.number().int().positive().default(1), pageSize: z.literal(20).default(20) });
export type LeaseDirectoryFilters = z.input<typeof leaseDirectoryFiltersSchema>;
export function leaseDirectory(workspace: CommercialWorkspace, input: LeaseDirectoryFilters = {}) {
  const f = leaseDirectoryFiltersSchema.parse(input), base = tenantDirectory(workspace);
  const scope = base.rows.filter(r => (!f.buildings || f.buildings.includes(r.location.building)) && (!f.floor || r.location.floor === f.floor));
  const allRows = scope.filter(r => (!f.status || leasePhase(r.tenant, base.asOf) === f.status) && (!f.zoning || r.zoning === f.zoning) && (!f.query || [r.tenant.spaceCode, ...(r.tenant.spaceCodes ?? []), r.tenant.shopName, r.tenant.tenantName, r.tenant.contractNumber, r.location.building, r.location.floor].join(" ").toLowerCase().includes(f.query.trim().toLowerCase())) && (f.expiry === null || r.daysUntilEnd !== null && r.daysUntilEnd >= (f.expiry === 30 ? 0 : f.expiry - 29) && r.daysUntilEnd <= f.expiry))
    .sort((a, b) => (b.tenant.updatedAt ?? "").localeCompare(a.tenant.updatedAt ?? ""));
  const pages = Math.max(1, Math.ceil(allRows.length / 20)), page = Math.min(f.page, pages), live = scope.filter(r => leaseEarning(r.tenant, base.asOf));
  return { ...base, rows: allRows.slice((page - 1) * 20, page * 20), page, pageSize: 20, pages, total: allRows.length,
    summary: { records: scope.length, active: live.length, areaSqm: live.reduce((n, r) => n + r.tenant.areaSqm, 0), fixedRentThb: live.reduce((n, r) => n + r.monthlyRent, 0), expiry: [30, 60, 90].map(end => ({ end, count: scope.filter(r => r.daysUntilEnd !== null && r.daysUntilEnd >= (end === 30 ? 0 : end - 29) && r.daysUntilEnd <= end).length })) } };
}

export function allLeaseRecords(workspace: CommercialWorkspace): Tenant[] {
  const legacy = workspace.plans.flatMap(plan => {
    const mock = floorPlanMockSchema.parse(isDefaultPlanLocation(plan.meta) ? insightFixture : sampleInsights(plan.meta.building, plan.meta.floor) ?? { ...insightFixture, spaces: [] });
    return floorContracts(plan, workspace.tenants.filter(t => tenantMatchesLocation(t, plan.meta)), mock).filter(c => !workspace.tenants.some(t => t.contractNumber === c.contractNumber)).map(c => ({ id: c.id, spaceCode: c.spaceCode, spaceCodes: c.spaceCodes, tenantName: c.companyName ?? c.tenantName, shopName: c.tenantName, contact: "", contractNumber: c.contractNumber, contractStatus: "Expired" as const, startDate: c.startDate, endDate: c.endDate, rentalRate: c.rentalRate ?? 0, areaSqm: c.areaSqm ?? 0, remark: "Read-only historical DEMO fixture. Full signed terms and PDF were not supplied.", location: { building: plan.meta.building, floor: plan.meta.floor }, historicalOnly: true, historicalAverageThb: c.monthlyRentThb }));
  });
  return [...workspace.tenants, ...legacy];
}
export function leaseHistory(workspace: CommercialWorkspace, id: string) {
  const all = allLeaseRecords(workspace);
  const selected = all.find(t => t.id === id);
  if (!selected) throw new Error("Contract not found.");
  const plan = workspace.plans.find(p => tenantMatchesLocation(selected, p.meta));
  if (!plan) throw new Error("Floor not found.");
  const relatives = new Set<string>();
  for (const code of selected.spaceCodes ?? [selected.spaceCode]) {
    const trace = traceSpace(plan, code);
    relatives.add(spaceCodeKey(code));
    for (const b of [...knownSpaces(plan).values()]) if (trace.currentSpaces.some(c => traceSpace(plan, b.spaceCode).currentSpaces.some(s => s.id === c.id))) relatives.add(spaceCodeKey(b.spaceCode));
  }
  const root = selected.renewalRootId ?? selected.id;
  const rows = all.filter(t => tenantMatchesLocation(t, plan.meta) && ((t.spaceCodes ?? [t.spaceCode]).some(c => relatives.has(spaceCodeKey(c))) || t.id === root || t.renewalRootId === root)).sort((a, b) => b.startDate.localeCompare(a.startDate));
  return { demo: true as const, asOf: workspace.asOf ?? businessDate(), selected, rows: rows.map(t => ({ tenant: t, phase: leasePhase(t, workspace.asOf), originalSpaceIds: t.spaceCodes ?? [t.spaceCode], currentSpaceIds: [...new Set((t.spaceCodes ?? [t.spaceCode]).flatMap(c => traceSpace(plan, c).currentSpaces.map(b => b.spaceCode)))], fixedRentThb: t.historicalOnly ? null : t.areaSqm * t.rentalRate, status: leaseStatus(t, workspace.asOf) })) };
}

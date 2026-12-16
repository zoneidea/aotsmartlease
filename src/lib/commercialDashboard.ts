import { leaseEarning, leaseOperational } from "./leaseLifecycle";
import { z } from "zod";
import { commercialReport, leaseDaysUntilEnd, monthlyLeaseRent, type CommercialWorkspace } from "./commercialWorkspace";
import { businessDate } from "./planDomain";
import { sampleLocation } from "./demoDataset";
import { traceSpace } from "./spaceLineage";
import { tenantMatchesLocation } from "./commercialDemo";
import { leaseFinance, importedSalesForLease } from "./leaseFinance";

export const dashboardFiltersSchema = z.object({
  query: z.string().trim().max(200).default(""), building: z.string().max(100).default("Terminal 2"),
  floor: z.string().max(100).default("main"), zoning: z.string().max(80).default(""),
  spaceStatus: z.enum(["", "Occupied", "Vacant", "On Process"]).default(""),
  contractStatus: z.enum(["", "Active", "Expiring", "Pending", "Expired"]).default(""),
  year: z.number().int().min(2000).max(2100).optional(),
});
export type DashboardFilters = z.input<typeof dashboardFiltersSchema>;
const round = (n: number) => Math.round(n * 100) / 100;

/** Current indicators share the report projection; completed history remains a frozen source. */
export function commercialDashboard(workspace: CommercialWorkspace, input: DashboardFilters = {}) {
  const asOf = workspace.asOf ?? businessDate();
  const filters = { ...dashboardFiltersSchema.parse(input), year: input.year ?? Number(asOf.slice(0, 4)) };
  const base = commercialReport(workspace, asOf);
  const plans = workspace.plans.filter(p => (!filters.building || p.meta.building === filters.building) &&
    (filters.floor === "all" || filters.floor === "main" && !sampleLocation(p.meta.building, p.meta.floor)?.areaId || p.meta.floor === filters.floor));
  const locations = new Set(plans.map(p => JSON.stringify([p.meta.building, p.meta.floor])));
  const query = filters.query.toLocaleLowerCase();
  const spaces = base.spaces.filter(s => locations.has(JSON.stringify([s.building, s.floor])) && s.usage === "rentable" &&
    (!filters.zoning || s.zoning === filters.zoning) && (!filters.spaceStatus || s.status === filters.spaceStatus) &&
    (!filters.contractStatus || s.tenant?.contractStatus === filters.contractStatus) &&
    (!query || [s.spaceCode, s.name, s.tenant?.shopName, s.tenant?.tenantName, s.tenant?.contractNumber, ...(s.tenant?.spaceCodes ?? [])].join(" ").toLocaleLowerCase().includes(query)));
  const selected = new Set(spaces.map(s => s.id));
  const rows = [...new Map(base.rows.filter(row => {
    const plan = plans.find(p => tenantMatchesLocation(row.tenant, p.meta));
    return plan && (!filters.contractStatus || row.tenant.contractStatus === filters.contractStatus) &&
      (row.tenant.spaceCodes ?? [row.tenant.spaceCode]).some(code => traceSpace(plan, code).currentSpaces.some(b => selected.has(b.id)));
  }).map(row => [row.tenant.id, row])).values()];
  const earning = rows.filter(r => leaseEarning(r.tenant, asOf));
  const pipeline = rows.filter(r => leaseOperational(r.tenant, asOf));
  const sumRent = (list: typeof rows) => round(list.reduce((n, r) => n + monthlyLeaseRent(r.tenant), 0));
  const opened = pipeline.filter(r => r.tenant.contractStatus !== "Pending" && r.tenant.openingStatus === "open");
  const notOpened = pipeline.filter(r => r.tenant.contractStatus === "Pending" || r.tenant.openingStatus === "not-open");
  const unspecified = pipeline.filter(r => !opened.includes(r) && !notOpened.includes(r));
  const bills = pipeline.map(r=>leaseFinance(r.tenant,importedSalesForLease(r.tenant,asOf.slice(0,7),workspace.operationalData?.revenue??[],workspace.tenants)));
  const completeBills = bills.filter(b=>b.total!==null);
  const area = spaces.reduce((n, s) => n + s.areaSqm, 0);
  const occupiedArea = spaces.filter(s => s.status === "Occupied").reduce((n, s) => n + s.areaSqm, 0);
  const contractedArea = earning.reduce((n, r) => n + r.tenant.areaSqm, 0);
  const expiry = [{ from: 0, to: 30 }, { from: 31, to: 60 }, { from: 61, to: 90 }].map(band => ({ ...band,
    count: earning.filter(r => { const days = leaseDaysUntilEnd(r.tenant, asOf); return days !== null && days >= band.from && days <= band.to; }).length }));
  const history = base.historicalSnapshots.filter(h => locations.has(JSON.stringify([h.building, h.floor])));
  const financialHistory = base.financialHistory.filter(h => locations.has(JSON.stringify([h.building, h.floor])));
  const months = Array.from({ length: 12 }, (_, i) => {
    const period = `${filters.year}-${String(i + 1).padStart(2, "0")}`;
    const records = history.flatMap(h => h.periods.filter(p => p.period === period && p.asOf <= asOf));
    const financial = financialHistory.filter(p => p.period === period && p.period <= asOf.slice(0,7));
    return { period, scopes: records.length, expectedScopes: plans.length,
      billedThb: financial.length ? round(financial.reduce((n, p) => n + p.amountThb, 0)) : null,
      vacantSqm: records.length ? round(records.reduce((n, p) => n + p.vacantSqm, 0)) : null,
      vacantUnits: records.length ? records.reduce((n, p) => n + p.vacantUnits, 0) : null };
  });
  const ytd = months.filter(m => m.period <= asOf.slice(0, 7) && m.billedThb !== null);
  const zoning = [...new Set(spaces.map(s => s.zoning))].map(name => ({ name, units: spaces.filter(s => s.zoning === name).length,
    areaSqm: round(spaces.filter(s => s.zoning === name).reduce((n, s) => n + s.areaSqm, 0)) }));
  return { demo: true as const, asOf, filters, readSources: [...new Set(plans.map(p => p.meta.readSource ?? "legacy-preview"))],
    options: { locations: workspace.plans.map(p => ({ building: p.meta.building, floor: p.meta.floor })),
      zonings: [...new Set(base.spaces.map(s => s.zoning))].sort(), years: [...new Set([Number(asOf.slice(0, 4)), ...base.trend.map(m => Number(m.period.slice(0, 4)))])].sort((a, b) => b - a) },
    occupancy: { rate: area ? round(occupiedArea / area * 100) : 0, occupiedSqm: round(occupiedArea), rentableSqm: round(area),
      occupiedUnits: spaces.filter(s => s.status === "Occupied").length, totalUnits: spaces.length },
    averageRentalRate: contractedArea ? round(sumRent(earning) / contractedArea) : null,
    monthlyFixedRentThb: sumRent(earning), expiringContracts: expiry.reduce((n, b) => n + b.count, 0), expiry,
    contracts: { active: earning.length - expiry.reduce((n, b) => n + b.count, 0), pending: rows.filter(r => r.tenant.contractStatus === "Pending").length,
      expired: rows.filter(r => r.tenant.contractStatus === "Expired").length, total: rows.length },
    forecast: { opened: { contracts: opened.length, amountThb: sumRent(opened) }, notOpened: { contracts: notOpened.length, amountThb: sumRent(notOpened) },
      unspecified: { contracts: unspecified.length, amountThb: sumRent(unspecified) }, contracts: pipeline.length, totalThb: sumRent(pipeline),
      basis: "Fixed rent estimate only; minimum guarantee and revenue share are not applied without confirmed contract rules." },
    billingEstimate: {month:asOf.slice(0,7),known:completeBills.length,expected:bills.length,knownSubtotalThb:round(completeBills.reduce((n,b)=>n+b.total!,0)),amountThb:completeBills.length===bills.length?round(completeBills.reduce((n,b)=>n+b.total!,0)):null},
    revenueYtd: { amountThb: ytd.length ? round(ytd.reduce((n, m) => n + m.billedThb!, 0)) : null, recordedMonths: ytd.length,
      lastPeriod: ytd.at(-1)?.period ?? null },
    vacant: { units: spaces.filter(s => s.status === "Vacant").length, areaSqm: round(spaces.filter(s => s.status === "Vacant").reduce((n, s) => n + s.areaSqm, 0)),
      inProcessSqm: round(spaces.filter(s => s.status === "On Process").reduce((n, s) => n + s.areaSqm, 0)) },
    zoning, months, historicalAsOf: base.historicalAsOf,
    historicalFilterScope: "Building, Floor and Revenue Year only. Other filters apply to current indicators; frozen history is not rewritten by current edits." };
}

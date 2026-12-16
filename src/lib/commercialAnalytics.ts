import { leaseOperational } from "./leaseLifecycle";
import { commercialReport, type CommercialWorkspace } from "./commercialWorkspace";
import { commercialDashboard } from "./commercialDashboard";
import { analyticsFiltersSchema, reportCatalog, type AnalyticsFilters } from "./reportCatalog";
import { leaseFinance, roundMoney, importedSalesForLease } from "./leaseFinance";
import { tenantMatchesLocation, type Tenant } from "./commercialDemo";
import { sampleLocation } from "./demoDataset";
import { traceSpace } from "./spaceLineage";
import { businessDate } from "./planDomain";


export function commercialAnalytics(workspace: CommercialWorkspace, input: AnalyticsFilters = {}) {
  const asOf = workspace.asOf ?? businessDate();
  const active = (t: Tenant) => leaseOperational(t, asOf);
  const f = { ...analyticsFiltersSchema.parse(input), year: input.year ?? Number(asOf.slice(0, 4)) };
  const calculationMonth = f.month ?? `${f.year}-${f.year === Number(asOf.slice(0, 4)) ? asOf.slice(5, 7) : "12"}`;
  const plans = workspace.plans.filter(p => (!f.building || p.meta.building === f.building) &&
    (f.floor === "all" || f.floor === "main" && !sampleLocation(p.meta.building, p.meta.floor)?.areaId || f.floor === p.meta.floor));
  const scoped = { ...workspace, plans }, base = commercialReport(scoped, asOf);
  const dashboard = commercialDashboard(workspace, { building: f.building, floor: f.floor, query: f.query, zoning: f.zoning, spaceStatus: f.status, year: f.year });
  const q = f.query.toLocaleLowerCase(), matches = (...values: unknown[]) => !q || values.flat().join(" ").toLocaleLowerCase().includes(q);
  const revenue = (workspace.operationalData?.revenue ?? []).filter(r => plans.some(p => p.meta.building===r.building && p.meta.floor===r.floor));
  const currentSpaces = base.spaces.filter(s => (!f.zoning || s.zoning === f.zoning) && (!f.status || s.status === f.status) && matches(s.building, s.floor, s.spaceCode, s.name, s.zoning, s.tenant?.shopName, s.tenant?.tenantName, s.tenant?.contractNumber));
  const selected = new Set(currentSpaces.filter(s=>s.usage==="rentable").map(s => s.id));
  function salesFor(tenant: Tenant) {
    return importedSalesForLease(tenant,calculationMonth,revenue,workspace.tenants);
  }
  const financeRows = base.rows.filter(row => active(row.tenant)).flatMap(row => {
    const plan = plans.find(p => tenantMatchesLocation(row.tenant, p.meta))!;
    const descendants = [...new Map((row.tenant.spaceCodes ?? [row.tenant.spaceCode]).flatMap(c => traceSpace(plan, c).currentSpaces).map(b => [b.id, b])).values()];
    if (!descendants.some(s => selected.has(s.id))) return [];
    const finance = leaseFinance(row.tenant, salesFor(row.tenant));
    if (f.billingRule && finance.appliedRule !== f.billingRule && row.tenant.concessionRule !== f.billingRule) return [];
    return [{ ...row, currentSpaceIds: descendants.map(s => s.spaceCode), finance,
      operating: row.tenant.contractStatus === "Pending" || row.tenant.openingStatus === "not-open" ? "pipeline" : row.tenant.openingStatus === "open" ? "open" : "unspecified" }];
  }).sort((a, b) => (f.sort === "asc" ? 1 : -1) * a.tenant.spaceCode.localeCompare(b.tenant.spaceCode, undefined, { numeric: true }));
  const sum = (rows: typeof financeRows, key: "fixedRent" | "ptax" | "tsc" | "concession" | "total") => {
    const known = rows.filter(r => r.finance[key] !== null);
    return { amountThb: known.length === rows.length ? roundMoney(known.reduce((n, r) => n + r.finance[key]!, 0)) : null,
      knownSubtotalThb: roundMoney(known.reduce((n, r) => n + r.finance[key]!, 0)), known: known.length, expected: rows.length };
  };
  const totals = { fixed: sum(financeRows, "fixedRent"), ptax: sum(financeRows, "ptax"), tsc: sum(financeRows, "tsc"), concession: sum(financeRows, "concession"), total: sum(financeRows, "total"),
    opened: sum(financeRows.filter(r => r.operating === "open"), "total"), pipeline: sum(financeRows.filter(r => r.operating === "pipeline"), "total"), unspecified: sum(financeRows.filter(r => r.operating === "unspecified"), "total") };
  const monthPeriods = Array.from({ length: 12 }, (_, i) => f.period === "12m" ? new Date(Date.UTC(Number(asOf.slice(0, 4)), Number(asOf.slice(5, 7)) - 12 + i, 1)).toISOString().slice(0, 7) : `${f.year}-${String(i + 1).padStart(2, "0")}`)
    .filter(period => f.period === "12m" || f.period === "year" || f.period === "ytd" && period <= asOf.slice(0, 7) || /^q[1-4]$/.test(f.period) && Math.ceil(Number(period.slice(5)) / 3) === Number(f.period[1]));
  const months = monthPeriods.map(period => {
    const source = base.financialHistory.filter(h => h.period === period && period <= asOf.slice(0, 7));
    const vacancy = base.historicalSnapshots.flatMap(h => h.periods.filter(p => p.period === period && p.asOf <= asOf));
    return { period, billedThb: source.length ? roundMoney(source.reduce((n, r) => n + r.amountThb, 0)) : null,
      recordedScopes: source.length, expectedScopes: plans.length, source: [...new Set(source.map(r => r.source))].join("; "),
      vacantSqm: vacancy.length ? roundMoney(vacancy.reduce((n, r) => n + r.vacantSqm, 0)) : null, vacantUnits: vacancy.length ? vacancy.reduce((n, r) => n + r.vacantUnits, 0) : null,
      vacancyScopes: vacancy.length, fixedRunRateThb: period === asOf.slice(0, 7) ? dashboard.forecast.totalThb : null };
  });
  const occupancy = plans.map(p => {
    const spaces = currentSpaces.filter(s => s.building === p.meta.building && s.floor === p.meta.floor && s.usage === "rentable");
    const area = (status?: string) => roundMoney(spaces.filter(s => !status || s.status === status).reduce((n, s) => n + s.areaSqm, 0));
    const totalArea = area(), occupiedArea = area("Occupied"), rate = totalArea ? occupiedArea / totalArea * 100 : null;
    return { building: p.meta.building, floor: p.meta.floor, total: spaces.length, totalArea, occupiedArea, inProcessArea: area("On Process"), vacantArea: area("Vacant"),
      occupied: spaces.filter(s => s.status === "Occupied").length, inProcess: spaces.filter(s => s.status === "On Process").length, vacant: spaces.filter(s => s.status === "Vacant").length, rate: rate === null ? null : roundMoney(rate) };
  }).filter(r => (!f.query || r.total > 0 || matches(r.building, r.floor)) && (!f.occupancyBand || r.rate !== null && (f.occupancyBand === "below80" ? r.rate < 80 : f.occupancyBand === "full" ? r.rate === 100 : r.rate >= 80)));
  const vacancies = currentSpaces.filter(s => s.usage === "rentable" && s.status !== "Occupied").map(s => ({ ...s, assumedRate: workspace.defaultRate ?? null,
    monthlyPotential: workspace.defaultRate === undefined ? null : roundMoney(s.areaSqm * workspace.defaultRate), vacantSince: null as string | null }));
  const expiry = financeRows.filter(r => ["Active", "Expiring"].includes(r.tenant.contractStatus) && r.daysUntilEnd !== null && r.daysUntilEnd >= 0 && r.daysUntilEnd <= 90)
    .map(r => ({ ...r, tier: r.daysUntilEnd! <= 30 ? 30 : r.daysUntilEnd! <= 60 ? 60 : 90 })).filter(r => !f.expiryTier || r.tier === Number(f.expiryTier)).sort((a, b) => a.daysUntilEnd! - b.daysUntilEnd!);
  const history = base.contracts.filter(r => matches(r.relatedSpaceIds, r.record.tenantName, r.record.contractNumber, r.location.building, r.location.floor)).map(entry => {
    const current = base.rows.filter(row => active(row.tenant) && tenantMatchesLocation(row.tenant, entry.location) && (row.tenant.spaceCodes ?? [row.tenant.spaceCode]).some(c => entry.relatedSpaceIds.includes(c.toUpperCase())));
    const prior = entry.record;
    const rate = current.length === 1 ? current[0].tenant.rentalRate : null;
    const transition = workspace.tenants.some(t => t.renewedFromId === prior.id) || prior.renewedFromId ? "renewal" : entry.history.some(e => e.restoresMergeId) ? "restored" : entry.history.some(e => e.kind === "split") ? "split" : entry.history.some(e => e.kind === "merge") ? "merge" : prior.status === "Expired" && current.length ? prior.companyName && current.length === 1 && prior.companyName === current[0].tenant.tenantName ? "renewal" : "new-operator" : "unknown";
    return { ...entry, currentOperators: current.map(r => ({ shopName: r.tenant.shopName, contractNumber: r.tenant.contractNumber, rentalRate: r.tenant.rentalRate, areaSqm: r.tenant.areaSqm })), transition,
      rateUplift: prior.status === "Expired" && prior.rentalRate && rate !== null ? roundMoney((rate / prior.rentalRate - 1) * 100) : null };
  }).filter(r => !f.transition || r.transition === f.transition);
  const end = Date.parse(`${asOf}T23:59:59.999+07:00`), cutoff = f.auditDays === "all" ? -Infinity : end - Number(f.auditDays) * 86400000;
  const audit = (workspace.auditEntries ?? []).filter(a => Date.parse(a.at) <= end && Date.parse(a.at) > cutoff && (!f.auditModule || a.area === f.auditModule) && (!f.auditAction || a.action === f.auditAction) && matches(a.actor, a.ipAddress, a.area, a.action, a.target, a.detail)).sort((a, b) => b.at.localeCompare(a.at));
  const meterSource = (workspace.operationalData?.meters ?? []).filter(r => plans.some(p => p.meta.building === r.building && p.meta.floor === r.floor) && r.date <= asOf);
  const meters = [...new Set(meterSource.map(r => JSON.stringify([r.spaceId, r.meterId])))].map(k => {
    const readings = meterSource.filter(r => JSON.stringify([r.spaceId, r.meterId]) === k).sort((a, b) => a.date.localeCompare(b.date)), last = readings.at(-1)!, previous = readings.at(-2);
    const plan = plans.find(p => p.meta.building === last.building && p.meta.floor === last.floor)!;
    return { ...last, currentSpaceIds: traceSpace(plan, last.spaceCode).currentSpaces.map(s => s.spaceCode), readings,
      consumption: previous && ["power", "water"].includes(last.kind) ? roundMoney(last.reading - previous.reading) : null, fromDate: previous?.date ?? null };
  }).filter(r => matches(r.spaceCode, r.currentSpaceIds, r.meterId, r.kind, r.building, r.floor));
  const quality: { severity: string; subject: string; issue: string; detail: string; href: string }[] = [];
  for (const r of financeRows) if (r.finance.missing.length) quality.push({ severity: "Warning", subject: r.tenant.contractNumber, issue: "Incomplete billing inputs", detail: r.finance.missing.join(", "), href: "/tenants" });
  for (const row of base.rows) if (!base.contracts.some(c => c.record.id === row.tenant.id && c.currentSpaceIds.length)) quality.push({ severity: row.tenant.contractStatus === "Expired" ? "Info" : "Warning", subject: row.tenant.contractNumber, issue: "No current space descendant", detail: row.tenant.spaceCode, href: "/tenants" });
  for (const month of months) if (month.recordedScopes < month.expectedScopes) quality.push({ severity: "Info", subject: month.period, issue: "Partial / missing recorded revenue", detail: `${month.recordedScopes}/${month.expectedScopes} location scopes; not a complete accounting total`, href: "/data-import" });
  for (const batch of workspace.operationalData?.batches ?? []) if (batch.skipped) quality.push({ severity: "Warning", subject: batch.fileName, issue: "Import skipped rows", detail: `${batch.skipped} skipped in batch ${batch.id}`, href: "/data-import" });
  if (!workspace.auditEntries?.some(a => a.ipAddress)) quality.push({ severity: "Info", subject: "Audit", issue: "Trusted IP / retention not verified", detail: "Browser-local Demo Admin events are not authenticated production audit records or a 90-day retention guarantee.", href: "/admin?module=audit" });
  const knownBilled = months.filter(m => m.billedThb !== null);
  const occupancySummary = { total:occupancy.reduce((n,r)=>n+r.total,0),totalArea:roundMoney(occupancy.reduce((n,r)=>n+r.totalArea,0)),occupiedArea:roundMoney(occupancy.reduce((n,r)=>n+r.occupiedArea,0)),inProcessArea:roundMoney(occupancy.reduce((n,r)=>n+r.inProcessArea,0)),vacantArea:roundMoney(occupancy.reduce((n,r)=>n+r.vacantArea,0)) };
  return { demo: true as const, asOf, filters: f, calculationMonth, catalog: reportCatalog, dashboard, totals, financeRows, months, occupancy, vacancies, expiry, history, audit, meters, quality,
    occupancySummary,scopedRentableArea:base.rentableAreaSqm,
    importedRevenue: revenue.filter(r => monthPeriods.includes(r.period) && matches(r.spaceCode, r.contractNumber, r.sourceReference)), historicalSnapshots: base.historicalSnapshots,
    recordedRevenue: knownBilled.length ? roundMoney(knownBilled.reduce((n, r) => n + r.billedThb!, 0)) : null,
    options: { locations: workspace.plans.map(p => ({ building: p.meta.building, floor: p.meta.floor })), zonings: [...new Set(base.spaces.map(s => s.zoning))].sort(),
      years: [...new Set([Number(asOf.slice(0, 4)), ...base.trend.map(r => Number(r.period.slice(0, 4)))])].sort((a, b) => b - a),
      auditModules: [...new Set((workspace.auditEntries ?? []).map(a => a.area))], auditActions: [...new Set((workspace.auditEntries ?? []).map(a => a.action))].sort() },
    basis: "Recorded history: Building / Floor / Year / Quarter only. Current estimates: signed terms and selected-month imported sales. Unknown inputs remain null; no retrospective invoice breakdown is inferred.",
    readSources: base.readSources };
}
export type CommercialAnalytics = ReturnType<typeof commercialAnalytics>;

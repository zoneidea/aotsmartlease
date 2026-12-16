import legacyLeases from "../../data/seed/legacy-lease-snapshot.json";
import baselineV2 from "../../data/seed/demo-v2-baseline.json";
import { sampleTenants, historicalMetrics } from "./demoDataset";
import type { Tenant } from "./commercialDemo";
import type { CommercialWorkspace } from "./commercialWorkspace";
import { traceSpace } from "./spaceLineage";
import type { FloorPlanMock } from "./floorPlanMock";
import type { DocumentData } from "@/types/editor";
import type { OperationalData } from "./operationalData";

/** Frozen DEMO leases supply the baseline; current edited rents never rewrite past billing. */
export function financialMonths(workspace: CommercialWorkspace, history: ReturnType<typeof historicalMetrics>) {
  const baseline = [...legacyLeases as Tenant[], ...sampleTenants(true)];
  const records = history.flatMap(h => h.periods.map(p => ({ building: h.building, floor: h.floor, period: p.period, amountThb: p.billedThb, source: "DEMO baseline", importedRows: 0 })));
  for (const imported of workspace.operationalData?.revenue ?? []) {
    const plan = workspace.plans.find(p => p.meta.building === imported.building && p.meta.floor === imported.floor);
    if (!plan) continue;
    const h = history.find(h => h.building === imported.building && h.floor === imported.floor)?.periods.find(p => p.period === imported.period);
    const leases = plan.meta.datasetId === "full-demo-v2" ? baselineV2.tenants as Tenant[] : baseline;
    const active = h ? leases.filter(t => h.contractIds.includes(t.id)) : [];
    const baselineCode = h?.spaceStates.find(s => s.spaceId === imported.spaceId)?.spaceCode ?? imported.spaceCode;
    // A multi-space DEMO lease has no per-space invoice lines: allocate equal shares, with the final space receiving the cent remainder.
    const allocated = active.reduce((sum, lease) => {
      const codes = lease.spaceCodes ?? [lease.spaceCode], position = codes.findIndex(c => c.toUpperCase() === baselineCode.toUpperCase());
      if (position < 0) return sum;
      const cents = Math.round(lease.areaSqm * lease.rentalRate * 100), part = Math.floor(cents / codes.length);
      return sum + (position === codes.length - 1 ? cents - part * (codes.length - 1) : part) / 100;
    }, 0);
    let row = records.find(r => r.building === imported.building && r.floor === imported.floor && r.period === imported.period);
    if (!row) { row = { building: imported.building, floor: imported.floor, period: imported.period, amountThb: 0, source: "Imported records only (no baseline)", importedRows: 0 }; records.push(row); }
    row.amountThb = Math.round((row.amountThb - allocated + imported.amountThb) * 100) / 100;
    row.importedRows++; if (h) row.source = "DEMO baseline with imported space/month replacements";
  }
  return records.sort((a, b) => a.period.localeCompare(b.period));
}

export function applyImportedInsights(base: FloorPlanMock, plan: DocumentData, ledger: OperationalData): FloorPlanMock {
  const importedRevenue = new Map<string, number>();
  const spaces = new Map(base.spaces.map(s => [s.spaceId, structuredClone(s)]));
  for (const block of plan.blocks) if (!spaces.has(block.id)) spaces.set(block.id, { spaceId: block.id, revenue: [], utility: null, leaseHistory: [] });
  for (const source of [...ledger.revenue, ...ledger.meters].filter(r => r.building === plan.meta.building && r.floor === plan.meta.floor)) {
    if (!spaces.has(source.spaceId)) spaces.set(source.spaceId, { spaceId: source.spaceId, revenue: [], utility: null, leaseHistory: [] });
  }
  for (const record of ledger.revenue.filter(r => r.building === plan.meta.building && r.floor === plan.meta.floor)) {
    // Historical Full Detail keeps the original source value; current descendants receive the display allocation below.
    if (!plan.blocks.some(b => b.id === record.spaceId)) {
      const original = spaces.get(record.spaceId)!;
      original.revenue = [...original.revenue.filter(r => r.period !== record.period), { period: record.period, amountThb: record.amountThb }];
    }
    const targets = traceSpace(plan, record.spaceCode).currentSpaces;
    const cents = Math.round(record.amountThb * 100), share = Math.floor(cents / Math.max(1, targets.length));
    // Accumulate records from several old IDs into a merged current space, once per source.
    for (const [i, target] of targets.entries()) {
      const space = spaces.get(target.id); if (!space) continue;
      const amount = (i === targets.length - 1 ? cents - share * (targets.length - 1) : share) / 100;
      const marker = `${target.id}:${record.period}`;
      const current = importedRevenue.get(marker) ?? 0; importedRevenue.set(marker, current + amount);
      space.revenue = [...space.revenue.filter(r => r.period !== record.period), { period: record.period, amountThb: current + amount }];
    }
  }
  function matchingReadings(id: string) { return ledger.meters.filter(r => r.building === plan.meta.building && r.floor === plan.meta.floor && (r.spaceId === id || traceSpace(plan, r.spaceCode).currentSpaces.some(b => b.id === id))); }
  for (const [id, space] of spaces) {
    const readings = matchingReadings(id).sort((a, b) => a.date.localeCompare(b.date));
    if (!readings.length) continue;
    const utility = space.utility ?? { widthM: null, lengthM: null, systems: [] };
    for (const meterId of new Set(readings.map(r => r.meterId))) {
      const all = readings.filter(r => r.meterId === meterId), latest = all.at(-1)!;
      const old = utility.systems.find(s => s.reference === meterId);
      utility.systems = [...utility.systems.filter(s => s.reference !== meterId), { kind: latest.kind, name: `${latest.kind} meter · source ${latest.spaceCode}`, reference: meterId, reading: latest.reading, unit: latest.unit, status: latest.status, route: old?.route ?? [], readings: all.map(r => ({ date: r.date, reading: r.reading })) }];
    }
    space.utility = utility;
  }
  return { ...base, spaces: [...spaces.values()] };
}

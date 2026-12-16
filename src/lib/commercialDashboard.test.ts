import { describe, expect, it } from "vitest";
import { commercialDashboard } from "./commercialDashboard";
import { commercialReport } from "./commercialWorkspace";
import { blankFloorDocument, seedBlock } from "./seed";
import { demoPlan, locationCatalog, sampleTenants } from "./demoDataset";
import { seedTenants, type Tenant } from "./commercialDemo";
import { mergeSpaces } from "./spaceLineage";

const asOf = "2026-12-16";
function workspace() {
  const plan = blankFloorDocument("Terminal 2", "Floor 2");
  plan.blocks = ["A", "B", "C"].map((code, i) => seedBlock(code, code, i ? "Retail" : "F&B", "Vacant", "rectangle", i * 100, 0, 100, 100, "#d6e2bc"));
  const active: Tenant = { id: "active", spaceCode: "A", spaceCodes: ["A", "B"], tenantName: "Operator", shopName: "Multi Shop", contractNumber: "ACTIVE-1", contact: "", contractStatus: "Active", startDate: "2026-01-01", endDate: "2027-01-05", rentalRate: 10, areaSqm: 200, minGuaranteeRate: 99, openingStatus: "open", remark: "", location: plan.meta };
  const pending: Tenant = { ...active, id: "pending", spaceCode: "C", spaceCodes: ["C"], contractNumber: "PENDING-1", contractStatus: "Pending", areaSqm: 100, rentalRate: 5, openingStatus: "not-open" };
  return { plans: [plan], tenants: [active, pending], expiryDays: 90, asOf };
}
describe("shared executive dashboard", () => {
  it("counts multi-space rent/expiry once and separates opening status from pending revenue", () => {
    const result = commercialDashboard(workspace(), { year: 2026 });
    expect(result.occupancy).toMatchObject({ totalUnits: 3, occupiedUnits: 2, rate: 66.67 });
    expect(result.monthlyFixedRentThb).toBe(2000);
    expect(result.averageRentalRate).toBe(10);
    expect(result.forecast).toMatchObject({ totalThb: 2500, contracts: 2, opened: { amountThb: 2000 }, notOpened: { amountThb: 500 } });
    expect(result.expiringContracts).toBe(1);
    expect(result.expiry.map(b => b.count)).toEqual([1, 0, 0]);
    expect(result.revenueYtd.amountThb).toBeNull();
  });
  it("exposes unknown opening status instead of assuming every active lease is open", () => {
    const w = workspace(); delete w.tenants[0].openingStatus;
    const result = commercialDashboard(w);
    expect(result.forecast.opened.amountThb).toBe(0);
    expect(result.forecast.unspecified).toEqual({ contracts: 1, amountThb: 2000 });
    expect(result.forecast.opened.amountThb + result.forecast.notOpened.amountThb + result.forecast.unspecified.amountThb).toBe(result.forecast.totalThb);
  });
  it("applies current filters and returns valid empty indicators", () => {
    const w = workspace();
    expect(commercialDashboard(w, { zoning: "F&B" }).occupancy.totalUnits).toBe(1);
    expect(commercialDashboard(w, { query: "ACTIVE-1" }).occupancy.totalUnits).toBe(2);
    expect(commercialDashboard(w, { contractStatus: "Pending" }).forecast.totalThb).toBe(500);
    const empty = commercialDashboard(w, { query: "no-match" });
    expect(empty.occupancy.totalUnits).toBe(0); expect(empty.averageRentalRate).toBeNull(); expect(empty.forecast.totalThb).toBe(0);
  });
  it("reflects lease and plan changes while preserving signing amounts through Merge", () => {
    const w = workspace();
    w.tenants[0].rentalRate = 20;
    expect(commercialDashboard(w).monthlyFixedRentThb).toBe(4000);
    const merged = mergeSpaces(w.plans[0], ["A", "B"], { actor: "Test", reason: "Combine" });
    w.plans[0] = merged.plan;
    const result = commercialDashboard(w);
    expect(result.occupancy.totalUnits).toBe(2);
    expect(result.monthlyFixedRentThb).toBe(4000);
    expect(w.tenants[0].spaceCodes).toEqual(["A", "B"]);
  });
  it("reconciles location-scoped totals and frozen revenue with Reports, leaving missing months empty", () => {
    const w = { plans: locationCatalog.map(l => demoPlan(l.building, l.floor)!), tenants: [...seedTenants, ...sampleTenants()], expiryDays: 90, asOf };
    const all = commercialDashboard(w, { floor: "all", year: 2026 });
    const report = commercialReport(w, asOf);
    expect(all.occupancy.totalUnits).toBe(report.total);
    expect(all.monthlyFixedRentThb).toBe(report.rent);
    expect(all.occupancy.rate).toBeCloseTo(report.occupiedAreaSqm / report.rentableAreaSqm * 100, 2);
    expect(all.revenueYtd.amountThb).toBe(report.trend.filter(m => m.period.startsWith("2026-")).reduce((n, m) => n + m.amountThb, 0));
    expect(all.months[11].billedThb).toBeNull();
    expect(commercialDashboard(w).occupancy.totalUnits).toBe(14 + 19 + 55 + 42);
    const before = all.months;
    w.tenants[0].rentalRate *= 2;
    expect(commercialDashboard(w, { floor: "all", year: 2026 }).months).toEqual(before);
  });
});

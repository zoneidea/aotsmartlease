import { describe, it, expect } from "vitest";
import { executeLeaseCommand, leaseDirectory, leaseHistory, type LeaseCommand } from "./leaseWorkflows";
import { blankFloorDocument, seedBlock, seedDocument } from "./seed";
import { seedTenants, tenantSchema, type Tenant } from "./commercialDemo";
import { commercialReport, type CommercialWorkspace } from "./commercialWorkspace";
import { commercialDashboard } from "./commercialDashboard";
import { commercialAnalytics } from "./commercialAnalytics";
import { leasePhase, addLeaseYears } from "./leaseLifecycle";
import { mergeSpaces, splitSpaceGeometry } from "./spaceLineage";
import { demoLeasePdf } from "./leasePdf";
import { businessDate } from "./planDomain";

function workspace(): CommercialWorkspace {
  const plan = blankFloorDocument("Terminal 2", "Floor 2");
  plan.blocks = ["A", "B", "C"].map((s, i) => seedBlock(s, s, "Retail", "Vacant", "rectangle", i * 100, 0, 100, 100, "#d6e2bc"));
  const tenant: Tenant = { ...seedTenants[0], id: "original", spaceCode: "A", spaceCodes: ["A"], spaceId: plan.blocks[0].id, signingSpaceIds: [plan.blocks[0].id], signingGeometry: [structuredClone(plan.blocks[0])], location: plan.meta, startDate: "2026-01-01", endDate: "2026-12-31", contractNumber: "FIRST", areaSqm: 100, rentalRate: 300 };
  plan.blocks[0].status = "Occupied";
  return { plans: [plan], tenants: [tenant], expiryDays: 90, asOf: "2026-12-16" };
}
function renewal(w: CommercialWorkspace): LeaseCommand {
  return { operationId: "renew-1", action: "renew", sourceId: w.tenants[0].id, expected: structuredClone(w.tenants[0]), reason: "Renew for three years", tenant: { ...w.tenants[0], id: "successor", contractNumber: "SECOND", startDate: "2027-01-01", endDate: "2029-12-31", rentalRate: 400 } };
}
describe("lease directory and immutable renewal workflows", () => {
  it("keeps Bangkok midnight and varying date arguments correct with a shared formatter", () => {
    expect(businessDate(new Date("2026-12-15T16:59:59Z"))).toBe("2026-12-15");
    expect(businessDate(new Date("2026-12-15T17:00:00Z"))).toBe("2026-12-16");
    expect(businessDate(new Date("2027-01-01T00:00:00Z"))).toBe("2027-01-01");
  });
  it("pages the filtered directory at exactly 20 and keeps summary independent of page/search", () => {
    const w = workspace(); w.tenants = Array.from({ length: 45 }, (_, i) => ({ ...w.tenants[0], id: String(i), contractNumber: `NO-${i}`, shopName: `Shop ${i}` }));
    const first = leaseDirectory(w), second = leaseDirectory(w, { page: 2 }), last = leaseDirectory(w, { page: 99 });
    expect(first.rows).toHaveLength(20); expect(second.rows).toHaveLength(20); expect(last.rows).toHaveLength(5); expect(last.page).toBe(3);
    expect(first.summary).toEqual(second.summary); expect(leaseDirectory(w, { query: "Shop 44" }).total).toBe(1);
    expect(leaseDirectory(w, { buildings: [] }).total).toBe(0);
  });
  it("appends a renewal without altering the source, and replays an idempotent operation only once", () => {
    const w = workspace(), before = structuredClone(w.tenants[0]), c = renewal(w), result = executeLeaseCommand(w, c);
    expect(result.tenants).toHaveLength(2); expect(result.tenants[0]).toEqual(before);
    expect(result.event.after).toMatchObject({ renewedFromId: "original", renewalRootId: "original", signingTenantName: before.tenantName });
    expect(leasePhase(result.event.after, w.asOf)).toBe("Scheduled"); expect(result.statusChanges).toEqual([]);
    const replay = executeLeaseCommand({ ...w, tenants: result.tenants }, c, [result.event]); expect(replay.duplicate).toBe(true); expect(replay.tenants).toHaveLength(2);
    expect(() => executeLeaseCommand(w, { ...c, reason: "Different" }, [result.event])).toThrow(/operation ID/);
  });
  it("does not double-count a scheduled renewal and switches current metrics at the effective date", () => {
    const w = workspace(), result = executeLeaseCommand(w, renewal(w)); w.tenants = result.tenants;
    expect(commercialReport(w).rent).toBe(30000); expect(commercialDashboard(w, { floor: "all" }).monthlyFixedRentThb).toBe(30000); expect(commercialAnalytics(w, { floor: "all" }).financeRows).toHaveLength(1);
    w.asOf = "2027-01-01";
    expect(commercialReport(w).rent).toBe(40000); expect(commercialDashboard(w, { floor: "all" }).monthlyFixedRentThb).toBe(40000); expect(commercialAnalytics(w, { floor: "all" }).financeRows[0].tenant.id).toBe("successor");
    expect(leasePhase(w.tenants[0], w.asOf)).toBe("Expired"); expect(w.tenants[0].contractStatus).toBe("Active");
  });
  it("rejects duplicate numbers, overlapping terms, stale edits and unrelated renewal spaces", () => {
    const w = workspace(), c = renewal(w);
    expect(() => executeLeaseCommand(w, { ...c, tenant: { ...c.tenant, contractNumber: " first " } })).toThrow(/already in use/);
    expect(() => executeLeaseCommand(w, { ...c, tenant: { ...c.tenant, startDate: "2026-12-31" } })).toThrow(/after the original/);
    expect(() => executeLeaseCommand(w, { ...c, expected: { ...w.tenants[0], shopName: "Stale" } })).toThrow(/changed/);
    expect(() => executeLeaseCommand(w, { ...c, tenant: { ...c.tenant, spaceCode: "B" } })).toThrow(/descendant/);
    const staged = executeLeaseCommand(w, c); expect(() => executeLeaseCommand({ ...w, tenants: staged.tenants }, { ...c, operationId: "other", tenant: { ...c.tenant, id: "third", contractNumber: "THIRD" } })).toThrow(/already has a renewal/);
  });
  it("creates a new lease with immutable signing snapshots and validates occupied/common spaces and positive area", () => {
    const w = workspace(), c: LeaseCommand = { operationId: "create", action: "create", reason: "New operator", tenant: { ...w.tenants[0], id: "new", spaceCode: "B", contractNumber: "NEW" } };
    const next = executeLeaseCommand(w, c); expect(next.event.after.signingGeometry?.[0].id).toBe(w.plans[0].blocks[1].id); expect(next.statusChanges[0].status).toBe("Occupied");
    expect(() => executeLeaseCommand(w, { ...c, tenant: { ...c.tenant, spaceCode: "A" } })).toThrow(/vacant/);
    expect(() => executeLeaseCommand(w, { ...c, tenant: { ...c.tenant, areaSqm: 0 } })).toThrow(/positive area/);
    w.plans[0].blocks[1].usage = "common"; expect(() => executeLeaseCommand(w, c)).toThrow(/rentable/);
  });
  it("preserves identity, document versions and renewal links when editing", () => {
    const w = workspace(), doc = { id: "pdf-a", fileName: "original.pdf", size: 500, mime: "application/pdf" as const, pageCount: 1, sha256: "a".repeat(64), uploadedAt: "2026-12-01T00:00:00.000Z", kind: "lease" as const }; w.tenants[0].documents = [doc];
    const c: LeaseCommand = { operationId: "edit", action: "update", expected: structuredClone(w.tenants[0]), reason: "Update contact", tenant: { ...w.tenants[0], contactPerson: "Demo Contact", contactEmail: "contact@example.test", documents: [doc, { ...doc, id: "pdf-b", supersedesId: doc.id }], signingGeometry: [] } };
    const result = executeLeaseCommand(w, c); expect(result.event.after.signingGeometry).toEqual(w.tenants[0].signingGeometry); expect(result.event.after.signingTenantName).toBe(w.tenants[0].tenantName); expect(result.event.after.documents).toHaveLength(2);
    expect(() => executeLeaseCommand(w, { ...c, tenant: { ...c.tenant, documents: [] } })).toThrow(/retained/);
    expect(() => executeLeaseCommand(w, { ...c, tenant: { ...c.tenant, contractNumber: "REPLACE" } })).toThrow(/retains/);
    expect(tenantSchema.safeParse({ ...c.tenant, contactEmail: "invalid" }).success).toBe(false);
  });
  it("retains source contracts through Merge / Split and rejects a renewal overlapping another inherited operator", () => {
    const w = workspace(); w.plans[0].blocks.forEach(b => b.locked = false);
    const merged = mergeSpaces(w.plans[0], ["A", "B"], { actor: "Demo", reason: "Combine" }).plan; w.plans = [merged];
    const c = renewal(w); c.tenant.spaceCode = merged.blocks.find(b => b.spaceCode !== "C")!.spaceCode;
    const result = executeLeaseCommand(w, c); w.tenants = result.tenants;
    expect(leaseHistory(w, "original").rows.map(r => r.tenant.contractNumber)).toEqual(["SECOND", "FIRST"]);
    expect(leaseHistory(w, "original").rows[1].originalSpaceIds).toEqual(["A"]);
    expect(leaseHistory(w, "original").rows[1].currentSpaceIds).toEqual([c.tenant.spaceCode]);
    w.plans = [splitSpaceGeometry(merged, c.tenant.spaceCode, { restore: true }, { actor: "Demo", reason: "Restore" }).plan];
    expect(leaseHistory(w, "successor").rows.find(r => r.tenant.id === "original")?.currentSpaceIds).toEqual(["A"]);
    const other = { ...w.tenants[0], id: "other", spaceCode: "B", spaceCodes: ["B"], contractNumber: "OTHER", endDate: "2028-12-31" };
    expect(() => executeLeaseCommand({ ...w, plans: [merged], tenants: [w.tenants[0], other] }, c)).toThrow(/overlap/);
  });
  it("includes supplied historical tenant fixtures without inventing signed financial fields", () => {
    const w = { plans: [seedDocument()], tenants: structuredClone(seedTenants), expiryDays: 90, asOf: "2026-12-16" };
    const h = leaseHistory(w, "tenant-r04"), legacy = h.rows.find(r => r.tenant.historicalOnly);
    expect(legacy).toBeDefined(); expect(legacy?.tenant.documents).toBeUndefined(); expect(legacy?.tenant.historicalAverageThb).toBeGreaterThan(0);
    expect(leaseHistory(w, legacy!.tenant.id).selected.historicalOnly).toBe(true);
  });
  it("allows profile corrections to existing separate contracts after their spaces are merged", () => {
    const w = workspace();
    w.tenants.push({ ...w.tenants[0], id: "second-operator", spaceCode: "B", spaceCodes: ["B"], contractNumber: "OTHER-OPERATOR" });
    w.plans[0].blocks.forEach(b => b.locked = false);
    w.plans = [mergeSpaces(w.plans[0], ["A", "B"], { actor: "Demo", reason: "Combine footprints" }).plan];
    const source = w.tenants[0];
    const result = executeLeaseCommand(w, { operationId: "profile-fix", action: "update", expected: source, reason: "Correct contact", tenant: { ...source, contactPerson: "Corrected contact" } });
    expect(result.event.after.contactPerson).toBe("Corrected contact");
    expect(result.event.after.spaceCode).toBe("A"); expect(result.tenants[1]).toEqual(w.tenants[1]);
  });
  it("generates a four-page unsigned PDF and clamps leap-day year arithmetic", () => {
    const pdf = demoLeasePdf(workspace().tenants[0]); expect(pdf.subarray(0, 8).toString()).toBe("%PDF-1.4"); expect(pdf.toString()).toContain("/Count 4"); expect(pdf.toString()).toContain("NOT A SIGNED CONTRACT"); expect(addLeaseYears("2028-02-29", 1)).toBe("2029-02-28");
  });
});

import { describe, it, expect } from "vitest";
import { adminSchema } from "./adminSchema";
import { seedAdmin, seedTenants, validateAdmin } from "./commercialDemo";
import { rolePermissions, roleSchema } from "./adminMaster";
import { effectiveAccess } from "./adminAccess";
import { previewExpiryEmail, nextEmailRun } from "./expiryEmail";
import { defaultEmailSettings, emailSettingsSchema } from "./adminSettings";
import { seedBlock, seedDocument } from "./seed";
import { mergeSpaces } from "./spaceLineage";
import example from "../../data/seed/admin-settings-example.json";
import { userSchema } from "./adminSettings";
const config = () => adminSchema.parse(structuredClone(seedAdmin));
const usage = { plans: [], zoneCount: () => 0, locationInUse: () => false };
describe("Admin roles, scoped access and expiry email mocks", () => {
  it("keeps the reviewable mock JSON aligned with the actual role/user/email schemas", () => {
    const a = config(), role = roleSchema.parse(example.role), user = userSchema.parse(example.user);
    a.roles.push(role); a.users.push(user); a.emailSettings = emailSettingsSchema.parse(example.emailSettings);
    expect(() => validateAdmin(a, config(), usage)).not.toThrow();
    expect(effectiveAccess(a, user.id).reportIds).toEqual(["expiry", "history"]);
  });
  it("migrates five-module roles and old alert settings without losing saved custom choices", () => {
    const old = structuredClone(seedAdmin) as unknown as Record<string, unknown>;
    delete old.emailSettings;
    const roles = (old.roles as { id: string; permissions: Record<string, unknown> }[]);
    for (const r of roles) { delete r.permissions.dashboard; delete r.permissions.imports; }
    old.alerts = [{ id: "custom", label: "Custom", days: 45, enabled: true, color: "#03a9f4", channel: "Viewer highlight" }];
    const next = adminSchema.parse(old);
    expect(next.roles[0].permissions.imports.edit).toBe(true);
    expect(next.roles[1].permissions.imports.view).toBe(false);
    expect(next.roles[1].permissions.tenants.edit).toBe(true);
    expect(next.emailSettings).toMatchObject({ enabled: false, ruleIds: ["custom"] });
  });
  it("intersects user overrides with role reports/datasets and denies disabled users", () => {
    const a = config(); a.roles.push(roleSchema.parse({ id: "restricted", name: "Limited", permissions: rolePermissions(true), reportIds: ["revenue", "occupancy"], importDatasets: ["Monthly_Revenue"] }));
    a.users[1] = { ...a.users[1], role: "restricted", reportIds: ["revenue", "audit"], importDatasets: ["Utility_Meters"], accessScope: { kind: "floor", buildingId: "t2-main", floor: "Floor 3" } };
    const access = effectiveAccess(a, a.users[1].id);
    expect(access.reportIds).toEqual(["revenue"]); expect(access.importDatasets).toEqual([]); expect(access.locations).toEqual([{ building: "Terminal 2", floor: "Floor 3" }]);
    a.users[1].enabled = false; expect(effectiveAccess(a, a.users[1].id)).toMatchObject({ enabled: false, reportIds: [], importDatasets: [], locations: [] });
  });
  it("retains unresolved legacy scope without silently granting all floors", () => {
    const a = config(); a.users[1].scope = "old free text zone"; delete a.users[1].accessScope;
    expect(effectiveAccess(a, a.users[1].id)).toMatchObject({ unresolvedLegacyScope: true, locations: [] });
  });
  it("protects the last administrator, scoped locations, email references and invalid new user emails", () => {
    const a = config(), next = structuredClone(a); next.users[0].enabled = false;
    expect(() => validateAdmin(next, a, usage)).toThrow(/administrator/);
    next.users[0].enabled = true; next.users[1].accessScope = { kind: "floor", buildingId: "t2-main", floor: "Missing" };
    expect(() => validateAdmin(next, a, usage)).toThrow(/building and floor/);
    next.users[1].accessScope = { kind: "all" }; next.emailSettings.ruleIds = ["missing"];
    expect(() => validateAdmin(next, a, usage)).toThrow(/existing roles and rules/);
    next.emailSettings.ruleIds = ["critical"]; next.users[1].email = "invalid";
    expect(() => validateAdmin(next, a, usage)).toThrow(/valid user email/);
  });
  it("requires real recipient configuration and an enabled trigger before enabling a mock schedule", () => {
    const a = config(), next = structuredClone(a); next.emailSettings.enabled = true;
    expect(() => validateAdmin(next, a, usage)).toThrow(/recipient/);
    next.emailSettings.to = ["demo@example.test"]; expect(() => validateAdmin(next, a, usage)).not.toThrow();
    next.emailSettings.ruleIds = []; expect(() => validateAdmin(next, a, usage)).toThrow(/enabled tier/);
    expect(emailSettingsSchema.safeParse({ ...defaultEmailSettings, time: "25:00" }).success).toBe(false);
    expect(emailSettingsSchema.safeParse({ ...defaultEmailSettings, subject: "Unsafe\nHeader" }).success).toBe(false);
  });
  it("derives mutually exclusive tiers from current contracts, honors overrides and escapes HTML", () => {
    const a = config(); a.emailSettings = { ...a.emailSettings, to: ["demo@example.test"], subject: "{{count}} · {{tier_label}}", message: "<script>bad()</script> {{space_id}}" };
    const t = { ...seedTenants[0], shopName: "<img src=x onerror=alert(1)>", endDate: "2027-01-05" };
    const w = { plans: [seedDocument()], tenants: [t, { ...t, id: "future", startDate: "2027-01-01", renewedFromId: t.id }], expiryDays: 90, asOf: "2026-12-16" };
    const result = previewExpiryEmail(a, w);
    expect(result.sent).toBe(false); expect(result.rows).toHaveLength(1); expect(result.rows[0].ruleId).toBe("critical");
    expect(result.html).toContain("&lt;script&gt;"); expect(result.html).not.toContain("<script>"); expect(result.html).not.toContain("<img src=x"); expect(result.text).toContain(t.spaceCode);
    a.emailSettings.subject = "{{tenant_name}}"; w.tenants[0].shopName = "Demo\r\nBcc: unsafe@example.test";
    expect(previewExpiryEmail(a, w).subject).not.toMatch(/[\r\n]/);
    w.tenants[0] = { ...t, expiryAlertDays: [60] }; expect(previewExpiryEmail(a, w).rows).toHaveLength(0);
  });
  it("filters role recipient rows by location and deduplicates explicit recipient addresses", () => {
    const a = config(); a.emailSettings = { ...a.emailSettings, roleIds: ["Leasing"], to: ["global@example.test"], cc: ["GLOBAL@example.test"] };
    a.users[1].role = "Leasing"; a.users[1].accessScope = { kind: "floor", buildingId: "t2-main", floor: "Floor 2" };
    const t = { ...seedTenants[0], endDate: "2027-01-05" }, floor1 = seedDocument(), floor2 = { ...structuredClone(floor1), meta: { ...floor1.meta, floor: "Floor 2" } };
    const w = { plans: [floor1, floor2], tenants: [t, { ...t, id: "other-floor", location: { building: "Terminal 2", floor: "Floor 2" } }], expiryDays: 90, asOf: "2026-12-16" };
    const result = previewExpiryEmail(a, w);
    expect(result.recipients).toHaveLength(2); expect(result.deliveries.find(d => d.recipient === a.users[1].email)?.rows).toHaveLength(1); expect(result.deliveries.find(d => d.recipient === "global@example.test")?.rows).toHaveLength(2);
  });
  it("keeps signing codes but links emails to the current visible space after a merge", () => {
    const plan = seedDocument();
    plan.blocks = [seedBlock("R04", "Shop", "Retail", "Occupied", "rectangle", 0, 0, 100, 100, "#fff"), seedBlock("R05", "Shop 2", "Retail", "Vacant", "rectangle", 100, 0, 100, 100, "#fff")];
    const tenant = { ...seedTenants[0], spaceCode: "R04", spaceId: "r04", endDate: "2027-01-05" };
    const merged = mergeSpaces(plan, ["R04", "R05"], { actor: "Demo Admin", reason: "Email navigation regression" }).plan;
    const result = previewExpiryEmail(config(), { plans: [merged], tenants: [tenant], expiryDays: 90, asOf: "2026-12-16" });
    expect(result.rows[0].spaceId).toBe("R04");
    expect(result.rows[0].floorplanLink).toContain(`#space=${merged.blocks[0].id}`);
    merged.blocks[0].visible = false;
    expect(previewExpiryEmail(config(), { plans: [merged], tenants: [tenant], expiryDays: 90, asOf: "2026-12-16" }).rows[0].floorplanLink).not.toContain("#space=");
  });
  it("computes weekday/weekly/monthly schedule times in Bangkok without sending jobs", () => {
    const s = { ...defaultEmailSettings, enabled: true };
    expect(nextEmailRun(s, new Date("2026-12-18T02:00:00Z"))).toBe("2026-12-21T01:00:00.000Z");
    expect(nextEmailRun({ ...s, frequency: "weekly", weekday: 3 }, new Date("2026-12-16T00:00:00Z"))).toBe("2026-12-16T01:00:00.000Z");
    expect(nextEmailRun({ ...s, frequency: "monthly", monthday: 2 }, new Date("2026-12-16T00:00:00Z"))).toBe("2027-01-02T01:00:00.000Z");
    expect(nextEmailRun({ ...s, enabled: false })).toBeNull();
  });
});

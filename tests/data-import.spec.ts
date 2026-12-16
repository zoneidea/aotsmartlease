import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { seedDocument } from "../src/lib/seed";
import { seedTenants } from "../src/lib/commercialDemo";
import { sampleImportSheets } from "../src/lib/importSchemas";
import { emptyOperationalData } from "../src/lib/operationalData";

test("mock import API parses Excel, validates headers, rejects stale commits and preserves signing identity", async ({ request }) => {
  const response = await request.get("/api/mock/imports/template"); expect(response.ok()).toBe(true);
  const parsed = await request.post("/api/mock/imports/parse", { multipart: { file: { name: "template.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: await response.body() } } });
  expect(parsed.ok()).toBe(true); const file = (await parsed.json()).file; expect(file.sheets).toHaveLength(3);
  const input = { dataset: "Tenants_Contracts", mode: "insert", batchId: "api-demo-batch-01", fileName: file.fileName, fileHash: file.fileHash, sheet: file.sheets[0], workspace: { plans: [seedDocument()], tenants: seedTenants, expiryDays: 90, operationalData: emptyOperationalData() }, acceptWarnings: true };
  const p = await (await request.post("/api/mock/imports/preview", { data: input })).json(); expect(p.errors).toBe(0); expect(p.valid).toBe(1);
  expect((await request.post("/api/mock/imports/commit", { data: { ...input, fingerprint: "stale" } })).status()).toBe(409);
  const result = await request.post("/api/mock/imports/commit", { data: { ...input, fingerprint: p.fingerprint } }); expect(result.ok()).toBe(true);
  const committed = await result.json(); expect(committed.tenants.find((t: { contractNumber: string }) => t.contractNumber === "IMPORT-DEMO-K5-2026").signingSpaceIds).toHaveLength(1);
  expect(committed.ledger.batches[0].rows[0].after.tenant.signingGeometry).toHaveLength(1);
});

test("real file preview blocks errors, explicit skip imports only valid rows, and contracts refresh other pages", async ({ page }) => {
  await page.goto("/data-import");
  await expect(page.getByRole("heading", { name: "1. Select Dataset Type" })).toBeVisible();
  const sheet = sampleImportSheets()[0];
  const invalid = [...sheet.rows[0]]; invalid[0] = "BAD-UNKNOWN"; invalid[1] = "Z99";
  const csv = [sheet.headers, ...sheet.rows, invalid].map(row => row.map(v => JSON.stringify(String(v))).join(",")).join("\r\n");
  await page.getByLabel("Import file").setInputFiles({ name: "tenant-review.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByText("Valid: 1", { exact: true })).toBeVisible(); await expect(page.getByText("Error: 1", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm & Import (1 Valid Rows)" })).toBeDisabled();
  expect(await page.evaluate(() => localStorage.getItem("dmk-operational-data-v1"))).toBeNull();
  await page.getByLabel("Import valid rows only; skip 1 error rows").check();
  await page.getByRole("button", { name: "Confirm & Import (1 Valid Rows)" }).click();
  await expect(page.getByRole("status")).toContainText("1 rows imported, 1 skipped");
  const data = await page.evaluate(() => ({ tenants: JSON.parse(localStorage.getItem("dmk-tenants-v1")!), ledger: JSON.parse(localStorage.getItem("dmk-operational-data-v1")!), plan: JSON.parse(localStorage.getItem("dmk-floorplan-document-v1:terminal-2:floor-1")!) }));
  expect(data.tenants.find((t: { spaceCode: string }) => t.spaceCode === "K5").signingGeometry).toHaveLength(1);
  expect(data.ledger.batches[0].skipped).toBe(1); expect(data.plan.blocks.find((b: { spaceCode: string }) => b.spaceCode === "K5").status).toBe("Occupied");
  await page.reload(); await expect(page.getByText("tenant-review.csv", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Tenants", exact: true }).click(); await expect(page.getByText("Demo Store", { exact: true }).first()).toBeVisible();
  await page.goto("/floor-plan?building=Terminal+2&floor=Floor+1"); await page.getByRole("searchbox", { name: "Search spaces" }).fill("K5"); await expect(page.getByText("Demo Store", { exact: true }).first()).toBeVisible();
});

test("revenue and utility imports reach Reports, Dashboard and Viewer; sample grid and mobile layout work", async ({ page, request }) => {
  await page.goto("/data-import");
  await page.getByRole("button", { name: /Monthly Revenue 9 fields/ }).click();
  await page.getByRole("button", { name: "Load Demo Sample" }).click();
  await expect(page.getByText("Valid: 1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Confirm & Import (1 Valid Rows)" }).click();
  await expect(page.getByRole("status")).toContainText("1 rows imported");
  await page.goto("/reports"); await expect(page.getByText("Confirmed imported revenue · 1 records")).toBeVisible(); await expect(page.getByText("DEMO-INV-001", { exact: true })).toBeVisible();
  await page.goto("/dashboard"); await expect(page.locator(".exec-state")).toContainText("As of");
  const ledger = await page.evaluate(() => JSON.parse(localStorage.getItem("dmk-operational-data-v1")!));
  const dash = await (await request.post("/api/mock/commercial/dashboard", { data: { workspace: { plans: [seedDocument()], tenants: seedTenants, expiryDays: 90, asOf: "2026-12-16", operationalData: ledger }, filters: { floor: "all", year: 2026 } } })).json();
  expect(dash.months[11].billedThb).toBe(90000);
  await page.goto("/data-import"); await page.getByRole("button", { name: /Utility Meters 7 fields/ }).click(); await page.getByRole("button", { name: "Load Demo Sample" }).click();
  await expect(page.getByText("Warning: 1", { exact: true })).toBeVisible(); await page.getByLabel("I reviewed the warnings").check(); await page.getByRole("button", { name: "Confirm & Import (1 Valid Rows)" }).click(); await expect(page.getByRole("status")).toContainText("1 rows imported");
  await page.goto("/floor-plan/R04?building=Terminal+2&floor=Floor+1"); await expect(page.getByText(/IMPORT-EL-R04/).first()).toBeVisible();
  await page.goto("/data-import/sample"); await page.getByRole("button", { name: "Monthly_Revenue", exact: true }).click(); await page.getByRole("button", { name: "A2: R04", exact: true }).click(); await expect(page.locator(".import-formula output")).toHaveText("R04");
  await page.goto("/data-import"); await mkdir("artifacts/data-import-review", { recursive: true }); await page.screenshot({ path: "artifacts/data-import-review/desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 }); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeInViewport(); await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: "artifacts/data-import-review/mobile.png", fullPage: true });
});

test("storage failure rolls back all import writes", async ({ page }) => {
  await page.goto("/data-import"); await page.getByRole("button", { name: "Load Demo Sample" }).click(); await expect(page.getByText("Valid: 1", { exact: true })).toBeVisible();
  await page.evaluate(() => { const original = Storage.prototype.setItem; Storage.prototype.setItem = function (key, value) { if (key === "dmk-operational-data-v1") throw new DOMException("Simulated quota", "QuotaExceededError"); return original.call(this, key, value); }; });
  await page.getByRole("button", { name: "Confirm & Import (1 Valid Rows)" }).click(); await expect(page.locator("p[role=alert]")).toContainText("Simulated quota");
  const state = await page.evaluate(() => ({ tenants: localStorage.getItem("dmk-tenants-v1"), ledger: localStorage.getItem("dmk-operational-data-v1"), plan: localStorage.getItem("dmk-floorplan-document-v1:terminal-2:floor-1"), audit: localStorage.getItem("dmk-audit-v1") }));
  expect(state).toEqual({ tenants: null, ledger: null, plan: null, audit: null });
});

test("confirmation preserves a logo changed while the mock request is in flight", async ({ page }) => {
  const logo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==";
  await page.goto("/data-import"); await page.getByRole("button", { name: "Load Demo Sample" }).click(); await expect(page.getByText("Valid: 1", { exact: true })).toBeVisible();
  await page.route("**/api/mock/imports/commit", async route => {
    const response = await route.fetch();
    const tenants = route.request().postDataJSON().workspace.tenants;
    await page.evaluate(({ tenants, logo }) => { localStorage.setItem("dmk-tenants-v1", JSON.stringify(tenants.map((t: { spaceCode: string }) => t.spaceCode === "R04" ? { ...t, logoDataUrl: logo } : t))); }, { tenants, logo });
    await route.fulfill({ response });
  });
  await page.getByRole("button", { name: "Confirm & Import (1 Valid Rows)" }).click(); await expect(page.getByRole("status")).toContainText("1 rows imported");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("dmk-tenants-v1")!).find((t: { spaceCode: string }) => t.spaceCode === "R04").logoDataUrl)).toBe(logo);
  await page.getByRole("link", { name: "View Audit Log" }).click(); await expect(page.getByRole("heading", { name: "System Audit Log", exact: true })).toBeVisible(); await expect(page.getByText("Data import", { exact: true })).toBeVisible();
});

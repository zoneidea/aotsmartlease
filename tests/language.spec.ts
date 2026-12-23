import { expect, test } from "@playwright/test";
import { sampleImportSheets } from "../src/lib/importSchemas";
import { blankFloorDocument, seedBlock } from "../src/lib/seed";
import { reportCatalog } from "../src/lib/reportCatalog";
import thai from "../src/i18n/th.json";
import { seedAdmin } from "../src/lib/commercialDemo";

const thaiButton = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "ภาษาไทย (TH)", exact: true });
const englishButton = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "English (EN)", exact: true });

test("switches all primary pages and nested views to Thai, persists on reload and returns to English", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("/dashboard");
  await thaiButton(page).click();
  const routes = ["/dashboard", "/", "/floor-plan", "/floor-plan/r04", "/tenants", "/reports", "/data-import", "/data-import/sample", "/admin"];
  for (const route of routes) {
    await page.goto(route);
    await expect(page.locator("html")).toHaveAttribute("lang", "th");
    await expect(thaiButton(page)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".brand-bar .demo-badge")).toHaveText("DEMO DATA");
    const nav = page.getByRole("navigation", { name: "เมนูหลัก" });
    for (const name of ["แดชบอร์ด", "ดูแปลน", "แก้ไขแปลน", "ผู้เช่า", "รายงานและวิเคราะห์", "นำเข้าข้อมูล", "ผู้ดูแลระบบ"]) await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
    await expect(page.locator("main")).not.toContainText("Loading demo leases");
  }
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "th");
  await englishButton(page).click();
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("dmk-language-v1"))).toBe("en");
});

test("translates the complete report catalog and finds reports by Thai labels", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("/reports"); await thaiButton(page).click();
  for (const report of reportCatalog) {
    await page.goto(`/reports?report=${report.id}`);
    await expect(page.locator(".report-current-title")).toHaveText(thai[report.label]);
    await expect(page.locator(".report-stat-grid, .report-card").first()).toBeVisible();
  }
  await page.getByRole("searchbox", { name: "ค้นหารายงาน", exact: true }).fill("พื้นที่ว่าง");
  await expect(page.getByRole("navigation", { name: "เมนูรายงาน" }).getByRole("button", { name: "พื้นที่ว่างและแนวโน้ม 12 เดือน", exact: true })).toBeVisible();
});

test("keeps unsaved Editor input and canonical zone values through language changes", async ({ page }) => {
  await page.goto("/");
  const panel = page.locator(".right-panel");
  await expect(panel.getByLabel("Space name", { exact: true })).toBeVisible();
  await panel.getByLabel("Space name", { exact: true }).fill("Save");
  await thaiButton(page).click();
  await expect(panel.getByLabel("ชื่อพื้นที่", { exact: true })).toHaveValue("Save");
  await panel.getByRole("combobox", { name: "ประเภทโซน", exact: true }).selectOption("Service");
  await expect(panel.getByRole("combobox", { name: "ประเภทโซน", exact: true })).toHaveValue("Service");
  await panel.getByRole("button", { name: "บันทึก", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("บันทึกในเครื่องแล้ว");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("dmk-floorplan-document-v1:terminal-2:floor-1")!));
  const block = saved.blocks.find((b: { name: string }) => b.name === "Save");
  expect(block.zoning).toBe("Service");
  await englishButton(page).click();
  await expect(panel.getByLabel("Space name", { exact: true })).toHaveValue("Save");
  await expect(panel.getByRole("combobox", { name: "Zoning", exact: true })).toHaveValue("Service");
});

test("synchronizes tabs without resetting a lease form or translating typed business names", async ({ page, context }) => {
  await page.goto("/tenants");
  await page.getByRole("button", { name: "New Lease Contract", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Shop name", { exact: true }).fill("Save");
  const other = await context.newPage();
  await other.goto("/dashboard"); await thaiButton(other).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "th");
  await expect(dialog.getByRole("heading", { name: "สร้างสัญญาเช่าใหม่" })).toBeVisible();
  await expect(dialog.getByLabel("ชื่อร้าน", { exact: true })).toHaveValue("Save");
  await expect(dialog.getByRole("combobox", { name: "สถานะสัญญา", exact: true })).toHaveValue("Pending");
  await englishButton(other).click();
  await expect(dialog.getByLabel("Shop name", { exact: true })).toHaveValue("Save");
  await other.close();
});

test("changing Viewer language writes only its preference and preserves read-only plan data", async ({ page }) => {
  const plan = blankFloorDocument("Terminal 2", "Floor 1");
  plan.blocks = [seedBlock("KEEP-ID", "Save", "Retail", "Vacant", "rectangle", 100, 100, 180, 120, "#d6e2bc")];
  plan.blocks[0].spaceCode = "Save";
  await page.addInitScript(plan => {
    if (!localStorage.getItem("dmk-floorplan-document-v1:terminal-2:floor-1")) {
      localStorage.setItem("dmk-floorplan-document-v1:terminal-2:floor-1", JSON.stringify(plan));
      localStorage.setItem("dmk-tenants-v1", "[]");
    }
  }, plan);
  await page.goto("/floor-plan");
  await expect(page.getByRole("heading", { name: "Save", exact: true })).toBeVisible();
  const snapshot = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(key => key !== "dmk-language-v1").sort().map(key => [key, localStorage.getItem(key)])));
  const before = await snapshot();
  const facts = await page.locator(".floor-data dd").allTextContents();
  const status = await page.locator(".floor-identity .floor-status").textContent();
  await thaiButton(page).click();
  await expect(page.getByRole("heading", { name: "Save", exact: true })).toBeVisible();
  await expect(page.getByRole("tab", { name: "รายละเอียด", exact: true })).toBeVisible();
  await expect(page.locator(".floor-map-text")).toHaveText("Save");
  await expect(page.getByRole("combobox", { name: "อาคาร", exact: true })).toHaveValue("Terminal 2");
  await expect(page.getByRole("combobox", { name: "ชั้น", exact: true })).toHaveValue("Floor 1");
  await expect(page.getByRole("combobox", { name: "อาคาร", exact: true }).locator("option:checked")).toHaveText("Terminal 2");
  await expect(page.getByRole("combobox", { name: "ชั้น", exact: true }).locator("option:checked")).toHaveText("Floor 1");
  expect(await page.locator(".floor-data dd").allTextContents()).toEqual(facts);
  await expect(page.locator(".floor-identity .floor-status")).toHaveText(status!);
  await expect(page.locator(".floor-zone-filters").getByRole("button", { name: "Retail", exact: true })).toBeVisible();
  for (const name of ["รายได้", "สาธารณูปโภค", "ประวัติ"]) await page.getByRole("tab", { name, exact: true }).click();
  expect(await snapshot()).toEqual(before);
  await page.screenshot({ path: "artifacts/ui-language-only-20261223/viewer-th.png" });
});

test("localizes import validation while retaining standard column names and source values", async ({ page }) => {
  await page.goto("/data-import"); await thaiButton(page).click();
  const statusExample = page.locator("tr").filter({ has: page.getByText("Contract_Status", { exact: true }) });
  await expect(statusExample.getByRole("cell").last()).toHaveText("Active");
  const sheet = sampleImportSheets()[0]; const invalid = [...sheet.rows[0]]; invalid[0] = "";
  const csv = [sheet.headers, invalid].map(row => row.map(v => JSON.stringify(String(v))).join(",")).join("\r\n");
  await page.getByLabel("ไฟล์นำเข้า", { exact: true }).setInputFiles({ name: "thai-validation.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.locator(".import-preview")).toContainText("ยังไม่ระบุค่าที่จำเป็น");
  await expect(page.locator(".import-preview")).toContainText("Contract_No");
  await expect(page.getByRole("button", { name: "ยืนยันและนำเข้า (0 แถวที่ถูกต้อง)", exact: true })).toBeDisabled();
  await englishButton(page).click();
  await expect(page.locator(".import-preview")).toContainText("Required value is missing.");
  await page.evaluate(() => {
    localStorage.setItem("dmk-language-v1", "th");
    window.dispatchEvent(new StorageEvent("storage", { key: "dmk-language-v1", oldValue: "en", newValue: "th", storageArea: localStorage }));
  });
  await expect(page.locator(".import-preview")).toContainText("ยังไม่ระบุค่าที่จำเป็น");
  await expect(page.getByText("พื้นที่ทำงานมีการเปลี่ยนแปลง", { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("dmk-operational-data-v1"))).toBeNull();
});

test("keeps the switch and Thai Viewer navigation usable on phones", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto("/floor-plan"); await thaiButton(page).click();
  await expect(englishButton(page)).toBeInViewport();
  await expect(page.getByRole("navigation", { name: "เมนูหลัก" }).getByRole("link", { name: "ผู้ดูแลระบบ", exact: true })).toBeInViewport();
  await page.getByRole("button", { name: "ตัวกรอง", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "ค้นหาพื้นที่", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "แปลน", exact: true }).click();
  await expect(page.locator("svg.floor-map")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "artifacts/ui-language-only-20261223/mobile-th.png" });
});

test("translates headings while preserving Tenant, Report and full-detail record displays", async ({ page }) => {
  test.setTimeout(90000);
  for (const [route, selector] of [
    ["/tenants", ".commercial-table tbody td, .tenant-detail dd, .tenant-inspector-heading .tenant-expiry, .tenant-inspector-heading .contract-badge"],
    ["/reports?report=occupancy", ".report-data-table tbody td"],
    ["/floor-plan/r04", ".floor-data dd"],
  ]) {
    await page.goto(route);
    const cells = page.locator(selector);
    await expect(cells.first()).toBeVisible();
    const before = await cells.allTextContents();
    await thaiButton(page).click();
    await expect(page.getByRole("navigation", { name: "เมนูหลัก" })).toBeVisible();
    expect(await cells.allTextContents()).toEqual(before);
    await englishButton(page).click();
    expect(await cells.allTextContents()).toEqual(before);
  }
});

test("keeps Admin master names verbatim even when a name is a translation key", async ({ page }) => {
  const admin = structuredClone(seedAdmin);
  admin.roles[0].name = "Save";
  admin.zones[0].name = "History";
  await page.addInitScript(admin => localStorage.setItem("dmk-admin-v1", JSON.stringify(admin)), admin);
  await page.goto("/admin");
  const roles = page.locator(".master-role-tabs button");
  await expect(roles.first()).toHaveText("Save");
  const originalRoles = await roles.allTextContents();
  await thaiButton(page).click();
  expect(await roles.allTextContents()).toEqual(originalRoles);
  await page.getByRole("button", { name: /สีประเภทโซน/ }).click();
  await expect(page.locator(".master-zone-preview").first()).toHaveText("History");
  const zones = await page.locator(".master-zone-preview").allTextContents();
  await englishButton(page).click();
  expect(await page.locator(".master-zone-preview").allTextContents()).toEqual(zones);
});

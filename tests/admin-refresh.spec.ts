import { expect, test } from "@playwright/test";

test("separates users and roles, persists report/dataset scopes and exposes effective access through the mock API", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Role Groups & Permission Matrix" })).toBeVisible();
  await expect(page.getByLabel("Role for Commercial Viewer")).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Executive Dashboard · View", exact: true })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Data Import (Excel / CSV) · View", exact: true })).toBeChecked();
  await page.getByRole("checkbox", { name: "Allow report Audit Log (90+ Days)", exact: true }).uncheck();
  await page.getByRole("checkbox", { name: "Allow import Utility_Meters", exact: true }).uncheck();
  await page.getByRole("button", { name: "Save Role Changes", exact: true }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("dmk-admin-v1") ?? "null")?.roles[0].reportIds?.includes("audit"))).toBe(false);
  await page.getByRole("button", { name: /Users & Access Scope/ }).click();
  await expect(page.getByRole("heading", { name: "Role Groups & Permission Matrix" })).toHaveCount(0);
  await page.getByLabel("Building / floor for Commercial Viewer").selectOption({ label: "Terminal 2 · Floor 3" });
  await page.getByRole("button", { name: "Preview access for Commercial Viewer" }).click();
  await expect(page.locator(".master-access-preview")).toContainText("1 floor scopes");
  await page.getByRole("button", { name: "Edit report and import scope for Commercial Viewer" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit demo user" });
  await dialog.getByLabel("Inherit role reports").uncheck();
  await dialog.getByLabel("Audit Log (90+ Days)", { exact: true }).uncheck();
  await dialog.getByRole("button", { name: "Save user", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload(); await page.getByRole("button", { name: /Users & Access Scope/ }).click();
  await expect(page.getByLabel("Building / floor for Commercial Viewer")).toHaveValue(JSON.stringify({ kind: "floor", buildingId: "t2-main", floor: "Floor 3" }));
  await page.screenshot({ path: "artifacts/admin-users-refresh.png", fullPage: true });
});

test("configures and previews expiry email without sending, saves templates and reflects lease changes", async ({ page }) => {
  await page.goto("/admin?module=alerts");
  await expect(page.getByRole("heading", { name: "Automated Expiry Email Notifications" })).toBeVisible();
  await page.getByLabel("New email recipient").fill("leasing@example.test");
  await page.locator(".email-add-recipient").getByRole("button", { name: "Add", exact: true }).click();
  await page.getByLabel("CC recipients", { exact: true }).fill("finance@example.test,legal@example.test");
  await page.getByLabel("Subject format").fill("DEMO {{count}} contracts: {{tier_label}}");
  await page.getByLabel("Opening message").fill("Review {{space_id}} before expiry.");
  await page.getByRole("button", { name: "Enable Schedule", exact: true }).click();
  await page.getByRole("button", { name: "Save Email Settings", exact: true }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("dmk-admin-v1") ?? "null")?.emailSettings.enabled)).toBe(true);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("dmk-admin-v1")!).emailSettings.cc)).toEqual(["finance@example.test", "legal@example.test"]);
  await page.getByRole("button", { name: "Send Test Email (Demo)", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "No email sent" })).toBeVisible();
  const frame = page.frameLocator('iframe[title="Expiry email HTML preview"]');
  await expect(frame.getByText("Currency Exchange", { exact: true })).toBeVisible();
  await page.locator('iframe[title="Expiry email HTML preview"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: "artifacts/admin-email-refresh.png", fullPage: true });
  await page.getByRole("link", { name: "Tenants", exact: true }).click();
  await page.getByLabel("Search tenants").fill("B11");
  await page.getByRole("button", { name: "Edit Info", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Edit tenant" });
  await form.getByLabel("End date", { exact: true }).fill("2029-12-31");
  await form.getByRole("button", { name: "Save changes", exact: true }).click(); await expect(form).toHaveCount(0);
  await page.goto("/admin?module=alerts");
  await expect(page.getByLabel("Subject format")).toHaveValue("DEMO {{count}} contracts: {{tier_label}}");
  await expect(page.frameLocator('iframe[title="Expiry email HTML preview"]').getByText("DEMO PREVIEW — no email has been sent", { exact: true })).toBeVisible();
  await expect(page.frameLocator('iframe[title="Expiry email HTML preview"]').getByText("Currency Exchange", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: /System Audit Log/ }).click();
  await expect(page.getByText("Simulated expiry email", { exact: true })).toBeVisible();
});

test("shares cyan primary and secondary button sizes across commercial pages and Editor", async ({ page }) => {
  for (const route of ["/admin", "/tenants", "/reports", "/dashboard", "/data-import", "/floor-plan/R04"]) {
    await page.goto(route);
    const primary = page.locator(".demo-page-bar .demo-primary,.demo-page-bar .button.primary,.floor-detail-actions .demo-primary,.master-panel-heading .demo-primary").first();
    await expect(primary).toHaveCSS("background-color", "rgb(3, 169, 244)");
    await expect(primary).toHaveCSS("height", "36px");
    const secondary = page.locator(".demo-page-bar .demo-secondary,.demo-page-bar .button.secondary,.floor-detail-bar .demo-secondary,.master-panel-heading .demo-secondary").first();
    await expect(secondary).toHaveCSS("height", "36px");
  }
  await page.goto("/"); await expect(page.locator(".header-save")).toHaveCSS("height", "36px"); await expect(page.locator(".header-save")).toHaveCSS("background-color", "rgb(3, 169, 244)");
  await page.getByRole("combobox", { name: "Find a space", exact: true }).selectOption("r04");
  for (const button of await page.locator(".properties-actions button").all()) await expect(button).toHaveCSS("height", "36px");
  await page.goto("/floor-plan");
  await expect(page.locator(".floor-inspector-actions .demo-primary")).toBeVisible();
  for (const button of await page.locator(".floor-inspector-actions > :is(button,a)").all()) await expect(button).toHaveCSS("height", "36px");
  await page.goto("/tenants"); await expect(page.getByText("Tenant data ready", { exact: true })).toBeAttached();
  await expect(page.getByRole("button", { name: "Remove tenant", exact: true })).toBeVisible();
  for (const button of await page.locator(".tenant-inspector-actions > :is(button,a)").all()) await expect(button).toHaveCSS("height", "36px");
  const remove = page.getByRole("button", { name: "Remove tenant", exact: true });
  await expect(remove).toHaveCSS("border-top-width", "1px");
  await expect(remove).toHaveCSS("border-top-style", "solid");
  await expect(remove).toHaveCSS("border-top-color", "rgb(243, 186, 194)");
  await remove.hover(); await expect(remove).toHaveCSS("border-top-color", "rgb(231, 160, 170)");
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/admin?module=alerts");
  await expect(page.getByRole("heading", { name: "Automated Expiry Email Notifications" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "artifacts/admin-email-mobile.png", fullPage: true });
});

test("rejects stale Admin saves without losing a newer configuration", async ({ page }) => {
  await page.goto("/admin"); await page.getByRole("checkbox", { name: "Allow report Data Quality & Coverage", exact: true }).uncheck();
  await page.route("**/api/mock/admin/commands", async route => {
    const response = await route.fetch();
    await page.evaluate(body => { const current = body.admin; current.defaultRate = 777; localStorage.setItem("dmk-admin-v1", JSON.stringify(current)); }, route.request().postDataJSON());
    await route.fulfill({ response });
  });
  await page.getByRole("button", { name: "Save Role Changes", exact: true }).click();
  await expect(page.locator(".toast[role=alert]")).toContainText("settings changed");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("dmk-admin-v1")!).defaultRate)).toBe(777);
});

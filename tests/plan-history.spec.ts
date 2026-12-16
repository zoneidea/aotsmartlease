import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const historyKey = "dmk-plan-versions-v2:terminal-2:floor-1";
const draftKey = "dmk-floorplan-document-v1:terminal-2:floor-1";

test("validates through the mock API, creates and restores snapshots without randomUUID", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true }));
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Save draft", exact: true })).toHaveCount(0);
  const response = page.waitForResponse(r => r.url().endsWith("/api/mock/plans/commands") && r.request().postDataJSON()?.command === "validate");
  await page.getByRole("button", { name: "Validate plan", exact: true }).click();
  expect((await response).ok()).toBe(true);
  await expect(page.getByRole("region", { name: "Plan validation results" })).toContainText("Plan geometry is valid");
  const original = await page.getByLabel("Space name", { exact: true }).inputValue();
  await page.getByText(/Versions & publish/).click();
  await expect(page.getByRole("button", { name: "Create version", exact: true })).toBeDisabled();
  await page.getByLabel("Change reason").fill("Initial snapshot");
  await page.getByRole("button", { name: "Create version", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Version snapshot created");
  await page.getByLabel("Space name", { exact: true }).fill("Changed draft name");
  await page.getByRole("button", { name: "Save", exact: true }).last().click();
  await expect(page.getByRole("status")).toContainText("Saved locally");
  await expect(page.getByRole("region", { name: "Plan validation results" })).toContainText("Plan changed");
  await page.getByLabel("Change reason").fill("Changed snapshot");
  await page.getByRole("button", { name: "Create version", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Version snapshot created");
  await page.getByRole("button", { name: "Preview restore version 1", exact: true }).click();
  const preview = page.getByRole("dialog", { name: "Preview plan replacement" });
  await expect(preview).toContainText("changed: 1");
  const backup = page.waitForEvent("download");
  await preview.getByRole("button", { name: "Back up & apply", exact: true }).click();
  const file = await backup;
  const savedBackup = JSON.parse(await readFile((await file.path())!, "utf8"));
  expect(savedBackup.blocks.find((b: { id: string }) => b.id === "k5").name).toBe("Changed draft name");
  await expect(page.getByRole("status")).toContainText("Replacement loaded as a draft");
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).versions.length, historyKey)).toBe(3);
  await page.reload();
  await expect(page.getByLabel("Space name", { exact: true })).toHaveValue(original);
  const exported = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export history JSON", exact: true }).click();
  expect(JSON.parse(await readFile((await (await exported).path())!, "utf8")).versions).toHaveLength(3);
  await page.getByText(/Versions & publish/).click();
  await page.getByRole("button", { name: "Preview restore version 1", exact: true }).click();
  await page.getByRole("combobox", { name: "Floor", exact: true }).selectOption("Floor 2");
  await expect(page.getByText(/Edit mode.*19 spaces/)).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Preview plan replacement" })).toHaveCount(0);
  await page.getByText(/Versions & publish/).click();
  await expect(page.getByLabel("Change reason")).toHaveValue("");
});

test("a failed restore retains the current draft and history, then allows retry", async ({ page }) => {
  await page.goto("/");
  await page.getByText(/Versions & publish/).click();
  await page.getByLabel("Change reason").fill("Restore baseline");
  await page.getByRole("button", { name: "Create version", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Version snapshot created");
  await page.getByLabel("Space name", { exact: true }).fill("Keep this on failure");
  await page.getByRole("button", { name: "Save", exact: true }).last().click();
  await expect(page.getByRole("status")).toContainText("Saved locally");
  await page.getByRole("button", { name: "Preview restore version 1", exact: true }).click();
  let fail = true;
  await page.route("**/api/mock/plans/commands", async route => {
    if (fail && route.request().postDataJSON().command === "version") {
      await route.fulfill({ status: 422, json: { error: { code: "INVALID_PLAN_CHANGE", message: "Simulated restore failure" } } });
    } else await route.continue();
  });
  const preview = page.getByRole("dialog", { name: "Preview plan replacement" });
  const failedBackup = page.waitForEvent("download");
  await preview.getByRole("button", { name: "Back up & apply", exact: true }).click();
  await failedBackup;
  await expect(page.locator(".plan-governance").getByRole("alert")).toContainText("Simulated restore failure");
  await expect(page.getByLabel("Space name", { exact: true })).toHaveValue("Keep this on failure");
  const saved = await page.evaluate(({ historyKey, draftKey }) => ({ history: JSON.parse(localStorage.getItem(historyKey)!), draft: JSON.parse(localStorage.getItem(draftKey)!) }), { historyKey, draftKey });
  expect(saved.history.versions).toHaveLength(1);
  expect(saved.draft.blocks.find((b: { id: string }) => b.id === "k5").name).toBe("Keep this on failure");
  fail = false;
  const retryBackup = page.waitForEvent("download");
  await preview.getByRole("button", { name: "Back up & apply", exact: true }).click();
  await retryBackup;
  await expect(page.getByRole("status")).toContainText("Replacement loaded as a draft");
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).versions.length, historyKey)).toBe(2);
});

test("corrupt history shows a recovery error without crashing or clearing stored data", async ({ page }) => {
  const raw = '{"schemaVersion":1,"versions":[{"id":"damaged"}]}';
  await page.addInitScript(({ key, raw }) => localStorage.setItem(key, raw), { key: historyKey, raw });
  await page.goto("/");
  await expect(page.getByLabel("Space name", { exact: true })).toBeVisible();
  await expect(page.locator(".plan-governance").getByRole("alert")).toContainText("History unavailable");
  await page.getByRole("button", { name: "Validate plan", exact: true }).click();
  await expect(page.getByRole("region", { name: "Plan validation results" })).toContainText("Plan geometry is valid");
  const backup = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export history JSON", exact: true }).click();
  expect(await readFile((await (await backup).path())!, "utf8")).toBe(raw);
  expect(await page.evaluate(key => localStorage.getItem(key), historyKey)).toBe(raw);
});

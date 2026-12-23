import { test,expect } from "@playwright/test";
import ExcelJS from "exceljs";
import { readFile,mkdir } from "node:fs/promises";
import { seedDocument } from "../src/lib/seed";
import { seedTenants } from "../src/lib/commercialDemo";
const ready=async(page:import("@playwright/test").Page)=>expect(page.locator(".report-live")).toContainText("Report data ready");
test("report API validates filters and Excel export contains typed values with exact report scope",async({request})=>{
 const r=await request.get("/api/mock/commercial/analytics?floor=all&year=2026");expect(r.ok()).toBe(true);const data=await r.json();expect(data.catalog).toHaveLength(11); const overview=await request.post("/api/mock/reports/export",{data:{workspace:{plans:[seedDocument()],tenants:seedTenants,expiryDays:90},filters:{},reportId:"overview"}}); const overviewBook=new ExcelJS.Workbook();await overviewBook.xlsx.load(await overview.body() as unknown as Parameters<typeof overviewBook.xlsx.load>[0]);expect(overviewBook.worksheets.map(s=>s.name)).toEqual(["overview","revenue","zoning","occupancy","expiry","history","quality"]);expect((await request.get("/api/mock/commercial/analytics?year=wrong")).status()).toBe(400);
 const tenants=structuredClone(seedTenants);tenants[0].shopName="=1+1";const workspace={plans:[seedDocument()],tenants,expiryDays:90,defaultRate:700,asOf:"2026-12-16"};
 const response=await request.post("/api/mock/reports/export",{data:{workspace,filters:{floor:"all",query:"R04"},reportId:"zoning"}});expect(response.ok()).toBe(true);const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(await response.body() as unknown as Parameters<typeof workbook.xlsx.load>[0]);const sheet=workbook.worksheets[0];expect(sheet.getRow(4).getCell(1).value).toBe("Signing Space ID");expect(sheet.getCell("C5").value).toBe("=1+1");expect(sheet.getCell("M5").type).toBe(ExcelJS.ValueType.Number);expect(sheet.getCell("C5").type).toBe(ExcelJS.ValueType.String);expect(sheet.actualRowCount).toBe(5);expect((await request.post("/api/mock/reports/export",{data:{workspace,filters:{},reportId:"bad"}})).status()).toBe(422);
});
test("report catalog matches the reference layout, switches views, deep links and stays usable on mobile",async({page})=>{
 await page.setViewportSize({width:1440,height:1000});await page.goto("/reports");await ready(page);await expect(page.getByRole("navigation",{name:"Report menu"}).getByRole("button")).toHaveCount(11);await expect(page.getByRole("group",{name:"Monthly sample revenue"}).locator(".chart-bar")).toHaveCount(11);
 const assertPinnedToolbar=async()=>{
  const chrome=page.locator('.app-chrome'),toolbar=page.locator('.demo-page-bar');
  await page.evaluate(()=>window.scrollTo(0,500));
  await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThan(10);
  await expect.poll(async()=>Math.abs((await toolbar.boundingBox())!.y-(await chrome.boundingBox())!.height)).toBeLessThanOrEqual(1);
  await expect(page.getByRole('button',{name:'Export Excel',exact:true})).toBeInViewport();
  await expect(page.getByRole('button',{name:'Export PDF',exact:true})).toBeInViewport();
 };
 await assertPinnedToolbar();
 const sidebar=page.locator('.report-sidebar');
 await expect.poll(async()=>(await sidebar.boundingBox())!.y-((await page.locator('.demo-page-bar').boundingBox())!.y+(await page.locator('.demo-page-bar').boundingBox())!.height)).toBeGreaterThanOrEqual(-1);
 await mkdir("artifacts/reports-review",{recursive:true});
 await page.screenshot({path:"artifacts/reports-review/toolbar-pinned-desktop.png"});
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.screenshot({path:"artifacts/reports-review/overview.png",fullPage:true});
 const views=[['12M Revenue & Forecast','12-Month Historical Revenue & Current Forecast','revenue'],['Zoning & Tenant','Revenue Breakdown by Business Zoning & Tenant','zoning'],['Rent vs. % Rev Share','Concession Billing Comparison','concession'],['Occupancy Rate','Space Utilization by Floor, Pier & Bus Gate','occupancy'],['Vacant Space & 12M Trend','12-Month Vacant Space Trend (Units & Area)','vacancy'],['Expiring 30/60/90d','Expiring Lease Contracts Schedule (30 / 60 / 90-Day Early Warning)','expiry'],['Space & Tenant History','Contract and Space History','history'],['Audit Log (90+ Days)','System Activity & Audit Log','audit'],['Utility Meter Readings','Utility Meter Readings & Consumption','utilities'],['Data Quality & Coverage','Data Quality & Source Coverage','quality']];
 for(const [label,title,id]of views){await page.getByRole("navigation",{name:"Report menu"}).getByRole("button",{name:label,exact:true}).click();await ready(page);await expect(page.getByRole("heading",{name:title,exact:true})).toBeVisible();await page.screenshot({path:`artifacts/reports-review/${id}.png`,fullPage:true});}
 await page.getByRole("button",{name:"Collapse report menu"}).click();await expect(page.locator(".report-workbench")).toHaveClass(/report-menu-collapsed/);await page.getByRole("button",{name:"Expand report menu"}).click();await page.getByRole("searchbox",{name:"Find report"}).fill("expiry");await expect(page.getByRole("navigation",{name:"Report menu"}).getByRole("button")).toHaveCount(1);
 await page.goto("/reports?report=occupancy&building=Terminal+2&floor=Floor+3");await ready(page);await expect(page.getByLabel("Report floor")).toHaveValue("Floor 3");await page.reload();await ready(page);await expect(page.getByLabel("Report floor")).toHaveValue("Floor 3");
 await page.setViewportSize({width:390,height:844});await expect(page.getByLabel("Choose report")).toBeVisible();await page.getByLabel("Choose report").selectOption("revenue");await ready(page);expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);await assertPinnedToolbar();await expect(page.getByRole("navigation",{name:"Main navigation"})).toBeInViewport();await page.screenshot({path:"artifacts/reports-review/toolbar-pinned-mobile.png"});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:"artifacts/reports-review/mobile.png",fullPage:true});
});
test("tenant financial edits update Reports, Dashboard and Viewer; filtered downloads and print use the active report",async({page})=>{
 await page.goto("/tenants");await expect(page.getByText("Tenant data ready")).toBeAttached();await page.getByRole("button",{name:"R04",exact:true}).click();await page.getByRole("button",{name:"Edit Info"}).click();const form=page.getByRole("dialog",{name:"Edit tenant"});await form.getByLabel("PTAX (THB/month)", {exact:true}).fill("1000");await form.getByLabel("TSC (THB/month)",{exact:true}).fill("2000");await form.getByLabel("Concession calculation rule").selectOption("fixed-only");await form.getByRole("button",{name:"Save changes"}).click();await expect(form).not.toBeVisible();
 await page.goto("/reports?report=concession&query=R04&floor=all");await ready(page);await expect(page.locator(".report-data-table tbody tr")).toHaveCount(1);await expect(page.locator(".report-data-table tbody")).toContainText("87,280");
 const downloading=page.waitForEvent("download");await page.getByRole("button",{name:"Export Excel",exact:true}).click();const download=await downloading;expect(download.suggestedFilename()).toMatch(/\.xlsx$/);const wb=new ExcelJS.Workbook();await wb.xlsx.readFile((await download.path())!);expect(wb.worksheets[0].getRow(5).getCell(1).value).toBe("R04");
 const csvEvent=page.waitForEvent("download");await page.getByRole("button",{name:"Export CSV",exact:true}).click();expect(await readFile((await (await csvEvent).path())!,"utf8")).toContain("R04");
 await page.emulateMedia({media:"print"});await expect(page.locator(".report-print-heading")).toBeVisible();await expect(page.locator(".report-sidebar")).not.toBeVisible();await page.pdf({path:"artifacts/reports-review/concession.pdf",format:"A4",landscape:true,printBackground:true});await page.emulateMedia({media:"screen"});
 await page.goto("/dashboard");await page.getByRole("searchbox",{name:"Dashboard search"}).fill("R04");await expect(page.locator(".exec-state")).toContainText("As of");await expect(page.getByText(/Current contract billing estimate/)).toContainText("87,280");
 await page.goto("/floor-plan/R04?building=Terminal+2&floor=Floor+1");await expect(page.getByText("PTAX / month",{exact:true})).toBeVisible();await expect(page.locator(".floor-data").filter({hasText:"PTAX / month"})).toContainText("1,000");
 await page.goto("/reports?report=audit");await ready(page);await expect(page.locator(".report-data-table")).toContainText("Exported report");await expect(page.locator(".report-data-table")).toContainText("Not captured");
});

import { blankFloorDocument } from "../src/lib/seed";
import { test,expect } from "@playwright/test";
import { demoPlan, locationCatalog } from "../src/lib/demoDataset";
test("catalog exposes every scope and validates full samples over HTTP",async({request})=>{
 const catalog=await request.get("/api/mock/locations");expect(catalog.ok()).toBe(true);expect((await catalog.json()).locations).toHaveLength(8);
 for(const l of locationCatalog){const response=await request.get(`/api/mock/floor-plans/terminal-2/${l.floorId}?sample=full`);expect(response.ok()).toBe(true);const plan=await response.json();expect(plan.blocks.length).toBeGreaterThan(0);const result=await request.post("/api/mock/plans/commands",{data:{command:"validate",plan,previous:null,expectedRevision:0,versions:{schemaVersion:1,versions:[],operations:{}},effectiveDate:"2026-12-14"}});expect(result.ok()).toBe(true);expect((await result.json()).issues).toEqual([]);}
});
test("upgrades an existing blank Floor 2 through preview and backup without duplicate leases",async({page})=>{
 await page.addInitScript(doc=>{const key="dmk-floorplan-document-v1:terminal-2:floor-2";if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(doc));},blankFloorDocument("Terminal 2","Floor 2"));
 await page.goto("/");await page.getByRole("combobox",{name:"Floor",exact:true}).selectOption("Floor 2");await expect(page.getByText("Edit mode · 0 spaces",{exact:true})).toBeVisible();
 await page.getByText("DEMO sample ·",{exact:false}).click();await page.getByRole("button",{name:"Preview sample plan"}).click();await expect(page.getByRole("dialog",{name:"Preview plan replacement"})).toContainText(`${demoPlan("Terminal 2","Floor 2",true)!.blocks.length} spaces`);
 const download=page.waitForEvent("download");await page.getByRole("button",{name:"Back up & apply"}).click();await download;
 await expect(page.getByText(`Edit mode · ${demoPlan("Terminal 2","Floor 2",true)!.blocks.length} spaces`,{exact:true})).toBeVisible();await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("dmk-tenants-v1")??"[]").length)).toBe(45);
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("dmk-floorplan-active-location-v1")??"{}").floor)).toBe("Floor 2");
 await page.reload();await expect(page.getByText(`Edit mode \u00b7 ${demoPlan("Terminal 2","Floor 2",true)!.blocks.length} spaces`,{exact:true})).toBeVisible();
});
test("published geometry stays stable during later draft edits and version history persists",async({page})=>{
 await page.goto("/");await page.getByRole("combobox",{name:"Floor",exact:true}).selectOption("Floor 3");
 await page.getByRole("combobox",{name:"Find a space"}).selectOption("t2-main-f3-space-1");
 await page.getByLabel("Space name",{exact:true}).fill("Published geometry name");await page.getByRole("button",{name:"Save",exact:true}).last().click();
 await page.getByText(/Versions & publish/).click();await page.getByLabel("Change reason").fill("Publish baseline");page.once("dialog",d=>d.accept());await page.getByRole("button",{name:"Publish revision",exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("dmk-plan-versions-v2:terminal-2:floor-3")??"{\"versions\":[]}").versions.length)).toBe(1);
 await page.getByLabel("Space name",{exact:true}).fill("Unpublished geometry name");await page.getByRole("button",{name:"Save",exact:true}).last().click();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("dmk-floorplan-document-v1:terminal-2:floor-3")??"{}").blocks?.[0]?.name)).toBe("Unpublished geometry name");
 await page.goto("/floor-plan?building=Terminal+2&floor=Floor+3");await expect(page.getByRole("combobox",{name:"Floor",exact:true})).toHaveValue("Floor 3");
 await expect(page.getByText(/legacy draft preview/)).toHaveCount(0);
 const published=await page.evaluate(()=>JSON.parse(localStorage.getItem("dmk-plan-versions-v2:terminal-2:floor-3")!).versions[0].plan.blocks[0].name);expect(published).toBe("Published geometry name");
 await page.goto("/");await page.getByText(/Versions & publish/).click();await expect(page.getByText("Demo Admin · Publish baseline")).toBeVisible();
});
test("a stale writer receives a conflict instead of overwriting the current draft",async({page})=>{
 await page.goto("/");await page.getByRole("button",{name:"Save",exact:true}).last().click();await expect(page.getByRole("status")).toContainText("Saved locally");
 await page.evaluate(()=>{const k="dmk-floorplan-document-v1:terminal-2:floor-1";const doc=JSON.parse(localStorage.getItem(k)!);doc.meta.revision+=1;localStorage.setItem(k,JSON.stringify(doc));});
 await page.getByLabel("Space name",{exact:true}).fill("Stale writer");await page.getByRole("button",{name:"Save",exact:true}).last().click();await expect(page.getByRole("status")).toContainText("another tab");
});
test("Lock protects Properties and keyboard deletion, and metre dimensions are visible",async({page})=>{
 await page.goto("/");await expect(page.getByRole("spinbutton",{name:"Width m",exact:true})).toHaveValue("13.6");
 await page.getByRole("button",{name:"Lock space",exact:true}).click();
 await expect(page.getByLabel("Space name",{exact:true})).toBeDisabled();
 await page.locator(".canvas-heading").click();await page.keyboard.press("Delete");
 await expect(page.getByText("Edit mode · 14 spaces",{exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Unlock space",exact:true}).click();await expect(page.getByLabel("Space name",{exact:true})).toBeEnabled();
});

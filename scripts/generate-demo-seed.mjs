/* Generate reviewable JSON/SQL fixtures using the project's installed TypeScript compiler. */
import "./build-reference-assets.mjs";
import "./generate-import-examples.mjs";
import "./generate-report-examples.mjs";
import fs from "node:fs";import path from "node:path";import Module,{createRequire} from "node:module";import crypto from "node:crypto";import ts from "typescript";import {fileURLToPath} from "node:url";
const loadModule=createRequire(import.meta.url);const __dirname=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(__dirname,"..");
const resolve=Module._resolveFilename;
Module._resolveFilename=function(request,parent,...rest){return resolve.call(this,request.startsWith("@/")?path.join(root,"src",request.slice(2)):request,parent,...rest);};
loadModule.extensions[".ts"]=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);
const {locationCatalog,demoPlan,sampleTenants,historicalMetrics,sampleInsights,demoAsOf}=loadModule("../src/lib/demoDataset.ts");
const {geometryAreaSqm}=loadModule("../src/lib/planDomain.ts");
const {commercialDashboard}=loadModule("../src/lib/commercialDashboard.ts");
const {seedTenants}=loadModule("../src/lib/commercialDemo.ts");
if(!fs.existsSync(path.join(root,"data/seed/legacy-lease-snapshot.json")))fs.writeFileSync(path.join(root,"data/seed/legacy-lease-snapshot.json"),JSON.stringify(seedTenants,null,2)+"\n");
const plans=locationCatalog.map(l=>demoPlan(l.building,l.floor,true));
const tenants=[...seedTenants,...sampleTenants(true)];
const dataset={schemaVersion:2,demo:true,asOf:demoAsOf,locations:locationCatalog,plans,tenants,referenceAssets:JSON.parse(fs.readFileSync(path.join(root,"data/seed/reference-plan-assets.json"))),insights:locationCatalog.map(l=>({locationId:l.id,...sampleInsights(l.building,l.floor)})),historicalSnapshots:historicalMetrics(),notes:"DEMO DATA - supplied reference images and visually traced overlays; not survey calibrated. Pier/Bus Gate floor assignments are unverified assumptions. Saved drafts are not overwritten; preview/backup is required to replace them."};
fs.writeFileSync(path.join(root,"data/seed/dashboard-example.json"),JSON.stringify(commercialDashboard({plans,tenants,expiryDays:90,asOf:demoAsOf},{year:2026}),null,2)+"\n");
// Stabilize timestamps for reproducible fixtures.
for(const p of plans)p.meta.updatedAt=demoAsOf+"T00:00:00.000Z";
fs.writeFileSync(path.join(root,"data/seed/full-demo-workspace.json"),JSON.stringify(dataset,null,2)+"\n");
const id=(s)=>{const h=crypto.createHash("sha256").update("dmk-demo-v2:"+s).digest("hex").slice(0,32);return `'${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}'`;};
const q=s=>"'"+String(s).replace(/'/g,"''")+"'";
const json=x=>q(JSON.stringify(x))+"::jsonb";
const toMetres=geometry=>{const g=structuredClone(geometry);for(const k of ["x","y","width","height","cornerRadius"])g[k]/=10;g.points=g.points.map(pt=>Object.fromEntries(Object.entries(pt).map(([k,v])=>[k,v/10])));g.displayExtrusionPlanUnits=g.extrusionHeight;delete g.extrusionHeight;return g;};
const lines=["-- DEMO ONLY. Review before running on a disposable PostgreSQL database.","-- UUIDs are deterministic; API stable strings are retained in external/source IDs.","BEGIN;","SET LOCAL search_path TO dmk_smartspace, public;"];
const insert=(table,fields,values)=>lines.push(`INSERT INTO ${table} (${fields}) VALUES (${values.join(",")}) ON CONFLICT DO NOTHING;`);
insert("venues","id,code,name",[id("venue"),q("DMK-DEMO"),q("DMK DEMO - not surveyed")]);
insert("terminals","id,venue_id,code,name",[id("t2"),id("venue"),q("T2"),q("Terminal 2")]);
insert("buildings","id,venue_id,terminal_id,code,name",[id("t2-main"),id("venue"),id("t2"),q("T2-MAIN"),q("Terminal 2")]);
const assets=JSON.parse(fs.readFileSync(path.join(root,"data/seed/reference-plan-assets.json"))).images;
const layouts=JSON.parse(fs.readFileSync(path.join(root,"data/seed/reference-plan-layouts.json"))).layouts;
for(const a of assets){const layout=Object.values(layouts).find(l=>l.image===a.url)??Object.values(layouts).flatMap(l=>l.panels??[]).find(p=>p.image===a.url);insert("media_assets","id,external_id,storage_provider,public_url,file_name,content_type,size_bytes,checksum_sha256,visibility,pixel_width,pixel_height",[id(a.url),q(a.url),q("bundled_demo_reference"),q(a.url),q(a.url.split("/").at(-1)),q(a.url.endsWith(".svg")?"image/svg+xml":"image/png"),a.bytes,q(a.sha256),q("public"),layout.width,layout.height]);}
for(let n=1;n<=4;n++)insert("levels","id,building_id,code,name,ordinal,status,coordinate_frame",[id(`t2-f${n}`),id("t2-main"),q(`F${n}`),q(`Floor ${n}`),n,q("survey_required"),json({unit:"m",origin:"upper-left",yAxis:"down",surveyed:false})]);
for(const l of locationCatalog){
 if(l.areaId)insert("plan_areas","id,external_id,level_id,name,notes",[id(l.areaId),q(l.areaId),id(l.levelId),q(l.label),q("DEMO level assignment pending confirmation")]);
 insert("plan_scopes","id,external_id,level_id,area_id,source_building,source_floor",[id(l.id),q(l.id),id(l.levelId),l.areaId?id(l.areaId):"NULL",q(l.building),q(l.floor)]);
 const layout=layouts[l.id];if(layout)for(const panel of layout.panels??[{id:"main",image:layout.image,x:0,y:0,width:layout.width,height:layout.height}])insert("plan_reference_panels","scope_id,panel_key,asset_id,x_plan_units,y_plan_units,width_plan_units,height_plan_units,notes",[id(l.id),q(panel.id),id(panel.image),panel.x,panel.y,panel.width,panel.height,q("Image-pixel display coordinates; not calibrated. Main Floor 3 is two separate panels, not a surveyed join.")]);
 const p=plans.find(p=>p.meta.locationId===l.id);
 insert("plan_drafts","scope_id,revision_no,document",[id(l.id),0,json(p)]);
 for(const b of p.blocks){
  const g=structuredClone(b.geometry);for(const k of ["x","y","width","height","cornerRadius"])g[k]/=10;
  g.points=g.points.map(pt=>Object.fromEntries(Object.entries(pt).map(([k,v])=>[k,v/10])));
  // Extrusion is display metadata, not physical height; preserve it explicitly.
  g.displayExtrusionPlanUnits=g.extrusionHeight;delete g.extrusionHeight;
  insert("spaces","id,level_id,source_id,space_code,name,zoning,status,area_sqm,entry_geometry,usage_kind,rentable_area_sqm,drawing_code,drawing_area_sqm,source_drawing_asset_id",[id(b.id),id(l.levelId),q(b.id),q(b.spaceCode),q(b.name),q(b.zoning),q(b.status),geometryAreaSqm(b),json(g),q(b.usage??"rentable"),b.usage==="common"?0:b.rentableAreaSqm??geometryAreaSqm(b),b.drawingCode?q(b.drawingCode):"NULL",b.drawingAreaSqm??"NULL",b.sourceDrawingId?id(b.sourceDrawingId):"NULL"]);
  insert("space_code_reservations","code_key,space_id",[q(b.spaceCode.toLowerCase()),id(b.id)]);
 }
}
for(const t of tenants){
 const l=locationCatalog.find(l=>l.building===(t.location?.building??"Terminal 2")&&l.floor===(t.location?.floor??"Floor 1"));
 const p=plans.find(p=>p.meta.locationId===l.id),b=p.blocks.find(b=>b.spaceCode===t.spaceCode);if(!b)throw Error("Dangling tenant "+t.id);
 insert("tenants","id,external_id,legal_name,display_name,phone",[id(t.id+"-tenant"),q(t.id),q(t.tenantName),q(t.shopName),q(t.contact)]);
 insert("leases","id,external_id,contract_number,space_id,tenant_id,status,starts_on,ends_on,area_sqm,rental_rate_per_sqm,space_code_at_signing,opening_status,min_guarantee_rate_per_sqm,ptax_monthly_thb,tsc_monthly_thb,revenue_share_pct,concession_rule",[id(t.id),q(t.id),q(t.contractNumber),id(b.id),id(t.id+"-tenant"),q(t.contractStatus),q(t.startDate),q(t.endDate),t.areaSqm,t.rentalRate,q(t.spaceCode),t.openingStatus?q(t.openingStatus):"NULL",t.minGuaranteeRate??"NULL",t.ptaxMonthlyThb??"NULL",t.tscMonthlyThb??"NULL",t.revenueSharePct??"NULL",t.concessionRule?q(t.concessionRule):"NULL"]);
 for(const code of new Set(t.spaceCodes??[t.spaceCode])){const space=p.blocks.find(b=>b.spaceCode===code);if(!space)throw Error("Dangling assignment "+code);insert("lease_space_assignments","id,lease_id,space_id,starts_on,ends_on,space_code_at_signing,footprint_at_signing",[id(t.id+code),id(t.id),id(space.id),q(t.startDate),q(t.endDate),q(code),t.signingGeometry?json({unit:"m",geometry:toMetres(t.signingGeometry.find(b=>b.id===space.id).geometry)}):"NULL"]);}
}
for(const h of historicalMetrics()){for(const p of h.periods){const spaces=p.spaceStates.filter(s=>s.usage==="rentable");const total=spaces.reduce((n,s)=>n+(s.rentableAreaSqm??s.geometryAreaSqm),0);const occupied=spaces.filter(s=>s.status==="Occupied");insert("occupancy_snapshots","scope_id,period,rentable_units,occupied_units,vacant_units,rentable_sqm,occupied_sqm,vacant_sqm,source,billed_thb,paid_thb,sales_thb,space_states,contract_ids",[id(h.locationId),q(p.period+"-01"),spaces.length,occupied.length,p.vacantUnits,total,occupied.reduce((n,s)=>n+(s.rentableAreaSqm??s.geometryAreaSqm),0),p.vacantSqm,q(h.source),p.billedThb,p.paidThb,p.salesThb,json(p.spaceStates),json(p.contractIds)]);}}
lines.push("COMMIT;","");
fs.writeFileSync(path.join(root,"docs/database/demo-seed.sql"),lines.join("\n"));
console.log(`Generated ${plans.length} plans, ${plans.reduce((n,p)=>n+p.blocks.length,0)} spaces, ${tenants.length} contracts; SQL not executed.`);

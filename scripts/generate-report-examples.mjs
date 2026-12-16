import fs from "node:fs";
import path from "node:path";
import Module, {createRequire} from "node:module";
import ts from "typescript";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),".."),load=createRequire(import.meta.url),previous=load.extensions[".ts"],resolve=Module._resolveFilename;
try{
  Module._resolveFilename=function(request,parent,...rest){return resolve.call(this,request.startsWith("@/")?path.join(root,"src",request.slice(2)):request,parent,...rest);};
  load.extensions[".ts"]=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);
  const {commercialAnalytics}=load("../src/lib/commercialAnalytics.ts"),{seedDocument}=load("../src/lib/seed.ts"),{seedTenants}=load("../src/lib/commercialDemo.ts"),{emptyOperationalData}=load("../src/lib/operationalData.ts"),{sampleImportSheets}=load("../src/lib/importSchemas.ts"),{commitImport,previewImport}=load("../src/lib/importEngine.ts");
  const workspace={plans:[seedDocument()],tenants:structuredClone(seedTenants),expiryDays:90,defaultRate:700,asOf:"2026-12-16",operationalData:emptyOperationalData()};workspace.plans[0].meta.updatedAt="2026-12-16T00:00:00.000Z";
  const sheet=sampleImportSheets().find(s=>s.name==="Monthly_Revenue");
  sheet.rows[0]=["R04","2026-12",269280,250000,1500000,"DMK-2026-001","THB","REPORT-DEMO-INVOICE","Illustrative signed terms / reported source reconciliation"];
  const input={dataset:"Monthly_Revenue",mode:"insert",batchId:"reports-example-2026-12",fileName:"reports-demo.csv",fileHash:createHash("sha256").update(JSON.stringify(sheet)).digest("hex"),sheet,workspace,skipErrors:false,acceptWarnings:true};
  workspace.operationalData=commitImport({...input,fingerprint:previewImport(input).fingerprint}).ledger;workspace.operationalData.batches[0].at="2026-12-16T00:00:00.000Z";
  const filters={building:"Terminal 2",floor:"Floor 1",year:2026,query:"R04",period:"year",month:"2026-12"};
  fs.writeFileSync(path.join(root,"data/seed/reports-example.json"),JSON.stringify({schemaVersion:1,demo:true,note:"Reviewable example only; not automatically inserted into a browser. Hash identifies the typed demonstration sheet payload, not an uploaded physical file.",request:{workspace,filters},response:commercialAnalytics(workspace,filters)},null,2)+"\n");
}finally{Module._resolveFilename=resolve;if(previous)load.extensions[".ts"]=previous;else delete load.extensions[".ts"];}

import { z } from "zod";
import { documentSchema } from "./validation";
import { assertSpaceIdentity, assertPreservesSpaceHistory } from "./spaceLineage";
import { validatePlan, comparePlans } from "./planDomain";
import { createVersion, restoreVersion, selectPublished, PlanConflict, type VersionState } from "./planVersions";

const version=z.object({id:z.string(),kind:z.enum(["version","published"]),at:z.iso.datetime(),effectiveDate:z.iso.date(),actor:z.string(),reason:z.string(),plan:documentSchema});
export const versionsSchema=z.object({schemaVersion:z.literal(1),versions:z.array(version).max(500),operations:z.record(z.string(),z.string())});
export const planCommandSchema=z.object({
  command:z.enum(["save","validate","version","publish","compare","versions","detail","restore","published"]),
  versionId:z.string().optional(),page:z.number().int().min(1).default(1),pageSize:z.number().int().min(1).max(100).default(25),
  plan:documentSchema,previous:documentSchema.nullable(),expectedRevision:z.number().int().nonnegative(),
  versions:versionsSchema,reason:z.string().max(500).default(""),operationId:z.string().max(100).default(""),effectiveDate:z.iso.date(),
  reservedCodes:z.array(z.string()).max(25000).default([]),
  signedCodes:z.array(z.string()).max(25000).default([]),
});
export type PlanCommand=z.input<typeof planCommandSchema>;
export function evaluatePlanCommand(input:PlanCommand){
  const body=planCommandSchema.parse(input);
  if(body.command==="versions"||body.command==="detail"||body.command==="published"){const selectedVersion=body.versions.versions.find(v=>v.id===body.versionId);if(body.command==="detail"&&!selectedVersion)throw new Error("Unknown plan version.");const plan=body.command==="published"?selectPublished(body.plan,body.versions,body.effectiveDate):selectedVersion?.plan??body.plan;return {demo:true as const,schemaVersion:2,plan,versions:body.versions,issues:[],diff:null,selectedVersion,items:body.versions.versions.slice((body.page-1)*body.pageSize,body.page*body.pageSize),total:body.versions.versions.length,page:body.page,pageSize:body.pageSize};}
  if(body.command==="restore"){const version=body.versions.versions.find(v=>v.id===body.versionId);if(!version)throw new Error("Unknown plan version.");body.plan=restoreVersion(body.plan,version);}
  if((body.command==="version"||body.command==="publish"||body.command==="restore")&&body.versions.operations[body.operationId]){const versions=createVersion(body.versions,body.plan,body.command==="publish"?"published":"version",body.reason,body.operationId,body.effectiveDate);return {demo:true as const,schemaVersion:2,plan:body.plan,versions,issues:validatePlan(body.plan),diff:body.previous?comparePlans(body.previous,body.plan):null};}
  if((body.previous?.meta.revision??0)!==body.expectedRevision)throw new PlanConflict();
  assertSpaceIdentity(body.plan);
  if(body.previous){
    assertPreservesSpaceHistory(body.previous,body.plan);
    for(const old of body.previous.blocks){const next=body.plan.blocks.find(b=>b.id===old.id);
      if(old.locked&&(!next||JSON.stringify({...old,locked:false})!==JSON.stringify({...next,locked:false})))throw new Error("Unlock the space before changing it.");
      if(body.signedCodes.some(c=>c.trim().toLowerCase()===old.spaceCode.trim().toLowerCase())&&(!next||next.spaceCode.toLowerCase()!==old.spaceCode.toLowerCase())){
        // Merge/Split explicitly retain identities in immutable lineage snapshots.
        const retained=body.plan.spaceChanges?.some(e=>e.before.some(b=>b.id===old.id&&b.spaceCode===old.spaceCode));
        if(!retained)throw new Error("A signed space reference must be retained. Use Merge/Split or a lease amendment.");
      }
    }
  }
  const reserved=new Set(body.reservedCodes.map(c=>c.trim().toLowerCase()));
  if(body.plan.blocks.some(b=>reserved.has(b.spaceCode.trim().toLowerCase())))throw new Error("Space ID is reserved on another floor.");
  const issues=validatePlan(body.plan);
  if(body.command!=="validate"&&body.command!=="compare"){
    const existing=new Set((body.previous?validatePlan(body.previous):[]).map(i=>i.code+":"+i.spaceId));
    const newIssue=issues.find(i=>!existing.has(i.code+":"+i.spaceId));if(newIssue)throw new Error(newIssue.message);
  }
  let versions:VersionState=body.versions;
  if(body.command==="version"||body.command==="publish"||body.command==="restore")versions=createVersion(versions,body.plan,body.command==="publish"?"published":"version",body.reason,body.operationId,body.effectiveDate,"Demo Admin");
  return {demo:true as const,schemaVersion:2,plan:body.plan,versions,issues,diff:body.previous?comparePlans(body.previous,body.plan):null};
}

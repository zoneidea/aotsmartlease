import type { DocumentData } from "@/types/editor";
import { businessDate, comparePlans, validatePlan } from "./planDomain";
import { createBlockId } from "./seed";
import { assertPreservesSpaceHistory, reconcileSpaceHistory } from "./spaceLineage";

export type PlanVersion={id:string;kind:"version"|"published";at:string;effectiveDate:string;actor:string;reason:string;plan:DocumentData};
export type VersionState={schemaVersion:1;versions:PlanVersion[];operations:Record<string,string>};
export const emptyVersions=():VersionState=>({schemaVersion:1,versions:[],operations:{}});
export class PlanConflict extends Error { code="REVISION_CONFLICT"; constructor(){super("This plan changed in another tab. Export your draft, then reload before saving.");} }
const content=(plan:DocumentData)=>{const copy=structuredClone(plan);delete copy.meta.revision;delete copy.meta.readSource;copy.meta.updatedAt="";copy.meta.published=false;return JSON.stringify(copy);};
export function createVersion(state:VersionState,plan:DocumentData,kind:PlanVersion["kind"],reason:string,operationId:string,effectiveDate:string,actor="Demo Admin") {
  if(!reason.trim()||reason.length>500)throw new Error("Enter a reason (up to 500 characters).");
  if(!operationId.trim())throw new Error("Operation ID is required.");
  const previous=state.versions.find(v=>v.id===state.operations[operationId]);
  if(previous){if(previous.kind!==kind||previous.reason!==reason.trim()||previous.effectiveDate!==effectiveDate||content(previous.plan)!==content(plan))throw new Error("Operation ID was used for a different request.");return state;}
  if(kind==="published"){const issues=validatePlan(plan);if(issues.length)throw new Error(issues[0].message);}
  const version:PlanVersion={id:createBlockId(),kind,at:new Date().toISOString(),effectiveDate,actor,reason:reason.trim(),plan:structuredClone(plan)};
  const next={...state,versions:[...state.versions,version],operations:{...state.operations,[operationId]:version.id}};
  return next;
}
export function restoreVersion(current:DocumentData,version:PlanVersion) {
  const next=reconcileSpaceHistory(current,structuredClone(version.plan));
  next.meta={...next.meta,revision:current.meta.revision,published:false};
  // Retired identities and history are never erased by restoring geometry.
  next.retiredSpaces=[...new Map([...(current.retiredSpaces??[]),...(next.retiredSpaces??[])].map(b=>[b.id,b])).values()].filter(b=>!next.blocks.some(active=>active.id===b.id));
  assertPreservesSpaceHistory(current,next);return next;
}
export function selectPublished(draft:DocumentData,state:VersionState,asOf=businessDate()):DocumentData {
 const effective=state.versions.filter(v=>v.kind==="published"&&v.effectiveDate<=asOf).sort((a,b)=>a.effectiveDate.localeCompare(b.effectiveDate)||a.at.localeCompare(b.at));
 const latest=effective.at(-1);
 if(latest)return {...structuredClone(latest.plan),meta:{...latest.plan.meta,published:true,readSource:"published"}};
 const scheduled=state.versions.some(v=>v.kind==="published");
 return {...structuredClone(draft),blocks:scheduled?[]:draft.blocks,meta:{...draft.meta,published:false,readSource:scheduled?"unpublished":"legacy-preview"}};
}
export { comparePlans };

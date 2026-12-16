import { apiMode, apiPath } from "./apiTransport";
import { evaluatePlanCommand, planCommandSchema, versionsSchema, type PlanCommand } from "./planCommands";
import { documentSchema } from "./validation";

export async function requestPlanCommand(body:PlanCommand){
  const parsed=planCommandSchema.parse(body);
  // Real backend must load previous/history/reservations/contracts from trusted storage.
  const {previous,versions,reservedCodes,signedCodes,...request}=parsed;
  void previous;void versions;void reservedCodes;void signedCodes;
  try{
    const response=await fetch(apiPath("/api/mock/plans/commands"),{method:"POST",headers:{"Content-Type":"application/json","If-Match":`"draft-${body.expectedRevision}"`,...(body.operationId?{"Idempotency-Key":body.operationId}:{})},body:JSON.stringify(apiMode==="mock"?parsed:request),signal:AbortSignal.timeout(15000)});
    const result=await response.json();if(!response.ok)throw new Error(result.error?.message??`Plan API failed (${response.status})`);
    return {...result,plan:documentSchema.parse(result.plan),versions:versionsSchema.parse(result.versions)} as ReturnType<typeof evaluatePlanCommand>;
  }catch(error){
    // Offline mock calculations remain available, never mask HTTP/domain failures.
    if(apiMode==="mock"&&error instanceof TypeError)return evaluatePlanCommand(parsed);
    throw error;
  }
}

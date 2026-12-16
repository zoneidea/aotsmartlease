import { z } from "zod";
import { planCommandSchema, evaluatePlanCommand } from "@/lib/planCommands";
import { PlanConflict } from "@/lib/planVersions";
export async function POST(request:Request){
  const requestId=crypto.randomUUID();
  try{
    const text=await request.text();if(text.length>12_000_000)return Response.json({error:{code:"PAYLOAD_TOO_LARGE",message:"Plan command exceeds 12 MB",requestId}},{status:413});
    const body=planCommandSchema.parse(JSON.parse(text));
    const match=request.headers.get("if-match");if(match!==null&&match!==String(body.expectedRevision)&&match!==`"draft-${body.expectedRevision}"`)throw new PlanConflict();
    const operation=request.headers.get("idempotency-key");if(operation&&operation!==body.operationId)return Response.json({error:{code:"IDEMPOTENCY_KEY_MISMATCH",message:"Header and body operation keys must match",requestId}},{status:400});
    const result=evaluatePlanCommand(body);
    return Response.json({...result,requestId},{headers:{"Cache-Control":"no-store",ETag:`"draft-${body.expectedRevision}"`}});
  }catch(error){const invalid=error instanceof SyntaxError||error instanceof z.ZodError;return Response.json({demo:true,error:{code:error instanceof PlanConflict?"REVISION_CONFLICT":invalid?"INVALID_REQUEST":"INVALID_PLAN_CHANGE",message:error instanceof Error?error.message:"Request failed",fields:error instanceof z.ZodError?error.issues:[],requestId}},{status:error instanceof PlanConflict?409:invalid?400:422});}
}

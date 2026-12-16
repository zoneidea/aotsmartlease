import { sampleInsights, locationCatalog } from "@/lib/demoDataset";
import { floorPlanMockSchema } from "@/lib/floorPlanMock";
import { documentSchema } from "@/lib/validation";
import { operationalSchema } from "@/lib/operationalData";
import { applyImportedInsights } from "@/lib/importProjections";
import { locationId } from "@/lib/floorPlanApi";
import { z } from "zod";
import fixture from "../../../../../../data/seed/floor-plan-insights.json";
export function GET(request:Request){const q=new URL(request.url).searchParams;const b=q.get("buildingId")??"terminal-2",f=q.get("floorId")??"floor-1";const l=locationCatalog.find(l=>b==="terminal-2"&&l.floorId===f);if(!l)return Response.json({error:{code:"FLOOR_NOT_FOUND",message:"Unknown demo floor"}},{status:404});const data=sampleInsights(l.building,l.floor);return Response.json(floorPlanMockSchema.parse({...data,buildingId:b,floorId:f,spaces:f==="floor-2"&&q.get("sample")==="blank"?[]:data?.spaces}));}
export async function POST(request: Request) {
  try {
    const body = await request.text(); if (body.length > 8_000_000) throw new Error("Workspace snapshot too large.");
    const { plan, operationalData } = z.object({ plan: documentSchema, operationalData: operationalSchema }).parse(JSON.parse(body));
    const base = floorPlanMockSchema.parse(sampleInsights(plan.meta.building, plan.meta.floor) ?? { ...fixture, spaces: [] });
    return Response.json({ ...applyImportedInsights(base, plan, operationalData), buildingId: locationId(plan.meta.building), floorId: locationId(plan.meta.floor) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return Response.json({ demo: true, error: { message: e instanceof Error ? e.message : "Invalid insight snapshot." } }, { status: 422 }); }
}

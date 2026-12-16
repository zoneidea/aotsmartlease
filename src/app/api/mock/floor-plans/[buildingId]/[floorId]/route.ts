import { demoPlan,locationCatalog } from "@/lib/demoDataset";
import { documentSchema } from "@/lib/validation";
type RouteContext={params:Promise<{buildingId:string;floorId:string}>};
export async function GET(request:Request,{params}:RouteContext){const {buildingId,floorId}=await params;const l=locationCatalog.find(l=>buildingId==="terminal-2"&&l.floorId===floorId);if(!l)return Response.json({error:{code:"FLOOR_PLAN_NOT_FOUND",message:"Unknown demo plan scope"}},{status:404});return Response.json(documentSchema.parse(demoPlan(l.building,l.floor,new URL(request.url).searchParams.get("sample")!=="blank")));}

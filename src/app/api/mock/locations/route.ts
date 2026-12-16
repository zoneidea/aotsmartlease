import { locationCatalog } from "@/lib/demoDataset";
export function GET(){return Response.json({demo:true,schemaVersion:2,locations:locationCatalog,notes:"Pier/Bus Gate level assignments are DEMO assumptions pending survey confirmation."});}

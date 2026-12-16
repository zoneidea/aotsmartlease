import { commercialAnalytics } from "@/lib/commercialAnalytics";
import { analyticsFiltersSchema } from "@/lib/reportCatalog";
import { commercialDashboard, dashboardFiltersSchema } from "@/lib/commercialDashboard";
import { demoPlan,locationCatalog,sampleTenants } from "@/lib/demoDataset";
import { z } from "zod";
import { seedAdmin, seedTenants } from "@/lib/commercialDemo";
import { commercialReport, tenantDirectory, simulateTenantChange, tenantChangeSchema, workspaceSchema } from "@/lib/commercialWorkspace";


type Context = { params: Promise<{ resource: string }> };
const requestSchema = z.object({ workspace: workspaceSchema, change: tenantChangeSchema.optional(), filters: z.unknown().optional() });
const jsonError = (status: number, code: string, message: string) =>
  Response.json({ demo: true, error: { code, message } }, { status });
const notFound = () => jsonError(404, "NOT_FOUND", "Unknown commercial mock resource.");

export async function GET(request: Request, { params }: Context) {
  const { resource } = await params;
  if (resource !== "tenants" && resource !== "reports" && resource !== "dashboard" && resource !== "analytics") return notFound();
  const workspace = {
    plans: locationCatalog.map(l=>demoPlan(l.building,l.floor)!),
    tenants: [...seedTenants,...sampleTenants()], expiryDays: seedAdmin.expiryDays, defaultRate: seedAdmin.defaultRate,
  };
  if(resource === "analytics"){try{const q = Object.fromEntries(new URL(request.url).searchParams); const filters = { ...q, ...(q.year ? {year:Number(q.year)} : {}) }; return Response.json(commercialAnalytics(workspace, analyticsFiltersSchema.parse(filters)), {headers:{"Cache-Control":"no-store"}});}catch{return jsonError(400,"INVALID_FILTERS","Invalid report filters.");}}
  if(resource === "dashboard"){try{const q=new URL(request.url).searchParams;const raw=Object.fromEntries(q);if(q.has("year"))Object.assign(raw,{year:Number(q.get("year"))});return Response.json(commercialDashboard(workspace,dashboardFiltersSchema.parse(raw)),{headers:{"Cache-Control":"no-store"}});}catch{return jsonError(400,"INVALID_REQUEST","Invalid dashboard filters.");}}
  return Response.json(resource === "tenants" ? tenantDirectory(workspace) : commercialReport(workspace));
}

export async function POST(request: Request, { params }: Context) {
  const { resource } = await params;
  if (!["tenants", "reports", "dashboard", "analytics", "tenant-change"].includes(resource)) return notFound();
  try {
    const text = await request.text();
    if (text.length > 8_000_000) return jsonError(413, "SNAPSHOT_TOO_LARGE", "The demo snapshot exceeds 8,000,000 characters.");
    const { workspace, change, filters } = requestSchema.parse(JSON.parse(text));
    if (resource === "tenants") return Response.json(tenantDirectory(workspace));
    if (resource === "dashboard") return Response.json(commercialDashboard(workspace, dashboardFiltersSchema.parse(filters ?? {})),{headers:{"Cache-Control":"no-store"}});
    if (resource === "analytics") return Response.json(commercialAnalytics(workspace, analyticsFiltersSchema.parse(filters ?? {})), {headers:{"Cache-Control":"no-store"}});
    if (resource === "reports") return Response.json(commercialReport(workspace));
    if (!change) return jsonError(400, "CHANGE_REQUIRED", "Provide a tenant change.");
    return Response.json(simulateTenantChange(workspace, change));
  } catch (cause) {
    if (cause instanceof z.ZodError || cause instanceof SyntaxError) {
      return jsonError(400, "INVALID_REQUEST", cause instanceof z.ZodError ? cause.issues[0].message : "Invalid JSON.");
    }
    return jsonError(422, "INVALID_CHANGE", cause instanceof Error ? cause.message : "Could not process the workspace.");
  }
}

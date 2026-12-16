import { z } from "zod";
import { adminSchema } from "@/lib/adminSchema";
import { seedAdmin, validateAdmin } from "@/lib/commercialDemo";
import { workspaceSchema } from "@/lib/commercialWorkspace";
import { seededLocations } from "@/lib/adminMaster";
import { effectiveAccess } from "@/lib/adminAccess";
import { previewExpiryEmail } from "@/lib/expiryEmail";
export async function GET(_request: Request, { params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  return resource === "config" ? Response.json({ demo: true, admin: adminSchema.parse(seedAdmin) }, { headers: { "Cache-Control": "no-store" } }) : Response.json({ error: { message: "Unknown admin resource." } }, { status: 404 });
}
export async function POST(request: Request, { params }: { params: Promise<{ resource: string }> }) {
  try {
    const { resource } = await params, text = await request.text();
    if (text.length > 8_000_000) return Response.json({ error: { message: "Admin snapshot exceeds 8 MB." } }, { status: 413 });
    const body = JSON.parse(text), admin = adminSchema.parse(body.admin), headers = { "Cache-Control": "no-store" };
    if (resource === "access") return Response.json(effectiveAccess(admin, z.string().parse(body.userId)), { headers });
    const workspace = workspaceSchema.parse(body.workspace);
    const usage = {
      plans: workspace.plans,
      zoneCount: (name: string) => workspace.plans.reduce((n, p) => n + [...p.blocks, ...(p.retiredSpaces ?? []), ...(p.spaceChanges ?? []).flatMap(c => [...c.before, ...c.after])].filter(b => b.zoning.toLowerCase() === name.toLowerCase()).length, 0),
      locationInUse: (building: string, floor?: string) => [...seededLocations, ...workspace.plans.map(p => p.meta), ...workspace.tenants.map(t => t.location ?? { building: "Terminal 2", floor: "Floor 1" })].some(l => l.building === building && (!floor || l.floor === floor)),
    };
    if (resource === "commands") {
      const next = adminSchema.parse(body.next);
      validateAdmin(next, admin, usage);
      return Response.json({ demo: true, admin: next, changed: JSON.stringify(admin) !== JSON.stringify(next) }, { headers });
    }
    if (resource === "email-preview" || resource === "email-test") {
      validateAdmin(admin, admin, usage);
      const preview = previewExpiryEmail(admin, workspace);
      if (resource === "email-test" && !preview.recipients.length) throw new Error("Add at least one test recipient or enabled role recipient.");
      return Response.json({ ...preview, test: resource === "email-test" }, { headers });
    }
    return Response.json({ error: { message: "Unknown admin resource." } }, { status: 404 });
  } catch (e) { return Response.json({ demo: true, error: { message: e instanceof z.ZodError ? e.issues[0].message : e instanceof Error ? e.message : "Invalid admin request." } }, { status: 422 }); }
}

import { z } from "zod";
import { workspaceSchema } from "@/lib/commercialWorkspace";
import { executeLeaseCommand, leaseDirectory, leaseDirectoryFiltersSchema, leaseHistory, leaseRequestSchema } from "@/lib/leaseWorkflows";
import { demoLeasePdf } from "@/lib/leasePdf";
import { tenantSchema } from "@/lib/commercialDemo";

export async function POST(request: Request, { params }: { params: Promise<{ resource: string }> }) {
  try {
    const { resource } = await params;
    const text = await request.text();
    if (text.length > 8_000_000) return Response.json({ demo: true, error: { message: "The workspace snapshot exceeds 8 MB." } }, { status: 413 });
    const body = JSON.parse(text), headers = { "Cache-Control": "no-store" };
    if (resource === "demo-pdf") return new Response(new Uint8Array(demoLeasePdf(tenantSchema.parse(body.tenant))), { headers: { ...headers, "Content-Type": "application/pdf", "Content-Disposition": "inline; filename=demo-lease.pdf" } });
    if (resource === "commands") { const { workspace, command, events } = leaseRequestSchema.parse(body); return Response.json(executeLeaseCommand(workspace, command, events), { headers }); }
    const workspace = workspaceSchema.parse(body.workspace);
    if (resource === "directory") return Response.json(leaseDirectory(workspace, leaseDirectoryFiltersSchema.parse(body.filters ?? {})), { headers });
    if (resource === "history") return Response.json(leaseHistory(workspace, z.string().min(1).parse(body.id)), { headers });
    return Response.json({ demo: true, error: { message: "Unknown lease resource." } }, { status: 404 });
  } catch (cause) {
    return Response.json({ demo: true, error: { message: cause instanceof z.ZodError ? cause.issues[0].message : cause instanceof Error ? cause.message : "Invalid lease request." } }, { status: 422 });
  }
}

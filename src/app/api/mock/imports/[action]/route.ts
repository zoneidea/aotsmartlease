import { z } from "zod";
import { importSchemas } from "@/lib/importSchemas";
import { parseImportFile, importTemplate, maxImportBytes } from "@/lib/importFiles";
import { commitImport, previewImport, importRequestSchema, ImportConflict } from "@/lib/importEngine";
export const runtime = "nodejs";
type Context = { params: Promise<{ action: string }> };
const headers = { "Cache-Control": "no-store" };
export async function GET(_request: Request, { params }: Context) {
  const { action } = await params;
  if (action === "schemas") return Response.json({ demo: true, datasets: importSchemas }, { headers });
  if (action === "template") return new Response(new Uint8Array(await importTemplate()), { headers: { ...headers, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="DMK_Import_Template.xlsx"' } });
  return Response.json({ demo: true, error: { message: "Unknown import resource." } }, { status: 404 });
}
async function boundedBody(request: Request, maximum: number) {
  if (!request.body) throw new Error("Missing request body.");
  const reader = request.body.getReader(); const parts: Uint8Array[] = []; let size = 0;
  try { while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > maximum) { await reader.cancel(); throw new Error("Request is too large."); } parts.push(value); } } finally { reader.releaseLock(); }
  return Buffer.concat(parts);
}
export async function POST(request: Request, { params }: Context) {
  try {
    const { action } = await params;
    if (action === "parse") {
      const bytes = await boundedBody(request, maxImportBytes + 65536);
      const form = await new Response(new Uint8Array(bytes), { headers: { "Content-Type": request.headers.get("Content-Type") ?? "" } }).formData();
      const file = form.get("file");
      if (!(file instanceof File)) throw new Error("Select an Excel or CSV file.");
      return Response.json({ demo: true, file: await parseImportFile(file.name, Buffer.from(await file.arrayBuffer())) }, { headers });
    }
    if (action !== "preview" && action !== "commit") return Response.json({ error: { message: "Unknown import command." } }, { status: 404 });
    const input = importRequestSchema.parse(JSON.parse((await boundedBody(request, 8 * 1024 * 1024)).toString("utf8")));
    return Response.json(action === "preview" ? previewImport(input) : commitImport(input), { headers });
  } catch (error) {
    return Response.json({ demo: true, error: { code: error instanceof ImportConflict ? "STALE_PREVIEW" : "INVALID_IMPORT", message: error instanceof z.ZodError ? error.issues.map(i => `${i.path.join(".")}: ${i.message}`).slice(0, 4).join("; ") : error instanceof Error ? error.message : "Import failed." } }, { status: error instanceof ImportConflict ? 409 : 422, headers });
  }
}

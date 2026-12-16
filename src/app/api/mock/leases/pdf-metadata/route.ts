import { createHash } from "node:crypto";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length"));
  if (length > 21 * 1024 * 1024) return Response.json({ error: { message: "PDF exceeds 20 MB." } }, { status: 413 });
  try {
    const form = await request.formData(), file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > 20 * 1024 * 1024) throw new Error("Choose a PDF up to 20 MB.");
    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.subarray(0, 5).toString() !== "%PDF-") throw new Error("This is not a PDF document.");
    return Response.json({ demo: true, sha256: createHash("sha256").update(bytes).digest("hex") }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return Response.json({ error: { message: e instanceof Error ? e.message : "Could not inspect the PDF." } }, { status: 422 }); }
}

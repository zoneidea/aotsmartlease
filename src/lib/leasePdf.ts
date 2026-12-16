import type { Tenant } from "./commercialDemo";

/** Minimal PDF 1.4 writer for an explicitly unsigned, four-page DEMO preview. Uploaded PDFs are never rewritten. */
export function demoLeasePdf(t: Tenant) {
  const money = (n?: number) => n === undefined ? "Not supplied" : n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const sheets = [
    ["COVER & PARTIES", "Commercial Space Lease - DEMO PREVIEW", `Contract: ${t.contractNumber}`, `Shop: ${t.signingShopName ?? t.shopName}`, `Company: ${t.signingTenantName ?? t.tenantName}`, `Contact: ${t.contact}`, `Term: ${t.startDate} to ${t.endDate}`, "This preview is generated from browser-local demo records.", "It is not an executed agreement and carries no signature verification."],
    ["SPACE SCHEDULE", `Space ID at signing: ${(t.spaceCodes ?? [t.spaceCode]).join(", ")}`, `Location: ${t.location?.building ?? "Terminal 2"} / ${t.location?.floor ?? "Floor 1"}`, `Contract area: ${t.historicalOnly ? "Not supplied" : money(t.areaSqm)} sqm`, `Signing shape snapshots: ${t.signingGeometry?.length ?? 0}`, "Signing space identifiers are retained across Merge / Split.", "See Space & Lease History for current descendant spaces."],
    ["RENT & COMPENSATION", `Fixed rent rate: ${t.historicalOnly ? "Not supplied" : money(t.rentalRate)} THB/sqm/month`, `Fixed monthly rent: ${t.historicalOnly ? "Not supplied" : money(t.areaSqm * t.rentalRate)} THB`, `PTAX: ${money(t.ptaxMonthlyThb)} THB/month`, `TSC: ${money(t.tscMonthlyThb)} THB/month`, `Minimum guarantee: ${money(t.minGuaranteeRate)} THB/sqm/month`, `Revenue share: ${money(t.revenueSharePct)} %`, `Concession rule: ${t.concessionRule ?? "Not supplied"}`, "Unknown inputs are not treated as zero. This is not an invoice."],
    ["SIGNATURE PLACEHOLDERS", "DEMO DOCUMENT - NOT A SIGNED CONTRACT", "Lessor signature: ______________________________", "Lessee signature: ______________________________", "Witness: ______________________________________", "No legal signature, seal or verification has been applied.", "Upload a PDF attachment from the lease form to view the actual file.", `Renewed from record: ${t.renewedFromId ?? "None"}`],
  ];
  const escape = (s: string) => s.replace(/[^\x20-\x7e]/g, "?").replace(/[\\()]/g, "\\$&");
  const objects: string[] = ["<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  for (let i = 0; i < sheets.length; i++) {
    const pageId = objects.length + 1, streamId = pageId + 1;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${streamId} 0 R >>`);
    const rawLines = ["AIRPORTS OF THAILAND - COMMERCIAL LEASING", "DEMO DOCUMENT - NOT A SIGNED CONTRACT", "", ...sheets[i], "", `Page ${i + 1} of 4`];
    const lines = rawLines.flatMap(line => line.match(/.{1,86}(?:\s|$)|.{1,86}/g)?.map(s => s.trim()) ?? [""]);
    const stream = `0.02 0.66 0.96 rg 40 770 515 3 re f\n0.06 0.18 0.30 rg\nBT /F1 11 Tf 40 800 Td 24 TL\n${lines.map((line, n) => `${n ? "T* " : ""}(${escape(line)}) Tj`).join("\n")}\nET`;
    objects.push(`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`);
  }
  objects[1] = `<< /Type /Pages /Count 4 /Kids [4 0 R 6 0 R 8 0 R 10 0 R] >>`;
  let output = "%PDF-1.4\n", offset = output.length;
  const offsets = [0];
  objects.forEach((obj, i) => { offsets.push(offset); const part = `${i + 1} 0 obj\n${obj}\nendobj\n`; output += part; offset += Buffer.byteLength(part); });
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map(n => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`;
  return Buffer.from(output, "ascii");
}

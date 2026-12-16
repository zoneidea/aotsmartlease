import ExcelJS from "exceljs";
import { createHash } from "node:crypto";
import { importFileSchema, sampleImportSheets, type ImportFile, type ImportSheet } from "./importSchemas";

export const maxImportBytes = 10 * 1024 * 1024;
// Check the ZIP directory before ExcelJS expands XLSX entries.
export function checkWorkbookZip(bytes: Buffer) {
  let end = bytes.length - 22;
  for (; end >= Math.max(0, bytes.length - 65557); end--) if (bytes.readUInt32LE(end) === 0x06054b50) break;
  if (end < 0 || bytes.readUInt32LE(end) !== 0x06054b50) throw new Error("Invalid XLSX archive.");
  const count = bytes.readUInt16LE(end + 10), offset = bytes.readUInt32LE(end + 16);
  if (!count || count > 512 || count === 65535 || offset >= end) throw new Error("Workbook archive exceeds supported limits.");
  let pos = offset, total = 0;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > end || bytes.readUInt32LE(pos) !== 0x02014b50) throw new Error("Invalid workbook directory.");
    const flags = bytes.readUInt16LE(pos + 8), size = bytes.readUInt32LE(pos + 24), length = bytes.readUInt16LE(pos + 28);
    total += size;
    const name = bytes.subarray(pos + 46, pos + 46 + length).toString("utf8");
    if (flags & 1 || size === 0xffffffff || total > 32 * 1024 * 1024 || /vbaProject|externalLinks|\.\./i.test(name)) throw new Error("Encrypted, macro, external-link or oversized workbooks are unsupported.");
    pos += 46 + length + bytes.readUInt16LE(pos + 30) + bytes.readUInt16LE(pos + 32);
  }
}
export function parseCsv(text: string): ImportSheet {
  const rows: string[][] = []; let row: string[] = [], value = "", quoted = false, closed = false;
  text = text.replace(/^\uFEFF/, "");
  const cell = () => { row.push(value); value = ""; closed = false; if (row.length > 40) throw new Error("Maximum 40 columns."); };
  const line = () => { cell(); rows.push(row); row = []; if (rows.length > 501) throw new Error("Maximum 500 data rows."); };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { value += '"'; i++; } else { quoted = false; closed = true; } } else value += c; }
    else if (c === '"' && !value && !closed) quoted = true;
    else if (c === ",") cell();
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; line(); }
    else { if (closed || c === '"') throw new Error("Invalid CSV quoting."); value += c; }
    if (value.length > 2000) throw new Error("A cell exceeds 2,000 characters.");
  }
  if (quoted) throw new Error("Unclosed CSV quote.");
  if (value || row.length || closed) line();
  return { name: "CSV", headers: rows.shift() ?? [], rows: rows.filter(r => r.some(v => v.trim())) };
}
export async function parseImportFile(fileName: string, bytes: Buffer): Promise<ImportFile> {
  if (!bytes.length || bytes.length > maxImportBytes) throw new Error("Select a nonempty file up to 10 MB.");
  let sheets: ImportSheet[];
  if (/\.csv$/i.test(fileName)) sheets = [parseCsv(new TextDecoder("utf-8", { fatal: true }).decode(bytes))];
  else if (/\.xlsx$/i.test(fileName)) {
    checkWorkbookZip(bytes);
    const workbook = new ExcelJS.Workbook(); await workbook.xlsx.load(bytes as unknown as Parameters<typeof workbook.xlsx.load>[0]);
    if (workbook.worksheets.length > 16) throw new Error("Maximum 16 worksheets.");
    sheets = workbook.worksheets.filter(s => s.actualRowCount).map(sheet => {
      if (sheet.rowCount > 501 || sheet.columnCount > 40) throw new Error("Maximum 500 data rows and 40 columns per sheet.");
      const rows: (string | number | null)[][] = [];
      for (let n = 1; n <= sheet.rowCount; n++) {
        const values: (string | number | null)[] = [];
        for (let c = 1; c <= sheet.columnCount; c++) {
          const value = sheet.getRow(n).getCell(c).value;
          if (value === null || value === undefined) values.push(null);
          else if (value instanceof Date) values.push(value.toISOString().slice(0, 10));
          else if (typeof value === "string" || typeof value === "number") values.push(value);
          else values.push("[UNSUPPORTED CELL: formula, link, error or rich text]");
        }
        rows.push(values);
      }
      const headers = (rows.shift() ?? []).map(v => v === null ? "" : String(v));
      return { name: sheet.name, headers, rows: rows.filter(r => r.some(v => v !== null && v !== "")) };
    });
  } else throw new Error("Use .xlsx or UTF-8 .csv. Legacy .xls and PDF/image records are not supported here.");
  return importFileSchema.parse({ fileName, fileHash: createHash("sha256").update(bytes).digest("hex"), sheets });
}
export async function importTemplate() {
  const workbook = new ExcelJS.Workbook();
  for (const data of sampleImportSheets()) {
    const sheet = workbook.addWorksheet(data.name, { views: [{ state: "frozen", ySplit: 1 }] });
    sheet.addRow(data.headers); sheet.addRows(data.rows);
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF16764A" } };
    sheet.columns.forEach((column, index) => { column.width = Math.max(18, data.headers[index].length + 3); if (typeof data.rows[0][index] === "string") column.numFmt = "@"; });
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

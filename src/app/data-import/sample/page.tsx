"use client";
import { useI18n } from "@/i18n/LanguageProvider";

import Link from "next/link";
import { useState } from "react";
import { FileSpreadsheet, Download, Copy, ArrowLeft } from "lucide-react";
import DemoPageFrame from "@/components/DemoPageFrame";
import { sampleImportSheets } from "@/lib/importSchemas";
import { apiPath } from "@/lib/apiTransport";
const sheets = sampleImportSheets();
const letter = (i: number) => String.fromCharCode(65 + i);
export default function ImportSamplePage() {
 const { t: tr } = useI18n();

  const [index, setIndex] = useState(0), [cell, setCell] = useState({ row: 1, col: 0 }), [message, setMessage] = useState("");
  const sheet = sheets[index], rows = [sheet.headers, ...sheet.rows];
  const copyHeaders = () => {
    if (!navigator.clipboard) { setMessage("Clipboard unavailable. Download the template instead."); return; }
    void navigator.clipboard.writeText(sheet.headers.join("\t")).then(() => setMessage("Header row copied.")).catch(() => setMessage("Clipboard unavailable. Download the template instead."));
  };
  return <DemoPageFrame page="imports" title={tr("DMK Import Template.xlsx")} subtitle={tr("3 sheets · Excel format · DEMO DATA")} icon={<FileSpreadsheet size={18}/>} action={<div className="import-actions"><Link className="button secondary" href="/data-import"><ArrowLeft size={14}/>{tr("Back to Data Import")}</Link><a className="button primary" href={apiPath("/api/mock/imports/template")}><Download size={14}/>{tr("Download Excel Template")}</a></div>}>
    <section className="import-workbook"><div className="import-workbook-heading"><strong>{tr("Excel Workbook Sample · Standard Import Data Structure")}</strong><button className="button secondary" onClick={copyHeaders}><Copy size={13}/>{tr("Copy Header Row")}</button></div>
      <div className="import-formula"><strong>{letter(cell.col)}{cell.row + 1}</strong><span>{tr("fx")}</span><output>{String(rows[cell.row]?.[cell.col] ?? "")}</output></div>
      <div className="import-table-scroll"><table className="import-table import-sheet"><thead><tr><th/><th>{letter(0)}</th>{sheet.headers.slice(1).map((h, i) => <th key={h}>{letter(i + 1)}</th>)}</tr></thead><tbody>{rows.map((row, r) => <tr key={r}><th>{r + 1}</th>{row.map((v, c) => <td key={c} data-selected={cell.row === r && cell.col === c}><button aria-label={`${letter(c)}${r + 1}: ${v}`} onClick={() => setCell({ row: r, col: c })}>{String(v ?? "")}</button></td>)}</tr>)}</tbody></table></div>
      <div className="import-sheet-tabs">{sheets.map((s, i) => <button key={s.name} aria-pressed={i === index} onClick={() => { setIndex(i); setCell({ row: 1, col: 0 }); }}>{s.name}</button>)}<small>{tr("Row 1 contains exact headers · Dates YYYY-MM-DD · Spaces are managed in Floor Plan")}</small></div>
    </section><p className="import-muted" role="status">{(message || tr("Sample rows are illustrative. Validate against your current browser workspace before importing."))}</p>
  </DemoPageFrame>;
}

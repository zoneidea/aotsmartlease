"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FileInput, UploadCloud, FileSpreadsheet, CheckCircle2, Users, BarChart3, Zap, RefreshCw } from "lucide-react";
import DemoPageFrame from "@/components/DemoPageFrame";
import { datasetSchema, importFileSchema, importSchemas, sampleImportSheets, type ImportDataset, type ImportFile } from "@/lib/importSchemas";
import { confirmImport, importRequest, importWorkspace, type ImportPreview } from "@/lib/importClient";
import { loadOperationalData, type OperationalData } from "@/lib/operationalData";
import { createBlockId } from "@/lib/seed";
import { apiPath } from "@/lib/apiTransport";
import type { ImportRequest } from "@/lib/importEngine";

export default function DataImportPage() {
  const [dataset, setDataset] = useState<ImportDataset>("Tenants_Contracts"), [mode, setMode] = useState<"insert" | "update">("insert");
  const [file, setFile] = useState<ImportFile>(), [sheetIndex, setSheetIndex] = useState(0), [preview, setPreview] = useState<ImportPreview>(), [request, setRequest] = useState<ImportRequest>();
  const [ledger, setLedger] = useState<OperationalData>(), [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState("");
  const [skipErrors, setSkipErrors] = useState(false), [warningsAccepted, setWarningsAccepted] = useState(false), [dirty, setDirty] = useState(false);
  const input = useRef<HTMLInputElement>(null), generation = useRef(0);
  useEffect(() => { const reload = () => { try { setLedger(loadOperationalData()); } catch (e) { setError((e as Error).message); } setDirty(true); }; reload(); window.addEventListener("dmk-workspace-change", reload); window.addEventListener("storage", reload); return () => { window.removeEventListener("dmk-workspace-change", reload); window.removeEventListener("storage", reload); }; }, []);
  useEffect(() => {
    const token = ++generation.current;
    setPreview(undefined); setRequest(undefined); setSkipErrors(false); setWarningsAccepted(false);
    if (!file) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const next: ImportRequest = { dataset, mode, batchId: createBlockId(), fileName: file.fileName, fileHash: file.fileHash, sheet: file.sheets[sheetIndex], workspace: importWorkspace(), skipErrors: false, acceptWarnings: false };
      void importRequest<ImportPreview>("preview", next).then(result => { if (token === generation.current) { setPreview(result); setRequest(next); setDirty(false); } }).catch(e => { if (token === generation.current) setError(e.message); }).finally(() => { if (token === generation.current) setBusy(false); });
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }, [dataset, mode, file, sheetIndex]);
  const selectFile = async (selected?: File) => {
    if (!selected) return;
    setPreview(undefined); setFile(undefined); setError(""); setMessage("");
    if (selected.size > 10 * 1024 * 1024 || !/\.(xlsx|csv)$/i.test(selected.name)) { setError("Select an .xlsx or UTF-8 .csv file up to 10 MB."); return; }
    setBusy(true);
    try { const data = new FormData(); data.set("file", selected); const response = await fetch(apiPath("/api/mock/imports/parse"), { method: "POST", body: data }); const result = await response.json(); if (!response.ok) throw new Error(result.error?.message ?? "Could not read file."); const parsed = importFileSchema.parse(result.file); const index = parsed.sheets.findIndex(s => s.name === dataset); setSheetIndex(Math.max(0, index)); setFile(parsed); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  const loadSample = async () => {
    const sheets = sampleImportSheets(), sheet = sheets.find(s => s.name === dataset)!;
    const csv = [sheet.headers, ...sheet.rows].map(row => row.map(v => '"' + String(v ?? "").replaceAll('"', '""') + '"').join(",")).join("\r\n");
    await selectFile(new File([csv], `${dataset}_DEMO.csv`, { type: "text/csv" }));
  };
  const confirm = async () => {
    if (!request || !preview || dirty) return;
    setBusy(true); setError("");
    try { const result = await confirmImport({ ...request, fingerprint: preview.fingerprint, skipErrors, acceptWarnings: warningsAccepted }); setMessage(`${result.batch.imported} rows imported, ${result.batch.skipped} skipped. DEMO DATA saved on this browser.`); setPreview(undefined); setRequest(undefined); setFile(undefined); setLedger(result.ledger); }
    catch (e) { setError((e as Error).message); setDirty(true); } finally { setBusy(false); }
  };
  const disabled = busy || dirty || !preview?.valid || !!preview.schemaErrors.length || !!preview.errors && !skipErrors || !!preview.warnings && !warningsAccepted;
  const schema = importSchemas[dataset];
  const previewColumns = dataset === "Tenants_Contracts" ? ["Contract_No", "Space_ID", "Shop_Name", "Start_Date", "End_Date", "Rental_Rate_Per_Sqm"] : dataset === "Monthly_Revenue" ? ["Space_ID", "Period", "Amount_THB", "Paid_THB", "Contract_No"] : ["Space_ID", "Meter_ID", "Utility_Type", "Reading_Date", "Reading", "Unit"];
  return <DemoPageFrame page="imports" title="Data Import & Schema Design" subtitle="Import tenants, contracts, revenue & utility meters (.xlsx / .csv)" icon={<FileInput size={18}/>} action={<div className="import-actions"><Link className="button secondary" href="/data-import/sample"><FileSpreadsheet size={14}/>View Excel Sample Data</Link><button className="button primary" onClick={() => void confirm()} disabled={disabled}><CheckCircle2 size={14}/>{busy ? "Processing…" : `Confirm & Import (${preview?.valid ?? 0} Valid Rows)`}</button></div>}>
    <p className="import-demo-note">DEMO DATA · Stored in this browser. Spaces and zones are managed in Floor Plan. Importing does not publish or resize a plan.</p>
    {error && <p className="import-error" role="alert">{error}</p>}{message && <p className="import-success" role="status">{message}</p>}
    <div className="import-top">
      <section className="import-card"><h2>1. Select Dataset Type</h2><p className="import-muted">Use the standard column headers. Validate every file before confirming.</p>
        <div className="import-datasets">{datasetSchema.options.map((name, i) => { const Icon = [Users, BarChart3, Zap][i]; return <button disabled={busy} key={name} onClick={() => { setDataset(name); const index = file?.sheets.findIndex(s => s.name === name) ?? -1; if (index >= 0) setSheetIndex(index); }} aria-pressed={dataset === name}><Icon size={18}/><span>{importSchemas[name].label}<small>{importSchemas[name].fields.length} fields</small></span></button>; })}</div>
        <div className="import-drop" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (!busy) void selectFile(e.dataTransfer.files[0]); }}><UploadCloud size={30}/><strong>Drag & drop Excel (.xlsx) or CSV file here</strong><span>{file ? `Selected file: ${file.fileName}` : "Up to 10 MB · 500 rows per sheet · UTF-8 CSV"}</span><div className="import-actions"><button className="button secondary" disabled={busy} onClick={() => input.current?.click()}>Browse File</button><button className="button import-sample-button" disabled={busy} onClick={() => void loadSample()}>Load Demo Sample</button></div><input ref={input} aria-label="Import file" type="file" accept=".xlsx,.csv" hidden onChange={e => void selectFile(e.target.files?.[0])}/></div>
        <div className="import-options"><label>Import mode<select disabled={busy} value={mode} onChange={e => setMode(e.target.value as typeof mode)}><option value="insert">Add new records</option><option value="update">Update existing records</option></select></label>{file && <label>Worksheet<select disabled={busy} value={sheetIndex} onChange={e => setSheetIndex(Number(e.target.value))}>{file.sheets.map((s, i) => <option value={i} key={s.name}>{s.name}</option>)}</select></label>}</div>
        <p className="import-muted">Update mode is explicit. Original signing Space IDs and geometry stay linked to their contracts.</p>
      </section>
      <section className="import-card"><div className="import-section-title"><h2>2. Standard Data Schema: {dataset}</h2><span className="import-pill">Key: {schema.key}</span></div><p className="import-muted">Column definitions, validation rules and sample values</p><div className="import-table-scroll import-schema-scroll"><table className="import-table"><thead><tr><th>Column name</th><th>Type</th><th>Req.</th><th>Validation / enum</th><th>Example</th></tr></thead><tbody>{schema.fields.map(f => <tr key={f.name}><th>{f.name}</th><td>{f.type}</td><td><span className={f.required ? "import-required" : "import-muted"}>{f.required ? "REQ" : "OPT"}</span></td><td>{f.rule}</td><td>{f.example}</td></tr>)}</tbody></table></div></section>
    </div>
    <section className="import-card"><div className="import-section-title"><h2>3. Pre-Import Validation Preview</h2><div className="import-counts"><span>Total: {preview?.total ?? 0} Rows</span><span>Valid: {preview?.valid ?? 0}</span><span>Warning: {preview?.warnings ?? 0}</span><span>Error: {preview?.errors ?? 0}</span></div></div>
      {preview?.schemaErrors.map(e => <p className="import-error" key={e}>{e}</p>)}
      {dirty && preview && <p className="import-error">Workspace changed. <button className="button secondary" onClick={() => setFile(f => f ? { ...f } : f)}><RefreshCw size={13}/>Validate again</button></p>}
      {preview ? <><p className="import-muted">Review all rows. Red rows will never be imported. Warnings require acknowledgement.</p><div className="import-table-scroll"><table className="import-table import-preview"><thead><tr><th>Row</th>{previewColumns.map(name => <th key={name}>{name}</th>)}<th>Validation / all fields</th></tr></thead><tbody>{preview.rows.map(row => <tr key={row.row} data-validation={row.errors.length ? "error" : row.warnings.length ? "warning" : "valid"}><th>{row.row}</th>{previewColumns.map(name => <td key={name}>{String(row.values[name] ?? "—")}</td>)}<td className="import-issues">{!row.errors.length && !row.warnings.length ? <span className="import-ok">OK</span> : [...row.errors.map(e => `Error · ${e.column}: ${e.message}`), ...row.warnings.map(e => `Warning · ${e.column}: ${e.message}`)].map((e, i) => <div key={i}>{e}</div>)}<details><summary>All fields</summary><pre>{JSON.stringify(row.values, null, 2)}</pre></details></td></tr>)}</tbody></table></div><div className="import-confirm-options">{!!preview.errors && <label><input type="checkbox" checked={skipErrors} onChange={e => setSkipErrors(e.target.checked)}/>Import valid rows only; skip {preview.errors} error rows</label>}{!!preview.warnings && <label><input type="checkbox" checked={warningsAccepted} onChange={e => setWarningsAccepted(e.target.checked)}/>I reviewed the warnings</label>}</div></> : <p className="import-empty">{busy ? "Reading and validating…" : "Select a file or load the demo sample to preview its rows and validation results."}</p>}
    </section>
    <section className="import-card"><div className="import-section-title"><h2>Recent Import Logs</h2><Link href="/admin?module=audit">View Audit Log →</Link></div><div className="import-table-scroll"><table className="import-table"><thead><tr><th>Timestamp (local)</th><th>File name</th><th>Dataset</th><th>Imported by</th><th>Rows / skipped</th><th>Status</th><th>Row details</th></tr></thead><tbody>{ledger?.batches.map(b => <tr key={b.id}><td>{new Date(b.at).toLocaleString()}</td><td>{b.fileName}</td><td>{importSchemas[b.dataset].label}</td><td>{b.actor}</td><td>{b.imported} / {b.skipped}</td><td><span className="import-ok">{b.status}</span></td><td><details><summary>View {b.rows?.length ?? 0} rows</summary>{b.rows?.map(r => <details key={r.row}><summary>Row {r.row} · {r.status}</summary>{r.issues.map((issue, i) => <p key={i}>{issue}</p>)}<pre>{JSON.stringify({ before: r.before, after: r.after }, null, 2)}</pre></details>)}</details></td></tr>)}{!ledger?.batches.length && <tr><td colSpan={7}>No imports yet. Logs appear after a confirmed import.</td></tr>}</tbody></table></div></section>
  </DemoPageFrame>;
}

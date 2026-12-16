"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { FileText, RefreshCw, Save, Upload, X } from "lucide-react";
import LeaseFinancialFields from "./LeaseFinancialFields";
import { prepareTenantLogo } from "@/lib/tenantLogo";
import type { Tenant } from "@/lib/commercialDemo";
import type { DocumentData } from "@/types/editor";
import { rentableArea } from "@/lib/planDomain";
import { addLeaseYears, nextLeaseDay } from "@/lib/leaseLifecycle";
import { leaseFinance, roundMoney } from "@/lib/leaseFinance";
import { apiPath } from "@/lib/apiTransport";
import type { LeaseDocument } from "@/lib/leaseMetadata";
import { createBlockId } from "@/lib/seed";

export type LeaseAttachment = { metadata: LeaseDocument; file: File };
export type LeaseSpaceOption = { space: DocumentData["blocks"][number]; location: { building: string; floor: string } };
export default function LeaseForm({ initial, source, mode, spaces, onSave, onClose }: { initial: Tenant; source?: Tenant; mode: "create" | "update" | "renew"; spaces: LeaseSpaceOption[]; onSave: (t: Tenant, reason: string, attachment?: LeaseAttachment) => Promise<void>; onClose: () => void }) {
  const [value, setValue] = useState(initial), [reason, setReason] = useState(mode === "renew" ? "Lease renewal" : mode === "create" ? "New lease contract" : "Update tenant and contract information"), [error, setError] = useState(""), [busy, setBusy] = useState(false), [processing, setProcessing] = useState(false), [attachment, setAttachment] = useState<LeaseAttachment>(), [years, setYears] = useState(3);
  const ref = useRef<HTMLElement>(null), edit = mode === "update", renew = mode === "renew";
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null, el = ref.current, overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const input = el?.querySelector<HTMLElement>("input:not([disabled]), select:not([disabled]), button"); input?.focus();
    return () => { document.body.style.overflow = overflow; previous?.focus(); };
  }, [onClose]);
  useEffect(() => {
    const el = ref.current;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy && !processing) onClose();
      if (e.key !== "Tab" || !el) return;
      const list = [...el.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]):not([type="file"]), select:not([disabled]), textarea:not([disabled]), a[href]')].filter(i => i.offsetParent !== null);
      if (e.shiftKey && document.activeElement === list[0]) { e.preventDefault(); list.at(-1)?.focus(); }
      if (!e.shiftKey && document.activeElement === list.at(-1)) { e.preventDefault(); list[0]?.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose, busy, processing]);
  const set = <K extends keyof Tenant>(key: K, next: Tenant[K]) => setValue(v => ({ ...v, [key]: next }));
  const target = spaces.find(s => s.space.spaceCode === value.spaceCode && (!value.location || s.location.building === value.location.building && s.location.floor === value.location.floor));
  const finance = leaseFinance(value), fixed = finance.fixedRent, floor = value.concessionRule === "max-share-minimum" && finance.minimum !== null && finance.ptax !== null && finance.tsc !== null ? fixed + finance.ptax + finance.tsc + finance.minimum : null;
  const logo = async (file?: File) => { if (!file) return; setProcessing(true); setError(""); try { set("logoDataUrl", await prepareTenantLogo(file)); } catch (e) { setError(e instanceof Error ? e.message : "Could not read logo."); } finally { setProcessing(false); } };
  const pdf = async (file?: File) => {
    if (!file) return;
    setProcessing(true); setError("");
    try {
      if (!file.size || file.size > 20 * 1024 * 1024 || !file.name.toLowerCase().endsWith(".pdf")) throw new Error("Choose a PDF up to 20 MB.");
      const bytes = await file.arrayBuffer();
      if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new Error("This is not a PDF document.");
      const pdfjs = await import("pdfjs-dist"); pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const task = pdfjs.getDocument({ data: new Uint8Array(bytes), enableXfa: false });
      let pages: number;
      try { const doc = await task.promise; pages = doc.numPages; if (pages > 200) throw new Error("Use a PDF of no more than 200 pages."); await doc.getPage(1); } finally { await task.destroy(); }
      const form = new FormData(); form.set("file", file);
      const response = await fetch(apiPath("/api/mock/leases/pdf-metadata"), { method: "POST", body: form }), result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Could not inspect the PDF.");
      const metadata: LeaseDocument = { id: createBlockId(), fileName: file.name, mime: "application/pdf", size: file.size, pageCount: pages, sha256: result.sha256, uploadedAt: new Date().toISOString(), kind: renew ? "renewal" : "lease", supersedesId: initial.documents?.at(-1)?.id };
      setAttachment({ metadata, file }); set("documents", [...(initial.documents ?? []), metadata]);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not read the PDF."); } finally { setProcessing(false); }
  };
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setError(""); try { await onSave(value, reason, attachment); onClose(); } catch (e) { setError(e instanceof Error ? e.message : "Could not save lease."); } finally { setBusy(false); } };
  return <div className="demo-modal-backdrop lease-backdrop"><section ref={ref} className={`demo-modal lease-modal ${renew ? "lease-renew-modal" : ""}`} role="dialog" aria-modal="true" aria-label={renew ? "Renew lease" : edit ? "Edit tenant" : "Add tenant"}>
    <header className="lease-modal-heading"><h2>{renew ? <RefreshCw size={18}/> : edit ? <Save size={18}/> : <FileText size={18}/>} {renew ? `Renew Lease Contract (${source?.spaceCode} · ${source?.shopName})` : edit ? `Edit Tenant, Space & Contract (${value.spaceCode})` : "Create New Lease Contract"}</h2><button type="button" aria-label="Close" disabled={busy || processing} onClick={onClose}><X size={20}/></button></header>
    <form onSubmit={submit}>
      <div className="lease-form-body">
        {renew && <div className="lease-renew-summary"><strong>Current contract: {source?.contractNumber}</strong><span>{source?.tenantName} · {source?.areaSqm} sqm · Expires {source?.endDate}</span><small>The original contract, signing Space IDs and PDFs remain in history.</small></div>}
        {!renew && <section className="lease-form-section lease-profile"><div className="tenant-logo-picker"><span className="tenant-logo placeholder">{value.logoDataUrl ? <Image src={value.logoDataUrl} width={42} height={42} alt={`${value.shopName} logo`} unoptimized/> : value.shopName.slice(0, 2).toUpperCase() || "DM"}</span><div><strong>Store brand logo & profile</strong><small>Used by Floor Plan, Directory and Reports · up to 5 MB</small></div><label className="demo-secondary"><Upload size={13}/> {value.logoDataUrl ? "Replace logo" : "Upload logo"}<input type="file" aria-label="Shop logo" accept="image/png,image/jpeg,image/webp" onChange={e => { void logo(e.target.files?.[0]); e.target.value = ""; }} hidden disabled={busy || processing}/></label>{value.logoDataUrl && <button className="demo-secondary" type="button" onClick={() => set("logoDataUrl", undefined)}>Remove logo</button>}</div>
          <div className="demo-form-grid"><label>Shop name<input required maxLength={200} value={value.shopName} onChange={e => set("shopName", e.target.value)}/></label><label>Tenant name<input required maxLength={200} value={value.tenantName} onChange={e => set("tenantName", e.target.value)}/></label></div><div className="lease-three-grid"><label>Contact person<input maxLength={200} value={value.contactPerson ?? ""} onChange={e => set("contactPerson", e.target.value)}/></label><label>Contact<input maxLength={200} value={value.contact} onChange={e => set("contact", e.target.value)}/></label><label>Contact email<input type="email" value={value.contactEmail ?? ""} onChange={e => set("contactEmail", e.target.value)}/></label></div>
        </section>}
        <section className="lease-form-section lease-space-section"><h3>{edit ? "Space & zoning assignment" : renew ? "Renewal space" : "1. Target vacant space"}</h3><div className="demo-form-grid"><label>Space ID<select required value={value.spaceCode} disabled={edit} onChange={e => { const option = spaces.find(s => s.space.spaceCode === e.target.value); if (option) setValue(v => ({ ...v, spaceCode: option.space.spaceCode, location: option.location, areaSqm: roundMoney(rentableArea(option.space)) })); }}><option value="">Select a space</option>{edit && !spaces.some(s => s.space.spaceCode === value.spaceCode) && <option value={value.spaceCode}>{value.spaceCode} · Historical signing space</option>}{spaces.map(s => <option value={s.space.spaceCode} key={s.space.id}>{s.space.spaceCode} · {s.space.name} · {s.location.building} / {s.location.floor}</option>)}</select></label><label>Contract status<select value={value.contractStatus} onChange={e => set("contractStatus", e.target.value as Tenant["contractStatus"])}>{["Active", "Expiring", "Pending", "Expired"].map(s => <option key={s}>{s}</option>)}</select></label><label>Floor / zone<input readOnly value={`${value.location?.building ?? "Terminal 2"} · ${value.location?.floor ?? "Floor 1"} · ${target?.space.zoning ?? "Historical space"}`}/></label><label>Area (sqm)<input required type="number" min="0.01" step="0.01" value={value.areaSqm} onChange={e => set("areaSqm", Number(e.target.value))}/></label></div><small>Space location, zoning and geometry are managed in Floor Plan Editor. Contract area is the signed area.</small></section>
        <section className="lease-form-section"><h3>Contract & AOT revenue structure</h3><div className="lease-three-grid"><label>{renew ? "New contract no." : "Contract no."}<input required maxLength={100} readOnly={edit} value={value.contractNumber} onChange={e => set("contractNumber", e.target.value)}/></label><label>Start date<input required type="date" value={value.startDate} min={renew && source?.endDate ? nextLeaseDay(source.endDate) : undefined} onChange={e => set("startDate", e.target.value)}/></label><label>End date<input required type="date" min={value.startDate} value={value.endDate} onChange={e => set("endDate", e.target.value)}/></label>
        {renew && <label>Renewal duration<select value={years} onChange={e => { const n = Number(e.target.value); setYears(n); set("endDate", new Date(Date.parse(addLeaseYears(value.startDate, n)) - 86400000).toISOString().slice(0, 10)); }}>{[1, 2, 3, 5].map(n => <option key={n} value={n}>{n} years</option>)}</select></label>}
        <label>Rental rate (฿/sqm)<input required type="number" min="0" step="0.01" value={value.rentalRate} onChange={e => set("rentalRate", Number(e.target.value))}/></label></div><LeaseFinancialFields value={value} onChange={setValue}/></section>
        <section className="lease-form-section"><h3>Deposit & alerts</h3><div className="lease-three-grid"><label>Deposit months<input type="number" min="0" max="60" step="0.5" value={value.securityDeposit?.months ?? ""} onChange={e => set("securityDeposit", e.target.value === "" ? undefined : { months: Number(e.target.value), amountThb: roundMoney(Number(e.target.value) * fixed), status: value.securityDeposit?.status ?? "Pending" })}/></label><label>Deposit amount (THB)<input type="number" min="0" max="999999999.99" step="0.01" value={value.securityDeposit?.amountThb ?? ""} onChange={e => set("securityDeposit", e.target.value === "" ? undefined : { months: value.securityDeposit?.months ?? 0, status: value.securityDeposit?.status ?? "Pending", amountThb: Number(e.target.value) })}/></label><label>Deposit status<select value={value.securityDeposit?.status ?? ""} onChange={e => set("securityDeposit", !e.target.value ? undefined : { months: value.securityDeposit?.months ?? 0, amountThb: value.securityDeposit?.amountThb ?? 0, status: e.target.value as "Paid" | "Pending" })}><option value="">Not supplied</option><option>Paid</option><option>Pending</option></select></label><label>Expiry alert rule<select value={value.expiryAlertDays?.join(",") ?? ""} onChange={e => set("expiryAlertDays", e.target.value ? e.target.value.split(",").map(Number) : undefined)}><option value="">Inherit system rules</option>{value.expiryAlertDays && !["30,60,90", "30", "60,90"].includes(value.expiryAlertDays.join(",")) && <option value={value.expiryAlertDays.join(",")}>Custom: {value.expiryAlertDays.join(" / ")} days</option>}<option value="30,60,90">30 / 60 / 90 days</option><option value="30">30 days</option><option value="60,90">60 / 90 days</option></select></label></div><small>Entering months estimates the deposit from fixed rent only. The amount can be adjusted to the signed agreement.</small></section>
        <div className="lease-formula"><span>Fixed rent + PTAX + TSC + contract concession</span><strong>{finance.total !== null ? `${finance.total.toLocaleString()} THB/mo` : floor !== null ? `≥ ${floor.toLocaleString()} THB/mo · sales required` : "Incomplete billing inputs"}</strong></div>
        <section className="lease-attachment"><FileText size={20}/><div><strong>{renew ? "Renewal proposal / signed addendum" : "Contract PDF document"}</strong><small>{attachment?.metadata.fileName ?? value.documents?.at(-1)?.fileName ?? "No PDF attached · an unsigned demo preview is available"}</small><small>PDF · up to 20 MB / 200 pages · previous attachments are retained</small></div><label className="demo-secondary">{value.documents?.length ? "Replace PDF" : "Attach PDF"}<input type="file" aria-label="Contract PDF" accept="application/pdf,.pdf" hidden disabled={busy || processing} onChange={e => { void pdf(e.target.files?.[0]); e.target.value = ""; }}/></label></section>
        <div className="demo-form-grid"><label>Reason<input required maxLength={1000} value={reason} onChange={e => setReason(e.target.value)}/></label><label>Remark<textarea rows={2} value={value.remark} onChange={e => set("remark", e.target.value)}/></label></div>
        {processing && <p role="status">Processing attachment…</p>}{error && <p className="demo-error" role="alert">{error}</p>}
      </div><footer className="demo-modal-actions"><button type="button" className="demo-secondary" onClick={onClose} disabled={busy || processing}>Cancel</button><button type="submit" className="demo-primary" disabled={busy || processing}>{busy ? "Saving…" : renew ? "Confirm Renewal" : edit ? "Save changes" : "Add tenant"}</button></footer>
    </form></section></div>;
}

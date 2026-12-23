"use client";
import { useI18n } from "@/i18n/LanguageProvider";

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
 const { t: tr, feedback: trFeedback } = useI18n();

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
  return <div className="demo-modal-backdrop lease-backdrop"><section ref={ref} className={`demo-modal lease-modal ${renew ? "lease-renew-modal" : ""}`} role="dialog" aria-modal="true" aria-label={(renew ? tr("Renew lease") : (edit ? tr("Edit tenant") : tr("Add tenant")))}>
    <header className="lease-modal-heading"><h2>{renew ? <RefreshCw size={18}/> : edit ? <Save size={18}/> : <FileText size={18}/>} {(renew ? tr("Renew Lease Contract ({0} · {1})", [source?.spaceCode, source?.shopName]) : (edit ? tr("Edit Tenant, Space & Contract ({0})", [value.spaceCode]) : tr("Create New Lease Contract")))}</h2><button type="button" aria-label={tr("Close")} disabled={busy || processing} onClick={onClose}><X size={20}/></button></header>
    <form onSubmit={submit}>
      <div className="lease-form-body">
        {renew && <div className="lease-renew-summary"><strong>{tr("Current contract: ")}{source?.contractNumber}</strong><span>{source?.tenantName} · {source?.areaSqm}{tr(" sqm · Expires ")}{source?.endDate}</span><small>{tr("The original contract, signing Space IDs and PDFs remain in history.")}</small></div>}
        {!renew && <section className="lease-form-section lease-profile"><div className="tenant-logo-picker"><span className="tenant-logo placeholder">{value.logoDataUrl ? <Image src={value.logoDataUrl} width={42} height={42} alt={tr("{0} logo", [value.shopName])} unoptimized/> : value.shopName.slice(0, 2).toUpperCase() || "DM"}</span><div><strong>{tr("Store brand logo & profile")}</strong><small>{tr("Used by Floor Plan, Directory and Reports · up to 5 MB")}</small></div><label className="demo-secondary"><Upload size={13}/> {(value.logoDataUrl ? tr("Replace logo") : tr("Upload logo"))}<input type="file" aria-label={tr("Shop logo")} accept="image/png,image/jpeg,image/webp" onChange={e => { void logo(e.target.files?.[0]); e.target.value = ""; }} hidden disabled={busy || processing}/></label>{value.logoDataUrl && <button className="demo-secondary" type="button" onClick={() => set("logoDataUrl", undefined)}>{tr("Remove logo")}</button>}</div>
          <div className="demo-form-grid"><label>{tr("Shop name")}<input required maxLength={200} value={value.shopName} onChange={e => set("shopName", e.target.value)}/></label><label>{tr("Tenant name")}<input required maxLength={200} value={value.tenantName} onChange={e => set("tenantName", e.target.value)}/></label></div><div className="lease-three-grid"><label>{tr("Contact person")}<input maxLength={200} value={value.contactPerson ?? ""} onChange={e => set("contactPerson", e.target.value)}/></label><label>{tr("Contact")}<input maxLength={200} value={value.contact} onChange={e => set("contact", e.target.value)}/></label><label>{tr("Contact email")}<input type="email" value={value.contactEmail ?? ""} onChange={e => set("contactEmail", e.target.value)}/></label></div>
        </section>}
        <section className="lease-form-section lease-space-section"><h3>{(edit ? tr("Space & zoning assignment") : (renew ? tr("Renewal space") : tr("1. Target vacant space")))}</h3><div className="demo-form-grid"><label>{tr("Space ID")}<select required value={value.spaceCode} disabled={edit} onChange={e => { const option = spaces.find(s => s.space.spaceCode === e.target.value); if (option) setValue(v => ({ ...v, spaceCode: option.space.spaceCode, location: option.location, areaSqm: roundMoney(rentableArea(option.space)) })); }}><option value="">{tr("Select a space")}</option>{edit && !spaces.some(s => s.space.spaceCode === value.spaceCode) && <option value={value.spaceCode}>{value.spaceCode}{tr(" · Historical signing space")}</option>}{spaces.map(s => <option value={s.space.spaceCode} key={s.space.id}>{s.space.spaceCode} · {s.space.name} · {s.location.building} / {s.location.floor}</option>)}</select></label><label>{tr("Contract status")}<select value={value.contractStatus} onChange={e => set("contractStatus", e.target.value as Tenant["contractStatus"])}>{["Active", "Expiring", "Pending", "Expired"].map(s => <option value={s} key={s}>{s}</option>)}</select></label><label>{tr("Floor / zone")}<input readOnly value={`${value.location?.building ?? "Terminal 2"} · ${value.location?.floor ?? "Floor 1"} · ${target?.space.zoning ?? "Historical space"}`}/></label><label>{tr("Area (sqm)")}<input required type="number" min="0.01" step="0.01" value={value.areaSqm} onChange={e => set("areaSqm", Number(e.target.value))}/></label></div><small>{tr("Space location, zoning and geometry are managed in Floor Plan Editor. Contract area is the signed area.")}</small></section>
        <section className="lease-form-section"><h3>{tr("Contract & AOT revenue structure")}</h3><div className="lease-three-grid"><label>{(renew ? tr("New contract no.") : tr("Contract no."))}<input required maxLength={100} readOnly={edit} value={value.contractNumber} onChange={e => set("contractNumber", e.target.value)}/></label><label>{tr("Start date")}<input required type="date" value={value.startDate} min={renew && source?.endDate ? nextLeaseDay(source.endDate) : undefined} onChange={e => set("startDate", e.target.value)}/></label><label>{tr("End date")}<input required type="date" min={value.startDate} value={value.endDate} onChange={e => set("endDate", e.target.value)}/></label>
        {renew && <label>{tr("Renewal duration")}<select value={years} onChange={e => { const n = Number(e.target.value); setYears(n); set("endDate", new Date(Date.parse(addLeaseYears(value.startDate, n)) - 86400000).toISOString().slice(0, 10)); }}>{[1, 2, 3, 5].map(n => <option key={n} value={n}>{n}{tr(" years")}</option>)}</select></label>}
        <label>{tr("Rental rate (฿/sqm)")}<input required type="number" min="0" step="0.01" value={value.rentalRate} onChange={e => set("rentalRate", Number(e.target.value))}/></label></div><LeaseFinancialFields value={value} onChange={setValue}/></section>
        <section className="lease-form-section"><h3>{tr("Deposit & alerts")}</h3><div className="lease-three-grid"><label>{tr("Deposit months")}<input type="number" min="0" max="60" step="0.5" value={value.securityDeposit?.months ?? ""} onChange={e => set("securityDeposit", e.target.value === "" ? undefined : { months: Number(e.target.value), amountThb: roundMoney(Number(e.target.value) * fixed), status: value.securityDeposit?.status ?? "Pending" })}/></label><label>{tr("Deposit amount (THB)")}<input type="number" min="0" max="999999999.99" step="0.01" value={value.securityDeposit?.amountThb ?? ""} onChange={e => set("securityDeposit", e.target.value === "" ? undefined : { months: value.securityDeposit?.months ?? 0, status: value.securityDeposit?.status ?? "Pending", amountThb: Number(e.target.value) })}/></label><label>{tr("Deposit status")}<select value={value.securityDeposit?.status ?? ""} onChange={e => set("securityDeposit", !e.target.value ? undefined : { months: value.securityDeposit?.months ?? 0, amountThb: value.securityDeposit?.amountThb ?? 0, status: e.target.value as "Paid" | "Pending" })}><option value="">{tr("Not supplied")}</option><option value={"Paid"}>{"Paid"}</option><option value={"Pending"}>{"Pending"}</option></select></label><label>{tr("Expiry alert rule")}<select value={value.expiryAlertDays?.join(",") ?? ""} onChange={e => set("expiryAlertDays", e.target.value ? e.target.value.split(",").map(Number) : undefined)}><option value="">{tr("Inherit system rules")}</option>{value.expiryAlertDays && !["30,60,90", "30", "60,90"].includes(value.expiryAlertDays.join(",")) && <option value={value.expiryAlertDays.join(",")}>{tr("Custom: ")}{value.expiryAlertDays.join(" / ")}{tr(" days")}</option>}<option value="30,60,90">{tr("30 / 60 / 90 days")}</option><option value="30">{tr("30 days")}</option><option value="60,90">{tr("60 / 90 days")}</option></select></label></div><small>{tr("Entering months estimates the deposit from fixed rent only. The amount can be adjusted to the signed agreement.")}</small></section>
        <div className="lease-formula"><span>{tr("Fixed rent + PTAX + TSC + contract concession")}</span><strong>{(finance.total !== null ? `${finance.total.toLocaleString()} THB/mo` : (floor !== null ? tr("≥ {0} THB/mo · sales required", [floor.toLocaleString()]) : tr("Incomplete billing inputs")))}</strong></div>
        <section className="lease-attachment"><FileText size={20}/><div><strong>{(renew ? tr("Renewal proposal / signed addendum") : tr("Contract PDF document"))}</strong><small>{attachment?.metadata.fileName ?? value.documents?.at(-1)?.fileName ?? "No PDF attached · an unsigned demo preview is available"}</small><small>{tr("PDF · up to 20 MB / 200 pages · previous attachments are retained")}</small></div><label className="demo-secondary">{(value.documents?.length ? tr("Replace PDF") : tr("Attach PDF"))}<input type="file" aria-label={tr("Contract PDF")} accept="application/pdf,.pdf" hidden disabled={busy || processing} onChange={e => { void pdf(e.target.files?.[0]); e.target.value = ""; }}/></label></section>
        <div className="demo-form-grid"><label>{tr("Reason")}<input required maxLength={1000} value={reason} onChange={e => setReason(e.target.value)}/></label><label>{tr("Remark")}<textarea rows={2} value={value.remark} onChange={e => set("remark", e.target.value)}/></label></div>
        {processing && <p role="status">{tr("Processing attachment…")}</p>}{error && <p className="demo-error" role="alert">{trFeedback(error)}</p>}
      </div><footer className="demo-modal-actions"><button type="button" className="demo-secondary" onClick={onClose} disabled={busy || processing}>{tr("Cancel")}</button><button type="submit" className="demo-primary" disabled={busy || processing}>{(busy ? tr("Saving…") : (renew ? tr("Confirm Renewal") : (edit ? tr("Save changes") : tr("Add tenant"))))}</button></footer>
    </form></section></div>;
}

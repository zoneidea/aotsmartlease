"use client";
import { dataDateFormat } from "@/i18n/format";
import { useI18n } from "@/i18n/LanguageProvider";

import { useEffect, useState } from "react";
import { Mail, Plus, Save, Send, X } from "lucide-react";
import { z } from "zod";
import type { AdminData } from "@/lib/commercialDemo";
import { emailColumns, type EmailSettings } from "@/lib/adminSettings";
import { emailPreview } from "@/lib/adminClient";
import { emailTokens, type previewExpiryEmail } from "@/lib/expiryEmail";
import { PanelHeading, type Commit } from "./MasterPanels";

export default function EmailPanel({ admin, commit }: { admin: AdminData; commit: Commit }) {
 const { t: tr, feedback: trFeedback } = useI18n();

  const [draft, setDraft] = useState<EmailSettings>(structuredClone(admin.emailSettings)), [baseline, setBaseline] = useState(admin.emailSettings), [recipient, setRecipient] = useState(""), [ccInput, setCcInput] = useState(admin.emailSettings.cc.join(", ")), [preview, setPreview] = useState<ReturnType<typeof previewExpiryEmail>>(), [address, setAddress] = useState(""), [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false), [loading, setLoading] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);
  useEffect(() => { if (!dirty && JSON.stringify(baseline) !== JSON.stringify(admin.emailSettings)) { setDraft(structuredClone(admin.emailSettings)); setBaseline(admin.emailSettings); setCcInput(admin.emailSettings.cc.join(", ")); } }, [admin.emailSettings, baseline, dirty]);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      setLoading(true); setError("");
      void emailPreview({ ...admin, emailSettings: draft }, false, controller.signal).then(r => { if (!controller.signal.aborted) { setPreview(r); setLoading(false); } }).catch(e => { if (!controller.signal.aborted) { setPreview(undefined); setError(e instanceof Error ? e.message : "Could not build preview."); setLoading(false); } });
    }, 300);
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [draft, admin]);
  const set = <K extends keyof EmailSettings>(key: K, value: EmailSettings[K]) => { setDraft(s => ({ ...s, [key]: value })); setNotice(""); };
  const chosen = preview?.deliveries.find(d => d.recipient === address) ?? preview;
  const add = () => {
    const email = recipient.trim().toLowerCase();
    if (!z.email().safeParse(email).success) { setError("Enter a valid recipient email."); return; }
    set("to", [...new Set([...draft.to, email])]); setRecipient(""); setError("");
  };
  const save = async () => {
    if (JSON.stringify(admin.emailSettings) !== JSON.stringify(baseline)) { setError("Email settings changed while editing. Reopen this module."); return; }
    if (await commit({ ...admin, emailSettings: draft }, { action: "Updated email settings", target: "Expiry email configuration", detail: "Recipients, schedule, tiers and template reviewed; no mail sent" })) { setBaseline(structuredClone(draft)); setNotice("Email settings saved locally. No background delivery runs in DEMO mode."); }
  };
  const simulate = async () => {
    setBusy(true); setError(""); setNotice("");
    try { const result = await emailPreview({ ...admin, emailSettings: draft }, true); setPreview(result); setNotice(`DEMO test complete: ${result.recipients.length} recipients, ${result.rows.length} contracts. No email sent.`); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not simulate email."); } finally { setBusy(false); }
  };
  return <section className="demo-card master-panel email-panel">
    <PanelHeading title={tr("Automated Expiry Email Notifications")} description={tr("Configure recipients, Bangkok send schedule and template; inspect a live mock preview.")} action={<Mail size={20}/>}/>
    <div className="email-toolbar"><span className={`contract-badge ${draft.enabled ? "active" : "master-disabled"}`}>{(draft.enabled ? tr("DEMO schedule enabled") : tr("Auto-send off"))}</span><button type="button" className="demo-secondary" onClick={() => set("enabled", !draft.enabled)}>{(draft.enabled ? tr("Disable Schedule") : tr("Enable Schedule"))}</button><button type="button" className="demo-secondary" disabled={busy || loading} onClick={() => void simulate()}><Send size={14}/>{(busy ? tr("Simulating…") : tr("Send Test Email (Demo)"))}</button><button type="button" className="demo-primary" disabled={!dirty} onClick={() => void save()}><Save size={14}/>{tr("Save Email Settings")}</button></div>
    <p className="email-demo-note">{tr("DEMO DATA · Preview and test only. No SMTP connection, background scheduler or real email delivery is active.")}</p>
    <div className="email-settings-grid">
      <div className="email-field-stack"><label className="email-field-title">{tr("Primary recipients (To)")}</label><div className="email-recipient-chips">{draft.to.map(email => <span key={email}>{email}<button type="button" aria-label={tr("Remove recipient {0}", [email])} onClick={() => set("to", draft.to.filter(e => e !== email))}><X size={12}/></button></span>)}</div><div className="email-add-recipient"><input aria-label={tr("New email recipient")} type="email" value={recipient} onChange={e => setRecipient(e.target.value)} placeholder="leasing@example.test"/><button type="button" className="demo-secondary" onClick={add}><Plus size={13}/>{tr("Add")}</button></div>
        <label>{tr("CC recipients")}<textarea aria-label={tr("CC recipients")} value={ccInput} onChange={e => { setCcInput(e.target.value); set("cc", e.target.value.split(/[,;\n]/).map(v => v.trim()).filter(Boolean)); }} placeholder={tr("finance@example.test, legal@example.test")} rows={2}/></label>
        <fieldset className="email-role-recipients"><legend>{tr("Also notify role groups")}</legend><div className="master-report-grid">{admin.roles.map(r => <label key={r.id}><input type="checkbox" checked={draft.roleIds.includes(r.id)} onChange={() => set("roleIds", draft.roleIds.includes(r.id) ? draft.roleIds.filter(id => id !== r.id) : [...draft.roleIds, r.id])}/>{r.name}</label>)}</div></fieldset>
      </div>
      <div className="email-field-stack"><div className="demo-form-grid"><label>{tr("Send frequency")}<select value={draft.frequency} onChange={e => set("frequency", e.target.value as EmailSettings["frequency"])}><option value="daily">{tr("Daily")}</option><option value="weekdays">{tr("Daily Digest (Mon–Fri)")}</option><option value="weekly">{tr("Weekly")}</option><option value="monthly">{tr("Monthly")}</option></select></label><label>{tr("Scheduled time (ICT)")}<input type="time" required value={draft.time} onChange={e => set("time", e.target.value)}/></label>{draft.frequency === "weekly" && <label>{tr("Weekday")}<select value={draft.weekday} onChange={e => set("weekday", Number(e.target.value))}>{["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>}{draft.frequency === "monthly" && <label>{tr("Day of month")}<input type="number" min={1} max={28} value={draft.monthday} onChange={e => set("monthday", Number(e.target.value))}/></label>}</div>
        <fieldset><legend>{tr("Trigger tiers included in email")}</legend><div className="email-tier-pills">{admin.alerts.map(r => <label key={r.id} style={{ borderColor: r.color }}><input type="checkbox" disabled={!r.enabled} checked={draft.ruleIds.includes(r.id)} onChange={() => set("ruleIds", draft.ruleIds.includes(r.id) ? draft.ruleIds.filter(id => id !== r.id) : [...draft.ruleIds, r.id])}/><span style={{ color: r.color }}>≤ {r.days}{tr("d")}</span> {r.label}{(!r.enabled && tr(" (off)"))}</label>)}</div></fieldset>
        <div className="demo-form-grid"><label>{tr("Sender display name")}<input maxLength={120} value={draft.senderName} onChange={e => set("senderName", e.target.value)}/></label><label>{tr("Reply-to")}<input type="email" value={draft.replyTo} onChange={e => set("replyTo", e.target.value)} placeholder="leasing@example.test"/></label></div>
        <p className="email-next-run">{tr("Next configured run: ")}{(preview?.nextRunAt ? tr("{0} ICT (simulated)", [dataDateFormat("en-GB", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" }).format(new Date(preview.nextRunAt))]) : tr("Schedule off"))}</p>
      </div>
    </div>
    <div className="email-designer-grid"><div className="email-field-stack"><h3>{tr("Email Format & Template Designer")}</h3><div className="email-format-tabs" role="group" aria-label={tr("Email format")}>{([["html", "HTML Table"], ["text", "Plain Text"], ["html-pdf", "HTML + PDF"]] as const).map(([id, label]) => <button type="button" key={id} className={draft.format === id ? "demo-primary" : "demo-secondary"} aria-pressed={draft.format === id} onClick={() => set("format", id)}>{label}</button>)}</div>
      <div className="demo-form-grid"><label>{tr("Email language")}<select value={draft.language} onChange={e => set("language", e.target.value as "en" | "th")}><option value="en">{tr("English (EN)")}</option><option value="th">{tr("Thai (TH)")}</option></select></label><label>{tr("Importance header")}<select value={draft.priority} onChange={e => set("priority", e.target.value as "normal" | "high")}><option value="normal">{"Normal"}</option><option value="high">{tr("High priority")}</option></select></label></div>
      <label>{tr("Subject format")}<input maxLength={240} value={draft.subject} onChange={e => set("subject", e.target.value)}/></label><div className="email-token-list">{emailTokens.map(token => <button type="button" className="demo-secondary" key={token} onClick={() => set("subject", draft.subject + ` {{${token}}}`)}>+ {`{{${token}}}`}</button>)}</div><label>{tr("Opening message")}<textarea rows={4} maxLength={4000} value={draft.message} onChange={e => set("message", e.target.value)}/></label><fieldset><legend>{tr("Table columns included")}</legend><div className="master-dataset-grid">{emailColumns.map(c => <label key={c}><input type="checkbox" checked={draft.columns.includes(c)} onChange={() => set("columns", draft.columns.includes(c) ? draft.columns.filter(v => v !== c) : [...draft.columns, c])}/>{c}</label>)}</div></fieldset></div>
      <div className="email-live-preview"><h3>{tr("Live Email Output Preview ")}{loading && <small>{tr("Updating…")}</small>}</h3><label>{tr("Preview recipient")}<select value={address} onChange={e => setAddress(e.target.value)}><option value="">{tr("Administrator preview · all matching contracts")}</option>{preview?.recipients.map(e => <option value={e} key={e}>{e}</option>)}</select></label><p><strong>{tr("Subject:")}</strong> {(chosen?.subject ?? tr("—"))}</p><p><strong>{tr("To:")}</strong> {(address || preview?.recipients.join(", ") || tr("No recipients configured"))}</p>{draft.format === "text" ? <pre>{chosen?.text}</pre> : <iframe title={tr("Expiry email HTML preview")} sandbox="" srcDoc={chosen?.html ?? ""}/>}<small>{tr("Role recipients receive contracts only from their configured location scope. Explicit To/CC receive the configured workspace digest.")}</small>{preview?.pdfAttachment && <p className="email-demo-note">{preview.pdfAttachment}</p>}</div></div>
    {error && <p className="demo-error email-feedback" role="alert">{trFeedback(error)}</p>}{notice && <p className="email-feedback" role="status">{trFeedback(notice)}</p>}
  </section>;
}

"use client";
import { dataDateFormat } from "@/i18n/format";
import { useI18n } from "@/i18n/LanguageProvider";

import { useEffect, useState } from "react";
import { BellRing, Building2, History, Palette, Users, Save, Settings2, ShieldCheck } from "lucide-react";
import DemoPageFrame from "@/components/DemoPageFrame";
import { useAdminMaster } from "@/hooks/useAdminMaster";
import { adminUsage, seedAdmin, type AdminData } from "@/lib/commercialDemo";
import { RolesPanel, UsersPanel } from "./AccessPanels";
import EmailPanel from "./EmailPanel";
import { commitAdmin } from "@/lib/adminClient";
import { auditStorageKey, loadAudit, type AuditEntry } from "@/lib/demoAudit";
import { AlertsPanel, PanelHeading, RegistryPanel, ZonesPanel, type Commit } from "./MasterPanels";

const modules = [
  ["roles", "Role Groups & Permissions", ShieldCheck],
  ["users", "Users & Access Scope", Users],
  ["zones", "Zone Category Colors", Palette],
  ["alerts", "Alerts & Email Notify", BellRing],
  ["registry", "Terminals & Buildings", Building2],
  ["audit", "System Audit Log", History],
] as const;
const auditDate = dataDateFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });

function Preferences({ admin, commit }: { admin: AdminData; commit: Commit }) {
 const { t: tr } = useI18n();

  return <details className="demo-card master-panel master-preferences">
    <summary><h2>{tr("Commercial settings")}</h2></summary>
    <form className="master-form master-strip" key={JSON.stringify([admin.companyName, admin.defaultRate, admin.expiryDays])} onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      commit({ ...admin, companyName: String(fields.get("companyName")), defaultRate: Number(fields.get("defaultRate")), expiryDays: Number(fields.get("expiryDays")) },
        { action: "Updated preferences", target: "Commercial settings" });
    }}>
      <label className="master-grow">{tr("Workspace name")}<input name="companyName" required defaultValue={admin.companyName}/></label>
      <label>{tr("Default rental rate ฿ per sqm")}<input name="defaultRate" type="number" required min={0} step="0.01" defaultValue={admin.defaultRate}/></label>
      <label>{tr("Contract review window")}<input name="expiryDays" type="number" required min={1} max={365} defaultValue={admin.expiryDays}/></label>
      <button className="demo-primary"><Save size={15}/>{tr("Save settings")}</button>
      <button type="button" className="demo-secondary" onClick={() => {
        if (window.confirm(tr("Restore the commercial preference defaults?"))) {
          commit({ ...admin, companyName: seedAdmin.companyName, defaultRate: seedAdmin.defaultRate, expiryDays: seedAdmin.expiryDays },
            { action: "Restored preferences", target: "Commercial settings" });
        }
      }}>{tr("Restore defaults")}</button>
    </form>
  </details>;
}

function AuditPanel({ entries }: { entries: AuditEntry[] }) {
 const { t: tr } = useI18n();

  return <section className="demo-card master-panel">
    <PanelHeading title={tr("System Audit Log")} description={tr("Saved workspace changes in Bangkok time.")}
      action={<span className="master-count">{entries.length}{tr(" events")}</span>}/>
    <div className="master-stack">
      {entries.map(entry => <article className="master-audit master-tile" key={entry.id}>
        <div><strong>{entry.action}</strong><span> {entry.target}</span><small>{entry.actor} · {entry.area}{(entry.detail && ` · ${entry.detail}`)}</small></div>
        <time dateTime={entry.at}>{auditDate.format(new Date(entry.at))}</time>
      </article>)}
      {!entries.length && <div className="demo-empty">{tr("Saved changes will appear here.")}</div>}
    </div>
  </section>;
}

export default function AdminPage() {
 const { t: tr, feedback: trFeedback } = useI18n();

  const { admin, ready, reload, error: loadError } = useAdminMaster();
  const [module, setModule] = useState<typeof modules[number][0]>("roles");
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("module");
    const match = modules.find(([id]) => id === requested);
    if (match) setModule(match[0]);
  }, []);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const usage = ready && (module === "zones" || module === "registry") ? adminUsage() : null;
  useEffect(() => {
    if (module !== "audit") return;
    const refresh = () => setAudit(loadAudit());
    const onStorage = (event: StorageEvent) => { if (event.key === auditStorageKey) refresh(); };
    refresh();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [module]);
  const [saving, setSaving] = useState(false);
  const commit: Commit = async (next, change) => {
    if (!ready) return false;
    try {
      setSaving(true);
      await commitAdmin(next, admin, change);
      await reload();
      setError(false);
      setMessage("Saved locally");
      return true;
    } catch (cause) {
      setError(true);
      setMessage(cause instanceof Error ? cause.message : "Could not save settings.");
      return false;
    } finally { setSaving(false); }
  };
  const counts = {
    roles: `${admin.roles.length} roles`, users: `${admin.users.length} users`, zones: admin.zones.length, alerts: `${admin.alerts.length} rules`,
    registry: `${admin.terminals.length}T · ${admin.buildings.length}B`, audit: "Local",
  };
  return <DemoPageFrame page="admin" title={tr("System Administration & Master Setup")} subtitle={tr("Browser workspace")} icon={<Settings2 size={18}/>}
    action={<span className="contract-badge active">{tr("Demo workspace")}</span>}>
    <h1 className="sr-only">{tr("System Administration & Master Setup")}</h1>
    <div className="master-layout">
      <aside className="demo-card master-sidebar">
        <h2>{tr("Configuration Modules")}</h2>
        <nav aria-label={tr("Configuration modules")}>
          {modules.map(([id, label, Icon]) => <button type="button" key={id} aria-pressed={module === id}
            onClick={() => { setModule(id); setMessage(""); }}><Icon size={16}/><span>{tr(label)}</span><small>{counts[id]}</small></button>)}
        </nav>
      </aside>
      <fieldset className="master-content master-content-fieldset" disabled={saving} aria-busy={saving}>
        {!ready ? <div className="demo-card demo-empty">{loadError ? <><span role="alert">{trFeedback(loadError)}</span><button className="demo-secondary" onClick={reload}>{tr("Retry")}</button></> : tr("Loading workspace settings…")}</div> : <>
          {module === "roles" && <><RolesPanel admin={admin} commit={commit}/><Preferences admin={admin} commit={commit}/></>}
          {module === "users" && <><UsersPanel admin={admin} commit={commit}/><Preferences admin={admin} commit={commit}/></>}
          {module === "zones" && <ZonesPanel admin={admin} usage={usage} commit={commit}/>}
          {module === "alerts" && <><AlertsPanel admin={admin} commit={commit}/><EmailPanel admin={admin} commit={commit}/></>}
          {module === "registry" && <RegistryPanel admin={admin} usage={usage} commit={commit}/>}
          {module === "audit" && <AuditPanel entries={audit}/>}
        </>}
      </fieldset>
    </div>
    {message && <div className={`toast ${error ? "master-error" : ""}`} role={error ? "alert" : "status"}>
      {trFeedback(message)}<button aria-label={tr("Dismiss notice")} onClick={() => setMessage("")}>×</button>
    </div>}
  </DemoPageFrame>;
}

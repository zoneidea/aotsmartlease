"use client";
import { useI18n } from "@/i18n/LanguageProvider";

import { useState, type FormEvent } from "react";
import { Plus, Save, Pencil, ShieldCheck, X } from "lucide-react";
import { type AdminData, type DemoUser } from "@/lib/commercialDemo";
import { permissionActions, permissionModules, rolePermissions, roleReportIds, roleImportDatasets, importDatasets, type RoleGroup } from "@/lib/adminMaster";
import { reportCatalog, type ReportId } from "@/lib/reportCatalog";
import { effectiveAccess } from "@/lib/adminAccess";
import { adminRequest } from "@/lib/adminClient";
import { createBlockId } from "@/lib/seed";
import { PanelHeading, type Commit } from "./MasterPanels";

const toggle = <T extends string>(values: T[], id: T) => values.includes(id) ? values.filter(v => v !== id) : [...values, id];
export function RolesPanel({ admin, commit }: { admin: AdminData; commit: Commit }) {
 const { t: tr, feedback: trFeedback } = useI18n();

  const [selectedId, setSelectedId] = useState("Admin"), [draft, setDraft] = useState<RoleGroup>(), [baseline, setBaseline] = useState<RoleGroup>(), [adding, setAdding] = useState(false), [error, setError] = useState("");
  const selected = admin.roles.find(r => r.id === selectedId) ?? admin.roles[0], role = draft?.id === selected.id ? draft : selected;
  const dirty = JSON.stringify(role) !== JSON.stringify(selected);
  const update = (next: RoleGroup) => { if (!baseline) setBaseline(structuredClone(selected)); setDraft(next); };
  const reports = role.reportIds ?? reportCatalog.map(r => r.id), datasets = role.importDatasets ?? [...importDatasets];
  const save = async (event: FormEvent) => {
    event.preventDefault(); setError("");
    if (baseline && JSON.stringify(baseline) !== JSON.stringify(selected)) { setError("This role changed while editing. Reopen the module before saving."); return; }
    if (await commit({ ...admin, roles: admin.roles.map(r => r.id === role.id ? role : r) }, { action: "Updated role group", target: role.name, detail: "Module permissions, report scope and import dataset scope reviewed" })) { setDraft(undefined); setBaseline(undefined); }
  };
  return <section className="demo-card master-panel">
    <PanelHeading title={tr("Role Groups & Permission Matrix")} description={tr("Configure module permissions, allowed reports and import datasets.")}
      action={<div className="workspace-toolbar-actions"><button className="demo-secondary" onClick={() => setAdding(!adding)} aria-expanded={adding}><Plus size={14}/>{tr("New Role Group")}</button><button form="role-permission-form" className="demo-primary" disabled={!dirty}><Save size={14}/>{tr("Save Role Changes")}</button></div>}/>
    {adding && <form className="master-form master-strip" onSubmit={async e => { e.preventDefault(); const name = String(new FormData(e.currentTarget).get("roleName") ?? "").trim(), next = { id: createBlockId(), name, permissions: rolePermissions(), reportIds: [], importDatasets: [] }; if (await commit({ ...admin, roles: [...admin.roles, next] }, { action: "Added role group", target: name })) { setSelectedId(next.id); setDraft(undefined); setBaseline(undefined); setAdding(false); } }}><label className="master-grow">{tr("Role group name")}<input name="roleName" required maxLength={80}/></label><button className="demo-primary">{tr("Add Role Group")}</button></form>}
    <div className="master-role-tabs" role="group" aria-label={tr("Role groups")}>{admin.roles.map(r => <button key={r.id} className={r.id === role.id ? "demo-primary" : "demo-secondary"} aria-pressed={r.id === role.id} onClick={() => { if (dirty && !window.confirm(tr("Discard unsaved permission changes?"))) return; setSelectedId(r.id); setDraft(undefined); setBaseline(undefined); }}>{r.name}</button>)}</div>
    <form id="role-permission-form" onSubmit={save}>
      <div className="master-form master-strip"><label className="master-grow">{tr("Role group name")}<input required value={role.name} maxLength={80} onChange={e => update({ ...role, name: e.target.value })}/></label><span className="master-note">{tr("View is required for module actions. User overrides can only narrow access.")}</span></div>
      <div className="demo-table-wrap"><table className="demo-table master-table permission-table"><thead><tr><th>{tr("Module / Feature")}</th>{permissionActions.map(([id, label]) => <th key={id}>{tr(label)}</th>)}</tr></thead><tbody>{permissionModules.map(([module, title, description]) => <RoleRows key={module} module={module} title={tr(title)} description={tr(description)} role={role} update={update} reports={reports} datasets={datasets}/>)}</tbody></table></div>
      {error && <p className="demo-error" role="alert">{trFeedback(error)}</p>}
    </form>
  </section>;
}
function RoleRows({ module, title, description, role, update, reports, datasets }: { module: typeof permissionModules[number][0]; title: string; description: string; role: RoleGroup; update: (r: RoleGroup) => void; reports: ReportId[]; datasets: NonNullable<RoleGroup["importDatasets"]> }) {
 const { t: tr } = useI18n();

  return <><tr><td><strong>{tr(title)}</strong><small>{tr(description)}</small>{module === "reports" && <span className="master-count">{roleReportIds(role).length} / {reportCatalog.length}{tr(" reports")}</span>}{module === "imports" && <span className="master-count">{roleImportDatasets(role).length}{tr(" / 3 datasets")}</span>}</td>{permissionActions.map(([action, label]) => <td key={action}><input type="checkbox" aria-label={`${title} · ${tr(label)}`} checked={role.permissions[module][action]} onChange={e => update({ ...role, permissions: { ...role.permissions, [module]: { ...role.permissions[module], [action]: e.target.checked } } })}/></td>)}</tr>
    {module === "reports" && <tr className="master-scope-row"><td colSpan={5}><fieldset disabled={!role.permissions.reports.view}><legend>{tr("Allowed reports sub-menu (")}{reportCatalog.length}{tr(" reports)")}</legend><div className="master-scope-actions"><button type="button" className="demo-text-link" onClick={() => update({ ...role, reportIds: reportCatalog.map(r => r.id) })}>{tr("Select all")}</button><button type="button" className="demo-text-link" onClick={() => update({ ...role, reportIds: [] })}>{tr("Clear")}</button></div><div className="master-report-grid">{reportCatalog.map(r => <label key={r.id}><input type="checkbox" aria-label={tr("Allow report {0}", [r.label])} checked={reports.includes(r.id)} onChange={() => update({ ...role, reportIds: toggle(reports, r.id) })}/>{tr(r.label)}</label>)}</div></fieldset></td></tr>}
    {module === "imports" && <tr className="master-scope-row"><td colSpan={5}><fieldset disabled={!role.permissions.imports.view}><legend>{tr("Allowed import datasets")}</legend><div className="master-dataset-grid">{importDatasets.map(id => <label key={id}><input type="checkbox" aria-label={tr("Allow import {0}", [id])} checked={datasets.includes(id)} onChange={() => update({ ...role, importDatasets: toggle(datasets, id) })}/>{id}</label>)}</div></fieldset></td></tr>}
  </>;
}

function ScopeSelect({ admin, user, onChange }: { admin: AdminData; user: DemoUser; onChange: (u: DemoUser) => void }) {
 const { t: tr } = useI18n();

  const options = [{ value: JSON.stringify({ kind: "all" }), label: tr("All Terminals") }, ...admin.terminals.map(t => ({ value: JSON.stringify({ kind: "terminal", terminalId: t.id }), label: t.name })), ...admin.buildings.flatMap(b => [{ value: JSON.stringify({ kind: "building", buildingId: b.id }), label: tr("{0} · All Floors", [b.name]) }, ...b.floors.map(floor => ({ value: JSON.stringify({ kind: "floor", buildingId: b.id, floor }), label: `${b.name} · ${floor}` }))])];
  const legacy = !user.accessScope && user.scope && !/^all terminals$/i.test(user.scope);
  return <select className="master-table-select" aria-label={tr("Building / floor for {0}", [user.name || "new user"])} value={legacy ? "legacy" : JSON.stringify(user.accessScope ?? { kind: "all" })} onChange={e => { if (e.target.value !== "legacy") onChange({ ...user, scope: undefined, accessScope: JSON.parse(e.target.value) }); }}>{legacy && <option value="legacy">{tr("Legacy: ")}{user.scope}{tr(" (review scope)")}</option>}{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
}
export function UsersPanel({ admin, commit }: { admin: AdminData; commit: Commit }) {
 const { t: tr, feedback: trFeedback } = useI18n();

  const [draft, setDraft] = useState<DemoUser>(), [original, setOriginal] = useState<DemoUser>(), [error, setError] = useState(""), [preview, setPreview] = useState<ReturnType<typeof effectiveAccess>>();
  const open = (user: DemoUser) => { setDraft(structuredClone(user)); setOriginal(user.id ? structuredClone(user) : undefined); setError(""); };
  const update = (user: DemoUser, action: string) => commit({ ...admin, users: admin.users.some(u => u.id === user.id) ? admin.users.map(u => u.id === user.id ? user : u) : [...admin.users, user] }, { action, target: user.name });
  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!draft) return;
    if (original && JSON.stringify(admin.users.find(u => u.id === original.id)) !== JSON.stringify(original)) { setError("User changed while editing. Reopen the dialog."); return; }
    if (await update({ ...draft, id: draft.id || createBlockId(), name: draft.name.trim(), email: draft.email.trim() }, draft.id ? "Updated user" : "Added user")) setDraft(undefined);
  };
  const selectedRole = admin.roles.find(r => r.id === draft?.role);
  return <section className="demo-card master-panel">
    <PanelHeading title={tr("Users & Access Scope")} description={tr("Assign roles, building/floor scope and narrower report/import access. Enable or disable demo users.")}
      action={<button className="demo-secondary" aria-label={tr("Add user")} onClick={() => open({ id: "", name: "", email: "", role: admin.roles.find(r => r.id === "Viewer")?.id ?? admin.roles[0].id, enabled: true, accessScope: { kind: "all" } })}><Plus size={14}/>{tr("Invite User")}</button>}/>
    <div className="demo-table-wrap"><table className="demo-table master-table master-users-table"><thead><tr><th>{tr("User")}</th><th>{tr("Role group")}</th><th>{tr("Building / Floor")}</th><th>{tr("Report & Import Scope")}</th><th>{tr("Access")}</th><th>{tr("Actions")}</th></tr></thead><tbody>{admin.users.map(user => {
      const access = effectiveAccess(admin, user.id);
      return <tr key={user.id}><td><strong>{user.name}</strong><small>{user.email}</small></td><td><select className="master-table-select" aria-label={tr("Role for {0}", [user.name])} value={user.role} onChange={e => void update({ ...user, role: e.target.value }, "Assigned user role")}>{admin.roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></td><td><ScopeSelect admin={admin} user={user} onChange={u => void update(u, "Updated user location scope")}/></td><td><button className="demo-secondary" aria-label={tr("Edit report and import scope for {0}", [user.name])} onClick={() => open(user)}>{(user.reportIds || user.importDatasets ? tr("Custom") : tr("Role default"))} · {access.reportIds.length}{tr(" reports / ")}{access.importDatasets.length}{tr(" imports")}</button></td><td><span className={`contract-badge ${user.enabled ? "active" : "master-disabled"}`}>{(user.enabled ? "Active" : "Disabled")}</span></td><td><div className="master-user-actions"><button className="master-icon" aria-label={tr("Edit user {0}", [user.name])} onClick={() => open(user)}><Pencil size={14}/></button><button className="master-icon" aria-label={tr("Preview access for {0}", [user.name])} onClick={async () => { try { setPreview(await adminRequest("access", { admin, userId: user.id })); } catch (e) { setError(e instanceof Error ? e.message : "Could not preview access."); } }}><ShieldCheck size={14}/></button><button className="demo-secondary" aria-label={`${user.enabled ? "Disable" : "Enable"} ${user.name}`} onClick={() => void update({ ...user, enabled: !user.enabled }, user.enabled ? "Disabled user" : "Enabled user")}>{(user.enabled ? tr("Disable") : tr("Enable"))}</button></div></td></tr>;
    })}</tbody></table></div>
    {preview && <div className="master-access-preview" role="status"><strong>{tr("Effective access · ")}{admin.users.find(u => u.id === preview.userId)?.name}</strong><p>{(preview.enabled ? tr("{0} reports · {1} datasets · {2} floor scopes", [preview.reportIds.length, preview.importDatasets.length, preview.locations.length]) : tr("User disabled: no access"))}</p><p>{(preview.reportIds.join(", ") || tr("No allowed reports"))}</p>{preview.unresolvedLegacyScope && <p>{tr("Legacy text scope needs review before granting location access.")}</p>}<button className="demo-secondary" onClick={() => setPreview(undefined)}>{tr("Close preview")}</button></div>}
    {!draft && error && <p className="demo-error" role="alert">{trFeedback(error)}</p>}
    <p className="master-panel-note">{tr("Local DEMO configuration and effective-access preview. Login and server authorization are not connected.")}</p>
    {draft && <div className="demo-modal-backdrop"><section className="demo-modal master-user-dialog" role="dialog" aria-modal="true" aria-label={(draft.id ? tr("Edit demo user") : tr("Add demo user"))}><div className="demo-modal-header"><h2>{(draft.id ? tr("Edit User & Access Scope") : tr("Invite User"))}</h2><button className="demo-icon-only" aria-label={tr("Close")} onClick={() => setDraft(undefined)}><X size={18}/></button></div><form onSubmit={save}><div className="demo-form-grid"><label>{tr("Name")}<input required maxLength={120} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })}/></label><label>{tr("Email")}<input required type="email" value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })}/></label><label>{tr("Role group")}<select value={draft.role} onChange={e => setDraft({ ...draft, role: e.target.value })}>{admin.roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label><label>{tr("Scope")}<ScopeSelect admin={admin} user={draft} onChange={setDraft}/></label></div>
    <fieldset className="master-override"><legend>{tr("Report scope")}</legend><label><input type="checkbox" checked={draft.reportIds === undefined} onChange={e => setDraft({ ...draft, reportIds: e.target.checked ? undefined : selectedRole ? [...roleReportIds(selectedRole)] : [] })}/>{tr("Inherit role reports")}</label>{draft.reportIds !== undefined && <div className="master-report-grid">{reportCatalog.map(r => <label key={r.id}><input type="checkbox" disabled={!selectedRole || !roleReportIds(selectedRole).includes(r.id)} checked={draft.reportIds!.includes(r.id)} onChange={() => setDraft({ ...draft, reportIds: toggle(draft.reportIds!, r.id) })}/>{tr(r.label)}</label>)}</div>}</fieldset>
    <fieldset className="master-override"><legend>{tr("Import scope")}</legend><label><input type="checkbox" checked={draft.importDatasets === undefined} onChange={e => setDraft({ ...draft, importDatasets: e.target.checked ? undefined : selectedRole ? [...roleImportDatasets(selectedRole)] : [] })}/>{tr("Inherit role datasets")}</label>{draft.importDatasets !== undefined && <div className="master-dataset-grid">{importDatasets.map(id => <label key={id}><input type="checkbox" disabled={!selectedRole || !roleImportDatasets(selectedRole).includes(id)} checked={draft.importDatasets!.includes(id)} onChange={() => setDraft({ ...draft, importDatasets: toggle(draft.importDatasets!, id) })}/>{id}</label>)}</div>}</fieldset>
    {error && <p className="demo-error" role="alert">{trFeedback(error)}</p>}<div className="demo-modal-actions"><button className="demo-secondary" type="button" onClick={() => setDraft(undefined)}>{tr("Cancel")}</button><button className="demo-primary">{tr("Save user")}</button></div></form></section></div>}
  </section>;
}

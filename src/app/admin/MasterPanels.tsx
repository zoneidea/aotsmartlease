"use client";
import { useI18n } from "@/i18n/LanguageProvider";

import { createBlockId } from "@/lib/seed";
import { useState, type FormEvent, type ReactNode } from "react";
import { BellRing, Building2, Layers3, Lock, Plus, Save, Trash2 } from "lucide-react";
import type { AdminData, adminUsage } from "@/lib/commercialDemo";
import { defaultZones, type AlertRule } from "@/lib/adminMaster";
import type { AuditChange } from "@/lib/demoAudit";

export type Commit = (next: AdminData, change: Omit<AuditChange, "area">) => Promise<boolean>;
type Usage = ReturnType<typeof adminUsage> | null;
const input = (fields: FormData, key: string) => String(fields.get(key) ?? "").trim();

async function submitForm(event: FormEvent<HTMLFormElement>, save: (fields: FormData) => boolean | Promise<boolean>, clear = false) {
  event.preventDefault();
  const form = event.currentTarget;
  if (await save(new FormData(form)) && clear) form.reset();
}

export function PanelHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {


  return <header className="master-panel-heading">
    <div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}
  </header>;
}

function Remove({ label, locked, title, onClick }: { label: string; locked?: boolean; title?: string; onClick: () => Promise<boolean> }) {


  const Icon = locked ? Lock : Trash2;
  return <button type="button" className="master-icon" aria-label={label} disabled={locked} title={(title ?? label)}
    onClick={() => { if (window.confirm(label + "?")) onClick(); }}><Icon size={15}/></button>;
}

export function ZonesPanel({ admin, usage, commit }: { admin: AdminData; usage: Usage; commit: Commit }) {
 const { t: tr } = useI18n();

  const add = (fields: FormData) => {
    const zone = { name: input(fields, "name"), fill: input(fields, "fill"), edge: input(fields, "edge") };
    return commit({ ...admin, zones: [...admin.zones, zone] }, { action: "Added zone", target: zone.name, detail: `${zone.fill} / ${zone.edge}` });
  };
  return <section className="demo-card master-panel">
    <PanelHeading title={tr("Zone Category Colors")} description={tr("Set default fill and border colors for commercial zones.")}/>
    <form className="master-form master-strip" onSubmit={event => submitForm(event, add, true)}>
      <label className="master-grow">{tr("New zone")}<input name="name" placeholder={tr("Zone name")} required maxLength={80}/></label>
      <label>{tr("Fill ")}<input aria-label={tr("New zone fill")} name="fill" type="color" defaultValue={defaultZones[0].fill}/></label>
      <label>{tr("Border ")}<input aria-label={tr("New zone border")} name="edge" type="color" defaultValue={defaultZones[0].edge}/></label>
      <button className="demo-primary"><Plus size={15}/>{tr("Add Zone")}</button>
    </form>
    <div className="master-zone-grid">
      {admin.zones.map(zone => {
        const count = usage?.zoneCount(zone.name) ?? 0;
        const save = (fields: FormData) => {
          const next = { ...zone, fill: input(fields, "fill"), edge: input(fields, "edge") };
          return commit({ ...admin, zones: admin.zones.map(item => item.name === zone.name ? next : item) }, {
            action: "Updated zone colors", target: zone.name, detail: `${zone.fill} / ${zone.edge} → ${next.fill} / ${next.edge}`,
          });
        };
        return <article className="master-tile" key={zone.name}>
          <div className="master-zone-head">
            <span className="master-zone-preview" style={{ backgroundColor: zone.fill, borderColor: zone.edge }}>{zone.name}</span>
            <div><strong>{zone.name}{tr(" Zone")}</strong> <span className="master-count">{count} {(count === 1 ? tr("space") : tr("spaces"))}</span>
              <small>{tr("Fill ")}{zone.fill.toUpperCase()}{tr(" · Border ")}{zone.edge.toUpperCase()}</small></div>
          </div>
          <form className="master-form master-controls" onSubmit={event => submitForm(event, save)}>
            <label>{tr("Fill ")}<input type="color" name="fill" aria-label={tr("{0} fill", [zone.name])} defaultValue={zone.fill}/></label>
            <label>{tr("Border ")}<input type="color" name="edge" aria-label={tr("{0} border", [zone.name])} defaultValue={zone.edge}/></label>
            <button className="demo-secondary"><Save size={14}/>{tr("Save")}</button>
            <Remove label={tr("Delete zone {0}", [zone.name])} locked={!usage || count > 0} title={(count ? tr("Used by a saved space or its history") : undefined)}
              onClick={() => commit({ ...admin, zones: admin.zones.filter(item => item.name !== zone.name) }, { action: "Deleted zone", target: zone.name })}/>
          </form>
        </article>;
      })}
    </div>
  </section>;
}

function RuleFields({ rule }: { rule?: AlertRule }) {
 const { t: tr } = useI18n();

  return <>
    <label>{tr("Days before expiry")}<input type="number" name="days" min={1} max={365} required defaultValue={rule?.days ?? 45}/></label>
    <label className="master-grow">{tr("Rule label")}<input name="label" required maxLength={80} defaultValue={rule?.label} placeholder={tr("Urgent notice")}/></label>
    <label>{tr("Alert color")}<input type="color" name="color" defaultValue={rule?.color ?? "#03a9f4"}/></label>
    <label>{tr("Channel")}<select name="channel" defaultValue={rule?.channel ?? "Viewer highlight"}>
      {rule?.channel && !["Viewer highlight", "Email (demo)", "Weekly digest (demo)"].includes(rule.channel) && <option value={rule.channel}>{rule.channel}</option>}
      <option value={"Viewer highlight"}>{tr("Viewer highlight")}</option><option value={"Email (demo)"}>{tr("Email (demo)")}</option><option value={"Weekly digest (demo)"}>{tr("Weekly digest (demo)")}</option>
    </select></label>
  </>;
}

export function AlertsPanel({ admin, commit }: { admin: AdminData; commit: Commit }) {
 const { t: tr } = useI18n();

  const save = (fields: FormData, old?: AlertRule) => {
    const rule = { id: old?.id ?? createBlockId(), label: input(fields, "label"), days: Number(input(fields, "days")),
      color: input(fields, "color"), channel: input(fields, "channel"), enabled: old?.enabled ?? true };
    return commit({ ...admin, alerts: old ? admin.alerts.map(item => item.id === old.id ? rule : item) : [...admin.alerts, rule] },
      { action: old ? "Updated alert rule" : "Added alert rule", target: rule.label, detail: `≤ ${rule.days} days · ${rule.color} · ${rule.channel}` });
  };
  return <section className="demo-card master-panel master-alert-panel">
    <PanelHeading title={tr("Contract Expiry Alert Rules")} description={tr("Configure shared Viewer highlights and expiry email tiers.")}
      action={<span className="master-count">{tr("Viewer sync")}</span>}/>
    <form className="master-form master-strip" aria-label={tr("Add alert rule")} onSubmit={event => submitForm(event, fields => save(fields), true)}>
      <RuleFields/><button className="demo-primary"><BellRing size={15}/>{tr("Add Rule")}</button>
    </form>
    <div className="master-stack">
      {[...admin.alerts].sort((a, b) => a.days - b.days).map(rule => <article key={rule.id} className="master-tile master-alert-row">
        <form aria-label={tr("Edit rule {0}", [rule.label])} onSubmit={event => submitForm(event, fields => save(fields, rule))}>
          <div className="master-alert-inline">
          <div className="master-alert-title"><i style={{ backgroundColor: rule.color }}/><div><strong>{rule.label} <span className="master-count">≤ {rule.days}{tr(" days")}</span></strong><small>{rule.channel}</small></div></div>
          <label><span className="sr-only">{tr("Alert color")}</span><input type="color" name="color" defaultValue={rule.color}/></label>
          <label><span className="sr-only">{tr("Days before expiry")}</span><input type="number" name="days" min={1} max={365} required defaultValue={rule.days}/></label>
          <button className="demo-secondary" aria-label={tr("Save rule {0}", [rule.label])}><Save size={14}/>{tr("Save")}</button>
          <button type="button" className="master-switch" aria-pressed={rule.enabled} onClick={() =>
            commit({ ...admin, alerts: admin.alerts.map(item => item.id === rule.id ? { ...item, enabled: !item.enabled } : item) },
              { action: rule.enabled ? "Disabled alert rule" : "Enabled alert rule", target: rule.label })}>{(rule.enabled ? tr("On") : tr("Off"))}</button>
          <Remove label={tr("Delete alert {0}", [rule.label])} onClick={() => commit({ ...admin, alerts: admin.alerts.filter(item => item.id !== rule.id), emailSettings: { ...admin.emailSettings, ruleIds: admin.emailSettings.ruleIds.filter(id => id !== rule.id), enabled: admin.emailSettings.enabled && admin.emailSettings.ruleIds.some(id => id !== rule.id && admin.alerts.some(r => r.id === id && r.enabled)) } },
            { action: "Deleted alert rule", target: rule.label })}/>
          </div>
          <details className="master-alert-more"><summary>{tr("Edit label & channel")}</summary><div className="master-form"><label className="master-grow">{tr("Rule label")}<input name="label" defaultValue={rule.label} required maxLength={80}/></label><label>{tr("Channel")}<select name="channel" defaultValue={rule.channel}>{!["Viewer highlight", "Email (demo)", "Weekly digest (demo)"].includes(rule.channel) && <option value={rule.channel}>{rule.channel}</option>}<option value={"Viewer highlight"}>{tr("Viewer highlight")}</option><option value={"Email (demo)"}>{tr("Email (demo)")}</option><option value={"Weekly digest (demo)"}>{tr("Weekly digest (demo)")}</option></select></label></div></details>
        </form>
      </article>)}
      {!admin.alerts.length && <p className="demo-empty">{tr("No alert rules configured.")}</p>}
    </div>
  </section>;
}

export function RegistryPanel({ admin, usage, commit }: { admin: AdminData; usage: Usage; commit: Commit }) {
 const { t: tr } = useI18n();

  const [terminalId, setTerminalId] = useState("");
  const terminal = admin.terminals.find(item => item.id === terminalId) ?? admin.terminals[0];
  return <section className="demo-card master-panel">
    <PanelHeading title={tr("Terminal, Building & Floor Registry")} description={tr("Organize buildings and their floor plans by terminal.")}/>
    <form className="master-form master-strip" onSubmit={event => submitForm(event, fields => {
      const name = input(fields, "terminal");
      return commit({ ...admin, terminals: [...admin.terminals, { id: crypto.randomUUID(), name }] }, { action: "Added terminal", target: name });
    }, true)}>
      <label className="master-grow">{tr("New terminal")}<input name="terminal" placeholder={tr("Terminal name")} maxLength={80} required/></label>
      <button className="demo-secondary"><Plus size={15}/>{tr("Add Terminal")}</button>
    </form>
    <form className="master-form master-strip" onSubmit={event => submitForm(event, fields => {
      if (!terminal) return false;
      const building = { id: crypto.randomUUID(), terminalId: terminal.id, name: input(fields, "name"), code: input(fields, "code"), floors: [] };
      return commit({ ...admin, buildings: [...admin.buildings, building] }, { action: "Added building", target: building.name, detail: terminal.name });
    }, true)}>
      <label>{tr("Target terminal")}<select value={terminal?.id ?? ""} onChange={event => setTerminalId(event.target.value)}>
        {admin.terminals.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label className="master-grow">{tr("Building name")}<input placeholder={tr("South Concourse")} name="name" maxLength={80} required/></label>
      <label>{tr("Building code")}<input placeholder={tr("T2-P6")} name="code" maxLength={80} required/></label>
      <button className="demo-primary" disabled={!terminal}><Building2 size={15}/>{tr("Add Building")}</button>
    </form>
    <div className="master-stack">
      {admin.terminals.map(item => {
        const buildings = admin.buildings.filter(building => building.terminalId === item.id);
        return <section className="master-terminal" key={item.id}>
          <header><strong><Building2 size={15}/>{item.name}</strong><span>{buildings.length}{tr(" buildings · ")}{buildings.reduce((sum, building) => sum + building.floors.length, 0)}{tr(" floors")}</span>
            <Remove label={tr("Delete terminal {0}", [item.name])} locked={buildings.length > 0} title={(buildings.length ? tr("Remove its unused buildings first") : undefined)}
              onClick={() => commit({ ...admin, terminals: admin.terminals.filter(other => other.id !== item.id) }, { action: "Deleted terminal", target: item.name })}/>
          </header>
          <div className="master-terminal-buildings">
            <details className="master-edit">
              <summary>{tr("Edit terminal")}</summary>
              <form className="master-form" onSubmit={event => submitForm(event, fields => {
                const name = input(fields, "name");
                return commit({ ...admin, terminals: admin.terminals.map(other => other.id === item.id ? { ...item, name } : other) },
                  { action: "Renamed terminal", target: item.name, detail: name });
              })}>
                <label className="master-grow">{tr("Terminal name")}<input name="name" defaultValue={item.name} maxLength={80} required/></label>
                <button className="demo-secondary"><Save size={14}/>{tr("Save Terminal")}</button>
              </form>
            </details>
            {buildings.map(building => {
              const buildingUsed = !usage || usage.locationInUse(building.name);
              const buildingLocked = buildingUsed || building.floors.length > 0;
              return <article className="master-tile" key={building.id}>
                <div className="master-building-head">
                  <div><strong>{building.name}</strong><small>{building.code} · {building.floors.length}{tr(" floors")}</small></div>
                  <form className="master-form master-controls" onSubmit={event => submitForm(event, fields => {
                    const floor = input(fields, "floor");
                    if (!floor) return Promise.resolve(false);
                    return commit({ ...admin, buildings: admin.buildings.map(other => other.id === building.id ? { ...building, floors: [...building.floors, floor] } : other) },
                      { action: "Added floor", target: building.name + " / " + floor });
                  }, true)}>
                    <label><span className="sr-only">{tr("New floor in ")}{building.name}</span><input name="floor" placeholder={tr("New floor (e.g. Floor 4)")} required maxLength={80}/></label>
                    <button className="demo-primary"><Plus size={15}/>{tr("Add Floor")}</button>
                    <Remove label={tr("Delete building {0}", [building.name])} locked={buildingLocked} title={(buildingLocked ? tr("Building has floors or is in use") : undefined)}
                      onClick={() => commit({ ...admin, buildings: admin.buildings.filter(other => other.id !== building.id) }, { action: "Deleted building", target: building.name })}/>
                  </form>
                </div>
                <details className="master-edit">
                  <summary>{tr("Edit building")}</summary>
                  <form className="master-form" onSubmit={event => submitForm(event, fields => {
                    const name = buildingUsed ? building.name : input(fields, "name");
                    const code = input(fields, "code");
                    const terminalId = input(fields, "terminal");
                    return commit({ ...admin, buildings: admin.buildings.map(other => other.id === building.id ? { ...building, name, code, terminalId } : other) },
                      { action: "Updated building", target: building.name, detail: `${name} · ${code} · ${admin.terminals.find(item => item.id === terminalId)?.name ?? ""}` });
                  })}>
                    <label className="master-grow">{tr("Building name")}<input name="name" defaultValue={building.name} readOnly={buildingUsed} maxLength={80} required/></label>
                    <label>{tr("Building code")}<input name="code" defaultValue={building.code} maxLength={80} required/></label>
                    <label>{tr("Terminal")}<select name="terminal" defaultValue={building.terminalId}>
                      {admin.terminals.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select></label>
                    <button className="demo-secondary"><Save size={14}/>{tr("Save Building")}</button>
                  </form>
                </details>
                <div className="master-floor-grid">{building.floors.map(floor => {
                  const plan = usage?.plans.find(doc => doc.meta.building === building.name && doc.meta.floor === floor);
                  const used = !usage || usage.locationInUse(building.name, floor);
                  return <div className="master-floor" key={floor}><Layers3 size={16}/><div><strong>{floor}</strong>
                    <small>{(plan ? tr("v{0} · 1:{1} · {2} spaces", [plan.meta.version, plan.settings.scale, plan.blocks.length]) : tr("0 spaces"))}</small></div>
                    <span className={`contract-badge ${plan?.meta.published ? "active" : "pending"}`}>{(plan?.meta.published ? "Published" : "Draft")}</span>
                    <Remove label={tr("Delete {0} in {1}", [floor, building.name])} locked={used} title={(used ? tr("Used by a saved plan or lease") : undefined)}
                      onClick={() => commit({ ...admin, buildings: admin.buildings.map(other => other.id === building.id ? { ...building, floors: building.floors.filter(level => level !== floor) } : other) },
                        { action: "Deleted floor", target: building.name + " / " + floor })}/>
                  </div>;
                })}</div>
              </article>;
            })}
            {!buildings.length && <span className="master-note">{tr("No buildings registered.")}</span>}
          </div>
        </section>;
      })}
    </div>
  </section>;
}

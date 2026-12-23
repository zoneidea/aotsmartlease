"use client";
import { dataNumberFormat } from "@/i18n/format";
import { useI18n } from "@/i18n/LanguageProvider";

import LeaseForm, { type LeaseAttachment } from "@/components/LeaseForm";
import { commitLease, latestLease, leaseRequest } from "@/lib/leaseClient";
import { addLeaseYears, nextLeaseDay, leaseEarning, leaseOperational, leasePhase } from "@/lib/leaseLifecycle";
import { businessDate, rentableArea } from "@/lib/planDomain";
import { traceSpace } from "@/lib/spaceLineage";
import type { leaseDirectory } from "@/lib/leaseWorkflows";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, CalendarClock, CameraOff, Download, Map as MapIcon, Pencil, Plus, Ruler, Search, Store, Trash2, Upload, RefreshCw, ChevronLeft, ChevronRight, Users, Wallet } from "lucide-react";
import DemoPageFrame from "@/components/DemoPageFrame";
import { useCommercialResource } from "@/lib/commercialClient";
import { spaceCodeKey, tenantMatchesLocation, type ContractStatus, type Tenant } from "@/lib/commercialDemo";
import { createBlockId } from "@/lib/seed";

import { planLocationQuery, type PlanLocation } from "@/lib/floorPlanApi";
import { downloadWorkspaceCsv } from "@/lib/workspaceCsv";
import type { ShopPhoto } from "@/lib/floorPlanMock";
import { terminalName } from "@/lib/adminMaster";

const statuses: ContractStatus[] = ["Active", "Expiring", "Pending", "Expired"];
const emptyTenant = (spaceCode: string, rate: number): Tenant => ({ id: "", spaceCode, tenantName: "", shopName: "", contact: "", contractNumber: `DMK-${businessDate().slice(0,4)}-${createBlockId().slice(0,8).toUpperCase()}`, contractStatus: "Pending", startDate: businessDate(), endDate: addLeaseYears(businessDate(), 3), rentalRate: rate, areaSqm: 0, remark: "" });
const quantity = dataNumberFormat("en-US", { maximumFractionDigits: 2 });
const compact = dataNumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });
const number = (value: number) => quantity.format(value);
const expiryBands = [
  { end: 30, label: "≤30d", tone: "critical" },
  { end: 60, label: "31–60d", tone: "warning" },
  { end: 90, label: "61–90d", tone: "notice" },
] as const;
const expiryBand = (days: number | null) => days !== null && days >= 0 ? expiryBands.find(band => days <= band.end) : undefined;
const zoningTone: Record<string, string> = { "F&B": "food", Retail: "retail", Bank: "bank", Lounge: "lounge", Service: "service" };
const shortDate = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : iso || "—";

function TenantLogo({ tenant, small = false, zoning }: { tenant: Tenant; small?: boolean; zoning?: string | null }) {
 const { t: tr } = useI18n();

  const className = `tenant-logo ${small ? "small" : ""}`;
  return tenant.logoDataUrl
    ? <span className={className}><Image src={tenant.logoDataUrl} alt={tr("{0} logo", [tenant.shopName])} width={small ? 28 : 42} height={small ? 28 : 42} unoptimized/></span>
    : <span className={`${className} placeholder ${zoningTone[zoning ?? ""] ?? ""}`} aria-hidden="true">{tenant.shopName.slice(0, 2).toUpperCase()}</span>;
}

function TenantStorefront({ photo, location, onEditLogo }: { photo?: ShopPhoto; location: string; onEditLogo: () => void }) {
 const { t: tr } = useI18n();

  const [failed, setFailed] = useState(false);
  const visible = photo && !failed;
  return <figure className="tenant-storefront">
    <div className="tenant-storefront-frame">
      {visible ? <Image src={photo.url} alt={photo.alt} width={960} height={540} unoptimized onError={() => setFailed(true)}/> :
        <div className="tenant-photo-empty"><CameraOff size={19}/>{tr(" No sample photo")}</div>}
      <div className="tenant-photo-overlay"><span>{location}</span>
        <button type="button" className="demo-secondary" aria-label={tr("Manage shop logo")} onClick={onEditLogo}><Upload size={12}/>{tr(" Logo")}</button>
      </div>
    </div>
    {visible && <figcaption>{tr("Demo photo · ")}<a href={photo.sourceUrl} target="_blank" rel="noreferrer">{photo.author}</a> · <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a></figcaption>}
  </figure>;
}

export default function TenantsPage() {
 const { t: tr, feedback: trFeedback } = useI18n();

  const { result, snapshot, admin, loading, error, retry, changeTenant } = useCommercialResource("tenants");
  const [building, setBuilding] = useState("Terminal 2");
  const [floor, setFloor] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All statuses");
  const [zoning, setZoning] = useState("All zoning");
  const [expiry, setExpiry] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<Tenant | null>(null);
  const [renewSource, setRenewSource] = useState<Tenant>();
  const [page, setPage] = useState(1);
  const [pageResult, setPageResult] = useState<ReturnType<typeof leaseDirectory>>();
  const [pageError, setPageError] = useState("");
  const [paging, setPaging] = useState(false);
  const [notice, setNotice] = useState("");
  const [removing, setRemoving] = useState(false);

  // Selection and dialog state must not rebuild all-floor lease/lineage projections.
  const { logos, terminals, selectedTerminal, floors, selectedFloor, rows, scopedPlans, availableOptions, live, area, rent } = useMemo(() => {
    const logos = new Map(snapshot?.tenants.map(tenant => [tenant.id, tenant.logoDataUrl]));
    const locations = result?.locations ?? [];
    const terminal = ({ building }: PlanLocation) => terminalName(building, admin.buildings, admin.terminals);
    const terminals = [...new Set([...admin.terminals.map(item => item.name), ...locations.map(terminal)])];
    const selectedTerminal = building === "all" || terminals.includes(building) ? building : terminals[0] ?? "all";
    const matchesTerminal = (location: PlanLocation) => selectedTerminal === "all" || terminal(location) === selectedTerminal;
    const floors = [...new Set(locations.filter(matchesTerminal).map(location => location.floor))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const selectedFloor = floors.includes(floor) ? floor : "";
    const matchesLocation = (location: PlanLocation) => matchesTerminal(location) && (!selectedFloor || location.floor === selectedFloor);
    const rows = (result?.rows ?? []).filter(row => matchesLocation(row.location));
    const scopedPlans = (snapshot?.plans ?? []).filter(plan => matchesLocation(plan.meta));
    const asOf = result?.asOf ?? businessDate();
    const availableOptions = scopedPlans.flatMap(plan => {
      const occupied = new Set(rows.filter(row => tenantMatchesLocation(row.tenant, plan.meta) && leaseOperational(row.tenant, asOf))
        .flatMap(row => (row.tenant.spaceCodes ?? [row.tenant.spaceCode]).flatMap(code => traceSpace(plan, code).currentSpaces.map(space => space.id))));
      return plan.blocks.filter(space => space.visible && space.usage !== "common" && space.usage !== "closed" && space.status === "Vacant" && !occupied.has(space.id))
        .map(space => ({ space, location: { building: plan.meta.building, floor: plan.meta.floor } }));
    });
    const live = rows.filter(row => leaseEarning(row.tenant, asOf));
    return { logos, terminals, selectedTerminal, floors, selectedFloor, rows, scopedPlans, availableOptions, live,
      area: live.reduce((sum, row) => sum + row.tenant.areaSqm, 0), rent: live.reduce((sum, row) => sum + row.monthlyRent, 0) };
  }, [snapshot, result, admin.buildings, admin.terminals, building, floor]);
  const filtered = useMemo(() => rows.filter(({ tenant, zoning: zone, location, daysUntilEnd }) =>
    (expiry === null || expiryBand(daysUntilEnd)?.end === expiry) &&
    (status === "All statuses" || leasePhase(tenant, result?.asOf) === status) && (zoning === "All zoning" || zoning === zone) &&
    `${tenant.spaceCode} ${(tenant.spaceCodes ?? []).join(" ")} ${tenant.tenantName} ${tenant.shopName} ${tenant.contractNumber} ${location.building} ${location.floor}`.toLowerCase().includes(query.trim().toLowerCase())), [rows, expiry, status, zoning, query, result?.asOf]);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / 20)));
  const visibleRows = pageResult?.rows ?? filtered.slice((currentPage - 1) * 20, currentPage * 20);
  const selectedRow = visibleRows.find(row => row.tenant.id === selectedId) ?? visibleRows[0];
  const selected = selectedRow && { ...selectedRow.tenant, logoDataUrl: logos.get(selectedRow.tenant.id) };
  const selectedPlan = selected && scopedPlans.find(plan => tenantMatchesLocation(selected, plan.meta));
  const selectedSpace = selected && selectedPlan?.blocks.find(space => spaceCodeKey(space.spaceCode) === spaceCodeKey(selected.spaceCode));
  const photo = selectedRow && result?.photos[selectedRow.photoId];
  const selectedBand = selectedRow && expiryBand(selectedRow.daysUntilEnd);
  const expiryCount = (end: number) => rows.filter(row => expiryBand(row.daysUntilEnd)?.end === end).length;
  const expiring = expiryCount(30);
  const closeForm = useCallback(() => { setForm(null); setRenewSource(undefined); }, []);

  const directoryFilters = useMemo(() => ({ query, buildings: [...new Set((result?.locations ?? []).filter(l => selectedTerminal === "all" || terminalName(l.building, admin.buildings, admin.terminals) === selectedTerminal).map(l => l.building))], floor: selectedFloor, status: status === "All statuses" ? "" : status, zoning: zoning === "All zoning" ? "" : zoning, expiry: expiry as 30 | 60 | 90 | null, page, pageSize: 20 as const }), [query, result?.locations, selectedTerminal, admin.buildings, admin.terminals, selectedFloor, status, zoning, expiry, page]);
  useEffect(() => { setPage(1); setSelectedId(null); setPageResult(undefined); }, [query, selectedTerminal, selectedFloor, status, zoning, expiry]);
  useEffect(() => {
    if (!snapshot) return;
    const controller = new AbortController(); setPaging(true); setPageError("");
    void leaseRequest<ReturnType<typeof leaseDirectory>>("directory", { workspace: snapshot.workspace, filters: directoryFilters }, controller.signal).then(data => { if (!controller.signal.aborted) { setPageResult(data); setPaging(false); } }).catch(e => { if (!controller.signal.aborted) { setPageError(e instanceof Error ? e.message : "Could not load page."); setPaging(false); } });
    return () => controller.abort();
  }, [snapshot, directoryFilters]);
  const openCreate = () => { setRenewSource(undefined); const option = availableOptions[0]; setForm({ ...emptyTenant(option?.space.spaceCode ?? "", admin.defaultRate), location: option?.location, areaSqm: option ? Math.round(rentableArea(option.space) * 100) / 100 : 0 }); };
  // Directory rows can still be refreshing after a save. Capture the latest
  // record when opening; keep that version for the existing stale-form guard.
  const currentLease = (id: string) => {
    try {
      const tenant = latestLease(id);
      if (!tenant) throw new Error("The source contract no longer exists.");
      return tenant;
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : "Could not open the selected contract."); }
  };
  const openEdit = (selectedTenant: Tenant) => { const tenant = currentLease(selectedTenant.id); if (tenant) { setRenewSource(undefined); setForm(tenant); } };
  const openRenew = (selectedTenant: Tenant) => {
    const tenant = currentLease(selectedTenant.id);
    if (!tenant) return;
    if (!tenant.endDate) { setNotice("Set the current contract end date before renewal."); return; }
    if (snapshot?.tenants.some(t => t.renewedFromId === tenant.id)) { setNotice("A renewal already exists. Open its latest term from Full Lease History."); return; }
    const target = selectedPlan && (tenant.spaceCodes ?? [tenant.spaceCode]).flatMap(c => traceSpace(selectedPlan, c).currentSpaces)[0];
    if (!target) { setNotice("The original space has no current descendant to renew."); return; }
    const start = nextLeaseDay(tenant.endDate); let n = 1;
    while (snapshot?.tenants.some(t => t.contractNumber.toLowerCase() === (tenant.contractNumber + "-R" + n).toLowerCase())) n++;
    setRenewSource(tenant); setForm({ ...tenant, id: createBlockId(), spaceCode: target.spaceCode, spaceId: undefined, spaceCodes: undefined, signingGeometry: undefined, signingSpaceIds: undefined, contractNumber: tenant.contractNumber + "-R" + n, contractStatus: "Active", startDate: start, endDate: new Date(Date.parse(addLeaseYears(start, 3)) - 86400000).toISOString().slice(0, 10), documents: undefined, createdAt: undefined, updatedAt: undefined, securityDeposit: tenant.securityDeposit ? { ...tenant.securityDeposit, status: "Pending" } : undefined });
  };
  const save = async (tenant: Tenant, reason: string, attachment?: LeaseAttachment) => {
    const existing = snapshot?.tenants.find(item => item.id === tenant.id);
    const plan = (existing || renewSource) ? scopedPlans.find(item => tenantMatchesLocation(existing ?? renewSource!, item.meta)) : scopedPlans.find(item => item.blocks.some(space => spaceCodeKey(space.spaceCode) === spaceCodeKey(tenant.spaceCode)));
    if (!plan) throw new Error("Choose a space on a saved floor.");
    const next = await commitLease({ operationId: createBlockId(), action: renewSource ? "renew" : existing ? "update" : "create", tenant: { ...tenant, id: tenant.id || createBlockId(), location: { building: plan.meta.building, floor: plan.meta.floor } }, sourceId: renewSource?.id, expected: renewSource ?? (form?.id === tenant.id ? form : existing), reason }, attachment);
    setQuery(next.contractNumber); setPage(1); setSelectedId(next.id); setPageResult(undefined); retry();
    setNotice(renewSource ? "Renewal saved. Original contract retained in history." : existing ? "Tenant saved locally" : "Tenant added locally");
  };
  const remove = async (tenant: Tenant) => {
    const code = spaceCodeKey(tenant.spaceCode);
    if (selectedPlan?.spaceChanges?.some(event => [...event.before, ...event.after].some(space => spaceCodeKey(space.spaceCode) === code))) {
      setNotice("Contracts linked to Merge / Split history must be retained.");
      return;
    }
    if (!window.confirm(tr("Remove {0} from {1}?", [tenant.shopName, tenant.spaceCode]))) return;
    setRemoving(true);
    try {
      await changeTenant({ action: "remove", id: tenant.id });
      setSelectedId(null);
      setNotice("Tenant removed locally");
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : "Could not remove tenant."); }
    finally { setRemoving(false); }
  };
  const exportDirectory = () => downloadWorkspaceCsv([
    ["Space ID", "Shop", "Tenant", "Building", "Floor", "Zoning", "Area sqm", "Monthly rent THB", "Expiry", "Status", "Effective phase"],
    ...filtered.map(({ tenant, location, zoning, monthlyRent }) => [
      tenant.spaceCode, tenant.shopName, tenant.tenantName, location.building, location.floor, zoning ?? "", tenant.areaSqm,
      monthlyRent, tenant.endDate, tenant.contractStatus, leasePhase(tenant, result?.asOf),
    ]),
  ], "dmk-tenant-directory.csv");

  return <DemoPageFrame page="tenants" title={tr("Tenants & Lease Contracts")} subtitle={tr("Tenant directory")} icon={<Store size={17}/>}
    building={selectedTerminal === "all" ? "All terminals" : selectedTerminal}
    filters={<>
      <select aria-label={tr("Filter by terminal")} className="workspace-toolbar-filter" value={selectedTerminal} onChange={event => { setBuilding(event.target.value); setFloor(""); }}>
        <option value="all">{tr("All terminals")}</option>{terminals.map(terminal => <option value={terminal} key={terminal}>{terminal}</option>)}
      </select>
      <select aria-label={tr("Filter by floor")} className="workspace-toolbar-filter" value={selectedFloor} onChange={event => setFloor(event.target.value)} disabled={!floors.length}>
        <option value="">{tr("All Floors")}</option>{floors.map(level => <option value={level} key={level}>{level}</option>)}
      </select>
    </>}
    action={<div className="workspace-toolbar-actions">
      <button className="demo-secondary" onClick={exportDirectory} disabled={!result}><Download size={16}/>{tr(" Export Directory")}</button>
      <button className="demo-primary" onClick={openCreate}
        disabled={!result || !availableOptions.length}><Plus size={16}/>{tr(" New Lease Contract")}</button>
    </div>}>
    <h1 className="sr-only">{tr("Tenant directory")}</h1>
    {error && <div className="demo-card workspace-load-error"><span role="alert">{trFeedback(error)}</span><button className="demo-secondary" onClick={retry}>{tr("Retry")}</button></div>}
    <div className="demo-kpis tenant-kpis">
      <div className="demo-kpi"><span className="kpi-icon"><Users size={19}/></span><span>{tr("Active tenants")}</span><strong>{live.length}</strong><small>{rows.length} {(rows.length === 1 ? tr("lease record") : tr("lease records"))}</small></div>
      <div className="demo-kpi"><span className="kpi-icon"><Ruler size={18}/></span><span>{tr("Contracted area")}</span><strong>{number(area)} <em>{"m²"}</em></strong><small>{tr("Active and expiring leases")}</small></div>
      <div className="demo-kpi tenant-kpi-expiry"><span className="kpi-icon"><CalendarClock size={19}/></span><span>{tr("Expiring ≤ 30 days")}</span><strong>{expiring}</strong><small>{tr("As of ")}{shortDate(result?.asOf ?? "")}{tr(" · Bangkok")}</small></div>
      <div className="demo-kpi tenant-kpi-rent"><span className="kpi-icon"><Wallet size={19}/></span><span>{tr("Estimated monthly rent")}</span><strong>{compact.format(rent)} <em>{"THB"}</em></strong><small>{tr("Contract area × rate")}</small></div>
    </div>
    <div className="tenant-layout tenant-workspace">
      <section className="demo-card tenant-list">
        <h2 className="sr-only">{tr("Leases by space")}</h2>
        <div className="tenant-directory-filters">
          <label className="demo-search"><Search size={16}/><input type="search" aria-label={tr("Search tenants")} value={query} onChange={event => setQuery(event.target.value)} placeholder={tr("Search shop, tenant, space ID…")}/></label>
          <div className="tenant-filter-actions">
            <div className="tenant-expiry-filters" role="group" aria-label={tr("Filter by lease expiry")}>
              <button type="button" aria-pressed={expiry === null} onClick={() => setExpiry(null)}>{tr("All (")}{rows.length})</button>
              {expiryBands.map(band => <button key={band.end} type="button" className={`tenant-expiry ${band.tone}`} aria-pressed={expiry === band.end}
                onClick={() => setExpiry(band.end)}>{band.label} ({expiryCount(band.end)})</button>)}
            </div>
            <select aria-label={tr("Filter zoning")} value={zoning} onChange={event => setZoning(event.target.value)}>
              <option value="All zoning">{tr("All Zoning")}</option>
              {[...new Set(rows.flatMap(row => row.zoning ? [row.zoning] : []))].map(item => <option value={item} key={item}>{item}</option>)}
            </select>
          </div>
        </div>
        <div className="demo-table-wrap"><table className="demo-table commercial-table">
          <thead><tr><th>{tr("Space")}</th><th>{tr("Shop / Tenant")}</th><th>{tr("Location")}</th><th>{tr("Zoning")}</th><th className="numeric">{tr("Area")}</th><th className="numeric">{tr("Monthly rent")}</th><th>{tr("Expiry")}</th><th>
            <select className="tenant-status-filter" aria-label={tr("Filter contract status")} value={status} onChange={event => setStatus(event.target.value)}>
              <option value="All statuses">{tr("Status")}</option>
              {[...statuses, "Scheduled"].map(item => <option key={item} value={item}>{(item === "Pending" ? "On Process" : item)}</option>)}
            </select>
          </th></tr></thead>
          <tbody>{visibleRows.map(({ tenant, location, zoning: zone, monthlyRent, daysUntilEnd }) => <tr key={tenant.id} className={selected?.id === tenant.id ? "selected" : ""} onClick={() => setSelectedId(tenant.id)}>
            <td><button type="button" className="space-code" aria-pressed={selected?.id === tenant.id}>{tenant.spaceCode}</button></td>
            <td><span className="tenant-shop-cell"><TenantLogo tenant={{ ...tenant, logoDataUrl: logos.get(tenant.id) }} small zoning={zone}/><span><strong>{tenant.shopName}</strong><small>{tenant.tenantName}</small><small className="tenant-contract-number">{tenant.contractNumber}</small></span></span></td>
            <td className="nowrap">{location.building.replace(/^Terminal /, "T")} · {location.floor}</td><td><span className="tenant-zone">{(zone ?? tr("—"))}</span></td>
            <td className="numeric nowrap">{number(tenant.areaSqm)}{" m²"}</td><td className="numeric nowrap tenant-money">฿{number(monthlyRent)}</td>
            <td className="nowrap"><span className={`tenant-expiry ${expiryBand(daysUntilEnd)?.tone ?? (daysUntilEnd !== null && daysUntilEnd < 0 ? "critical" : "")}`} title={(tenant.endDate || undefined)}>
              {daysUntilEnd === null ? "—" : daysUntilEnd < 0 ? "Past due" : `${daysUntilEnd}d`}
            </span></td><td><span className={`contract-badge commercial-badge ${leasePhase(tenant, result?.asOf).toLowerCase()}`}>{(leasePhase(tenant, result?.asOf) === "Pending" ? "On Process" : leasePhase(tenant, result?.asOf))}</span></td>
          </tr>)}</tbody>
        </table>{!filtered.length && <div className="demo-empty">{(loading ? tr("Loading demo leases…") : tr("No tenants match these filters."))}</div>}</div>
        <nav className="tenant-pagination" aria-label={tr("Tenant pages")}><span>{(filtered.length ? (currentPage - 1) * 20 + 1 : 0)}–{Math.min(currentPage * 20, filtered.length)}{tr(" of ")}{filtered.length}{tr(" records · 20 per page")}</span><div><button className="demo-secondary" disabled={paging || currentPage <= 1} onClick={() => { setPage(currentPage - 1); setSelectedId(null); setPageResult(undefined); }} aria-label={tr("Previous tenant page")}><ChevronLeft size={15}/></button><span>{tr("Page ")}{currentPage} / {Math.max(1, Math.ceil(filtered.length / 20))}</span><button className="demo-secondary" disabled={paging || currentPage * 20 >= filtered.length} onClick={() => { setPage(currentPage + 1); setSelectedId(null); setPageResult(undefined); }} aria-label={tr("Next tenant page")}><ChevronRight size={15}/></button></div></nav>{pageError && <p className="demo-error" role="alert">{trFeedback(pageError)}</p>}
      </section>
      <aside className="demo-card tenant-detail" aria-label={tr("Selected lease")}>
        {selected && selectedRow ? <>
          <div className="tenant-inspector-heading">
            <TenantLogo tenant={selected} zoning={selectedRow.zoning}/>
            <div><h2>{selected.shopName}</h2><p>{selected.tenantName}{(selectedRow.zoning && ` · ${selectedRow.zoning}`)}</p></div>
            {selectedBand ?
              <span className={`tenant-expiry ${selectedBand.tone}`}>{selectedRow.daysUntilEnd}{"d left"}</span> :
              <span className={`contract-badge ${leasePhase(selected, result?.asOf).toLowerCase()}`}>{(leasePhase(selected, result?.asOf) === "Pending" ? "On Process" : leasePhase(selected, result?.asOf))}</span>}
          </div>
          <div className="tenant-inspector-body">
            <TenantStorefront key={photo?.url ?? "none"} photo={photo} location={`${selectedRow.location.building} · ${selectedRow.location.floor}`} onEditLogo={() => openEdit(selected)}/>
            <section className="tenant-summary">
              <h3>{tr("Lease summary")}</h3>
              <dl>
                <div><dt>{tr("Space ID")}</dt><dd>{selected.spaceCode}</dd></div>
                <div><dt>{tr("Contract no.")}</dt><dd>{selected.contractNumber || "—"}</dd></div>
                <div><dt>{tr("Lease term")}</dt><dd>{shortDate(selected.startDate)} – {shortDate(selected.endDate)}</dd></div>
                <div><dt>{tr("Space size")}</dt><dd>{number(selected.areaSqm)}{" m²"}</dd></div>
                <div><dt>{tr("Rent / month")}</dt><dd className="tenant-money">฿{number(selectedRow.monthlyRent)}</dd></div>
                <div><dt>{tr("Contact")}</dt><dd>{selected.contact || "—"}</dd></div>
                {!selectedSpace && <div><dt>{tr("Space status")}</dt><dd>{"Historical space"}</dd></div>}
                {selected.remark && <div><dt>{tr("Remark")}</dt><dd>{selected.remark}</dd></div>}
              </dl>
            </section>
            <section className="tenant-summary">
              <h3>{tr("Compliance & billing")}</h3>
              {selected.securityDeposit && <p>{selected.securityDeposit.status} · {number(selected.securityDeposit.amountThb)}{tr(" THB (")}{selected.securityDeposit.months}{tr(" months)")}</p>}
              {selectedRow.billing ? <dl>
                <div><dt>{tr("Sample deposit")}</dt><dd>{selectedRow.billing.deposit.status} ({selectedRow.billing.deposit.months}{" mo.)"}</dd></div>
                <div><dt>{tr("Last invoice")}</dt><dd>{selectedRow.billing.latestInvoice.number}<small>{selectedRow.billing.latestInvoice.status}</small></dd></div>
                <div><dt>{tr("Fire safety cert.")}</dt><dd>{(selectedRow.billing.fireSafetyValidUntil < (result?.asOf ?? "") ? "Expired" : "Valid through")} {shortDate(selectedRow.billing.fireSafetyValidUntil)}</dd></div>
              </dl> : <p>{tr("No sample billing or compliance records.")}</p>}
            </section>
          </div>
          <div className="tenant-inspector-actions">
            <Link className="demo-primary" href={`/tenants/${encodeURIComponent(selected.id)}`}><ArrowUpRight size={16}/>{tr(" Full Detail")}</Link>
            <button type="button" className="demo-secondary" onClick={() => openEdit(selected)}><Pencil size={15}/>{tr(" Edit Info")}</button>
            {selectedSpace?.visible && <Link className="demo-secondary" href={`/floor-plan${planLocationQuery(selectedRow.location)}#space=${encodeURIComponent(selectedSpace.id)}`}><MapIcon size={15}/>{tr(" View on Plan")}</Link>}
            <button type="button" className="demo-secondary" onClick={() => openRenew(selected)}><RefreshCw size={15}/>{tr(" Renew Lease")}</button>
            <button type="button" className="demo-secondary tenant-remove" aria-label={tr("Remove tenant")} disabled={removing} onClick={() => void remove(selected)}><Trash2 size={15}/>{tr(" Remove")}</button>
          </div>
        </> : <div className="demo-empty">{tr("Choose a lease from the table to see its details.")}</div>}
      </aside>
    </div>
    {notice && <div className="toast" role="status" onClick={() => setNotice("")}>{trFeedback(notice)}</div>}
    {form && <LeaseForm initial={form} source={renewSource} mode={renewSource ? "renew" : snapshot?.tenants.some(t => t.id === form.id) ? "update" : "create"} spaces={renewSource || form.id ? (selectedPlan?.blocks ?? []).map(space => ({ space, location: { building: selectedPlan!.meta.building, floor: selectedPlan!.meta.floor } })) : availableOptions} onSave={save} onClose={closeForm}/>}
    <span className="sr-only">{(result && !loading ? tr("Tenant data ready") : tr("Loading tenant data"))}</span>
  </DemoPageFrame>;
}

"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { BarChart3, LayoutDashboard, Map as MapIcon, Store, WalletCards, Wrench } from "lucide-react";
import DemoPageFrame from "@/components/DemoPageFrame";
import { useCommercialResource } from "@/lib/commercialClient";
import type { DashboardFilters, commercialDashboard } from "@/lib/commercialDashboard";
import { businessDate } from "@/lib/planDomain";

type Dashboard = ReturnType<typeof commercialDashboard>;
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const short = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const defaults = (): DashboardFilters => ({ query: "", building: "Terminal 2", floor: "main", zoning: "", spaceStatus: "", contractStatus: "", year: Number(businessDate().slice(0, 4)) });

function Metric({ title, value, unit, badge, children, tone = "" }: { title: string; value: string; unit?: string; badge: string; children: ReactNode; tone?: string }) {
  return <article className={`exec-card exec-metric ${tone}`}><div className="exec-metric-head"><h2>{title}</h2><span>{badge}</span></div><p><strong>{value}</strong><span>{unit}</span></p><small>{children}</small></article>;
}
function Heading({ title, note, href, link = "Full Report" }: { title: string; note?: string; href?: string; link?: string }) {
  return <div className="exec-heading"><div><h2>{title}</h2>{note && <p>{note}</p>}</div>{href && <Link href={href}>{link} →</Link>}</div>;
}
function RevenueTrend({ data }: { data: Dashboard["months"] }) {
  const max = Math.max(1, ...data.map(m => m.billedThb ?? 0)) * 1.15;
  const x = (i: number) => 46 + i * 42, y = (amount: number) => 142 - amount / max * 113;
  let path = "", previous = false;
  for (const [i, month] of data.entries()) { if (month.billedThb === null) { previous = false; continue; } path += `${previous ? "L" : "M"}${x(i)},${y(month.billedThb)} `; previous = true; }
  return <svg className="exec-revenue-chart" viewBox="0 0 540 174" role="img" aria-label="Recorded monthly billed revenue">
    {[0, 1, 2, 3].map(i => <g key={i}><line x1="46" x2="516" y1={y(max * i / 3)} y2={y(max * i / 3)}/><text x="36" y={y(max * i / 3) + 3} textAnchor="end">{short.format(max * i / 3)}</text></g>)}
    <path d={path} fill="none" stroke="#03a9f4" strokeWidth="2.5"/>
    {data.map((m, i) => <g key={m.period}><title>{m.period}: {m.billedThb === null ? "No recorded snapshot" : `${number.format(m.billedThb)} THB`} · {m.scopes}/{m.expectedScopes} scopes</title>
      {m.billedThb !== null ? <circle cx={x(i)} cy={y(m.billedThb)} r="3.5" fill="#03a9f4" stroke="white"/> : <text x={x(i)} y="136" textAnchor="middle">—</text>}
      <text x={x(i)} y="162" textAnchor="middle">{monthNames[i]}</text></g>)}
  </svg>;
}

export default function DashboardPage() {
  const [draftFilters, setFilters] = useState<DashboardFilters>(defaults);
  const filters = useMemo(() => draftFilters, [draftFilters]);
  const { result: dashboard, snapshot, admin, error, loading, retry } = useCommercialResource("dashboard", filters);
  const set = (key: keyof DashboardFilters, value: string | number) => setFilters(old => ({ ...old, [key]: value, ...(key === "building" ? { floor: "main" } : {}) }));
  const locations = dashboard?.options.locations ?? snapshot?.plans.map(p => p.meta) ?? [];
  const buildings = [...new Set(locations.map(l => l.building))];
  const floors = [...new Set(locations.filter(l => !filters.building || l.building === filters.building).map(l => l.floor))];
  const zones = new Map(admin.zones.map(z => [z.name, z]));
  const zoneOrder = ["F&B", "Retail", "Service", "Bank", "Lounge"];
  const zoning = [...(dashboard?.zoning ?? [])].sort((a, b) => (zoneOrder.indexOf(a.name) < 0 ? 99 : zoneOrder.indexOf(a.name)) - (zoneOrder.indexOf(b.name) < 0 ? 99 : zoneOrder.indexOf(b.name)));
  const maxUnits = Math.max(1, ...zoning.map(z => z.units));
  const value = (n: number | null | undefined, digits = true) => n === null || n === undefined ? "—" : (digits ? number : integer).format(n);
  const reportLink = (report: string) => "/reports?"+new URLSearchParams({ report, building: filters.building??"", floor:filters.floor??"all",year:String(filters.year),period:"year"});
  const historyLink = reportLink("revenue");
  const forecast = dashboard?.forecast;
  const vacancyPeriods = [{ label: "Q1 Avg", indices: [0, 1, 2] }, { label: "Q2 Avg", indices: [3, 4, 5] }, { label: "Q3 Avg", indices: [6, 7, 8] }, { label: "Oct", indices: [9] }, { label: "Nov", indices: [10] }, { label: "Dec", indices: [11] }];

  return <DemoPageFrame page="dashboard" title="Executive Dashboard" subtitle="Commercial Space Overview" icon={<LayoutDashboard size={17}/>} building={filters.building || "All Buildings"}
    action={<div className="workspace-toolbar-actions"><Link className="demo-secondary" href="/floor-plan"><MapIcon size={14}/>Open Floorplan</Link><Link className="demo-primary" href={reportLink("overview")}><BarChart3 size={14}/>View Reports</Link></div>}>
    <h1 className="sr-only">Executive Dashboard</h1>
    <section className="exec-card exec-filters" aria-label="Dashboard filters">
      <label className="exec-search">Search<input aria-label="Dashboard search" type="search" placeholder="Space ID, store name, tenant, contract..." value={filters.query} onChange={e => set("query", e.target.value)}/></label>
      <label>Building<select value={filters.building} onChange={e => set("building", e.target.value)}><option value="">All Buildings</option>{[...new Set(["Terminal 2", ...buildings])].map(b => <option key={b}>{b}</option>)}</select></label>
      <label>Floor<select value={filters.floor} onChange={e => set("floor", e.target.value)}><option value="main">All Main Floors (1–4)</option><option value="all">All Locations + Pier / Bus Gate</option>{floors.map(f => <option key={f}>{f}</option>)}</select></label>
      <label>Zoning<select value={filters.zoning} onChange={e => set("zoning", e.target.value)}><option value="">All Zoning</option>{(dashboard?.options.zonings ?? admin.zones.map(z => z.name)).map(z => <option key={z}>{z}</option>)}</select></label>
      <label>Space Status<select value={filters.spaceStatus} onChange={e => set("spaceStatus", e.target.value)}><option value="">All Status</option>{["Occupied", "Vacant", "On Process"].map(s => <option key={s}>{s}</option>)}</select></label>
      <label>Contract Status<select value={filters.contractStatus} onChange={e => set("contractStatus", e.target.value)}><option value="">All Contracts</option>{["Active", "Expiring", "Pending", "Expired"].map(s => <option key={s}>{s}</option>)}</select></label>
      <label>Revenue Year<select value={filters.year} onChange={e => set("year", Number(e.target.value))}>{(dashboard?.options.years ?? [filters.year!]).map(y => <option key={y}>{y}</option>)}</select></label>
      <button className="demo-secondary" type="button" onClick={() => setFilters(defaults())}>Reset</button>
    </section>
    {error && <div className="exec-card workspace-load-error"><span role="alert">{error}</span><button className="demo-secondary" onClick={retry}>Retry</button></div>}
    <div className="exec-state" aria-live="polite">{loading ? "Updating dashboard…" : error ? "Dashboard data unavailable · DEMO DATA" : `As of ${dashboard?.asOf ?? "—"} · DEMO DATA · ${dashboard?.readSources.join(", ") ?? ""}`}</div>
    <div className="exec-metrics" aria-busy={loading}>
      <Metric title="Occupancy Rate" value={dashboard ? `${value(dashboard.occupancy.rate)}%` : "—"} badge="Area based" tone="positive">{value(dashboard?.occupancy.occupiedSqm)} / {value(dashboard?.occupancy.rentableSqm)} Sqm · {dashboard?.occupancy.totalUnits ?? "—"} spaces</Metric>
      <Metric title="Recorded Revenue (YTD)" value={value(dashboard?.revenueYtd.amountThb, false)} unit="฿" badge={`${filters.year}`} >{dashboard?.revenueYtd.recordedMonths ?? 0} recorded months · through {dashboard?.revenueYtd.lastPeriod ?? "—"}</Metric>
      <Metric title="Average Rental Rate" value={value(dashboard?.averageRentalRate)} unit="฿/Sqm" badge="฿/Sqm/mo">Area-weighted fixed rent · current contracts</Metric>
      <Metric title="Expiring Contracts (≤ 90 Days)" value={value(dashboard?.expiringContracts, false)} unit="Contracts" badge="Action Req." tone="critical">{dashboard?.expiry.map(b => `${b.from ? `${b.from}–` : "≤"}${b.to}d: ${b.count}`).join(" · ") ?? "—"}</Metric>
    </div>
    <section className="exec-card exec-forecast">
      <Heading title="Monthly Commercial Revenue Forecast" note="Current contract fixed-rent estimate, grouped by store opening status" href={reportLink("zoning")} link="View Revenue Forecast Report"/>
      <div className="exec-forecast-grid">
        <article className="forecast-open"><div><h3>Opened Stores</h3><strong>{value(forecast?.opened.amountThb, false)} <small>฿/mo</small></strong><p>{forecast?.opened.contracts ?? 0} contracts · {forecast?.totalThb ? value(forecast.opened.amountThb / forecast.totalThb * 100) : 0}% of forecast</p></div><Store size={22}/></article>
        <article className="forecast-pending"><div><h3>Not Yet Opened / On Process</h3><strong>{value(forecast?.notOpened.amountThb, false)} <small>฿/mo</small></strong><p>{forecast?.notOpened.contracts ?? 0} contracts · pending / not-open status</p></div><Wrench size={22}/></article>
        <article className="forecast-total"><div><h3>Total Revenue Forecast</h3><strong data-testid="dashboard-forecast">{value(forecast?.totalThb, false)} <small>฿/mo</small></strong><p>{forecast?.contracts ?? 0} contracts · fixed rent estimate</p></div><WalletCards size={22}/></article>
      </div>
      <p className="exec-footnote">Unspecified opening status: {forecast?.unspecified.contracts ?? 0} contracts / {value(forecast?.unspecified.amountThb, false)} ฿/mo (included in total). Minimum guarantee / revenue share rules are not applied.</p>
    </section>
    <div className="exec-chart-grid">
      <section className="exec-card exec-chart-card"><Heading title="12-Month Revenue Trend" note={`${filters.year} · recorded DEMO billing (THB)`} href={historyLink}/>{dashboard && <RevenueTrend data={dashboard.months}/>}<p className="exec-footnote">Building / Floor / Year filters · missing months shown as —, not zero.</p></section>
      <section className="exec-card exec-chart-card"><Heading title="Space by Zoning" note="Current rentable spaces · colors follow Zone master" href="/reports#revenue-detail"/>
        <div className="exec-zone-chart" role="img" aria-label="Current space count by zoning">{zoning.map(z => <div key={z.name} className="exec-zone-column"><strong>{z.units}</strong><div style={{ height: `${Math.max(8, z.units / maxUnits * 112)}px`, background: zones.get(z.name)?.fill ?? "#dfe8f2", borderColor: zones.get(z.name)?.edge ?? "#63788d" }}/><span>{z.name}</span></div>)}</div>
        {dashboard && !zoning.length && <p className="exec-empty">No spaces match these filters.</p>}
      </section>
      <section className="exec-card exec-vacancy"><Heading title="12-Month Vacant Space Trend (Units / Sqm)" note={`Current ${value(dashboard?.vacant.areaSqm)} Sqm vacant (${dashboard?.vacant.units ?? 0} units) · ${value(dashboard?.vacant.inProcessSqm)} Sqm on process`} href={reportLink("vacancy")} link="Vacancy Report"/>
        <div className="exec-vacancy-grid">{vacancyPeriods.map(group => { const values = group.indices.map(i => dashboard?.months[i]).filter(m => m?.vacantSqm !== null && m?.vacantSqm !== undefined); return <article key={group.label}><span>{group.label}</span><strong>{values.length ? value(values.reduce((n, m) => n + m!.vacantSqm!, 0) / values.length, false) : "—"}<small> Sqm</small></strong><small>{values.length ? `${value(values.reduce((n, m) => n + m!.vacantUnits!, 0) / values.length, false)} units · ${values.length}/${group.indices.length} months` : "No snapshot"}</small></article>; })}</div>
      </section>
      <section className="exec-card exec-contracts"><Heading title="Contract Status & Expiry Alerts" note={`${dashboard?.contracts.total ?? 0} linked contract records · ${dashboard?.contracts.pending ?? 0} pending · ${dashboard?.contracts.expired ?? 0} expired`} href={reportLink("expiry")} link="Expiry Report"/>
        <div className="exec-contract-grid"><article><strong>{dashboard?.contracts.active ?? "—"}</strong><span>Active &gt; 90d / no date</span></article>{dashboard?.expiry.map((band, i) => <article key={band.to} className={`expiry-${i}`}><strong>{band.count}</strong><span>Expiring {band.from ? `${band.from}–${band.to}` : `≤ ${band.to}`}d</span></article>)}</div>
      </section>
    </div>
    {dashboard && <p className="exec-footnote">Current contract billing estimate ({dashboard.billingEstimate.month}): {value(dashboard.billingEstimate.amountThb)} THB/mo · {dashboard.billingEstimate.known}/{dashboard.billingEstimate.expected} complete contracts. Known subtotal {value(dashboard.billingEstimate.knownSubtotalThb)} THB; incomplete inputs are not a complete forecast. <Link href={reportLink("concession")}>Review financial terms →</Link></p>}
    <p className="exec-footnote exec-history-note">Historical panels use Building, Floor and Revenue Year only, as of the frozen DEMO source {dashboard?.historicalAsOf ?? "—"}. Confirmed imports replace matching space/month DEMO revenue; new months contain imported records only. Vacancy remains based on frozen snapshots. Other filters affect current indicators. Published plans drive current geometry; saved contracts and Zone master changes refresh this dashboard.</p>
  </DemoPageFrame>;
}

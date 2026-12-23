"use client";
import { dataNumberFormat } from "@/i18n/format";
import { useI18n } from "@/i18n/LanguageProvider";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { BarChart3, LayoutDashboard, Map as MapIcon, Store, WalletCards, Wrench } from "lucide-react";
import DemoPageFrame from "@/components/DemoPageFrame";
import { useCommercialResource } from "@/lib/commercialClient";
import type { DashboardFilters, commercialDashboard } from "@/lib/commercialDashboard";
import { businessDate } from "@/lib/planDomain";

type Dashboard = ReturnType<typeof commercialDashboard>;
const number = dataNumberFormat("en-US", { maximumFractionDigits: 2 });
const integer = dataNumberFormat("en-US", { maximumFractionDigits: 0 });
const short = dataNumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const defaults = (): DashboardFilters => ({ query: "", building: "Terminal 2", floor: "main", zoning: "", spaceStatus: "", contractStatus: "", year: Number(businessDate().slice(0, 4)) });

function Metric({ title, value, unit, badge, children, tone = "" }: { title: string; value: string; unit?: string; badge: string; children: ReactNode; tone?: string }) {


  return <article className={`exec-card exec-metric ${tone}`}><div className="exec-metric-head"><h2>{title}</h2><span>{badge}</span></div><p><strong>{value}</strong><span>{unit}</span></p><small>{children}</small></article>;
}
function Heading({ title, note, href, link }: { title: string; note?: string; href?: string; link?: string }) {


  const { t: tr } = useI18n();
  return <div className="exec-heading"><div><h2>{title}</h2>{note && <p>{note}</p>}</div>{href && <Link href={href}>{link ?? tr("Full Report")} →</Link>}</div>;
}
function RevenueTrend({ data }: { data: Dashboard["months"] }) {
 const { t: tr } = useI18n();

  const max = Math.max(1, ...data.map(m => m.billedThb ?? 0)) * 1.15;
  const x = (i: number) => 46 + i * 42, y = (amount: number) => 142 - amount / max * 113;
  let path = "", previous = false;
  for (const [i, month] of data.entries()) { if (month.billedThb === null) { previous = false; continue; } path += `${previous ? "L" : "M"}${x(i)},${y(month.billedThb)} `; previous = true; }
  return <svg className="exec-revenue-chart" viewBox="0 0 540 174" role="img" aria-label={tr("Recorded monthly billed revenue")}>
    {[0, 1, 2, 3].map(i => <g key={i}><line x1="46" x2="516" y1={y(max * i / 3)} y2={y(max * i / 3)}/><text x="36" y={y(max * i / 3) + 3} textAnchor="end">{short.format(max * i / 3)}</text></g>)}
    <path d={path} fill="none" stroke="#03a9f4" strokeWidth="2.5"/>
    {data.map((m, i) => <g key={m.period}><title>{m.period}: {(m.billedThb === null ? tr("No recorded snapshot") : `${number.format(m.billedThb)} THB`)} · {m.scopes}/{m.expectedScopes}{tr(" scopes")}</title>
      {m.billedThb !== null ? <circle cx={x(i)} cy={y(m.billedThb)} r="3.5" fill="#03a9f4" stroke="white"/> : <text x={x(i)} y="136" textAnchor="middle">—</text>}
      <text x={x(i)} y="162" textAnchor="middle">{monthNames[i]}</text></g>)}
  </svg>;
}

export default function DashboardPage() {
 const { t: tr, feedback: trFeedback } = useI18n();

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

  return <DemoPageFrame page="dashboard" title={tr("Executive Dashboard")} subtitle={tr("Commercial Space Overview")} icon={<LayoutDashboard size={17}/>} building={filters.building || "All Buildings"}
    action={<div className="workspace-toolbar-actions"><Link className="demo-secondary" href="/floor-plan"><MapIcon size={14}/>{tr("Open Floorplan")}</Link><Link className="demo-primary" href={reportLink("overview")}><BarChart3 size={14}/>{tr("View Reports")}</Link></div>}>
    <h1 className="sr-only">{tr("Executive Dashboard")}</h1>
    <section className="exec-card exec-filters" aria-label={tr("Dashboard filters")}>
      <label className="exec-search">{tr("Search")}<input aria-label={tr("Dashboard search")} type="search" placeholder={tr("Space ID, store name, tenant, contract...")} value={filters.query} onChange={e => set("query", e.target.value)}/></label>
      <label>{tr("Building")}<select value={filters.building} onChange={e => set("building", e.target.value)}><option value="">{tr("All Buildings")}</option>{[...new Set(["Terminal 2", ...buildings])].map(b => <option value={b} key={b}>{b}</option>)}</select></label>
      <label>{tr("Floor")}<select value={filters.floor} onChange={e => set("floor", e.target.value)}><option value="main">{tr("All Main Floors (1–4)")}</option><option value="all">{tr("All Locations + Pier / Bus Gate")}</option>{floors.map(f => <option value={f} key={f}>{f}</option>)}</select></label>
      <label>{tr("Zoning")}<select value={filters.zoning} onChange={e => set("zoning", e.target.value)}><option value="">{tr("All Zoning")}</option>{(dashboard?.options.zonings ?? admin.zones.map(z => z.name)).map(z => <option value={z} key={z}>{z}</option>)}</select></label>
      <label>{tr("Space Status")}<select value={filters.spaceStatus} onChange={e => set("spaceStatus", e.target.value)}><option value="">{tr("All Status")}</option>{["Occupied", "Vacant", "On Process"].map(s => <option value={s} key={s}>{s}</option>)}</select></label>
      <label>{tr("Contract Status")}<select value={filters.contractStatus} onChange={e => set("contractStatus", e.target.value)}><option value="">{tr("All Contracts")}</option>{["Active", "Expiring", "Pending", "Expired"].map(s => <option value={s} key={s}>{s}</option>)}</select></label>
      <label>{tr("Revenue Year")}<select value={filters.year} onChange={e => set("year", Number(e.target.value))}>{(dashboard?.options.years ?? [filters.year!]).map(y => <option value={y} key={y}>{y}</option>)}</select></label>
      <button className="demo-secondary" type="button" onClick={() => setFilters(defaults())}>{tr("Reset")}</button>
    </section>
    {error && <div className="exec-card workspace-load-error"><span role="alert">{trFeedback(error)}</span><button className="demo-secondary" onClick={retry}>{tr("Retry")}</button></div>}
    <div className="exec-state" aria-live="polite">{(loading ? tr("Updating dashboard…") : (error ? tr("Dashboard data unavailable · DEMO DATA") : tr("As of {0} · DEMO DATA · {1}", [dashboard?.asOf ?? "—", dashboard?.readSources.join(", ") ?? ""])))}</div>
    <div className="exec-metrics" aria-busy={loading}>
      <Metric title={tr("Occupancy Rate")} value={dashboard ? `${value(dashboard.occupancy.rate)}%` : "—"} badge={tr("Area based")} tone="positive">{value(dashboard?.occupancy.occupiedSqm)} / {value(dashboard?.occupancy.rentableSqm)}{tr(" Sqm · ")}{(dashboard?.occupancy.totalUnits ?? tr("—"))}{tr(" spaces")}</Metric>
      <Metric title={tr("Recorded Revenue (YTD)")} value={value(dashboard?.revenueYtd.amountThb, false)} unit="฿" badge={`${filters.year}`} >{(dashboard?.revenueYtd.recordedMonths ?? 0)}{tr(" recorded months · through ")}{(dashboard?.revenueYtd.lastPeriod ?? tr("—"))}</Metric>
      <Metric title={tr("Average Rental Rate")} value={value(dashboard?.averageRentalRate)} unit={"฿/Sqm"} badge="฿/Sqm/mo">{tr("Area-weighted fixed rent · current contracts")}</Metric>
      <Metric title={tr("Expiring Contracts (≤ 90 Days)")} value={value(dashboard?.expiringContracts, false)} unit={tr("Contracts")} badge={tr("Action Req.")} tone="critical">{(dashboard?.expiry.map(b => `${b.from ? `${b.from}–` : "≤"}${b.to}d: ${b.count}`).join(" · ") ?? tr("—"))}</Metric>
    </div>
    <section className="exec-card exec-forecast">
      <Heading title={tr("Monthly Commercial Revenue Forecast")} note={tr("Current contract fixed-rent estimate, grouped by store opening status")} href={reportLink("zoning")} link={tr("View Revenue Forecast Report")}/>
      <div className="exec-forecast-grid">
        <article className="forecast-open"><div><h3>{tr("Opened Stores")}</h3><strong>{value(forecast?.opened.amountThb, false)} <small>{"฿/mo"}</small></strong><p>{(forecast?.opened.contracts ?? 0)}{tr(" contracts · ")}{(forecast?.totalThb ? value(forecast.opened.amountThb / forecast.totalThb * 100) : 0)}{tr("% of forecast")}</p></div><Store size={22}/></article>
        <article className="forecast-pending"><div><h3>{tr("Not Yet Opened / On Process")}</h3><strong>{value(forecast?.notOpened.amountThb, false)} <small>{"฿/mo"}</small></strong><p>{(forecast?.notOpened.contracts ?? 0)}{tr(" contracts · pending / not-open status")}</p></div><Wrench size={22}/></article>
        <article className="forecast-total"><div><h3>{tr("Total Revenue Forecast")}</h3><strong data-testid="dashboard-forecast">{value(forecast?.totalThb, false)} <small>{"฿/mo"}</small></strong><p>{(forecast?.contracts ?? 0)}{tr(" contracts · fixed rent estimate")}</p></div><WalletCards size={22}/></article>
      </div>
      <p className="exec-footnote">{tr("Unspecified opening status: ")}{(forecast?.unspecified.contracts ?? 0)}{tr(" contracts / ")}{value(forecast?.unspecified.amountThb, false)}{tr(" ฿/mo (included in total). Minimum guarantee / revenue share rules are not applied.")}</p>
    </section>
    <div className="exec-chart-grid">
      <section className="exec-card exec-chart-card"><Heading title={tr("12-Month Revenue Trend")} note={tr("{0} · recorded DEMO billing (THB)", [filters.year])} href={historyLink}/>{dashboard && <RevenueTrend data={dashboard.months}/>}<p className="exec-footnote">{tr("Building / Floor / Year filters · missing months shown as —, not zero.")}</p></section>
      <section className="exec-card exec-chart-card"><Heading title={tr("Space by Zoning")} note={tr("Current rentable spaces · colors follow Zone master")} href="/reports#revenue-detail"/>
        <div className="exec-zone-chart" role="img" aria-label={tr("Current space count by zoning")}>{zoning.map(z => <div key={z.name} className="exec-zone-column"><strong>{z.units}</strong><div style={{ height: `${Math.max(8, z.units / maxUnits * 112)}px`, background: zones.get(z.name)?.fill ?? "#dfe8f2", borderColor: zones.get(z.name)?.edge ?? "#63788d" }}/><span>{z.name}</span></div>)}</div>
        {dashboard && !zoning.length && <p className="exec-empty">{tr("No spaces match these filters.")}</p>}
      </section>
      <section className="exec-card exec-vacancy"><Heading title={tr("12-Month Vacant Space Trend (Units / Sqm)")} note={tr("Current {0} Sqm vacant ({1} units) · {2} Sqm on process", [value(dashboard?.vacant.areaSqm), dashboard?.vacant.units ?? 0, value(dashboard?.vacant.inProcessSqm)])} href={reportLink("vacancy")} link={tr("Vacancy Report")}/>
        <div className="exec-vacancy-grid">{vacancyPeriods.map(group => { const values = group.indices.map(i => dashboard?.months[i]).filter(m => m?.vacantSqm !== null && m?.vacantSqm !== undefined); return <article key={group.label}><span>{group.label}</span><strong>{(values.length ? value(values.reduce((n, m) => n + m!.vacantSqm!, 0) / values.length, false) : tr("—"))}<small>{" Sqm"}</small></strong><small>{(values.length ? tr("{0} units · {1}/{2} months", [value(values.reduce((n, m) => n + m!.vacantUnits!, 0) / values.length, false), values.length, group.indices.length]) : tr("No snapshot"))}</small></article>; })}</div>
      </section>
      <section className="exec-card exec-contracts"><Heading title={tr("Contract Status & Expiry Alerts")} note={tr("{0} linked contract records · {1} pending · {2} expired", [dashboard?.contracts.total ?? 0, dashboard?.contracts.pending ?? 0, dashboard?.contracts.expired ?? 0])} href={reportLink("expiry")} link={tr("Expiry Report")}/>
        <div className="exec-contract-grid"><article><strong>{(dashboard?.contracts.active ?? tr("—"))}</strong><span>{tr("Active > 90d / no date")}</span></article>{dashboard?.expiry.map((band, i) => <article key={band.to} className={`expiry-${i}`}><strong>{band.count}</strong><span>{"Expiring "}{(band.from ? `${band.from}–${band.to}` : `≤ ${band.to}`)}{tr("d")}</span></article>)}</div>
      </section>
    </div>
    {dashboard && <p className="exec-footnote">{tr("Current contract billing estimate (")}{dashboard.billingEstimate.month}): {value(dashboard.billingEstimate.amountThb)}{tr(" THB/mo · ")}{dashboard.billingEstimate.known}/{dashboard.billingEstimate.expected}{tr(" complete contracts. Known subtotal ")}{value(dashboard.billingEstimate.knownSubtotalThb)}{tr(" THB; incomplete inputs are not a complete forecast. ")}<Link href={reportLink("concession")}>{tr("Review financial terms →")}</Link></p>}
    <p className="exec-footnote exec-history-note">{tr("Historical panels use Building, Floor and Revenue Year only, as of the frozen DEMO source ")}{(dashboard?.historicalAsOf ?? tr("—"))}{tr(". Confirmed imports replace matching space/month DEMO revenue; new months contain imported records only. Vacancy remains based on frozen snapshots. Other filters affect current indicators. Published plans drive current geometry; saved contracts and Zone master changes refresh this dashboard.")}</p>
  </DemoPageFrame>;
}

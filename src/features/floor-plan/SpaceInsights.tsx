"use client";
import { dataDateFormat } from "@/i18n/format";
import { useI18n } from "@/i18n/LanguageProvider";

import Image from "next/image";
import { CameraOff, Droplet, Fan, Snowflake, Zap } from "lucide-react";
import { useState } from "react";
import type { Tenant } from "@/lib/commercialDemo";
import type { ShopPhoto, SpaceInsights } from "@/lib/floorPlanMock";
import { changeSummary, type ContractHistoryEntry } from "@/lib/spaceContracts";
import type { SpaceChange } from "@/types/editor";
import { DetailRows } from "./SpaceDetails";
import { formatDate, money, quantity } from "./spaceData";

const monthLabel = dataDateFormat("en-GB", { month: "short", timeZone: "UTC" });
const utilityTypes = {
  power: { icon: Zap, color: "#c64442", stroke: "3 2" },
  water: { icon: Droplet, color: "#007bb5", stroke: undefined },
  cooling: { icon: Snowflake, color: "#14745d", stroke: "6 2" },
  exhaust: { icon: Fan, color: "#bd6015", stroke: undefined },
};

export function ShopPreview({ photo }: { photo?: ShopPhoto }) {
 const { t: tr } = useI18n();

  const [failed, setFailed] = useState(false);
  if (!photo || failed) return <div className="floor-photo-empty"><CameraOff size={20}/>{tr("No storefront photo")}</div>;
  return <figure className="floor-photo">
    <Image src={photo.url} alt={photo.alt} width={960} height={540} unoptimized onError={() => setFailed(true)}/>
    <figcaption><strong>{tr("Sample storefront")}</strong><span><a href={photo.sourceUrl} target="_blank" rel="noreferrer">{photo.author}</a> · <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a></span></figcaption>
  </figure>;
}

export function RevenuePanel({ revenue = [], tenant }: { revenue?: SpaceInsights["revenue"]; tenant?: Tenant }) {
 const { t: tr } = useI18n();

  const ordered = [...revenue].sort((a, b) => a.period.localeCompare(b.period));
  const year = ordered.at(-1)?.period.slice(0, 4);
  const yearRecords = ordered.filter(record => record.period.startsWith(year ?? ""));
  const total = yearRecords.reduce((sum, record) => sum + record.amountThb, 0);
  const chart = ordered.slice(-12);
  const max = Math.max(1, ...chart.map(record => record.amountThb));
  const monthlyRent = tenant ? money.format(tenant.areaSqm * tenant.rentalRate) : null;
  return <>
    {year && <div className="floor-metrics"><div><span>{tr("Monthly average")}</span><strong>{money.format(total / yearRecords.length)}</strong></div><div><span>{year}{tr(" YTD · Demo")}</span><strong>{money.format(total)}</strong></div></div>}
    {tenant && <section className="floor-inset"><h3>{tr("Contract Rent Estimate")}</h3><DetailRows rows={[
      ["Rental rate", `${money.format(tenant.rentalRate)} / sqm`], ["Area", `${quantity.format(tenant.areaSqm)} sqm`], ["Monthly rent", monthlyRent],
    ]}/></section>}
    {chart.length ? <section className="floor-inset"><h3>{tr("Monthly Revenue · Demo")}</h3>
      <ul className="floor-revenue-chart" aria-label={tr("Monthly revenue in Thai baht")}>
        {chart.map(record => <li key={record.period} title={`${record.period}: ${money.format(record.amountThb)}`}>
          <span className="sr-only">{record.period}: {money.format(record.amountThb)}</span>
          <span aria-hidden="true" className="floor-revenue-bar"><i style={{ height: `${100 * record.amountThb / max}%` }}/></span>
          <span aria-hidden="true">{monthLabel.format(new Date(`${record.period}-01T00:00:00Z`))}</span>
        </li>)}
      </ul>
    </section> : <p className="floor-card-note">{tr("No demo revenue entries for this space.")}</p>}
  </>;
}

export function UtilityPanel({ utility }: { utility?: SpaceInsights["utility"] }) {
 const { t: tr } = useI18n();

  if (!utility?.systems.length) return <p className="floor-card-note">{tr("No utility records for this space.")}</p>;
  return <>
    {utility.widthM && utility.lengthM ? <section className="floor-inset">
      <h3>{tr("Systems Layout · ")}{quantity.format(utility.widthM)} × {quantity.format(utility.lengthM)}{" m"}</h3>
      <div className="floor-system-diagram">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={tr("Example utility routes within the space")}>
          <rect x="3" y="3" width="94" height="94" fill="#f8fbfe" stroke="#204762" strokeWidth="1.35" vectorEffect="non-scaling-stroke"/>
          {utility.systems.map(system => <polyline key={system.reference} fill="none" stroke={utilityTypes[system.kind].color} strokeDasharray={utilityTypes[system.kind].stroke}
            strokeWidth="1.65" vectorEffect="non-scaling-stroke" points={system.route.map(point => point.join(",")).join(" ")}/>)}
        </svg>
        <ul>{utility.systems.map(system => <li key={system.reference}><i style={{ background: utilityTypes[system.kind].color }}/>{system.name}</li>)}</ul>
      </div>
    </section> : <p className="floor-card-note">{tr("Imported meter readings · No surveyed utility layout available.")}</p>}
    <ul className="floor-system-list">{utility.systems.map(system => {
      const { icon: Icon, color } = utilityTypes[system.kind];
      return <li key={system.reference}><Icon size={17} style={{ color }} aria-hidden="true"/><div><strong>{system.name}</strong>
        <small>{system.reference}{(system.reading !== null && ` · ${quantity.format(system.reading)} ${system.unit ?? ""}`)}</small>
        {system.readings && <small>{system.readings.at(-1)?.date} · {system.readings.length}{tr(" imported readings")}{(system.readings.length > 1 && ["power","water"].includes(system.kind) ? tr(" · Latest consumption: {0} {1}", [quantity.format(system.readings.at(-1)!.reading-system.readings.at(-2)!.reading), system.unit]) : tr(" · No calculated consumption"))}</small>}
        {system.readings && <details><summary>{tr("Reading history")}</summary>{system.readings.map(r=><small key={r.date}>{r.date}: {quantity.format(r.reading)} {system.unit}</small>)}</details>}</div>
        <span className="floor-system-status" data-system-status={system.status}>{system.status}</span>
      </li>;
    })}</ul>
  </>;
}

export function HistoryPanel({ entries }: { entries: ContractHistoryEntry[] }) {
 const { t: tr } = useI18n();

  if (!entries.length) return <p className="floor-card-note">{tr("No lease records for this space.")}</p>;
  return <section className="floor-inset"><h3>{tr("Contract History")}</h3>
    <ul className="floor-lease-history">{entries.map(({ record, contractSpaceId, currentSpaceIds, history }) => <li key={record.id}>
      <div><strong>{record.tenantName}</strong><strong className="floor-history-rent">{money.format(record.monthlyRentThb)}{" / mo"}</strong></div>
      <small>{formatDate(record.startDate)} – {formatDate(record.endDate)}{record.contractNumber && ` · ${record.contractNumber}`}</small>
      <small>{tr("Space ID at signing: ")}{contractSpaceId}{tr(" · Current Space ID: ")}{(currentSpaceIds.join(", ") || tr("—"))}</small>
      {history.map(change => <small key={change.id}>{changeSummary(change)} · {formatDate(change.occurredAt)} · {change.actor} · {change.reason}</small>)}
    </li>)}</ul>
  </section>;
}

export function SpaceMovementHistory({ changes }: { changes: SpaceChange[] }) {
 const { t: tr } = useI18n();

  if (!changes.length) return null;
  return <section className="floor-inset"><h3>{tr("Merge / Split History")}</h3>
    <ul className="floor-lease-history">{changes.map(change => <li key={change.id}>
      <strong>{changeSummary(change)}</strong>
      <small>{formatDate(change.occurredAt)} · {change.actor} · {change.reason}</small>
    </li>)}</ul>
  </section>;
}

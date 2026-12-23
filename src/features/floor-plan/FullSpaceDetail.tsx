"use client";
import { useI18n } from "@/i18n/LanguageProvider";

import Link from "next/link";
import { ArrowLeft, CalendarDays, FileText, MapPin, Receipt, Store } from "lucide-react";
import { useEffect } from "react";
import AppChrome from "@/components/AppChrome";
import { useCommercialDemo } from "@/hooks/useCommercialDemo";
import { useFloorPlanMock } from "@/hooks/useFloorPlanMock";
import { locationId, planLocationQuery, type PlanLocation } from "@/lib/floorPlanApi";
import { leaseOperational } from "@/lib/leaseLifecycle";
import { spaceCodeKey } from "@/lib/commercialDemo";
import { contractHistory, floorContracts } from "@/lib/spaceContracts";
import { knownSpaces, spaceHistory, traceSpace } from "@/lib/spaceLineage";
import { LeaseFacts, SpaceContractAction, SpaceFacts, SpaceIdentity } from "./SpaceDetails";
import { HistoryPanel, RevenuePanel, ShopPreview, SpaceMovementHistory, UtilityPanel } from "./SpaceInsights";

export default function FullSpaceDetail({ spaceId, planLocation, tenantId }: { spaceId: string; planLocation: PlanLocation; tenantId?: string }) {
 const { t: tr } = useI18n();

  const { building, floor } = planLocation;
  const { document: plan, tenants, admin, ready, reload } = useCommercialDemo(building, floor,tenantId ? "draft" : "published");
  const mock = useFloorPlanMock(locationId(building), locationId(floor),Boolean(plan.meta.locationId&&plan.blocks.some(b=>b.id.startsWith(plan.meta.locationId!))),plan);
  const space = Array.from(knownSpaces(plan).values()).find(block => block.id === spaceId || spaceCodeKey(block.spaceCode) === spaceCodeKey(spaceId));
  const active = space && plan.blocks.some(block => block.id === space.id && block.visible);
  const records = space ? tenants.filter(item => [item.spaceCode,...(item.spaceCodes??[])].some(code=>traceSpace(plan,code).currentSpaces.some(b=>b.id===space.id)||spaceCodeKey(code)===spaceCodeKey(space.spaceCode))) : [];
  const tenant = (tenantId ? tenants.find(t => t.id === tenantId) : records.find(record => leaseOperational(record))) ?? records[0];
  const insights = mock?.spaces.find(item => item.spaceId === space?.id);
  const contracts = space ? contractHistory(plan, floorContracts(plan, tenants, mock), space.spaceCode) : [];
  const lineage = space && spaceHistory(plan, space.spaceCode);
  const backTo = space && traceSpace(plan, space.spaceCode).currentSpaces[0];
  const photo = space && mock?.photos[insights?.photoId ?? mock.photoByZoning[space.zoning]];
  const location = `${plan.meta.building} · ${plan.meta.floor}`;
  const facilities = plan.facilities?.filter(item => item.floorId === plan.meta.floor) ?? [];
  useEffect(() => {
    if (!ready) return;
    const section = window.location.hash.slice(1);
    if (["revenue", "utility", "history"].includes(section)) window.document.getElementById(section)?.scrollIntoView();
  }, [ready, mock, spaceId, building, floor]);

  return <main className="app floor-workspace floor-detail-page">
    <AppChrome active={tenantId ? "tenants" : "viewer"} location={plan.meta} building={plan.meta.building}/>
    {!tenantId&&ready&&plan.meta.readSource==="unpublished"&&<p className="demo-banner" role="status">{tr("No effective published revision for this location.")}</p>}
    <header className="floor-page-bar floor-detail-bar">
      <Link className="demo-secondary" href={tenantId ? "/tenants" : `/floor-plan${planLocationQuery(planLocation)}${backTo ? `#space=${encodeURIComponent(backTo.id)}` : ""}`}><ArrowLeft size={16}/>{(tenantId ? tr("Back to Tenants") : tr("Back to Floor Plan"))}</Link>
      <div className="floor-page-title"><h1>{tr("Full Space Detail")}{ready && space ? ` · ${space.spaceCode}` : ""}</h1><span className="floor-location">{location}</span></div>
      {ready && space && (active || tenant) && <SpaceContractAction key={location + space.id} space={space} tenant={tenant} location={planLocation} defaultRate={admin.defaultRate} refresh={reload}/>}
    </header>
    {!ready ? <p className="floor-detail-message" role="status">{tr("Loading space details…")}</p> : !space ? <p className="floor-detail-message" role="status">{tr("This space is unavailable on the current floor plan.")}</p> :
      <div className="floor-detail-grid">
        <section className="floor-card floor-detail-card">
          <SpaceIdentity space={space} tenant={tenant}/>
          <ShopPreview key={photo?.url ?? "no-photo"} photo={photo}/>
          <div className="floor-location-panel"><MapPin size={25}/><div><strong>{location}</strong><p>{tr("Space ")}{space.spaceCode} · {space.zoning}</p></div></div>
          {tenant?.remark && <p className="floor-card-note">{tenant.remark}</p>}
        </section>
        <section id="revenue" className="floor-card floor-detail-card floor-insights-card">
          <h2><Receipt size={19}/>{tr("Revenue Overview")}</h2>
          <RevenuePanel revenue={insights?.revenue} tenant={tenant}/>
        </section>
        <section id="utility" className="floor-card floor-detail-card floor-insights-card">
          <h2><MapPin size={19}/>{tr("Utility Systems")}</h2>
          <UtilityPanel utility={insights?.utility}/>
          <h3 className="floor-facility-heading">{tr("Floor Facilities")}</h3>
          {facilities.length ? <ul className="floor-facilities">{facilities.map(item => <li key={item.id}><strong>{item.name}</strong>{item.details && <span>{item.details}</span>}</li>)}</ul>
            : <p className="floor-card-note">{tr("No facilities are marked on this floor.")}</p>}
        </section>
        <section className="floor-card floor-detail-card">
          <h2><Store size={19}/>{tr("Space Detail")}</h2>
          <SpaceFacts space={space} tenant={tenant} location={location}/>
          {space.notes && <p className="floor-card-note">{space.notes}</p>}
          {space.tags.length > 0 && <ul className="floor-tags" aria-label={tr("Space tags")}>{space.tags.map((tag, index) => <li key={`${tag}-${index}`}>{tag}</li>)}</ul>}
        </section>
        <section className="floor-card floor-detail-card floor-detail-card-with-actions">
          <h2><FileText size={19}/>{tr("Contract & Rent Calculation")}</h2>
          {tenant ? <><LeaseFacts tenant={tenant} total/><div className="floor-detail-actions"><Link className="demo-primary" href={`/tenants/${encodeURIComponent(tenant.id)}/contract`}>{tr("View Contract & PDF Attachment")}</Link></div></> : <p className="floor-card-note">{tr("No contract is linked to this space.")}</p>}
        </section>
        <section id="history" className="floor-card floor-detail-card floor-insights-card floor-detail-card-with-actions">
          <h2><CalendarDays size={19}/>{tr("Lease History")}</h2>
          {lineage && !active && <p className="floor-card-note">{(lineage.status === "merged" ? tr("Merged space") : tr("Superseded space"))}{tr(" · Current Space ID: ")}{(lineage.currentSpaceIds.join(", ") || tr("—"))}</p>}
          <SpaceMovementHistory changes={lineage?.history ?? []}/>
          <HistoryPanel entries={contracts}/>{tenant && <div className="floor-detail-actions"><Link className="demo-secondary" href={`/tenants/${encodeURIComponent(tenant.id)}/history`}>{tr("View Full Lease History →")}</Link></div>}
        </section>
      </div>}
    <footer className="floor-footer"><span>{tr("DEMO DATA · Browser local workspace")}</span></footer>
  </main>;
}

"use client";
import { useI18n } from "@/i18n/LanguageProvider";

import { useId, useMemo, useState } from "react";
import { Focus, Maximize, Minus, Plus } from "lucide-react";
import FacilityTile from "./FacilityTile";
import { hexShade, pathData } from "@/lib/geometry";
import { blockOutline, planExtrusion } from "@/lib/planExtrusion";
import { planSurfaceLayers } from "@/lib/planSurfaceLayers";
import { spaceLabelLayout } from "@/lib/spaceLabelLayout";
import { worldSpaceBoundary } from "@/lib/spaceCollision";
import { backgroundPlacement, legacyCanvas, planBounds, planFrame, spaceExtent } from "@/lib/planView";
import type { Tenant } from "@/lib/commercialDemo";
import type { Block, DocumentData } from "@/types/editor";
import { daysUntilExpiry, displayedStatus } from "./spaceData";
import type { AlertRule, Zone } from "@/lib/adminMaster";
import { usePlanViewport } from "./usePlanViewport";

function SpaceBody({ block, zone, walls, onSelect, onHover }: {
  block: Block; zone?: Zone; walls?: ReturnType<typeof planExtrusion>["walls"];
  onSelect: (id: string) => void; onHover: (id: string | null) => void;
}) {

  const { fill, edge } = zone ?? { fill: block.fillColor, edge: block.borderColor };
  const g = block.geometry;
  return <g className="floor-map-body" data-space-id={block.id} data-part={walls ? "wall" : "ground"} aria-hidden="true"
    transform={`translate(${g.x} ${g.y}) rotate(${g.rotation})`} onClick={event => {
      onSelect(block.id);
      event.currentTarget.ownerSVGElement?.querySelector<SVGGElement>(`.floor-map-tile[data-space-id="${CSS.escape(block.id)}"]`)?.focus({ preventScroll: true });
    }}
    onPointerEnter={() => onHover(block.id)} onPointerLeave={() => onHover(null)}>
    <title>{block.drawingCode ?? block.spaceCode} · {block.name}</title>
    {walls ? walls.map(wall => <path className="floor-map-wall" key={wall.d} d={wall.d} fill={hexShade(fill, wall.shade)} stroke={edge} strokeOpacity={0.55} strokeWidth={0.65} strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>) :
      <path className="floor-map-footprint" d={pathData(blockOutline(g))} fill={edge} fillOpacity={0.18} stroke="none"/>}
  </g>;
}

function SpaceTile({ block, tenant, zone, alerts, selected, hovered, defaultDepth, onSelect }: {
  block: Block; tenant?: Tenant; zone?: Zone; alerts: AlertRule[]; selected: boolean; hovered: boolean; defaultDepth: number; onSelect: () => void;
}) {

  const g = block.geometry;
  const status = displayedStatus(block, tenant);
  const { fill, edge } = zone ?? { fill: block.fillColor, edge: block.borderColor };
  const label = `${block.spaceCode} · ${tenant?.shopName || block.name} · ${status}`;
  const days = daysUntilExpiry(tenant);
  const expiryColor = days === null || days < 0 ? null : alerts.find(rule => days <= rule.days)?.color;
  const { footprint, lift } = planExtrusion(block, defaultDepth);
  const displayCode = block.drawingCode ?? block.spaceCode;
  const marker = Math.min(g.width, g.height) * 0.14;
  const markerX = g.width - marker * 1.5, markerY = marker * 1.5, markerRadius = marker * .82;
  const labelClip = useId();
  const labelLayout = useMemo(() => spaceLabelLayout(g, displayCode, expiryColor ? [{
    left: markerX - markerRadius * 1.15, top: markerY - markerRadius * 1.15,
    right: markerX + markerRadius * 1.15, bottom: markerY + markerRadius * 1.15,
  }] : []), [g, displayCode, expiryColor, markerX, markerY, markerRadius]);
  return <g className="floor-map-tile" data-space-id={block.id} data-selected={selected} data-hovered={hovered} role="button" tabIndex={0} aria-label={label} aria-pressed={selected}
    transform={`translate(${g.x} ${g.y}) rotate(${g.rotation})`} onClick={onSelect}
    onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(); } }}>
    <title>{label}</title>
    <defs><clipPath id={labelClip}><path d={footprint}/></clipPath></defs>
    <g transform={`translate(${lift.x} ${lift.y})`}>
      <path className="floor-map-face" d={footprint} fill={fill} fillOpacity={1} stroke="#fff" strokeWidth={0.8} strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
      <path className="floor-map-interaction-outline" d={footprint} fill="none" stroke={edge} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
      {expiryColor && <circle pointerEvents="none" cx={markerX} cy={markerY} r={markerRadius} fill={expiryColor} stroke="#fff" strokeWidth="1" vectorEffect="non-scaling-stroke"/>}
      {block.labelVisible && labelLayout.fontSize > 0 && <text className="floor-map-text" clipPath={`url(#${labelClip})`} textAnchor="middle" dominantBaseline="central" x={labelLayout.x} y={labelLayout.y} fontSize={labelLayout.fontSize}>{displayCode}</text>}
    </g>
  </g>;
}

export default function FloorPlanMap({ plan, blocks, tenants, zones, alerts, selected, onSelect, onLocate }: {
  plan: DocumentData; blocks: Block[]; tenants: Map<string, Tenant>; selected?: Block;
  zones: ReadonlyMap<string, Zone>; alerts: AlertRule[];
  onSelect: (id: string) => void; onLocate: (id: string) => void;
}) {
 const { t: tr } = useI18n();

  const grid = useId();
  const hint = useId();
  const [hoveredBody, setHoveredBody] = useState<string | null>(null);
  const world = plan.canvas ?? legacyCanvas;
  const frame = useMemo(() => planFrame(plan), [plan]);
  const bounds = useMemo(() => frame.points || (plan.background?.visible && plan.background.realSizeM) ? planBounds(frame) : world, [frame, plan.background, world]);
  const { surface, size, view, dragging, locate, changeZoom, reset, zoomPercent, canZoomIn, canZoomOut, handlers } = usePlanViewport(bounds);
  const bg = plan.background;
  const hasFacilities = plan.facilities?.some(item => item.floorId === plan.meta.floor);
  const placement = bg && backgroundPlacement(bg, world);
  const gridSize = world.width / 75;
  const defaultDepth = world.width / 300;
  const selectionAnchor = useMemo(() => {
    if (!selected || !blocks.some(block => block.id === selected.id)) return null;
    const points = worldSpaceBoundary(selected.geometry);
    const top = points.reduce((highest, point) => point.y < highest.y ? point : highest);
    // Prefer a real horizontal roof edge; irregular/rotated outlines use their highest point.
    const edge = points.map((point, index) => [point, points[(index + 1) % points.length]])
      .filter(([a, b]) => Math.abs(a.y - top.y) < 1e-5 && Math.abs(b.y - top.y) < 1e-5)
      .sort(([a, b], [c, d]) => Math.abs(d.x - c.x) - Math.abs(b.x - a.x))[0];
    const anchor = edge ? { x: (edge[0].x + edge[1].x) / 2, y: top.y } : top;
    const { lift } = planExtrusion(selected, defaultDepth);
    const angle = selected.geometry.rotation * Math.PI / 180;
    return { x: anchor.x + lift.x * Math.cos(angle) - lift.y * Math.sin(angle),
      y: anchor.y + lift.x * Math.sin(angle) + lift.y * Math.cos(angle) };
  }, [selected, blocks, defaultDepth]);
  const scene = useMemo(() => planSurfaceLayers(blocks, defaultDepth), [blocks, defaultDepth]);
  const locateSpace = (id: string) => {
    const block = blocks.find(item => item.id === id);
    if (!block) return;
    locate(spaceExtent(block));
    onLocate(id);
  };

  return <>
    <header className="floor-map-heading">
      <h2>{plan.meta.building} · {plan.meta.floor}</h2>
      <div className="floor-space-controls" role="group" aria-label={tr("Plan navigation")}>
        <label className="floor-select"><span>{tr("Space")}</span><select aria-label={tr("Find a space")} value={selected?.id ?? ""} disabled={!blocks.length} onChange={event => locateSpace(event.target.value)}>
          <option value="" disabled>{tr("Find a space…")}</option>
          {blocks.map(block => <option key={block.id} value={block.id}>{block.spaceCode} · {tenants.get(block.spaceCode.toLowerCase())?.shopName || block.name}</option>)}
        </select></label>
        <button type="button" className="demo-secondary floor-locate" disabled={!selected} onClick={() => selected && locateSpace(selected.id)}><Focus size={15}/>{tr("Locate")}</button>
      </div>
    </header>
    <div className="floor-map-stage">
    <span id={hint} className="floor-map-hint">{tr("Scroll or pinch to zoom · Drag to move")}</span>
    <svg ref={surface} className="floor-map" data-dragging={dragging} aria-label={tr("Interactive floor plan")} aria-describedby={hint} tabIndex={0} viewBox={`0 0 ${size.width} ${size.height}`} {...handlers}>
      <defs><pattern id={grid} width={gridSize} height={gridSize} patternUnits="userSpaceOnUse"><path d={`M ${gridSize} 0 H 0 V ${gridSize}`} fill="none" stroke="#dce8f1" strokeWidth="1" vectorEffect="non-scaling-stroke"/></pattern></defs>
      <g data-testid="floor-plan-camera" transform={`translate(${view.pan.x} ${view.pan.y}) scale(${view.zoom})`}>
      {frame.points ? <path d={pathData(frame.points)} transform={`translate(${frame.origin.x} ${frame.origin.y})`} fill={`url(#${grid})`} stroke="#6b9bb9" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>
        : <rect width={world.width} height={world.height} rx={gridSize} fill={`url(#${grid})`} stroke="#cfdeeb" strokeWidth="1" vectorEffect="non-scaling-stroke"/>}
      {bg?.visible && bg.dataUrl && placement && <image href={bg.dataUrl} opacity={bg.opacity * 0.52} width={placement.width} height={placement.height}
        x={-placement.offsetX} y={-placement.offsetY} preserveAspectRatio="none"
        transform={`translate(${placement.origin.x + bg.x} ${placement.origin.y + bg.y}) rotate(${bg.rotation})`}/>}
      {plan.facilities?.filter(item => item.floorId === plan.meta.floor).map(item => <FacilityTile key={item.id} item={item} defaultDepth={defaultDepth} zoom={view.zoom}/>)}
      {scene.blocks.map(block => <SpaceBody key={block.id} block={block} zone={zones.get(block.zoning)} onSelect={onSelect} onHover={setHoveredBody}/>)}
      {scene.layers.map(layer => <g key={layer.depth} data-testid="floor-plan-height-layer" data-depth={layer.depth}>
        {layer.wallBands.map(band => <SpaceBody key={band.block.id} block={band.block} zone={zones.get(band.block.zoning)} walls={band.walls} onSelect={onSelect} onHover={setHoveredBody}/>)}
        {layer.roofs.map(block => <SpaceTile key={block.id} block={block} tenant={tenants.get(block.spaceCode.toLowerCase())} zone={zones.get(block.zoning)} alerts={alerts} selected={block.id === selected?.id}
          hovered={hoveredBody === block.id} defaultDepth={defaultDepth} onSelect={() => onSelect(block.id)}/>)}
      </g>)}
      {selectionAnchor && <g className="floor-map-selection-marker" data-testid="floor-plan-selection-marker" data-space-id={selected?.id}
        aria-hidden="true" pointerEvents="none" transform={`translate(${selectionAnchor.x} ${selectionAnchor.y}) scale(${1 / view.zoom})`}>
        <path d="M 0 0 C -3 -4 -12 -13 -12 -20 A 12 12 0 1 1 12 -20 C 12 -13 3 -4 0 0 Z" fill="#03a9f4" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round"/>
        <circle cx="0" cy="-20" r="4.5" fill="#fff"/>
      </g>}
      </g>
    </svg>
    {!blocks.length && <p className={`floor-map-empty${hasFacilities ? " floor-map-facilities-only" : ""}`} role="status">
      {(plan.blocks.length ? tr("No spaces match these filters.") : (hasFacilities ? tr("Facilities shown · no rental spaces on this floor.") : tr("No spaces have been added to this floor yet.")))}
    </p>}
    <div className="floor-map-controls" aria-label={tr("Map zoom")}>
      <button type="button" aria-label={tr("Zoom out")} disabled={!canZoomOut} onClick={() => changeZoom(1 / 1.4)}><Minus size={17}/></button>
      <output aria-label={tr("Zoom level")}>{zoomPercent}%</output>
      <button type="button" aria-label={tr("Zoom in")} disabled={!canZoomIn} onClick={() => changeZoom(1.4)}><Plus size={17}/></button>
      <button type="button" onClick={reset}><Maximize size={14}/>{tr("Fit")}</button>
    </div>
    </div>
  </>;
}

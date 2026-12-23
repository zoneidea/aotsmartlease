"use client";

import type { Facility } from "@/types/editor";
import { facilityPresentation } from "@/lib/facilityPresentation";
import { facilitySymbols } from "@/lib/facilitySymbols";
import { hexShade } from "@/lib/geometry";

function Badge({ item, x, y, width, height, color }: { item: Facility; x: number; y: number; width: number; height: number; color: string }) {
  const glyph = Math.min(width, height) * .72;
  return <g data-testid="facility-icon-badge">
    <rect className="facility-badge-frame" x={x - width / 2} y={y - height / 2} width={width} height={height} rx={Math.min(width, height) * .17}
      fill={color} stroke="#fff" strokeWidth="1.4" vectorEffect="non-scaling-stroke"/>
    <svg x={x - glyph / 2} y={y - glyph / 2} width={glyph} height={glyph} viewBox="0 0 24 24" overflow="visible" aria-hidden="true">
      <path d={facilitySymbols[item.iconType].path} fill="none" stroke="#fff" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  </g>;
}

export default function FacilityTile({ item, defaultDepth, zoom }: { item: Facility; defaultDepth: number; zoom: number }) {
  const { footprint, walls, lift, fill, edge, badge, color } = facilityPresentation(item, defaultDepth);
  const hasOutline = !!(item.shape || item.boundary);
  return <g data-testid="viewer-facility" data-facility-id={item.id} data-elevation-pct={item.elevationPct ?? 100}
    transform={`translate(${item.x} ${item.y}) rotate(${item.rotation})`} pointerEvents="none">
    <title>{item.name}{item.details ? ` · ${item.details}` : ""}</title>
    {walls.length > 0 && <path d={footprint} fill={fill} fillOpacity=".12"/>}
    {walls.map(wall => <path className="facility-wall" key={wall.d} d={wall.d} fill={hexShade(fill, wall.shade)} stroke={edge} strokeOpacity=".5" strokeWidth=".65" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>)}
    <g data-testid="viewer-facility-roof" transform={`translate(${lift.x} ${lift.y})`}>
      {hasOutline && <g data-testid={item.shape ? "viewer-facility-shape" : "viewer-facility-boundary"}>
        <title>{item.name}{item.details ? ` · ${item.details}` : ""}</title>
        <path d={footprint} fill={fill} fillOpacity={item.shape?.opacity ?? .75} stroke={edge} strokeWidth="1.3" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
        {item.shape && item.labelVisible && <text x={item.width / 2} y={item.height + 12 / zoom} textAnchor="middle" fill="#456170" stroke="#fff" strokeWidth="2" paintOrder="stroke" vectorEffect="non-scaling-stroke"
          fontSize={Math.min(11 / zoom, item.width / Math.max(8, item.name.length * .6))}>{item.name}</text>}
      </g>}
      {(!item.shape || item.shape.showIcon) && <Badge item={item} {...badge} color={color}/>}
    </g>
  </g>;
}

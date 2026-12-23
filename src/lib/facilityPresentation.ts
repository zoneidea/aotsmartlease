import type { Block, Facility } from "@/types/editor";
import { facilityIcon } from "./facilityGeometry";
import { facilitySymbols } from "./facilitySymbols";
import { planExtrusion, standardBlockElevation } from "./planExtrusion";

export const facilityBadgeColor = (item: Facility) => facilitySymbols[item.iconType].color ?? "#03a9f4";

export function facilityPresentation(item: Facility, defaultDepth: number) {
  const points = item.shape?.points ?? item.boundary?.points;
  const geometry: Block["geometry"] = {
    type: points ? "polygon" : "rounded", x: item.x, y: item.y, width: item.width, height: item.height, rotation: item.rotation,
    points: points?.map(p => ({ x: p.x * item.width, y: p.y * item.height })) ?? [],
    cornerRadius: Math.min(item.width, item.height) * .17, extrusionHeight: standardBlockElevation,
  };
  const extrusion = planExtrusion({ geometry }, defaultDepth, (item.elevationPct ?? 100) / 100);
  const badge = facilityIcon(item);
  return { ...extrusion, geometry, badge, color: facilityBadgeColor(item),
    fill: item.shape?.fillColor ?? (item.boundary ? "#d7edf7" : facilityBadgeColor(item)),
    edge: item.shape?.borderColor ?? (item.boundary ? "#6a9bb5" : "#fff") };
}

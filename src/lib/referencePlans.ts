import layouts from "../../data/seed/reference-plan-layouts.json";
import { defaultZones } from "./adminMaster";
import { seedBlock } from "./seed";
import type { DocumentData } from "@/types/editor";

type Room = { drawingCode: string; rect?: number[]; points?: number[][]; drawingAreaSqm?: number; zone: string; source?: string };
type Layout = { image: string; width: number; height: number; rooms: Room[]; panels?: { id: string; image: string; x: number; y: number; width: number; height: number }[] };
export const referenceLayouts = layouts.layouts as Record<string, Layout>;

/** Image pixels are display coordinates, not a survey calibration. */
export function referencePlan(plan: DocumentData, locationId: string): DocumentData {
  const layout = referenceLayouts[locationId];
  if (!layout) return plan;
  const blocks = layout.rooms.map((room, i) => {
    const panel = layout.panels?.find(p => p.id === room.source);
    const sourceDrawingId = panel?.image ?? layout.image;
    const vertices = room.points?.map(([x, y]) => ({ x, y }));
    const [x, y, width, height] = room.rect ?? [
      Math.min(...vertices!.map(p => p.x)), Math.min(...vertices!.map(p => p.y)),
      Math.max(...vertices!.map(p => p.x)) - Math.min(...vertices!.map(p => p.x)),
      Math.max(...vertices!.map(p => p.y)) - Math.min(...vertices!.map(p => p.y)),
    ];
    const zone = defaultZones.find(z => z.name === (room.zone === "FB" ? "F&B" : room.zone)) ?? defaultZones[0];
    // Preserve pre-existing identities for the initial sample spaces. Drawing codes are separate.
    const code = `${locationId.toUpperCase().replace(/-/g, "")}-${i + 1}`;
    const block = seedBlock(code, `DEMO ${room.drawingCode}`, zone.name,
      i === 2 ? "On Process" : i < 5 ? "Occupied" : "Vacant",
      vertices ? "polygon" : "rectangle", x + (panel?.x ?? 0), y + (panel?.y ?? 0), width, height, zone.fill);
    block.id = `${locationId}-space-${i + 1}`;
    block.drawingCode = room.drawingCode;
    block.sourceDrawingId = sourceDrawingId;
    block.drawingAreaSqm = room.drawingAreaSqm;
    block.rentableAreaSqm = room.drawingAreaSqm;
    block.usage = "rentable";
    block.borderColor = zone.edge;
    block.opacity = 0.4;
    block.geometry.extrusionHeight = Math.min(14, height * 0.15);
    block.locked = i === 3;
    if (vertices) block.geometry.points = vertices.map(p => ({ x: p.x - x, y: p.y - y }));
    block.notes = "DEMO DATA: visually traced reference drawing; coordinates and zoning are illustrative. Drawing area is transcribed, not survey verified.";
    return block;
  });
  return {
    ...plan, meta: { ...plan.meta, datasetId: "reference-demo-v3", projectName: "DEMO DATA - supplied reference plan (not surveyed)" },
    canvas: { width: layout.width, height: layout.height }, outline: undefined, boundary: undefined, facilities: [], blocks,
    background: { name: layout.image.split("/").at(-1)!, type: "image", dataUrl: layout.image,
      width: layout.width, height: layout.height, x: 0, y: 0, rotation: 0, keepAspect: true, opacity: 1, visible: true, locked: true },
  };
}

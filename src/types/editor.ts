import type { FacilitySymbol, FacilityType } from "@/lib/facilitySymbols";

export type ShapeType = "rectangle" | "rounded" | "polygon" | "curve";
export type Zoning = string;
export type SpaceStatus = "Vacant" | "Occupied" | "On Process";
export type Point = { x: number; y: number; inX?: number; inY?: number; outX?: number; outY?: number };
export type Block = { drawingCode?: string; sourceDrawingId?: string; drawingAreaSqm?: number; usage?: "rentable" | "common" | "closed"; rentableAreaSqm?: number; lifecycle?: "active" | "retired"; id: string; spaceCode: string; name: string; zoning: Zoning; status: SpaceStatus; geometry: { type: ShapeType; x: number; y: number; width: number; height: number; rotation: number; points: Point[]; cornerRadius: number; extrusionHeight: number }; fillColor: string; borderColor: string; borderWidth: number; opacity: number; visible: boolean; locked: boolean; labelVisible: boolean; notes: string; tags: string[] };
export type Size = { width: number; height: number };
export type FacilityShape = {
  points: { x: number; y: number }[];
  fillColor: string; borderColor: string; opacity: number;
  source: "trace" | "preset"; showIcon: boolean;
  trace?: { backgroundName: string; rect: { x: number; y: number; width: number; height: number }; threshold: number; gapClosing: number; simplification: number };
};
export type Facility = Size & {
  id: string;
  type: FacilityType;
  iconType: FacilitySymbol;
  name: string;
  floorId: string;
  x: number;
  y: number;
  rotation: number;
  labelVisible: boolean;
  details: string;
  bank?: string;
  shape?: FacilityShape;
  /** Display-only elevation relative to the standard shop roof; omitted means 100%. */
  elevationPct?: number;
  boundary?: {
    /** Coordinates relative to the bounding box, from 0 to 1. */
    points: { x: number; y: number }[];
    icon: { x: number; y: number };
  };
};
export type Background = (Size & { name: string; type: "image" | "pdf"; dataUrl: string; realSizeM?: Size; keepAspect?: boolean; opacity: number; locked: boolean; visible: boolean; x: number; y: number; rotation: number }) | null;
export type PlanOutline = { points: Point[]; realSizeM?: Size };
export type SpaceChange = {
  id: string;
  kind: "merge" | "split";
  occurredAt: string;
  actor: string;
  reason: string;
  before: Block[];
  after: Block[];
  restoresMergeId?: string;
  reverted?: boolean;
};
export type DocumentData = { schemaVersion?: number; boundary?: { points: Point[] }; retiredSpaces?: Block[]; meta: { datasetId?:string; revision?: number; locationId?: string; readSource?: "published" | "legacy-preview" | "unpublished"; projectName: string; building: string; floor: string; version: string; published: boolean; updatedAt: string }; canvas?: Size; background: Background; outline?: PlanOutline; blocks: Block[]; facilities?: Facility[]; spaceChanges?: SpaceChange[]; settings: { snap: boolean; grid: boolean; gridSize: number; scale: number } };
export type Tool = "measure" | "select" | "rectangle" | "rounded" | "polygon" | "curve" | "pan" | "points" | "place-facility" | "restroom-boundary" | "plan-outline";


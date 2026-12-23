import type { DocumentData, Facility, Point } from "@/types/editor";
import { backgroundPlacement, legacyCanvas, planBounds, planFrame } from "./planView";
import { newFacility } from "./facilityGeometry";

export type PixelRect = { x: number; y: number; width: number; height: number };
export type FacilityPreset = "capsule" | "t" | "l" | "u" | "rounded";
export const facilityPresets: { id: FacilityPreset; name: string }[] = [
  { id: "capsule", name: "Long oval" }, { id: "t", name: "T shape" }, { id: "l", name: "L shape" }, { id: "u", name: "U shape" }, { id: "rounded", name: "Rounded" },
];
const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
export const outlineArea = (p: Point[]) => p.reduce((n, a, i) => { const b = p[(i + 1) % p.length]; return n + a.x * b.y - b.x * a.y; }, 0) / 2;
export function validFacilityOutline(points: Point[]) {
  if (points.length < 3 || points.length > 256 || points.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y) || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) || Math.abs(outlineArea(points)) < 1e-6) return false;
  const on = (a: Point, b: Point, p: Point) => Math.abs(cross(a, b, p)) < 1e-9 && p.x >= Math.min(a.x, b.x) - 1e-9 && p.x <= Math.max(a.x, b.x) + 1e-9 && p.y >= Math.min(a.y, b.y) - 1e-9 && p.y <= Math.max(a.y, b.y) + 1e-9;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    if (Math.hypot(a.x - b.x, a.y - b.y) < 1e-8) return false;
    for (let j = i + 2; j < points.length; j++) {
      if (i === 0 && j === points.length - 1) continue;
      const c = points[j], d = points[(j + 1) % points.length];
      if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0 || on(a, b, c) || on(a, b, d) || on(c, d, a) || on(c, d, b)) return false;
    }
  }
  return true;
}
export function facilityPresetPoints(preset: FacilityPreset): Point[] {
  if (preset === "capsule") return Array.from({ length: 48 }, (_, i) => {
    const angle = Math.PI * (i / 24 - 1), bottom = i >= 24;
    return { x: Math.max(0, Math.min(1, .5 + .5 * Math.cos(angle))), y: (bottom ? .77 : .23) + .23 * Math.sin(angle) };
  });
  const raw = (preset === "t" ? [[0, 0], [1, 0], [1, .3], [.65, .3], [.65, 1], [.35, 1], [.35, .3], [0, .3]] :
    preset === "l" ? [[0, 0], [.35, 0], [.35, .68], [1, .68], [1, 1], [0, 1]] :
    preset === "u" ? [[0, 0], [.28, 0], [.28, .7], [.72, .7], [.72, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [1, 0], [1, 1], [0, 1]]).map(([x, y]) => ({ x, y }));
  return raw.flatMap((p, i) => {
    const a = raw[(i + raw.length - 1) % raw.length], b = raw[(i + 1) % raw.length];
    const before = Math.hypot(a.x - p.x, a.y - p.y), after = Math.hypot(b.x - p.x, b.y - p.y), r = Math.min(.055, before / 3, after / 3);
    const start = { x: p.x + (a.x - p.x) * r / before, y: p.y + (a.y - p.y) * r / before }, end = { x: p.x + (b.x - p.x) * r / after, y: p.y + (b.y - p.y) * r / after };
    return Array.from({ length: 5 }, (_, j) => { const t = j / 4; return { x: (1 - t) ** 2 * start.x + 2 * (1 - t) * t * p.x + t * t * end.x, y: (1 - t) ** 2 * start.y + 2 * (1 - t) * t * p.y + t * t * end.y }; });
  });
}

export function createShapeFacility(doc: DocumentData, points: Point[], rect?: PixelRect, imageSize?: { width: number; height: number }): Facility {
  const bounds = planBounds(planFrame(doc));
  const item = newFacility("custom", "custom", doc.meta.floor, { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }, Math.min(160, bounds.width / 5, bounds.height / 4));
  if (rect && imageSize && doc.background) {
    const bg = doc.background, placement = backgroundPlacement(bg, doc.canvas ?? legacyCanvas);
    const x = rect.x / imageSize.width * placement.width - placement.offsetX, y = rect.y / imageSize.height * placement.height - placement.offsetY;
    const angle = bg.rotation * Math.PI / 180;
    Object.assign(item, { x: placement.origin.x + bg.x + x * Math.cos(angle) - y * Math.sin(angle), y: placement.origin.y + bg.y + x * Math.sin(angle) + y * Math.cos(angle),
      width: rect.width / imageSize.width * placement.width, height: rect.height / imageSize.height * placement.height, rotation: bg.rotation });
  }
  return { ...item, shape: { points, fillColor: "#e6eef2", borderColor: "#688391", opacity: .94, source: rect ? "trace" : "preset", showIcon: false } };
}

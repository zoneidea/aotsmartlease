import { describe, expect, it } from "vitest";
import { traceFacilityPixels } from "./facilityTrace";
import { createShapeFacility, facilityPresetPoints, validFacilityOutline } from "./facilityShapes";
import { documentSchema, facilitySchema } from "./validation";
import { blankFloorDocument } from "./seed";
import example from "../../data/seed/facility-shapes-example.json";

function pixels(points: { x: number; y: number }[], gap = false) {
  const data = new Uint8ClampedArray(120 * 120 * 4).fill(255);
  for (let y = 0; y < 120; y++) for (let x = 0; x < 120; x++) {
    const ink = points.some((a, i) => {
      const b = points[(i + 1) % points.length], dx = b.x - a.x, dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
      return Math.hypot(x - a.x - t * dx, y - a.y - t * dy) < 1.1;
    });
    const value = ink && !(gap && x === 60 && y <= 21) ? 30 : x % 10 === 0 || y % 10 === 0 ? 235 : 255;
    data.set([value, value, value, 255], (y * 120 + x) * 4);
  }
  return data;
}
const options = { threshold: 165, gapClosing: 1, simplification: 1.5 };

describe("Facility image outlines and normalized geometry", () => {
  it("keeps the mock JSON example aligned with actual Facility DTO validation", () => {
    expect(example.facilities.map(f => facilitySchema.parse(f).shape?.source)).toEqual(["preset"]);
  });
  it("extracts the external T silhouette while ignoring a light grid", () => {
    const data = pixels([{ x: 15, y: 20 }, { x: 105, y: 20 }, { x: 105, y: 45 }, { x: 75, y: 45 }, { x: 75, y: 105 }, { x: 45, y: 105 }, { x: 45, y: 45 }, { x: 15, y: 45 }]);
    const traced = traceFacilityPixels(data, 120, 120, options);
    expect(validFacilityOutline(traced.points)).toBe(true);
    expect(traced.points.length).toBeGreaterThanOrEqual(8);
    expect(traced.box.x).toBeGreaterThanOrEqual(13); expect(traced.box.x).toBeLessThanOrEqual(16); expect(traced.box.width).toBeGreaterThanOrEqual(88);
    expect(data[0]).toBe(235);
  });
  it("closes a small line break and rejects blank/noisy clipped selections", () => {
    const rect = [{ x: 20, y: 20 }, { x: 100, y: 20 }, { x: 100, y: 100 }, { x: 20, y: 100 }];
    expect(traceFacilityPixels(pixels(rect, true), 120, 120, options).points.length).toBeGreaterThanOrEqual(4);
    expect(() => traceFacilityPixels(new Uint8ClampedArray(120 * 120 * 4).fill(255), 120, 120, options)).toThrow("No clear closed outline");
    const clipped = pixels([{ x: 0, y: 0 }, { x: 119, y: 0 }, { x: 119, y: 119 }, { x: 0, y: 119 }]);
    expect(() => traceFacilityPixels(clipped, 120, 120, { ...options, gapClosing: 0 })).toThrow();
  });
  it("rejects invalid settings/large processing buffers and crossing vector paths", () => {
    expect(() => traceFacilityPixels(new Uint8ClampedArray(), 800, 800, options)).toThrow();
    expect(() => traceFacilityPixels(new Uint8ClampedArray(120 * 120 * 4), 120, 120, { ...options, threshold: NaN })).toThrow();
    expect(validFacilityOutline([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 0 }])).toBe(false);
  });
  it("keeps every rounded preset simple and backwards-compatible with the document schema", () => {
    const doc = blankFloorDocument("Terminal 2", "Floor 1");
    for (const preset of ["capsule", "t", "l", "u", "rounded"] as const) {
      const points = facilityPresetPoints(preset); expect(validFacilityOutline(points), preset).toBe(true);
      const item = createShapeFacility(doc, points); doc.facilities = [item];
      expect(documentSchema.parse(doc).facilities![0].shape!.points).toEqual(points);
      expect(facilitySchema.safeParse({ ...item, shape: { ...item.shape, points: [{ x: -1, y: 0 }, ...points] } }).success).toBe(false);
    }
    expect(doc.blocks).toEqual([]);
  });
  it("maps source pixels using calibrated dimensions, image offsets and rotation", () => {
    const doc = blankFloorDocument("Terminal 2", "Floor 1"); doc.canvas = { width: 1000, height: 500 };
    doc.background = { name: "Plan", type: "image", dataUrl: "data:image/png;base64,demo", width: 400, height: 200, opacity: 1, visible: true, locked: true, x: 20, y: 30, rotation: 90, keepAspect: false, realSizeM: { width: 100, height: 50 } };
    const before = structuredClone(doc);
    const item = createShapeFacility(doc, facilityPresetPoints("t"), { x: 100, y: 50, width: 100, height: 40 }, { width: 400, height: 200 });
    expect(item.x).toBeCloseTo(-105); expect(item.y).toBeCloseTo(280); expect(item.width).toBe(250); expect(item.height).toBe(100); expect(item.rotation).toBe(90);
    expect(doc).toEqual(before);
  });
});

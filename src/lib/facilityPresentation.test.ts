import { describe, expect, it } from "vitest";
import { newFacility, containsFacilityPoint } from "./facilityGeometry";
import { facilityPresentation } from "./facilityPresentation";
import { planExtrusion } from "./planExtrusion";
import { seedBlock } from "./seed";
import { facilitySchema } from "./validation";
import { facilityPresetPoints } from "./facilityShapes";

describe("Facility elevation and framed-symbol presentation", () => {
  const icon = () => newFacility("restroom", "restroom-unisex", "Floor 1", { x: 120, y: 140 }, 60);
  it("matches every default shop regardless of footprint size and accepts legacy missing values", () => {
    const item = icon(), original = structuredClone(item);
    const shop = seedBlock("R", "Shop", "Retail", "Vacant", "rounded", item.x, item.y, item.width, item.height, "#fff000"); shop.geometry.cornerRadius = 60 * .17;
    expect(facilityPresentation(item, 4).lift).toEqual(planExtrusion(shop, 4).lift);
    expect(facilityPresentation({ ...item, width: 12, height: 300 }, 4).lift).toEqual(planExtrusion(shop, 4).lift);
    const legacy = { ...item }; delete legacy.elevationPct;
    expect(facilityPresentation(legacy, 4).lift).toEqual(facilityPresentation(item, 4).lift);
    expect(item).toEqual(original);
  });
  it("supports flat, lower and higher roofs without moving the base or capping explicit changes away", () => {
    const base = facilityPresentation(icon(), 4);
    for (const elevationPct of [0, 50, 100, 200, 300]) {
      const next = facilityPresentation({ ...icon(), elevationPct }, 4);
      expect(next.footprint).toBe(base.footprint);
      expect(next.lift.y).toBeCloseTo(base.lift.y * elevationPct / 100);
      if (elevationPct) expect(next.walls.length).toBeGreaterThan(0); else expect(next.walls).toHaveLength(0);
    }
  });
  it("raises custom shapes and keeps the screen-space lift upward when rotated", () => {
    const item = { ...icon(), rotation: 90, shape: { points: facilityPresetPoints("t"), fillColor: "#e6eef2", borderColor: "#688391", opacity: .9, source: "preset" as const, showIcon: true } };
    const result = facilityPresentation(item, 4);
    expect(result.geometry.type).toBe("polygon"); expect(result.geometry.points.length).toBeGreaterThan(8);
    expect(result.lift.x).toBeLessThan(0); expect(result.fill).toBe("#e6eef2");
    expect(result.badge.width).toBeLessThan(item.width);
    expect(containsFacilityPoint(item.shape.points, { x: result.badge.x / item.width, y: result.badge.y / item.height })).toBe(true);
  });
  it("validates and round-trips the new optional field", () => {
    expect(facilitySchema.parse({ ...icon(), elevationPct: 150 }).elevationPct).toBe(150);
    for (const elevationPct of [-1, 301, Infinity, NaN]) expect(facilitySchema.safeParse({ ...icon(), elevationPct }).success).toBe(false);
  });
});

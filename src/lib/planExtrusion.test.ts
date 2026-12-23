import { describe, expect, it } from "vitest";
import { planExtrusion, planWallBand } from "./planExtrusion";
import { seedBlock } from "./seed";

describe("floor plan block extrusion", () => {
  const tile = seedBlock("R04", "Retail", "Retail", "Vacant", "rectangle", 456, 1528, 176, 56, "#a7e4c3");

  it("splits walls at display-height planes while retaining curve controls and fixed geometry", () => {
    const block = { ...tile, geometry: { ...tile.geometry, type: "rounded" as const, rotation: 35 } };
    const before = structuredClone(block), full = planExtrusion(block, 20);
    expect(planWallBand(block, 20, 0, 20)).toEqual(full.walls);
    expect(planWallBand(block, 20, 0, 100)).toEqual(full.walls);
    expect(planWallBand(block, 20, 20, 30)).toEqual([]);
    const upper = planWallBand(block, 20, 10, 20);
    expect(upper).toHaveLength(full.walls.length);
    expect(upper.some(wall => wall.d.includes(" C "))).toBe(true);
    expect(upper[0].d).not.toBe(full.walls[0].d);
    expect(block).toEqual(before);
  });

  it("keeps a fixed base and extrudes the front and left walls to an elevated roof", () => {
    const block = planExtrusion(tile, 26);
    expect(block.footprint).toBe("M 0 0 L 176 0 L 176 56 L 0 56 Z");
    expect(block.lift.x).toBeGreaterThan(0);
    expect(block.lift.y).toBeLessThan(0);
    expect(block.walls).toHaveLength(2);
    expect(block.walls[0].shade).not.toBe(block.walls[1].shade);
  });

  it("keeps the screen-space lift direction when the footprint rotates", () => {
    const block = planExtrusion({ ...tile, geometry: { ...tile.geometry, rotation: 90 } }, 26);
    expect(-block.lift.y).toBeGreaterThan(0);
    expect(block.lift.x).toBeLessThan(0);
    expect(block.walls).toHaveLength(2);
  });

  it("keeps rounded outlines and supports a flat space at zero extrusion", () => {
    const geometry = { ...tile.geometry, type: "rounded" as const };
    const raised = planExtrusion({ ...tile, geometry }, 26);
    expect(raised.footprint).toContain(" C ");
    expect(raised.walls.some(wall => wall.d.includes(" C "))).toBe(true);
    const flat = planExtrusion({ ...tile, geometry: { ...geometry, extrusionHeight: 0 } }, 26);
    expect(flat).toEqual({ footprint: raised.footprint, lift: { x: 0, y: 0 }, walls: [] });
  });

  it("uses a uniform default depth for different footprint sizes without changing saved geometry", () => {
    const before = structuredClone(tile);
    const raised = planExtrusion(tile, 26);
    expect(-raised.lift.y).toBe(26);
    expect(tile).toEqual(before);
    for (const [width, height] of [[20, 10], [90, 300], [1000, 800]]) {
      expect(planExtrusion({ geometry: { ...tile.geometry, width, height } }, 26).lift).toEqual(raised.lift);
    }
  });

  it("scales saved heights linearly, including legacy custom heights and the shared Facility percentage", () => {
    for (const percent of [0, 50, 100, 150, 300, 500]) {
      const geometry = { ...tile.geometry, extrusionHeight: 22 * percent / 100 };
      const raised = planExtrusion({ geometry }, 10);
      expect(raised.lift.y).toBeCloseTo(-10 * percent / 100);
      expect(raised.footprint).toBe(planExtrusion(tile, 10).footprint);
    }
    expect(planExtrusion(tile, 10, 1.5).lift).toEqual(planExtrusion({ geometry: { ...tile.geometry, extrusionHeight: 33 } }, 10).lift);
  });
});

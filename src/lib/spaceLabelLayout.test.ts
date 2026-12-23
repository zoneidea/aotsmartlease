import { describe, expect, it } from "vitest";
import { spaceLabelLayout } from "./spaceLabelLayout";
import { containsFacilityPoint } from "./facilityGeometry";
import { localSpaceBoundary } from "./spaceCollision";
import { demoPlan } from "./demoDataset";
import { seedBlock } from "./seed";
import type { Block } from "@/types/editor";

function expectInside(geometry: Block["geometry"], layout: ReturnType<typeof spaceLabelLayout>) {
  expect(layout.fontSize).toBeGreaterThan(0);
  const polygon = localSpaceBoundary(geometry), box = layout.bounds;
  for (let row = 0; row <= 8; row++) for (let column = 0; column <= 8; column++) {
    expect(containsFacilityPoint(polygon, { x: box.left + (box.right - box.left) * column / 8,
      y: box.top + (box.bottom - box.top) * row / 8 })).toBe(true);
  }
}

describe("Viewer labels inside real footprints", () => {
  const room = () => demoPlan("Terminal 2", "Floor 2", true)!.blocks.find(block => block.drawingCode === "LAD-201-01")!;

  it("moves LAD-201-01 out of its L-shaped notch into its wide upper area", () => {
    const block = room(), before = structuredClone(block);
    const polygon = localSpaceBoundary(block.geometry);
    expect(containsFacilityPoint(polygon, { x: block.geometry.width / 2, y: block.geometry.height / 2 })).toBe(false);
    const layout = spaceLabelLayout(block.geometry, block.drawingCode!);
    expectInside(block.geometry, layout);
    expect(layout.y).toBeLessThan(70);
    expect(layout.fontSize).toBeGreaterThan(12);
    expect(block).toEqual(before);
  });

  it("fits below the expiry badge without overlapping its reserved area", () => {
    const block = room(), badge = { left: 80, top: 8, right: 118, bottom: 44 };
    const layout = spaceLabelLayout(block.geometry, block.drawingCode!, [badge]);
    expectInside(block.geometry, layout);
    expect(layout.bounds.top).toBeGreaterThanOrEqual(badge.bottom);
    expect(layout.bounds.bottom).toBeLessThan(70);
  });

  it("does not bridge the empty middle of a U-shaped room", () => {
    const geometry = { ...seedBlock("U-01", "U", "Retail", "Vacant", "polygon", 0, 0, 100, 100, "#ffffff").geometry,
      points: [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 80 }, { x: 80, y: 80 },
        { x: 80, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }] };
    const layout = spaceLabelLayout(geometry, "U-01");
    expectInside(geometry, layout);
    expect(layout.bounds.top).toBeGreaterThan(80);
  });

  it("supports triangles, reversed winding, rotation and rounded/curved outlines", () => {
    const base = seedBlock("ROOM-10", "Room", "Retail", "Vacant", "rectangle", 0, 0, 160, 90, "#ffffff").geometry;
    const triangle = [{ x: 0, y: 0 }, { x: 160, y: 90 }, { x: 0, y: 90 }];
    for (const geometry of [base, { ...base, type: "rounded" as const },
      { ...base, type: "polygon" as const, points: triangle },
      { ...base, type: "polygon" as const, points: [...triangle].reverse(), rotation: 35 },
      { ...base, type: "curve" as const, points: [{ x: 0, y: 0, outX: 70, outY: 25 }, { x: 160, y: 0 }, { x: 160, y: 90 }, { x: 0, y: 90 }] },
    ]) expectInside(geometry, spaceLabelLayout(geometry, "ROOM-10"));
  });

  it("shrinks long IDs and safely skips a degenerate legacy polygon", () => {
    const block = room();
    expect(spaceLabelLayout(block.geometry, "LONG-SPACE-IDENTIFIER-123").fontSize).toBeLessThan(spaceLabelLayout(block.geometry, "L1").fontSize);
    const result = spaceLabelLayout({ ...block.geometry, points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }] }, "INVALID");
    expect(result.fontSize).toBe(0);
    expect(Number.isFinite(result.x + result.y)).toBe(true);
  });
});

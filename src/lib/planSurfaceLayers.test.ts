import { describe, expect, it } from "vitest";
import { planSurfaceLayers } from "./planSurfaceLayers";
import { demoPlan } from "./demoDataset";
import { seedBlock } from "./seed";

const space = (id: string, x: number, elevation = 22) => {
  const block = seedBlock(id, id, "Retail", "Vacant", "rectangle", x, 100, 100, 100, "#d6e2bc");
  block.geometry.extrusionHeight = elevation;
  return block;
};

describe("Viewer wall bands and roof planes", () => {
  it("puts all walls before all roofs on Floor 2's shared plane without changing its L-shaped plan", () => {
    const plan = demoPlan("Terminal 2", "Floor 2", true)!, before = structuredClone(plan);
    const scene = planSurfaceLayers(plan.blocks, plan.canvas!.width / 300);
    expect(scene.layers).toHaveLength(1);
    expect(scene.layers[0].roofs).toHaveLength(plan.blocks.length);
    expect(scene.layers[0].wallBands).toHaveLength(plan.blocks.length);
    expect(scene.layers[0].wallBands.every(band => band.fromDepth === 0 && band.toDepth === scene.layers[0].depth)).toBe(true);
    expect(plan).toEqual(before);
  });

  it("cuts a taller adjacent wall at the shorter roof plane", () => {
    const lower = space("LOW", 100), higher = space("HIGH", 200, 44);
    const scene = planSurfaceLayers([lower, higher], 10);
    expect(scene.layers.map(layer => layer.depth)).toEqual([10, 20]);
    expect(scene.layers[0].wallBands.map(band => band.block.spaceCode).sort()).toEqual(["HIGH", "LOW"]);
    expect(scene.layers[0].roofs.map(block => block.spaceCode)).toEqual(["LOW"]);
    expect(scene.layers[1].wallBands.map(band => [band.block.spaceCode, band.fromDepth, band.toDepth])).toEqual([["HIGH", 10, 20]]);
    expect(scene.layers[1].roofs.map(block => block.spaceCode)).toEqual(["HIGH"]);
  });

  it("keeps flat roofs at ground level with no wall fragments", () => {
    const scene = planSurfaceLayers([space("FLAT", 100, 0), space("RAISED", 200)], 10);
    expect(scene.layers[0].depth).toBe(0);
    expect(scene.layers[0].wallBands).toEqual([]);
    expect(scene.layers[0].roofs[0].spaceCode).toBe("FLAT");
    expect(scene.layers[1].wallBands.every(band => band.block.spaceCode === "RAISED")).toBe(true);
  });

  it("does not fragment distant spaces at unrelated height values", () => {
    const blocks = Array.from({ length: 187 }, (_, i) => space(`ROOM-${i}`, i * 1000, 22 + i / 100));
    const before = structuredClone(blocks), scene = planSurfaceLayers(blocks, 10);
    expect(scene.layers).toHaveLength(187);
    expect(scene.layers.flatMap(layer => layer.wallBands)).toHaveLength(187);
    expect(scene.layers.flatMap(layer => layer.roofs)).toHaveLength(187);
    expect(blocks).toEqual(before);
  });

  it("supports rotated concave rooms and is deterministic", () => {
    const plan = demoPlan("Terminal 2", "Floor 2", true)!;
    plan.blocks[0].geometry.rotation = 25;
    plan.blocks[0].geometry.extrusionHeight = 33;
    const first = planSurfaceLayers(plan.blocks, 10);
    expect(planSurfaceLayers(plan.blocks, 10)).toEqual(first);
    expect(first.layers.flatMap(layer => layer.roofs).map(block => block.id).sort()).toEqual(plan.blocks.map(block => block.id).sort());
  });
});

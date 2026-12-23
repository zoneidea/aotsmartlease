import { describe, expect, it } from "vitest";
import { seedBlock } from "./seed";
import { planPaintOrder } from "./planPaintOrder";

const space = (code: string, x: number, y: number, width: number, height: number) =>
  seedBlock(code, code, "Retail", "Vacant", "rectangle", x, y, width, height, "#d6e2bc");
const codes = (blocks: ReturnType<typeof space>[]) => planPaintOrder(blocks).map(block => block.spaceCode);

describe("Viewer fixed-base paint order", () => {
  it("paints a short left block after a taller right neighbor regardless of input order", () => {
    const left = space("LEFT", 100, 200, 120, 80), right = space("RIGHT", 220, 100, 120, 260);
    expect(codes([left, right])).toEqual(["RIGHT", "LEFT"]);
    expect(codes([right, left])).toEqual(["RIGHT", "LEFT"]);
  });
  it("preserves lower-over-upper order when stacked vertically", () => {
    const upper = space("UPPER", 100, 100, 200, 100), lower = space("LOWER", 200, 200, 100, 180);
    expect(codes([lower, upper])).toEqual(["UPPER", "LOWER"]);
  });
  it("respects chains of unequal neighbors without changing geometry, input layers or height", () => {
    const blocks = [space("LEFT", 0, 90, 100, 20), space("MIDDLE", 100, 30, 100, 300), space("RIGHT", 200, 50, 100, 90)];
    const before = structuredClone(blocks);
    expect(codes(blocks)).toEqual(["RIGHT", "MIDDLE", "LEFT"]);
    expect(blocks).toEqual(before);
    blocks[0].geometry.extrusionHeight = 66;
    expect(codes(blocks)).toEqual(["RIGHT", "MIDDLE", "LEFT"]);
  });
  it("keeps every ambiguous rotated/overlapping block exactly once with deterministic fallback", () => {
    const blocks = [space("A", 100, 100, 100, 100), space("B", 100, 100, 100, 100), space("C", 120, 110, 50, 150)];
    blocks[2].geometry.rotation = 35;
    const first = codes(blocks);
    expect(new Set(first).size).toBe(3);
    expect(codes(blocks)).toEqual(first);
    expect(planPaintOrder([])).toEqual([]);
  });
});

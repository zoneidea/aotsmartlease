import type { Block } from "@/types/editor";
import { planPaintOrder } from "./planPaintOrder";
import { planWallBand, viewerRoofDepth } from "./planExtrusion";
import { worldSpaceBoundary } from "./spaceCollision";

export type SpaceWallBand = { block: Block; fromDepth: number; toDepth: number; walls: ReturnType<typeof planWallBand> };
export type SpaceSurfaceLayer = { depth: number; wallBands: SpaceWallBand[]; roofs: Block[] };

/** Paint walls up to each roof plane before roofs on that plane, including notches. */
export function planSurfaceLayers(blocks: readonly Block[], defaultDepth: number) {
  const ordered = planPaintOrder(blocks);
  const entries = ordered.map(block => {
    const depth = viewerRoofDepth(block.geometry, defaultDepth);
    const points = worldSpaceBoundary(block.geometry);
    return { block, depth,
      left: Math.min(...points.map(p => p.x)), right: Math.max(...points.map(p => p.x)) + depth * .42,
      top: Math.min(...points.map(p => p.y)) - depth, bottom: Math.max(...points.map(p => p.y)) };
  });
  const layers = new Map<number, SpaceSurfaceLayer>();
  const at = (depth: number) => {
    if (!layers.has(depth)) layers.set(depth, { depth, wallBands: [], roofs: [] });
    return layers.get(depth)!;
  };
  for (const item of entries) {
    at(item.depth).roofs.push(item.block);
    // Only intersecting projected volumes can occlude each other. Distant custom
    // heights must not multiply every wall into unnecessary SVG fragments.
    const cuts = [...new Set([0, item.depth, ...entries.filter(other =>
      other.depth > 1e-7 && other.depth < item.depth - 1e-7 &&
      other.left < item.right && other.right > item.left && other.top < item.bottom && other.bottom > item.top,
    ).map(other => other.depth)])].sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i++) {
      const fromDepth = cuts[i - 1], toDepth = cuts[i];
      const walls = planWallBand(item.block, defaultDepth, fromDepth, toDepth);
      if (walls.length) at(toDepth).wallBands.push({ block: item.block, fromDepth, toDepth, walls });
    }
  }
  return { blocks: ordered, layers: [...layers.values()].sort((a, b) => a.depth - b.depth) };
}

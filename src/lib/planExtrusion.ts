import type { Block, Point } from "@/types/editor";
import { pathData } from "./geometry";

export function blockOutline(geometry: Block["geometry"]): Point[] {
  const { type, width, height, cornerRadius, points } = geometry;
  if ((type === "curve" || type === "polygon") && points.length >= 3) return points;

  const r = type === "rounded" ? Math.min(cornerRadius, width / 2, height / 2) : 0;
  if (!r) return [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }];

  const near = r * (1 - 0.5522847498);
  return [
    { x: r, y: 0, inX: near, inY: 0 },
    { x: width - r, y: 0, outX: width - near, outY: 0 },
    { x: width, y: r, inX: width, inY: near },
    { x: width, y: height - r, outX: width, outY: height - near },
    { x: width - r, y: height, inX: width - near, inY: height },
    { x: r, y: height, outX: near, outY: height },
    { x: 0, y: height - r, inX: 0, inY: height - near },
    { x: 0, y: r, outX: 0, outY: near },
  ];
}

function wallPath(a: Point, b: Point, lift: Point) {
  return pathData([
    { x: a.x, y: a.y, outX: a.outX, outY: a.outY },
    { x: b.x, y: b.y, inX: b.inX, inY: b.inY },
    { x: b.x + lift.x, y: b.y + lift.y, outX: b.inX === undefined ? undefined : b.inX + lift.x, outY: b.inY === undefined ? undefined : b.inY + lift.y },
    { x: a.x + lift.x, y: a.y + lift.y, inX: a.outX === undefined ? undefined : a.outX + lift.x, inY: a.outY === undefined ? undefined : a.outY + lift.y },
  ]);
}

export const standardBlockElevation = 22;

export function viewerRoofDepth(geometry: Block["geometry"], defaultDepth: number, heightScale = 1) {
  const { extrusionHeight } = geometry;
  // One shared plan depth: footprint dimensions must not change the displayed height.
  // Keep the existing saved field: 22 is the default (100%), and zero stays flat.
  return extrusionHeight > 0 ? Math.max(0, defaultDepth) * extrusionHeight / standardBlockElevation * (Number.isFinite(heightScale) ? Math.max(0, heightScale) : 1) : 0;
}

function liftAt(depth: number, rotation: number) {
  if (!depth) return { x: 0, y: 0 };
  // In screen coordinates the roof always rises, including on rotated spaces.
  const angle = -rotation * Math.PI / 180;
  const x = depth * 0.42;
  const y = -depth;
  return { x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle) };
}

function shifted(point: Point, lift: Point): Point {
  return { ...point, x: point.x + lift.x, y: point.y + lift.y,
    inX: point.inX === undefined ? undefined : point.inX + lift.x,
    inY: point.inY === undefined ? undefined : point.inY + lift.y,
    outX: point.outX === undefined ? undefined : point.outX + lift.x,
    outY: point.outY === undefined ? undefined : point.outY + lift.y };
}

function wallsBetween(points: Point[], lower: Point, upper: Point) {
  const lift = { x: upper.x - lower.x, y: upper.y - lower.y };
  const distance = Math.hypot(lift.x, lift.y);
  if (distance < 1e-7) return [];
  const winding = Math.sign(points.reduce((area, a, index) => {
    const b = points[(index + 1) % points.length];
    return area + a.x * b.y - a.y * b.x;
  }, 0));
  return points.flatMap((a, index) => {
    const b = points[(index + 1) % points.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const facing = winding * (dx * lift.y - dy * lift.x);
    if (facing <= 1e-6) return [];
    const light = facing / (Math.hypot(dx, dy) * distance);
    return [{ d: wallPath(shifted(a, lower), shifted(b, lower), lift), shade: Math.round(-54 + 25 * light) }];
  });
}

export function planExtrusion(block: Pick<Block, "geometry">, defaultDepth: number, heightScale = 1) {
  const points = blockOutline(block.geometry);
  const depth = viewerRoofDepth(block.geometry, defaultDepth, heightScale);
  const lift = liftAt(depth, block.geometry.rotation);
  return { footprint: pathData(points), lift, walls: wallsBetween(points, { x: 0, y: 0 }, lift) };
}

/** One display-height slice of a wall, retaining the original base and curves. */
export function planWallBand(block: Pick<Block, "geometry">, defaultDepth: number, fromDepth: number, toDepth: number) {
  const top = Math.min(viewerRoofDepth(block.geometry, defaultDepth), Math.max(0, toDepth));
  const bottom = Math.min(top, Math.max(0, fromDepth));
  return wallsBetween(blockOutline(block.geometry), liftAt(bottom, block.geometry.rotation), liftAt(top, block.geometry.rotation));
}

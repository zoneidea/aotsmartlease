import type { Block, Point } from "@/types/editor";
import { containsFacilityPoint, polygonCenter, signedDoubleArea } from "./facilityGeometry";
import { localSpaceBoundary } from "./spaceCollision";

export type LabelBounds = { left: number; top: number; right: number; bottom: number };
type LabelLayout = { x: number; y: number; fontSize: number; bounds: LabelBounds };
const epsilon = 1e-7;

function overlaps(a: LabelBounds, b: LabelBounds) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

// Reject a polygon edge passing through the label, even when all four corners
// are inside (for example a U-shaped room with a narrow notch between them).
function crossesInterior(a: Point, b: Point, box: LabelBounds) {
  let entry = 0, exit = 1;
  for (const [origin, delta, low, high] of [
    [a.x, b.x - a.x, box.left + epsilon, box.right - epsilon],
    [a.y, b.y - a.y, box.top + epsilon, box.bottom - epsilon],
  ]) {
    if (high <= low) return false;
    if (Math.abs(delta) < epsilon) {
      if (origin <= low || origin >= high) return false;
    } else {
      const first = (low - origin) / delta, last = (high - origin) / delta;
      entry = Math.max(entry, Math.min(first, last));
      exit = Math.min(exit, Math.max(first, last));
      if (entry > exit) return false;
    }
  }
  return entry <= exit;
}

function fits(points: Point[], box: LabelBounds, reserved: LabelBounds[]) {
  if (reserved.some(other => overlaps(box, other))) return false;
  if (![ { x: box.left, y: box.top }, { x: box.right, y: box.top },
    { x: box.right, y: box.bottom }, { x: box.left, y: box.bottom } ]
    .every(point => containsFacilityPoint(points, point))) return false;
  return !points.some((point, index) => crossesInterior(point, points[(index + 1) % points.length], box));
}

/** Display-only placement: never modifies the saved footprint or signing data. */
export function spaceLabelLayout(geometry: Block["geometry"], text: string, reserved: LabelBounds[] = []): LabelLayout {
  const points = localSpaceBoundary(geometry);
  const empty = { x: geometry.width / 2, y: geometry.height / 2, fontSize: 0,
    bounds: { left: 0, top: 0, right: 0, bottom: 0 } };
  if (points.length < 3 || Math.abs(signedDoubleArea(points)) < epsilon) return empty;
  const minX = Math.min(...points.map(p => p.x)), maxX = Math.max(...points.map(p => p.x));
  const minY = Math.min(...points.map(p => p.y)), maxY = Math.max(...points.map(p => p.y));
  const rows = [...new Set([...points.map(p => p.y), ...reserved.flatMap(box => [box.top, box.bottom])])]
    .filter(y => y >= minY && y <= maxY).sort((a, b) => a - b);
  const candidates: Point[] = [polygonCenter(points)];
  // Bounded scan rows keep placement inexpensive for curves with many samples.
  const count = Math.min(24, rows.length - 1);
  for (let sample = 0; sample < count; sample++) {
    const index = count === 1 ? 0 : Math.round(sample * (rows.length - 2) / (count - 1));
    const y = (rows[index] + rows[index + 1]) / 2;
    const xs = points.flatMap((a, i) => {
      const b = points[(i + 1) % points.length];
      return (a.y > y) !== (b.y > y) ? [a.x + (y - a.y) * (b.x - a.x) / (b.y - a.y)] : [];
    }).sort((a, b) => a - b);
    const intervals = [];
    for (let i = 0; i + 1 < xs.length; i += 2) intervals.push({ left: xs[i], right: xs[i + 1] });
    for (const interval of intervals.sort((a, b) => (b.right - b.left) - (a.right - a.left)).slice(0, 3)) {
      candidates.push({ x: (interval.left + interval.right) / 2, y });
    }
  }
  const glyphUnits = Math.max(3, text.length * .67);
  const upper = Math.min((maxY - minY) * .52, (maxX - minX) / glyphUnits);
  const boundsAt = (point: Point, size: number): LabelBounds => ({
    left: point.x - size * (glyphUnits + .5) / 2, right: point.x + size * (glyphUnits + .5) / 2,
    top: point.y - size * .7, bottom: point.y + size * .7,
  });
  let best = empty;
  for (const point of candidates) {
    if (!Number.isFinite(point.x + point.y) || !containsFacilityPoint(points, point)) continue;
    let low = 0, high = upper;
    for (let step = 0; step < 18; step++) {
      const size = (low + high) / 2;
      if (fits(points, boundsAt(point, size), reserved)) low = size; else high = size;
    }
    const fontSize = low * .98; // Leave room for glyph bearings and SVG antialiasing.
    if (fontSize > best.fontSize) best = { x: point.x, y: point.y, fontSize, bounds: boundsAt(point, fontSize) };
  }
  return best;
}

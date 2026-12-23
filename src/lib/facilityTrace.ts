import { outlineArea, validFacilityOutline } from "./facilityShapes";
import type { PixelRect } from "./facilityShapes";
import type { Point } from "@/types/editor";

function simplifyLine(points: Point[], tolerance: number): Point[] {
  if (points.length <= 2) return points;
  const a = points[0], b = points.at(-1)!, dx = b.x - a.x, dy = b.y - a.y, length = dx * dx + dy * dy;
  let distance = tolerance * tolerance, split = -1;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i], t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0;
    const d = (p.x - a.x - t * dx) ** 2 + (p.y - a.y - t * dy) ** 2;
    if (d > distance) { distance = d; split = i; }
  }
  return split < 0 ? [a, b] : [...simplifyLine(points.slice(0, split + 1), tolerance).slice(0, -1), ...simplifyLine(points.slice(split), tolerance)];
}
function simplifyRing(points: Point[], tolerance: number) {
  const middle = Math.floor(points.length / 2);
  return [...simplifyLine(points.slice(0, middle + 1), tolerance).slice(0, -1), ...simplifyLine([...points.slice(middle), points[0]], tolerance).slice(0, -1)];
}

/** Bounded local raster processing; no image uploads, recognition service or fabricated outline. */
export function traceFacilityPixels(data: Uint8ClampedArray, width: number, height: number, options: { threshold: number; gapClosing: number; simplification: number }) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 8 || height < 8 || width > 512 || height > 512 || data.length !== width * height * 4) throw new Error("Select a usable image region (maximum processing size 512px).");
  if (![options.threshold, options.gapClosing, options.simplification].every(Number.isFinite) || options.threshold < 20 || options.threshold > 240 || !Number.isInteger(options.gapClosing) || options.gapClosing < 0 || options.gapClosing > 2 || options.simplification < .5 || options.simplification > 8) throw new Error("Invalid trace settings.");
  let mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) {
    const a = data[i * 4 + 3] / 255, luminance = .2126 * data[i * 4] + .7152 * data[i * 4 + 1] + .0722 * data[i * 4 + 2];
    mask[i] = luminance * a + 255 * (1 - a) < options.threshold ? 1 : 0;
  }
  const morph = (source: Uint8Array, dilate: boolean, radius: number) => {
    const next = new Uint8Array(source.length);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      let value = dilate ? 0 : 1;
      outer: for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
        const xx = x + dx, yy = y + dy, ink = xx >= 0 && xx < width && yy >= 0 && yy < height ? source[yy * width + xx] : 0;
        if (dilate ? ink : !ink) { value = dilate ? 1 : 0; break outer; }
      }
      next[y * width + x] = value;
    }
    return next;
  };
  if (options.gapClosing) mask = morph(morph(mask, true, options.gapClosing), false, options.gapClosing);
  const edges = new Map<number, number[]>(), stride = width + 1;
  const add = (x: number, y: number, xx: number, yy: number) => { const key = y * stride + x; edges.set(key, [...(edges.get(key) ?? []), yy * stride + xx]); };
  const ink = (x: number, y: number) => x >= 0 && x < width && y >= 0 && y < height && mask[y * width + x];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (ink(x, y)) {
    if (!ink(x, y - 1)) add(x, y, x + 1, y);
    if (!ink(x + 1, y)) add(x + 1, y, x + 1, y + 1);
    if (!ink(x, y + 1)) add(x + 1, y + 1, x, y + 1);
    if (!ink(x - 1, y)) add(x, y + 1, x, y);
  }
  let best: Point[] = [], bestArea = 0;
  const point = (id: number) => ({ x: id % stride, y: Math.floor(id / stride) });
  const direction = (a: number, b: number) => b === a + 1 ? 0 : b === a + stride ? 1 : b === a - 1 ? 2 : 3;
  while (edges.size) {
    const start = edges.keys().next().value!, ring: Point[] = []; let current = start, heading = 0, closed = false;
    for (let guard = 0; guard < width * height * 4; guard++) {
      const next = edges.get(current); if (!next?.length) break;
      ring.push(point(current));
      next.sort((a, b) => ((direction(current, a) - heading + 3) % 4) - ((direction(current, b) - heading + 3) % 4));
      const target = next.shift()!; if (!next.length) edges.delete(current);
      heading = direction(current, target); current = target;
      if (current === start) { closed = true; break; }
    }
    if (!closed || ring.length < 4 || ring.length > 8000 || ring.some(p => p.x <= 1 || p.y <= 1 || p.x >= width - 1 || p.y >= height - 1)) continue;
    const area = outlineArea(ring); // Clockwise outer boundaries only; holes are not filled as separate shapes.
    if (area <= bestArea || area < 40) continue;
    const xs = ring.map(p => p.x), ys = ring.map(p => p.y), boxArea = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    if (area / boxArea < .18) continue;
    best = ring; bestArea = area;
  }
  if (!best.length) throw new Error("No clear closed outline found. Tighten the selection, adjust line threshold/gap closing, or use a shape template.");
  let points = simplifyRing(best, options.simplification);
  for (let tolerance = options.simplification + .5; points.length > 256 && tolerance <= 12; tolerance += .5) points = simplifyRing(best, tolerance);
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const box: PixelRect = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
  points = points.map(p => ({ x: (p.x - box.x) / box.width, y: (p.y - box.y) / box.height }));
  if (!validFacilityOutline(points)) throw new Error("The detected outline needs correction. Try a tighter crop or another simplification setting.");
  return { points, box };
}

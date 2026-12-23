import type { Block } from "@/types/editor";
import { spaceExtent } from "./planView";

/** Back-to-front order for fixed bases, independent of roof height and selection. */
export function planPaintOrder(blocks: readonly Block[]): Block[] {
  const entries = blocks.map(block => {
    const bounds = spaceExtent(block);
    return { block, ...bounds, right: bounds.x + bounds.width, bottom: bounds.y + bounds.height };
  }).sort((a, b) => a.bottom - b.bottom || b.x - a.x);
  const outgoing = entries.map(() => new Set<number>());
  const incoming = entries.map(() => 0);
  const epsilon = 1e-5;
  const behind = (back: number, front: number) => {
    if (!outgoing[back].has(front)) { outgoing[back].add(front); incoming[front]++; }
  };
  for (let a = 0; a < entries.length; a++) for (let b = a + 1; b < entries.length; b++) {
    const first = entries[a], second = entries[b];
    const overlapY = Math.min(first.bottom, second.bottom) - Math.max(first.y, second.y);
    const overlapX = Math.min(first.right, second.right) - Math.max(first.x, second.x);
    // Side-by-side spaces: left goes in front even if the right footprint is taller.
    if (overlapY > epsilon) {
      if (first.right <= second.x + epsilon) behind(b, a);
      else if (second.right <= first.x + epsilon) behind(a, b);
    }
    // Vertically stacked spaces: lower goes in front, preserving the existing view.
    if (overlapX > epsilon) {
      if (first.bottom <= second.y + epsilon) behind(a, b);
      else if (second.bottom <= first.y + epsilon) behind(b, a);
    }
  }
  const remaining = new Set(entries.map((_, index) => index));
  const ordered: Block[] = [];
  while (remaining.size) {
    // Stable fallback for ambiguous rotated/irregular bounds or cyclic constraints.
    const next = [...remaining].find(index => incoming[index] === 0) ?? remaining.values().next().value!;
    remaining.delete(next);
    ordered.push(entries[next].block);
    for (const index of outgoing[next]) incoming[index]--;
  }
  return ordered;
}

/** Bubble palette names; the hex values live in index.css (`.bubble-color-*`). */
export const BUBBLE_COLORS = ["blue", "indigo", "purple", "pink", "teal", "green"] as const;
export type BubbleColor = (typeof BUBBLE_COLORS)[number];

/** A stable color per word id, mixed so neighbouring ids rarely share a color. */
export function colorForId(id: number): BubbleColor {
  const mixed = Math.imul(Math.trunc(id) ^ 0x5bd1e995, 0x9e3779b1) >>> 0;
  return BUBBLE_COLORS[(mixed >>> 7) % BUBBLE_COLORS.length];
}

/** A size drawn for the normal 16px root, in pixels on this screen (large monitors enlarge the root). */
export function scaled(px: number): number {
  const root = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return Number.isFinite(root) && root > 16 ? Math.round((px * root) / 16) : px;
}

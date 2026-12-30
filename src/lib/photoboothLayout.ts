/** Card width for a wrapping backdrop grid. Pass the measured container width
 *  (not the window) so parent padding cannot force a single column. */
export function boothCardWidth(containerWidth: number, columns: number, gap = 10): number {
  if (!(containerWidth > 0) || !(columns > 0)) return 0;
  return Math.max(0, Math.floor((containerWidth - gap * (columns - 1)) / columns));
}

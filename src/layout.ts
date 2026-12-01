/** Bottom tab bar height that grows with the phone's text size (label ~15pt, two lines allowed at large sizes). */
export function tabBarHeight(fontScale: number, bottomInset: number): number {
  const scale = Math.min(2, Math.max(1, fontScale)); // tab labels cap at 2x
  const label = 15 * scale * 1.3;
  return Math.round(Math.max(56, 24 + label)) + bottomInset;
}

/** Icons grow with the phone's text size (1x–3x) so they stay legible next to large text. */
export function scaledIcon(base: number, fontScale: number): number {
  return Math.round(base * Math.min(3, Math.max(1, fontScale)));
}

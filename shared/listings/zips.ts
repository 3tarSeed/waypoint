/** ZIP centroids used in this milestone (Montgomery County, MD, plus Baltimore as an outside-area test). */
export const MONTGOMERY_ZIPS: Record<string, { lat: number; lng: number }> = {
  '20814': { lat: 38.99, lng: -77.096 },
  '20850': { lat: 39.088, lng: -77.172 },
  '20852': { lat: 39.05, lng: -77.12 },
  '20854': { lat: 39.032, lng: -77.211 },
  '20877': { lat: 39.142, lng: -77.191 },
  '20878': { lat: 39.112, lng: -77.252 },
  '20902': { lat: 39.04, lng: -77.044 },
  '20910': { lat: 38.998, lng: -77.034 },
  '21201': { lat: 39.295, lng: -76.625 },
};

/** Split on commas/whitespace; keep unique 5-digit ZIPs in order; report everything else. */
export function parseZips(text: string): { zips: string[]; rejected: string[] } {
  const zips: string[] = [];
  const rejected: string[] = [];
  for (const part of text.split(/[\s,;]+/).filter(Boolean)) {
    if (/^\d{5}$/.test(part)) {
      if (!zips.includes(part)) zips.push(part);
    } else rejected.push(part);
  }
  return { zips, rejected };
}

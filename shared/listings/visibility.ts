import { servesZips, type ListingKind, type ListingStatus } from './types';

type Visible = { status?: ListingStatus; kind: ListingKind; zip: string; servedZips: string[] };
type Centroids = Record<string, { lat: number; lng: number }>;
/** How far "nearby" reaches, in miles: stores and storefront businesses within this distance of the shopper's ZIP. */
export const NEARBY_MILES = 10;

function miles(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 3958.8 * Math.asin(Math.sqrt(h));
}

/** Live only. Online: everywhere. Comes-to-you: shopper ZIP in served list. Storefront: within the nearby distance (10 miles). Served-area match wins for 'both'. */
export function visibleToZip(l: Visible, shopperZip: string, centroids: Centroids, radius = NEARBY_MILES): { visible: boolean; servesArea: boolean; miles: number | null } {
  const no = { visible: false, servesArea: false, miles: null };
  if (l.status !== undefined && l.status !== 'live') return no;
  if (l.kind === 'online') return { visible: true, servesArea: false, miles: null };
  if (servesZips(l.kind) && l.servedZips.includes(shopperZip)) return { visible: true, servesArea: true, miles: null };
  if (l.kind !== 'service_area') {
    const a = centroids[shopperZip];
    const b = centroids[l.zip];
    if (a && b) {
      const m = miles(a, b);
      if (m <= radius) return { visible: true, servesArea: false, miles: m };
    }
  }
  return no;
}

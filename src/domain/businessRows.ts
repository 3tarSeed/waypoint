import type { PublicListing } from '../../shared/listings/types';
import { visibleToZip } from '../../shared/listings/visibility';
import { eligibility } from './eligibility';
import { storeStatus } from './evidence';
import type { DealContext, DealRow } from './today';
import type { Offer, Store } from './types';

/** A business listing as the app's Offer + Store, so cards, detail and reports work unchanged. */
export function businessOffer(l: PublicListing): Offer {
  return {
    id: l.id, brandId: l.id, savings: l.savings, minAge: l.minAge, memberships: [], when: l.when,
    schedule: { days: [0, 1, 2, 3, 4, 5, 6] }, limits: '', howToClaim: l.howToClaim, claimSteps: [l.howToClaim],
    participation: 'unknown', nationwide: false, category: 'local', sourceUrl: '', sourceCheckedAt: '',
    askScript: `Do you offer ${l.savings} for customers ${l.minAge} and older?`,
  };
}

/** Where the business is: its ZIP's centre as the server gives it, or from the catalog's ZIP centres. */
const placeOf = (l: PublicListing, centroids: Record<string, { lat: number; lng: number }>) =>
  l.lat != null && l.lng != null ? { lat: l.lat, lng: l.lng } : centroids[l.zip];

export function businessStore(l: PublicListing, servesArea: boolean, centroids: Record<string, { lat: number; lng: number }> = {}): Store {
  const c = placeOf(l, centroids) ?? { lat: 0, lng: 0 };
  return {
    id: servesArea ? 'area' : 'store', brandId: l.id, address: servesArea ? '' : (l.street ?? ''), city: l.city, state: l.state,
    zip: l.zip, lat: c.lat, lng: c.lng, phone: '+1' + l.phone.replace(/\D/g, '').slice(-10),
  };
}

export function businessRows(listings: PublicListing[], ctx: DealContext): DealRow[] {
  const rows: DealRow[] = [];
  for (const l of listings) {
    const place = placeOf(l, ctx.catalog.zipCentroids);
    const centroids = place ? { ...ctx.catalog.zipCentroids, [l.zip]: place } : ctx.catalog.zipCentroids;
    const v = visibleToZip(l, ctx.zip, centroids, ctx.radiusMiles);
    if (!v.visible) continue;
    const offer = businessOffer(l);
    const elig = eligibility(offer, ctx.bracket, ctx.held);
    if (elig.kind === 'excluded') continue;
    // Online businesses have no place to visit: they join the nationwide offers, like company-wide deals.
    const store = l.kind === 'online' ? null : businessStore(l, v.servesArea, centroids);
    rows.push({
      offer, brand: { id: l.id, name: l.name, keywords: [l.category, l.product] }, store, miles: v.miles, status: storeStatus(offer.id, store?.id ?? 'online', ctx.reports, ctx.now),
      eligibility: elig, usableToday: true, source: 'business', servesArea: v.servesArea, photos: l.photos ?? [],
    });
  }
  return rows;
}

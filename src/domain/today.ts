import { brandIn, type Catalog } from './catalog';
import type { PublicListing } from '../../shared/listings/types';
import { NEARBY_MILES } from '../../shared/listings/visibility';
import { businessRows } from './businessRows';
import { eligibility, type Eligibility } from './eligibility';
import { storeReportedClosed, storeStatus } from './evidence';
import { milesBetween } from './geo';
import { isUsableToday, offerAppliesAtStore } from './schedule';
import { stateForZip } from './zipState';
import type { AgeBracket, Brand, Category, Membership, Offer, Report, Store, StoreStatus } from './types';

export type DealRow = {
  offer: Offer;
  brand: Brand;
  store: Store | null;
  miles: number | null;
  status: StoreStatus;
  eligibility: Eligibility;
  usableToday: boolean;
  source?: 'catalog' | 'business';
  servesArea?: boolean;
  /** Storage paths of the business's photos (business listings only). */
  photos?: string[];
};

export type DealContext = {
  catalog: Catalog;
  zip: string;
  bracket: AgeBracket;
  held: Membership[];
  reports: Report[];
  now: string;
  radiusMiles?: number;
  listings?: PublicListing[];
};

/** Every row the context can see: nearby store rows plus nationwide rows. Excluded eligibility dropped. */
export function allRows(ctx: DealContext): DealRow[] {
  const { offers, stores, zipCentroids } = ctx.catalog;
  const center = zipCentroids[ctx.zip];
  const radius = ctx.radiusMiles ?? NEARBY_MILES;
  const rows: DealRow[] = [];
  const myState = stateForZip(ctx.zip);
  for (const offer of offers) {
    if (offer.states && (!myState || !offer.states.includes(myState))) continue;
    const elig = eligibility(offer, ctx.bracket, ctx.held);
    if (elig.kind === 'excluded') continue;
    const brand = brandIn(ctx.catalog, offer.brandId)!;
    if (offer.nationwide) {
      rows.push({ offer, brand, store: null, miles: null, status: 'call_to_confirm', eligibility: elig, usableToday: isUsableToday(offer, ctx.now, 'MD') });
      continue;
    }
    if (!center) continue;
    for (const store of stores) {
      if (!offerAppliesAtStore(offer, store)) continue;
      const miles = milesBetween(center, store);
      if (miles > radius) continue;
      rows.push({
        offer, brand, store, miles,
        status: storeStatus(offer.id, store.id, ctx.reports, ctx.now),
        eligibility: elig,
        usableToday: isUsableToday(offer, ctx.now, store.state),
      });
    }
  }
  rows.push(...businessRows(ctx.listings ?? [], ctx));
  // Stores that shoppers agree have closed are left out everywhere (list, map and search).
  const closed = new Map<string, boolean>();
  const isClosed = (id: string) => closed.get(id) ?? closed.set(id, storeReportedClosed(id, ctx.reports, ctx.now)).get(id)!;
  return rows.filter((r) => !r.store || !isClosed(r.store.id)).sort((a, b) => (a.miles ?? (a.servesArea ? 0 : Infinity)) - (b.miles ?? (b.servesArea ? 0 : Infinity)));
}

export function todaySections(ctx: DealContext & { category: Category }) {
  const every = allRows(ctx);
  const rows = every.filter((r) => r.usableToday);
  const nearby = rows.filter((r) => r.store && r.offer.category === ctx.category && r.status !== 'disputed');
  const reportedWorking = nearby.filter((r) => r.status === 'reported_working');
  const callToConfirm = nearby.filter((r) => r.status === 'call_to_confirm');
  const nationwide = rows.filter((r) => !r.store && r.offer.category === ctx.category);
  // Coverage, not today's availability: any nearby store with recent "worked" reports, any day, any category.
  const hasConfirmedNearby = every.some((r) => r.store && r.status === 'reported_working');
  return { reportedWorking, callToConfirm, nationwide, hasConfirmedNearby };
}

import { brandById, offers, stores, zipCentroids } from '../data/sample';
import { eligibility, type Eligibility } from './eligibility';
import { storeStatus } from './evidence';
import { milesBetween } from './geo';
import { isUsableToday, offerAppliesAtStore } from './schedule';
import type { AgeBracket, Brand, Category, Membership, Offer, Report, Store, StoreStatus } from './types';

export type DealRow = {
  offer: Offer;
  brand: Brand;
  store: Store | null;
  miles: number | null;
  status: StoreStatus;
  eligibility: Eligibility;
  usableToday: boolean;
};

export type DealContext = {
  zip: string;
  bracket: AgeBracket;
  held: Membership[];
  reports: Report[];
  now: string;
  radiusMiles?: number;
};

/** Every row the context can see: nearby store rows plus nationwide rows. Excluded eligibility dropped. */
export function allRows(ctx: DealContext): DealRow[] {
  const center = zipCentroids[ctx.zip];
  const radius = ctx.radiusMiles ?? 25;
  const rows: DealRow[] = [];
  for (const offer of offers) {
    const elig = eligibility(offer, ctx.bracket, ctx.held);
    if (elig.kind === 'excluded') continue;
    const brand = brandById(offer.brandId)!;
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
  return rows.sort((a, b) => (a.miles ?? Infinity) - (b.miles ?? Infinity));
}

export function todaySections(ctx: DealContext & { category: Category }) {
  const rows = allRows(ctx).filter((r) => r.usableToday);
  const nearby = rows.filter((r) => r.store && r.offer.category === ctx.category && r.status !== 'disputed');
  const reportedWorking = nearby.filter((r) => r.status === 'reported_working');
  const callToConfirm = nearby.filter((r) => r.status === 'call_to_confirm');
  const nationwide = rows.filter((r) => !r.store && (ctx.category === 'local' || r.offer.category === ctx.category));
  return { reportedWorking, callToConfirm, nationwide, hasConfirmedNearby: reportedWorking.length > 0 };
}

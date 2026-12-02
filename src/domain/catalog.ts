import { MONTGOMERY_ZIPS } from '../../shared/listings/zips';
import type { Brand, Offer, Store } from './types';

/** Company-wide deals the app knows about (brands, their stores and offers) plus ZIP centres for distances. */
export type Catalog = {
  brands: Brand[];
  stores: Store[];
  offers: Offer[];
  zipCentroids: Record<string, { lat: number; lng: number }>;
};

/** No company deals yet: only businesses' own listings show. ZIP centres cover the private-test area. */
export const EMPTY_CATALOG: Catalog = { brands: [], stores: [], offers: [], zipCentroids: MONTGOMERY_ZIPS };

export const brandIn = (c: Catalog, id: string) => c.brands.find((b) => b.id === id);
export const storeIn = (c: Catalog, id: string) => c.stores.find((s) => s.id === id);
export const offerIn = (c: Catalog, id: string) => c.offers.find((o) => o.id === id);

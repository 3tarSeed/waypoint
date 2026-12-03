import type { Brand, Offer, Store } from './types';

/** Company-wide deals the app knows about (brands, their stores and offers) plus ZIP centres for distances. */
export type Catalog = {
  brands: Brand[];
  stores: Store[];
  offers: Offer[];
  zipCentroids: Record<string, { lat: number; lng: number }>;
};

/** No company deals: only businesses' own listings show. */
export const EMPTY_CATALOG: Catalog = { brands: [], stores: [], offers: [], zipCentroids: {} };

export const brandIn = (c: Catalog, id: string) => c.brands.find((b) => b.id === id);
export const storeIn = (c: Catalog, id: string) => c.stores.find((s) => s.id === id);
export const offerIn = (c: Catalog, id: string) => c.offers.find((o) => o.id === id);

/** Deals marked "in store once listed" move to their chain's real stores when that chain has a store list. */
export function withListedChains(catalog: Catalog, listed: readonly string[]): Catalog {
  if (!catalog.offers.some((o) => o.inStoreWhenListed && listed.includes(o.brandId))) return catalog;
  return { ...catalog, offers: catalog.offers.map((o) => (o.inStoreWhenListed && listed.includes(o.brandId) ? { ...o, nationwide: false } : o)) };
}

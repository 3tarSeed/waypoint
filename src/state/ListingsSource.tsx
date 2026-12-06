import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ListingRepo } from '../../shared/listings/repo';
import type { PublicListing } from '../../shared/listings/types';
import { useAreaOrigin } from './AppState';

type Repo = Pick<ListingRepo, 'liveListings'> & { listingsNear?(lat: number, lng: number, miles: number): Promise<PublicListing[]> };

type Value = { listings: PublicListing[]; refresh(): Promise<void> };
const Ctx = createContext<Value>({ listings: [], refresh: async () => {} });

const POLL_MS = 30000;

/**
 * Loads live business listings on open, on refresh (pull down), every 30 seconds, and when the shopper's place or
 * distance changes. With Supabase, only the listings near the place are fetched.
 */
export function ListingsSourceProvider({ repo, children }: { repo: Repo; children: React.ReactNode }) {
  const [listings, setListings] = useState<PublicListing[]>([]);
  const area = useAreaOrigin();
  const lat = area?.origin?.lat, lng = area?.origin?.lng, miles = area?.miles ?? 10, outside = area === null;
  const refresh = useCallback((): Promise<void> => {
    const request =
      repo.listingsNear && lat != null && lng != null ? repo.listingsNear(lat, lng, miles)
      : !repo.listingsNear || outside ? repo.liveListings()
      : null;
    // Keep showing the last good list if the backend can't be reached.
    return request ? request.then(setListings, () => {}) : Promise.resolve();
  }, [repo, lat, lng, miles, outside]);
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, POLL_MS);
    return () => clearInterval(t);
  }, [refresh]);
  return <Ctx.Provider value={{ listings, refresh }}>{children}</Ctx.Provider>;
}

export const useListings = () => useContext(Ctx);

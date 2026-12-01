import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ListingRepo } from '../../shared/listings/repo';
import type { PublicListing } from '../../shared/listings/types';

type Value = { listings: PublicListing[]; refresh(): Promise<void> };
const Ctx = createContext<Value>({ listings: [], refresh: async () => {} });

const POLL_MS = 30000;

/** Loads live business listings on open, on refresh (pull down), and every 30 seconds. */
export function ListingsSourceProvider({ repo, children }: { repo: Pick<ListingRepo, 'liveListings'>; children: React.ReactNode }) {
  const [listings, setListings] = useState<PublicListing[]>([]);
  const refresh = useCallback(async () => {
    try {
      setListings(await repo.liveListings());
    } catch {
      // Keep showing the last good list if the backend can't be reached.
    }
  }, [repo]);
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, POLL_MS);
    return () => clearInterval(t);
  }, [refresh]);
  return <Ctx.Provider value={{ listings, refresh }}>{children}</Ctx.Provider>;
}

export const useListings = () => useContext(Ctx);

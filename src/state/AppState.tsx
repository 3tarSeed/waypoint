import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState as PhoneApp } from 'react-native';
import { NEARBY_MILES } from '../../shared/listings/visibility';
import { withListedChains, type Catalog } from '../domain/catalog';
import type { AgeBracket, Membership, Report, Store } from '../domain/types';
import { NoLocation, roundPoint, type LocationSource } from './location';
import { CatalogNearby, type Centre, type NearbySource, type Place } from './nearby';
import { BLANK_PROFILE, DeviceFavoritesStore, favoriteKey, type DealView, type Favorite, type FavoritesStore, type NewReport, type Profile, type ProfileStore, type ReportsStore } from './stores';

type AppStateValue = {
  /** False until the saved details have been read from the phone. */
  ready: boolean;
  /** True until the shopper has given a ZIP and an age range. */
  needsSetup: boolean;
  /** The shopper's ZIP code; with "Near me" on, the ZIP code nearest the phone. */
  zip: string;
  setZip(zip: string): void;
  /** How far "nearby" reaches: 5, 10 (default) or 25 miles. */
  miles: number;
  setMiles(m: number): void;
  /** List, cards or map; saved on this phone. */
  dealView: DealView;
  setDealView(v: DealView): void;
  /** Deals saved with the heart, newest first; kept on this phone. */
  favorites: Favorite[];
  isFavorite(offerId: string, storeId: string | null): boolean;
  toggleFavorite(f: Omit<Favorite, 'key' | 'savedAt'>): void;
  /** True when results are measured from the phone's location rather than the ZIP. */
  nearMe: boolean;
  /** What happened the last time the phone's location was asked for. */
  locationStatus: LocationStatus;
  /** Asks for the phone's location (showing the phone's prompt if needed) and, if given, switches to it. */
  turnOnMyLocation(): Promise<LocationStatus>;
  /** Back to measuring from the ZIP code. */
  useZipInstead(): void;
  /** The point distances are measured from, once known. */
  origin: Centre | null;
  /** The shopper's age range ('65+' while not yet chosen, so a deal page opened from a link still reads sensibly). */
  bracket: AgeBracket;
  setBracket(b: AgeBracket): void;
  held: Membership[];
  toggleMembership(m: Membership): void;
  reports: Report[];
  addReport(r: NewReport): string;
  undoReport(key: string): void;
  now: string;
  /** The company catalog plus the chain stores near the shopper and their ZIP's centre. */
  catalog: Catalog;
  /** Nearby stores: 'unknown' means the ZIP doesn't exist; 'error' means they couldn't be loaded (try again). */
  areaStatus: AreaStatus;
  retryArea(): void;
  /** Reloads everyone's reports, so another shopper's report shows without restarting the app. */
  refreshReports(): Promise<void>;
};

export type AreaStatus = 'loading' | 'ready' | 'unknown' | 'error';
export type LocationStatus = 'off' | 'asking' | 'on' | 'denied' | 'unavailable' | 'phone_off';
export const MILE_CHOICES = [5, 10, 25] as const;

const Ctx = createContext<AppStateValue | null>(null);

/** Keeps "now" current, so "available today" follows the real clock. A fixed `now` is for tests. */
function useNow(fixed?: string) {
  const [now, setNow] = useState(() => fixed ?? new Date().toISOString());
  useEffect(() => {
    if (fixed) return;
    const t = setInterval(() => setNow(new Date().toISOString()), 60_000);
    return () => clearInterval(t);
  }, [fixed]);
  return fixed ?? now;
}

const placeKey = (p: Place | null, miles: number) =>
  !p ? '' : p.kind === 'zip' ? `zip:${p.zip}:${miles}` : `here:${p.lat},${p.lng}:${miles}`;

/** Loads the place's centre, its ZIP and the chains' stores within the distance whenever the place or distance changes. */
function useArea(place: Place | null, miles: number, catalog: Catalog, source: NearbySource) {
  const key = placeKey(place, miles);
  const [attempt, setAttempt] = useState(0);
  const brandIds = useMemo(() => [...new Set(catalog.offers.filter((o) => !o.nationwide).map((o) => o.brandId))], [catalog]);
  // Each place, distance, source, chain list or retry is a new request. The area remembers which request it
  // answers, so a newer one reads as loading (a ready area stays ready while it refreshes).
  const request = useMemo(() => ({ key, source, brandIds, attempt }), [key, source, brandIds, attempt]);
  const [area, setArea] = useState<{ key: string; request: typeof request | null; status: AreaStatus; centre: Centre | null; zip: string | null; stores: Store[] }>(
    { key: '', request: null, status: 'loading', centre: null, zip: null, stores: [] },
  );
  useEffect(() => {
    if (!place) return;
    let live = true;
    request.source.load(place, miles, request.brandIds).then(
      (r) => { if (live) setArea({ key, request, status: r.centre ? 'ready' : 'unknown', centre: r.centre, zip: r.zip, stores: r.stores }); },
      () => {
        if (live) setArea((a) => (a.key === key
          ? { ...a, request, status: a.status === 'ready' ? 'ready' : 'error' }
          : { key, request, status: 'error', centre: null, zip: null, stores: [] }));
      },
    );
    return () => { live = false; };
    // `place` and `miles` are captured through `key` (in `request`), which changes whenever they do.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);
  const current = area.key === key;
  const status: AreaStatus = !current ? 'loading' : area.request !== request && area.status !== 'ready' ? 'loading' : area.status;
  const zip = current ? area.zip : null;
  const merged = useMemo<Catalog>(() => {
    if (!current || !area.centre || !zip) return catalog;
    const known = new Set(catalog.stores.map((x) => x.id));
    return {
      ...catalog,
      stores: [...catalog.stores, ...area.stores.filter((x) => !known.has(x.id))],
      // Distances are measured from the place's own point (the phone's, with "Near me" on).
      zipCentroids: { ...catalog.zipCentroids, [zip]: area.centre },
    };
  }, [catalog, area, current, zip]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return {
    catalog: merged, zip, origin: current ? area.centre : null,
    status, retry,
  };
}

export function AppStateProvider({ children, catalog, profileStore, reportsStore, nearby, location, now: fixedNow, favoritesStore }: {
  children: React.ReactNode; catalog: Catalog; profileStore: ProfileStore; reportsStore: ReportsStore;
  nearby?: NearbySource; location?: LocationSource; now?: string; favoritesStore?: FavoritesStore;
}) {
  const [favStore] = useState<FavoritesStore>(() => favoritesStore ?? new DeviceFavoritesStore());
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  useEffect(() => { let live = true; favStore.load().then((l) => { if (live) setFavorites(l); }); return () => { live = false; }; }, [favStore]);
  const isFavorite = useCallback((offerId: string, storeId: string | null) => favorites.some((f) => f.key === favoriteKey(offerId, storeId)), [favorites]);
  const toggleFavorite = useCallback((f: Omit<Favorite, 'key' | 'savedAt'>) => {
    const key = favoriteKey(f.offerId, f.storeId);
    setFavorites((prev) => {
      const next = prev.some((x) => x.key === key) ? prev.filter((x) => x.key !== key) : [{ ...f, key, savedAt: new Date().toISOString() }, ...prev];
      favStore.save(next);
      return next;
    });
  }, [favStore]);
  const now = useNow(fixedNow);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile>(BLANK_PROFILE);
  const [reports, setReports] = useState<Report[]>([]);
  const pending = useRef(new Map<string, { report: Report; id: Promise<string | null>; saved?: boolean }>());
  const seq = useRef(0);

  useEffect(() => {
    let live = true;
    profileStore.load().then((p) => { if (live) { setProfile(p); setReady(true); } });
    // Reports made before the shared ones arrive are kept alongside them.
    reportsStore.load().then((r) => { if (live) setReports((early) => [...r, ...early]); }).catch(() => {});
    return () => { live = false; };
  }, [profileStore, reportsStore]);

  const update = useCallback((change: (p: Profile) => Profile) => {
    setProfile((p) => { const next = change(p); profileStore.save(next); return next; });
  }, [profileStore]);

  const addReport = useCallback((r: NewReport) => {
    seq.current += 1;
    const key = `report-${seq.current}`;
    // Shown at once; history is kept and latest-wins counting happens in the domain rules.
    const report: Report = { ...r, userId: 'me', at: new Date(new Date(now).getTime() - 100000 + seq.current).toISOString(), trusted: false };
    setReports((prev) => [...prev, report]);
    const entry: { report: Report; id: Promise<string | null>; saved?: boolean } = { report, id: reportsStore.add(r).catch(() => null) };
    entry.id.then((id) => { if (id) entry.saved = true; });
    pending.current.set(key, entry);
    return key;
  }, [now, reportsStore]);

  const undoReport = useCallback((key: string) => {
    const p = pending.current.get(key);
    if (!p) return;
    pending.current.delete(key);
    setReports((prev) => prev.filter((x) => x !== p.report));
    p.id.then((id) => {
      if (!id) return;
      // After a refresh the saved copy may be showing instead of the local one.
      setReports((prev) => prev.filter((x) => x.id !== id));
      reportsStore.remove(id).catch(() => {});
    });
  }, [reportsStore]);

  const refreshReports = useCallback(async () => {
    const shared = await reportsStore.load().catch(() => null);
    if (!shared) return;
    // Reports still being saved aren't in the shared list yet, so they stay.
    const unsaved = [...pending.current.values()].filter((p) => !p.saved).map((p) => p.report);
    setReports([...shared, ...unsaved]);
  }, [reportsStore]);

  // Coming back to the app picks up reports others made in the meantime.
  useEffect(() => {
    const sub = PhoneApp.addEventListener('change', (s) => { if (s === 'active') refreshReports(); });
    return () => sub.remove();
  }, [refreshReports]);

  const source = useMemo<NearbySource>(() => nearby ?? new CatalogNearby(catalog), [nearby, catalog]);
  // Which chains have store lists decides where "in store once listed" deals show. Until known, they stay nationwide.
  const [listed, setListed] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    source.chainsWithStores?.().then((c) => { if (live) setListed(c); }, () => {});
    return () => { live = false; };
  }, [source]);
  const liveCatalog = useMemo(() => withListedChains(catalog, listed), [catalog, listed]);
  const locator = useMemo(() => location ?? new NoLocation(), [location]);
  const miles = profile.miles ?? NEARBY_MILES;

  // The phone's position lives only here, in memory: never saved, forgotten when the app closes.
  const [here, setHere] = useState<Centre | null>(null);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('off');
  const askedAtStart = useRef(false);

  const readLocation = useCallback(async (ask: boolean): Promise<LocationStatus> => {
    setLocationStatus('asking');
    const fix = await locator.current({ ask });
    if (!fix.ok) { const r = fix.reason === 'off' ? 'phone_off' : fix.reason; setLocationStatus(r); return r; }
    setHere(roundPoint(fix.lat, fix.lng));
    setLocationStatus('on');
    return 'on';
  }, [locator]);

  // "Near me" was chosen before: read the position again (without a prompt) each time the app opens.
  useEffect(() => {
    if (!ready || !profile.nearMe || askedAtStart.current) return;
    askedAtStart.current = true;
    readLocation(false);
  }, [ready, profile.nearMe, readLocation]);

  const turnOnMyLocation = useCallback(async () => {
    askedAtStart.current = true; // this reading counts as the one for this time the app is open
    const r = await readLocation(true);
    if (r === 'on') update((p) => ({ ...p, nearMe: true }));
    return r;
  }, [readLocation, update]);
  const useZipInstead = useCallback(() => { setLocationStatus('off'); update(({ nearMe: _, ...p }) => p); }, [update]);
  const setMiles = useCallback((m: number) => update((p) => ({ ...p, miles: m })), [update]);
  const setDealView = useCallback((v: DealView) => update((p) => ({ ...p, dealView: v })), [update]);

  const nearMe = !!profile.nearMe && locationStatus === 'on' && !!here;
  const place = useMemo<Place | null>(() => {
    if (nearMe && here) return { kind: 'here', lat: here.lat, lng: here.lng };
    return profile.zip && /^\d{5}$/.test(profile.zip) ? { kind: 'zip', zip: profile.zip } : null;
  }, [nearMe, here, profile.zip]);
  const area = useArea(place, miles, liveCatalog, source);

  // Typing a ZIP code switches back from "Near me".
  const setZip = useCallback((zip: string) => update(({ nearMe: _, ...p }) => ({ ...p, zip })), [update]);
  const setBracket = useCallback((bracket: AgeBracket) => update((p) => ({ ...p, bracket })), [update]);
  const toggleMembership = useCallback(
    (m: Membership) => update((p) => ({ ...p, held: p.held.includes(m) ? p.held.filter((x) => x !== m) : [...p.held, m] })),
    [update],
  );

  const value = useMemo(() => ({
    ready, needsSetup: !profile.zip || !profile.bracket,
    zip: (nearMe ? area.zip : null) ?? profile.zip ?? '', setZip, miles, setMiles, dealView: profile.dealView ?? 'list', setDealView, favorites, isFavorite, toggleFavorite, nearMe, locationStatus, turnOnMyLocation, useZipInstead,
    origin: area.origin,
    bracket: profile.bracket ?? '65+', setBracket, held: profile.held, toggleMembership,
    reports, addReport, undoReport, refreshReports, now, catalog: area.catalog, areaStatus: area.status, retryArea: area.retry,
  }), [ready, profile, setZip, miles, setMiles, setDealView, favorites, isFavorite, toggleFavorite, nearMe, locationStatus, turnOnMyLocation, useZipInstead, setBracket, toggleMembership,
    reports, addReport, undoReport, refreshReports, now, area]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** For providers that may sit outside the app state (e.g. in tests): the area's point and distance, if known. */
export function useAreaOrigin(): { origin: Centre | null; miles: number } | null {
  const v = useContext(Ctx);
  return v ? { origin: v.origin, miles: v.miles } : null;
}

export function useAppState(): AppStateValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppState must be used inside AppStateProvider');
  return v;
}

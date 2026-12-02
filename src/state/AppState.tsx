import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { NEARBY_MILES } from '../../shared/listings/visibility';
import type { Catalog } from '../domain/catalog';
import type { AgeBracket, Membership, Report, Store } from '../domain/types';
import { CatalogNearby, type Centre, type NearbySource } from './nearby';
import { BLANK_PROFILE, type NewReport, type Profile, type ProfileStore, type ReportsStore } from './stores';

type AppStateValue = {
  /** False until the saved details have been read from the phone. */
  ready: boolean;
  /** True until the shopper has given a ZIP and an age range. */
  needsSetup: boolean;
  zip: string;
  setZip(zip: string): void;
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
};

export type AreaStatus = 'loading' | 'ready' | 'unknown' | 'error';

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

/** Loads the ZIP's centre and the chains' stores within the nearby distance whenever the ZIP changes. */
function useArea(zip: string, catalog: Catalog, source: NearbySource) {
  const [area, setArea] = useState<{ zip: string; status: AreaStatus; centre: Centre | null; stores: Store[] }>(
    { zip: '', status: 'loading', centre: null, stores: [] },
  );
  const [attempt, setAttempt] = useState(0);
  const brandIds = useMemo(() => [...new Set(catalog.offers.filter((o) => !o.nationwide).map((o) => o.brandId))], [catalog]);
  useEffect(() => {
    if (!/^\d{5}$/.test(zip)) return;
    let live = true;
    setArea((a) => (a.zip === zip ? { ...a, status: a.status === 'ready' ? 'ready' : 'loading' } : { zip, status: 'loading', centre: null, stores: [] }));
    source.load(zip, NEARBY_MILES, brandIds).then(
      (r) => { if (live) setArea({ zip, status: r.centre ? 'ready' : 'unknown', centre: r.centre, stores: r.stores }); },
      () => { if (live) setArea((a) => ({ ...a, zip, status: a.zip === zip && a.status === 'ready' ? 'ready' : 'error' })); },
    );
    return () => { live = false; };
  }, [zip, source, brandIds, attempt]);
  const merged = useMemo<Catalog>(() => {
    if (area.zip !== zip || !area.centre) return catalog;
    const known = new Set(catalog.stores.map((x) => x.id));
    return {
      ...catalog,
      stores: [...catalog.stores, ...area.stores.filter((x) => !known.has(x.id))],
      zipCentroids: { ...catalog.zipCentroids, [zip]: area.centre },
    };
  }, [catalog, area, zip]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { catalog: merged, status: area.zip === zip ? area.status : ('loading' as AreaStatus), retry };
}

export function AppStateProvider({ children, catalog, profileStore, reportsStore, nearby, now: fixedNow }: {
  children: React.ReactNode; catalog: Catalog; profileStore: ProfileStore; reportsStore: ReportsStore; nearby?: NearbySource; now?: string;
}) {
  const now = useNow(fixedNow);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile>(BLANK_PROFILE);
  const [reports, setReports] = useState<Report[]>([]);
  const pending = useRef(new Map<string, { report: Report; id: Promise<string | null> }>());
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
    pending.current.set(key, { report, id: reportsStore.add(r).catch(() => null) });
    return key;
  }, [now, reportsStore]);

  const undoReport = useCallback((key: string) => {
    const p = pending.current.get(key);
    if (!p) return;
    pending.current.delete(key);
    setReports((prev) => prev.filter((x) => x !== p.report));
    p.id.then((id) => { if (id) reportsStore.remove(id).catch(() => {}); });
  }, [reportsStore]);

  const source = useMemo(() => nearby ?? new CatalogNearby(catalog), [nearby, catalog]);
  const area = useArea(profile.zip ?? '', catalog, source);

  const setZip = useCallback((zip: string) => update((p) => ({ ...p, zip })), [update]);
  const setBracket = useCallback((bracket: AgeBracket) => update((p) => ({ ...p, bracket })), [update]);
  const toggleMembership = useCallback(
    (m: Membership) => update((p) => ({ ...p, held: p.held.includes(m) ? p.held.filter((x) => x !== m) : [...p.held, m] })),
    [update],
  );

  const value = useMemo(() => ({
    ready, needsSetup: !profile.zip || !profile.bracket,
    zip: profile.zip ?? '', setZip, bracket: profile.bracket ?? '65+', setBracket, held: profile.held, toggleMembership,
    reports, addReport, undoReport, now, catalog: area.catalog, areaStatus: area.status, retryArea: area.retry,
  }), [ready, profile, setZip, setBracket, toggleMembership, reports, addReport, undoReport, now, area]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppStateValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppState must be used inside AppStateProvider');
  return v;
}

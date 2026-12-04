import React from 'react';
import { NOW, SAMPLE_CATALOG, seedReports } from '../data/sample';
import { AppStateProvider } from '../state/AppState';
import { MemoryProfileStore, MemoryReportsStore, type Profile } from '../state/stores';

/** The fictional walkthrough world for tests: sample catalog and reports, a shopper near 20854 aged 65+, Tuesday noon. */
export function SampleAppStateProvider({ children, now = NOW, profile, reportsStore }: { children: React.ReactNode; now?: string; profile?: Profile; reportsStore?: MemoryReportsStore }) {
  const [stores] = React.useState(() => ({
    profile: new MemoryProfileStore({ dealView: 'cards', ...(profile ?? { zip: '20854', bracket: '65+', held: [] }) }),
    reports: reportsStore ?? new MemoryReportsStore(seedReports, () => now),
  }));
  return (
    <AppStateProvider catalog={SAMPLE_CATALOG} profileStore={stores.profile} reportsStore={stores.reports} now={now}>
      {children}
    </AppStateProvider>
  );
}

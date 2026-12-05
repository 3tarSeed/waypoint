import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold } from '@expo-google-fonts/atkinson-hyperlegible';
import { SourceSerif4_600SemiBold } from '@expo-google-fonts/source-serif-4';
import Constants from 'expo-constants';
import { HttpListingRepo } from '../shared/listings/httpRepo';
import { PublicListingsRest } from '../shared/listings/publicRest';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../shared/listings/supabaseConfig';
import { NATIONWIDE_CATALOG } from '../src/data/nationwide';
import { shopperSupabase } from '../src/lib/supabase';
import { AppStateProvider } from '../src/state/AppState';
import { DeviceLocation } from '../src/state/location';
import { SupabaseNearby } from '../src/state/nearby';
import { loadResearchOffers, withResearch } from '../src/state/researchOffers';
import { DeviceProfileStore } from '../src/state/stores';
import { SupabaseReportsStore } from '../src/state/supabaseReports';
import { ListingsSourceProvider } from '../src/state/ListingsSource';
import { colors } from '../src/theme';

// Real business listings come from Supabase. Set EXPO_PUBLIC_DEMO_API=1 to use the walkthrough's demo backend
// on the computer running Expo (port 8787) instead.
const host = (Constants.expoConfig?.hostUri ?? 'localhost:8081').split(':')[0];
const listingsRepo = process.env.EXPO_PUBLIC_DEMO_API
  ? new HttpListingRepo(`http://${host}:8787`)
  : new PublicListingsRest(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

// Shoppers' details stay on the phone; reports are shared through Supabase. Company deals are the checked
// list, shown at real stores near the shopper; local deals come from businesses' own listings.
const profileStore = new DeviceProfileStore();
const reportsStore = new SupabaseReportsStore(shopperSupabase);
// Every US ZIP code and the chains' stores near it.
const nearby = new SupabaseNearby(shopperSupabase as never);
// The phone's location, only when the shopper taps "Use my location".
const location = new DeviceLocation();

export default function RootLayout() {
  const [loaded] = useFonts({ AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold, SourceSerif4_600SemiBold });
  // Hand-checked deals show at once; Adam's published research offers join when they arrive.
  const [catalog, setCatalog] = useState(NATIONWIDE_CATALOG);
  useEffect(() => {
    loadResearchOffers(shopperSupabase as never).then((r) => setCatalog((c) => withResearch(c, r)), () => {});
  }, []);
  if (!loaded) return null;
  return (
    <AppStateProvider catalog={catalog} profileStore={profileStore} reportsStore={reportsStore} nearby={nearby} location={location}>
      <ListingsSourceProvider repo={listingsRepo}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ivory } }} />
      </ListingsSourceProvider>
    </AppStateProvider>
  );
}

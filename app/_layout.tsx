import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold } from '@expo-google-fonts/atkinson-hyperlegible';
import { SourceSerif4_600SemiBold } from '@expo-google-fonts/source-serif-4';
import Constants from 'expo-constants';
import { HttpListingRepo } from '../shared/listings/httpRepo';
import { PublicListingsRest } from '../shared/listings/publicRest';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../shared/listings/supabaseConfig';
import { AppStateProvider } from '../src/state/AppState';
import { ListingsSourceProvider } from '../src/state/ListingsSource';
import { colors } from '../src/theme';

// Real business listings come from Supabase. Set EXPO_PUBLIC_DEMO_API=1 to use the walkthrough's demo backend
// on the computer running Expo (port 8787) instead.
const host = (Constants.expoConfig?.hostUri ?? 'localhost:8081').split(':')[0];
const listingsRepo = process.env.EXPO_PUBLIC_DEMO_API
  ? new HttpListingRepo(`http://${host}:8787`)
  : new PublicListingsRest(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

export default function RootLayout() {
  const [loaded] = useFonts({ AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold, SourceSerif4_600SemiBold });
  if (!loaded) return null;
  return (
    <AppStateProvider>
      <ListingsSourceProvider repo={listingsRepo}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ivory } }} />
      </ListingsSourceProvider>
    </AppStateProvider>
  );
}

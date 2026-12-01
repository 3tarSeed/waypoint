import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold } from '@expo-google-fonts/atkinson-hyperlegible';
import { SourceSerif4_600SemiBold } from '@expo-google-fonts/source-serif-4';
import Constants from 'expo-constants';
import { HttpListingRepo } from '../shared/listings/httpRepo';
import { AppStateProvider } from '../src/state/AppState';
import { ListingsSourceProvider } from '../src/state/ListingsSource';
import { colors } from '../src/theme';

// Walkthrough backend: the demo memory API on the computer running Expo (port 8787). Supabase replaces it in Task 7.
const host = (Constants.expoConfig?.hostUri ?? 'localhost:8081').split(':')[0];
const listingsRepo = new HttpListingRepo(`http://${host}:8787`);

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

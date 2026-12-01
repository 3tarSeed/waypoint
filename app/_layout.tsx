import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold } from '@expo-google-fonts/atkinson-hyperlegible';
import { SourceSerif4_600SemiBold } from '@expo-google-fonts/source-serif-4';
import { AppStateProvider } from '../src/state/AppState';
import { colors } from '../src/theme';

export default function RootLayout() {
  const [loaded] = useFonts({ AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold, SourceSerif4_600SemiBold });
  if (!loaded) return null;
  return (
    <AppStateProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ivory } }} />
    </AppStateProvider>
  );
}

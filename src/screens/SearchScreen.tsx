import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DealCard } from '../components/DealCard';
import { SampleBanner, s as ui } from '../components/ui';
import { searchDeals } from '../domain/search';
import { useAppState } from '../state/AppState';
import { useListings } from '../state/ListingsSource';
import { colors, fonts } from '../theme';

export function SearchScreen() {
  const { zip, bracket, held, reports, now } = useAppState();
  const { listings } = useListings();
  const [query, setQuery] = useState('');
  const rows = searchDeals(query, { zip, bracket, held, reports, now, listings });
  const q = query.trim();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.ivory }}>
      <ScrollView contentContainerStyle={st.content} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={st.h1}>Search</Text>
        <SampleBanner text="Sample data: these businesses and offers are fictional." />
        <TextInput
          accessibilityLabel="Search deals"
          placeholder="Business, deal or town"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
          style={st.input}
          returnKeyType="search"
        />
        {!q && <Text style={ui.body}>{`Search by business, deal or town near ${zip}. Stores with recent problems show here with a warning.`}</Text>}
        {!!q && rows.length === 0 && <Text style={ui.body}>{`No deals match "${q}" near ${zip}.`}</Text>}
        {rows.map((r) => <DealCard key={`${r.offer.id}-${r.store?.id ?? 'online'}`} row={r} />)}
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  h1: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 34, color: colors.navy },
  input: { minHeight: 54, borderWidth: 1.5, borderColor: colors.navy, borderRadius: 14, backgroundColor: colors.card, paddingHorizontal: 16, fontFamily: fonts.body, fontSize: 19, color: colors.navy },
});

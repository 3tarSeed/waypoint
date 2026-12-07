import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DealCard } from '../components/DealCard';
import { DealRowGroup } from '../components/DealRow';
import { DealMap } from '../components/DealMap';
import { PlaceBar } from '../components/PlaceBar';
import { Button, s as ui } from '../components/ui';
import { searchDeals } from '../domain/search';
import { MILE_CHOICES, useAppState } from '../state/AppState';
import { useListings } from '../state/ListingsSource';
import { clipScroll, colors, fonts, readableWidth } from '../theme';

export function SearchScreen() {
  const { zip, bracket, held, reports, now, catalog, miles, setMiles, nearMe, origin, dealView: view, setDealView: setView } = useAppState();
  const { listings } = useListings();
  const [query, setQuery] = useState('');
  const rows = searchDeals(query, { catalog, zip, bracket, held, reports, now, listings, radiusMiles: miles });
  const q = query.trim();
  const where = nearMe ? 'near you' : /^\d{5}$/.test(zip) ? `near ${zip}` : 'near you';
  const hasPlace = nearMe || /^\d{5}$/.test(zip);
  const wider = MILE_CHOICES.find((m) => m > miles);
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.ivory }}>
      <ScrollView style={clipScroll} contentContainerStyle={[st.content, readableWidth]} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={st.h1}>Search</Text>
        <TextInput
          accessibilityLabel="Search deals"
          placeholder="Business, deal or town"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
          style={st.input}
          returnKeyType="search"
        />
        <PlaceBar view={view} onView={setView} />
        {!q && hasPlace && <Text style={ui.body}>{`Search by business, deal, kind of place or town ${where}. Stores with recent problems show here with a warning.`}</Text>}
        {!!q && rows.length === 0 && (
          <>
            <Text style={ui.body}>{`No deals match "${q}" within ${miles} miles ${where}.`}</Text>
            {wider && <Button label={`Try ${wider} miles`} variant="secondary" onPress={() => setMiles(wider)} />}
          </>
        )}
        {view === 'map' && origin && !!q && (
          <DealMap rows={rows} origin={origin} miles={miles} notOnMap={rows.filter((r) => !r.store || r.miles == null).length}
            emptyText={`No stores match "${q}" within ${miles} miles.`} />
        )}
        {view === 'list' && <DealRowGroup rows={rows} />}
        {view === 'cards' && rows.map((r) => <DealCard key={`${r.offer.id}-${r.store?.id ?? 'online'}`} row={r} />)}
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  h1: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 34, color: colors.navy },
  input: { minHeight: 54, borderWidth: 1.5, borderColor: colors.navy, borderRadius: 14, backgroundColor: colors.card, paddingHorizontal: 16, fontFamily: fonts.body, fontSize: 19, color: colors.navy },
});

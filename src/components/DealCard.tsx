import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { photoUrl } from '../../shared/listings/photos';
import { SUPABASE_URL } from '../../shared/listings/supabaseConfig';
import type { DealRow } from '../domain/today';
import { colors, fonts } from '../theme';
import { FavoriteHeart } from './Heart';
import { whoFor } from '../domain/eligibility';
import { CheckIcon, InfoIcon, WarningIcon } from './Icons';

export const dealHref = (row: DealRow) => `/deal/${row.offer.id}/${row.store?.id ?? 'online'}`;

export function evidenceFor(row: DealRow): { text: string; tone: 'good' | 'neutral' | 'warn' } {
  if (!row.store) return { text: row.source === 'business' ? 'Listed by the business' : 'Listed by the company', tone: 'neutral' };
  if (row.source === 'business' && row.status === 'call_to_confirm') return { text: 'Listed by the business', tone: 'neutral' };
  if (row.status === 'reported_working') return { text: 'Reported working at this location', tone: 'good' };
  if (row.status === 'disputed') return { text: 'Recent problems at this store', tone: 'warn' };
  return { text: 'Listed by the company · not yet reported at this store', tone: 'neutral' };
}

export function claimLineFor(row: DealRow): string {
  if (row.store && (row.status === 'disputed' || (row.status !== 'reported_working' && row.offer.participation === 'unknown'))) return 'Ask before you pay.';
  if (!row.store && row.source !== 'business' && row.offer.participation === 'unknown') return 'Can differ by location. Ask before you pay.';
  return row.offer.howToClaim;
}

export function DealCard({ row }: { row: DealRow }) {
  const router = useRouter();
  const ev = evidenceFor(row);
  const place = row.servesArea ? 'Serves your area' : row.store ? `${row.store.city} · ${row.miles!.toFixed(1)} mi` : row.source === 'business' ? 'Online' : row.offer.placeLabel ?? 'Nationwide';
  const who = row.eligibility.kind === 'check' ? row.eligibility.label : whoFor(row.offer);
  const color = ev.tone === 'good' ? colors.green : ev.tone === 'warn' ? colors.warning : colors.muted;
  return (
    <Pressable
      testID={`card-${row.offer.id}-${row.store?.id ?? 'online'}`}
      accessibilityRole="link"
      onPress={() => router.push(dealHref(row) as never)}
      style={({ pressed }) => [st.card, pressed && { opacity: 0.85 }]}
    >
      {row.photos?.[0] && (
        <Image accessibilityLabel={`Photo from ${row.brand.name}`} source={{ uri: photoUrl(SUPABASE_URL, row.photos[0]) }} style={st.photo} resizeMode="cover" />
      )}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4 }}>
        <Text maxFontSizeMultiplier={2} style={[st.savings, { flex: 1 }]}>{row.offer.savings}</Text>
        <View style={{ marginTop: -10, marginRight: -10 }}><FavoriteHeart row={row} /></View>
      </View>
      <Text maxFontSizeMultiplier={2} style={st.meta}>
        {row.brand.name} · {place}
      </Text>
      <Text maxFontSizeMultiplier={2} style={st.meta}>
        {who} · {row.offer.when}
      </Text>
      {!row.usableToday && <Text maxFontSizeMultiplier={2} style={st.meta}>Not available today</Text>}
      <Text maxFontSizeMultiplier={2} style={st.claim}>{claimLineFor(row)}</Text>
      <View style={st.evidence}>
        {ev.tone === 'good' ? <CheckIcon /> : ev.tone === 'warn' ? <WarningIcon /> : <InfoIcon />}
        <Text maxFontSizeMultiplier={2} style={[st.evidenceText, { color }]}>{ev.text}</Text>
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 18, gap: 6 },
  photo: { height: 170, marginTop: -18, marginHorizontal: -18, marginBottom: 8, borderTopLeftRadius: 15, borderTopRightRadius: 15, backgroundColor: colors.border },
  savings: { fontFamily: fonts.bold, fontSize: 27, lineHeight: 33, color: colors.navy },
  meta: { fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: colors.muted },
  claim: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 25, color: colors.navy, marginTop: 4 },
  evidence: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#EFE9DA' },
  evidenceText: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, flexShrink: 1 },
});

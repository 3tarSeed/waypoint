import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { DealRow as Row } from '../domain/today';
import { colors, fonts } from '../theme';
import { dealHref, evidenceFor } from './DealCard';
import { WarningIcon } from './Icons';

/** The short form of a deal for the List view: what you save, then who and where. Tap for the full deal page. */
export function DealRowItem({ row, last }: { row: Row; last?: boolean }) {
  const router = useRouter();
  const ev = evidenceFor(row);
  const place = row.servesArea ? 'Serves your area' : row.store ? `${row.store.city} · ${row.miles!.toFixed(1)} mi` : row.source === 'business' ? 'Online' : 'Nationwide';
  return (
    <Pressable
      testID={`row-${row.offer.id}-${row.store?.id ?? 'online'}`}
      accessibilityRole="link"
      accessibilityLabel={`${row.offer.savings}. ${row.brand.name}, ${place}${ev.tone === 'warn' ? '. Recent problems at this store' : ''}${row.usableToday ? '' : '. Not available today'}`}
      onPress={() => router.push(dealHref(row) as never)}
      style={({ pressed }) => [st.row, !last && st.divider, pressed && { backgroundColor: colors.sand }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text maxFontSizeMultiplier={2} style={st.savings}>{row.offer.savings}</Text>
        <Text maxFontSizeMultiplier={2} style={st.meta}>{row.brand.name} · {place}</Text>
        {ev.tone === 'warn' && (
          <View style={st.warn}><WarningIcon /><Text maxFontSizeMultiplier={2} style={st.warnText}>Recent problems here</Text></View>
        )}
        {!row.usableToday && <Text maxFontSizeMultiplier={2} style={st.meta}>Not available today</Text>}
      </View>
      <Text style={st.chevron} accessibilityElementsHidden importantForAccessibility="no">›</Text>
    </Pressable>
  );
}

/** A section of rows in one white box. */
export function DealRowGroup({ rows }: { rows: Row[] }) {
  if (rows.length === 0) return null;
  return (
    <View style={st.group}>
      {rows.map((r, i) => <DealRowItem key={`${r.offer.id}-${r.store?.id ?? 'online'}`} row={r} last={i === rows.length - 1} />)}
    </View>
  );
}

const st = StyleSheet.create({
  group: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, paddingHorizontal: 16, minHeight: 64 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  savings: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.navy },
  meta: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.muted },
  warn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  warnText: { fontFamily: fonts.bold, fontSize: 15, color: colors.warning },
  chevron: { fontFamily: fonts.bold, fontSize: 28, color: colors.muted },
});

import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { DealRow } from '../domain/today';
import { useAppState } from '../state/AppState';
import { colors } from '../theme';

const HEART = 'M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.2 4.4 2.5.2.3.6.3.8 0 .8-1.3 2.3-2.5 4.4-2.5 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z';

/** Place a deal shows under, as the Saved tab will show it. */
export const placeFor = (row: DealRow) =>
  row.servesArea ? 'Serves your area' : row.store ? `${row.store.city} · ${row.miles!.toFixed(1)} mi` : row.source === 'business' ? 'Online' : row.offer.placeLabel ?? 'Nationwide';

/** The heart in the corner of a deal: tap to save it to the Saved tab, tap again to remove it. */
export function FavoriteHeart({ row }: { row: DealRow }) {
  const { isFavorite, toggleFavorite } = useAppState();
  const storeId = row.store?.id ?? null;
  const on = isFavorite(row.offer.id, storeId);
  return (
    <HeartButton
      on={on}
      name={row.brand.name}
      onPress={() => toggleFavorite({ offerId: row.offer.id, storeId, savings: row.offer.savings, business: row.brand.name, place: placeFor(row) })}
    />
  );
}

export function HeartButton({ on, name, onPress }: { on: boolean; name: string; onPress(): void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={on ? `Remove ${name} from favorites` : `Save ${name} to favorites`}
      accessibilityState={{ selected: on }}
      hitSlop={6}
      onPress={(e) => { e?.stopPropagation?.(); onPress(); }}
      style={({ pressed }) => [st.hit, pressed && { opacity: 0.6 }]}
    >
      <Svg width={28} height={28} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Path d={HEART} fill={on ? colors.warning : 'none'} stroke={on ? colors.warning : colors.navy} strokeWidth={1.8} strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

const st = StyleSheet.create({
  hit: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});

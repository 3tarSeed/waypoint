import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { useRouter } from 'expo-router';
import type { DealRow } from '../domain/today';
import type { Centre } from '../state/nearby';
import { colors, fonts } from '../theme';
import { dealHref } from './DealCard';
import { Button, s as ui } from './ui';

const METERS_PER_MILE = 1609.34;

/** One pin per store, with every deal there today. */
export type StorePin = { storeId: string; name: string; city: string; miles: number; lat: number; lng: number; rows: DealRow[] };

export function groupByStore(rows: DealRow[]): StorePin[] {
  const pins = new Map<string, StorePin>();
  for (const r of rows) {
    // Only places with their own spot on the map: businesses that come to you have none.
    if (!r.store || r.miles == null) continue;
    const p = pins.get(r.store.id) ?? { storeId: r.store.id, name: r.brand.name, city: r.store.city, miles: r.miles, lat: r.store.lat, lng: r.store.lng, rows: [] };
    p.rows.push(r);
    pins.set(r.store.id, p);
  }
  return [...pins.values()].sort((a, b) => a.miles - b.miles);
}

const pinLabel = (p: StorePin) =>
  `${p.name}, ${p.city}, ${p.miles.toFixed(1)} miles, ${p.rows.length === 1 ? '1 deal' : `${p.rows.length} deals`}`;

/**
 * The same in-store deals as the list, as pins around the shopper's place. Tapping a pin shows that store's deals
 * underneath. `notOnMap` counts deals with no place of their own (nationwide, online, businesses that come to you).
 */
export function DealMap({ rows, origin, miles, notOnMap }: { rows: DealRow[]; origin: Centre; miles: number; notOnMap: number }) {
  const router = useRouter();
  const pins = useMemo(() => groupByStore(rows), [rows]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = pins.find((p) => p.storeId === selectedId) ?? null;
  // Show the whole distance ring, with a little room around it.
  const delta = ((2 * miles) / 69) * 1.15;

  return (
    <View style={st.wrap}>
      <MapView
        testID="deal-map"
        accessible
        accessibilityLabel={`Map of ${pins.length === 1 ? '1 store' : `${pins.length} stores`}. The list shows the same deals.`}
        style={st.map}
        initialRegion={{ latitude: origin.lat, longitude: origin.lng, latitudeDelta: delta, longitudeDelta: delta / Math.cos((origin.lat * Math.PI) / 180) }}
        showsUserLocation={false}
        toolbarEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
      >
        <Circle center={{ latitude: origin.lat, longitude: origin.lng }} radius={miles * METERS_PER_MILE} strokeColor={colors.navy} strokeWidth={2} fillColor="rgba(31, 45, 74, 0.06)" />
        <Marker coordinate={{ latitude: origin.lat, longitude: origin.lng }} accessibilityLabel="Where distances are measured from" tracksViewChanges={false} anchor={{ x: 0.5, y: 0.5 }}>
          <View style={st.here} />
        </Marker>
        {pins.map((p) => (
          <Marker
            key={p.storeId}
            testID={`pin-${p.storeId}`}
            coordinate={{ latitude: p.lat, longitude: p.lng }}
            accessibilityLabel={pinLabel(p)}
            onPress={() => setSelectedId(p.storeId)}
            tracksViewChanges={false}
          >
            <View style={[st.pin, p.storeId === selectedId && st.pinOn]}>
              <Text maxFontSizeMultiplier={1} style={[st.pinText, p.storeId === selectedId && { color: colors.ivory }]}>
                {p.rows.length > 1 ? `${p.name.charAt(0)}${p.rows.length}` : p.name.charAt(0)}
              </Text>
            </View>
          </Marker>
        ))}
      </MapView>

      {pins.length === 0 && <Text style={ui.body}>{`No stores with deals today within ${miles} miles. Try a wider distance.`}</Text>}
      {pins.length > 0 && !selected && <Text style={ui.body}>Tap a pin to see that store's deals.</Text>}

      {selected && (
        <View testID="map-card" style={st.card} accessibilityLiveRegion="polite">
          <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={st.cardTitle}>{selected.name}</Text>
          <Text style={ui.body}>{`${selected.city} · ${selected.miles.toFixed(1)} mi`}</Text>
          {selected.rows.map((r) => (
            <View key={r.offer.id} style={st.deal}>
              <Text style={st.savings}>{r.offer.savings}</Text>
              <Text style={ui.body}>{r.status === 'reported_working' ? 'Reported working here recently.' : 'Not confirmed here yet. Ask before you pay.'}</Text>
              <Button label="See deal" accessibilityLabel={`See deal: ${r.offer.savings}`} onPress={() => router.push(dealHref(r) as never)} />
            </View>
          ))}
        </View>
      )}

      {notOnMap > 0 && (
        <Text style={ui.body}>{`${notOnMap === 1 ? '1 more offer has' : `${notOnMap} more offers have`} no store on the map (nationwide, online or they come to you). Switch to List to see ${notOnMap === 1 ? 'it' : 'them'}.`}</Text>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { gap: 12 },
  map: { height: 380, borderRadius: 16, overflow: 'hidden' },
  here: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.green, borderWidth: 3, borderColor: colors.ivory },
  pin: { minWidth: 44, height: 44, paddingHorizontal: 8, borderRadius: 22, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  pinOn: { backgroundColor: colors.navy },
  pinText: { fontFamily: fonts.bold, fontSize: 18, color: colors.navy },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 18, gap: 10, borderWidth: 1.5, borderColor: colors.borderStrong },
  cardTitle: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 29, color: colors.navy },
  deal: { gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.borderStrong },
  savings: { fontFamily: fonts.bold, fontSize: 19, color: colors.navy },
});

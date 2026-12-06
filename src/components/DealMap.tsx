import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { useRouter } from 'expo-router';
import type { DealRow } from '../domain/today';
import type { Centre } from '../state/nearby';
import { colors, fonts } from '../theme';
import { dealHref } from './DealCard';
import { Button, s as ui } from './ui';

const METERS_PER_MILE = 1609.34;

/** One store and its deals today. */
export type StoreStop = { storeId: string; name: string; city: string; miles: number; lat: number; lng: number; rows: DealRow[] };
/** One pin: a store, or several at the same shopping center (within a quarter mile) so pins don't sit on top of each other. */
export type PlacePin = { id: string; lat: number; lng: number; miles: number; stores: StoreStop[] };

const SAME_PLACE_MILES = 0.25;
const milesApart = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * 3958.8 * Math.asin(Math.sqrt(h));
};

export function groupByStore(rows: DealRow[]): StoreStop[] {
  const stops = new Map<string, StoreStop>();
  for (const r of rows) {
    // Only places with their own spot on the map: businesses that come to you have none.
    if (!r.store || r.miles == null) continue;
    const p = stops.get(r.store.id) ?? { storeId: r.store.id, name: r.brand.name, city: r.store.city, miles: r.miles, lat: r.store.lat, lng: r.store.lng, rows: [] };
    p.rows.push(r);
    stops.set(r.store.id, p);
  }
  return [...stops.values()].sort((a, b) => a.miles - b.miles);
}

/** Nearest stores first; each joins the first pin within a quarter mile of it, or starts its own. */
export function pinsFor(rows: DealRow[]): PlacePin[] {
  const pins: PlacePin[] = [];
  for (const s of groupByStore(rows)) {
    const near = pins.find((p) => milesApart(p, s) <= SAME_PLACE_MILES);
    if (near) near.stores.push(s);
    else pins.push({ id: s.storeId, lat: s.lat, lng: s.lng, miles: s.miles, stores: [s] });
  }
  return pins;
}

const dealCount = (p: PlacePin) => p.stores.reduce((n, s) => n + s.rows.length, 0);
const deals = (n: number) => (n === 1 ? '1 deal' : `${n} deals`);
const STATUS_LINE: Record<string, string> = {
  reported_working: 'Reported working here recently.',
  call_to_confirm: 'Not confirmed here yet. Ask before you pay.',
  disputed: 'Recent problems at this store. Call first.',
};
const and = (names: string[]) => (names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const pinLabel = (p: PlacePin) => {
  const first = p.stores[0];
  const where = `${first.city}, ${p.miles.toFixed(1)} miles, ${deals(dealCount(p))}`;
  return p.stores.length === 1 ? `${first.name}, ${where}` : `${p.stores.length} stores: ${and(p.stores.map((s) => s.name))}, ${where}`;
};
const pinText = (p: PlacePin) => (p.stores.length === 1 && dealCount(p) === 1 ? p.stores[0].name.charAt(0) : String(dealCount(p)));

/**
 * The same in-store deals as the list, as pins around the shopper's place. Tapping a pin shows that store's deals
 * underneath. `notOnMap` counts deals with no place of their own (nationwide, online, businesses that come to you).
 */
export function DealMap({ rows, origin, miles, notOnMap, emptyText }: {
  rows: DealRow[]; origin: Centre; miles: number; notOnMap: number; emptyText?: string;
}) {
  const router = useRouter();
  const pins = useMemo(() => pinsFor(rows), [rows]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = pins.find((p) => p.id === selectedId) ?? null;
  const storeCount = pins.reduce((n, p) => n + p.stores.length, 0);
  // Android draws a custom pin once, as a picture: let it redraw briefly after it appears or changes, or the
  // letter and the selected colour never show. Then stop, so a crowded map stays smooth.
  // A new token on every change turns redrawing back on until its timer marks that token settled.
  const redrawToken = useMemo(() => ({ selectedId, pins }), [selectedId, pins]);
  const [settled, setSettled] = useState<typeof redrawToken | null>(null);
  const redraw = settled !== redrawToken;
  useEffect(() => {
    const t = setTimeout(() => setSettled(redrawToken), 800);
    return () => clearTimeout(t);
  }, [redrawToken]);
  // Show the whole distance ring, with a little room around it.
  const delta = ((2 * miles) / 69) * 1.15;
  const region = { latitude: origin.lat, longitude: origin.lng, latitudeDelta: delta, longitudeDelta: delta / Math.cos((origin.lat * Math.PI) / 180) };
  // Android can drop the starting position when the map is laid out late (inside a scrolling screen), so move
  // there again once the map says it is ready.
  const mapRef = useRef<MapView>(null);
  const onReady = () => mapRef.current?.animateToRegion?.(region, 0);

  return (
    <View style={st.wrap}>
      <MapView
        // A new place or distance starts the map afresh around it; otherwise it never moves by itself.
        key={`${origin.lat},${origin.lng},${miles}`}
        testID="deal-map"
        accessible
        accessibilityLabel={`Map of ${storeCount === 1 ? '1 store' : `${storeCount} stores`}. The list shows the same deals.`}
        style={st.map}
        ref={mapRef}
        initialRegion={region}
        onMapReady={onReady}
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
            key={p.id}
            testID={`pin-${p.id}`}
            coordinate={{ latitude: p.lat, longitude: p.lng }}
            accessibilityLabel={pinLabel(p)}
            onPress={() => setSelectedId(p.id)}
            tracksViewChanges={redraw}
          >
            <View style={[st.pin, p.id === selectedId && st.pinOn]}>
              <Text maxFontSizeMultiplier={1} style={[st.pinText, p.id === selectedId && { color: colors.ivory }]}>{pinText(p)}</Text>
            </View>
          </Marker>
        ))}
      </MapView>

      {pins.length === 0 && <Text style={ui.body}>{emptyText ?? `No stores with deals today within ${miles} miles. Try a wider distance.`}</Text>}
      {pins.length > 0 && !selected && <Text style={ui.body}>Tap a pin to see that store&apos;s deals.</Text>}

      {selected && (
        <View testID="map-card" style={st.card} accessibilityLiveRegion="polite">
          {selected.stores.map((s) => (
            <View key={s.storeId} style={st.store}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={st.cardTitle}>{s.name}</Text>
              <Text style={ui.body}>{`${s.city} · ${s.miles.toFixed(1)} mi`}</Text>
              {s.rows.map((r) => (
                <View key={r.offer.id} style={st.deal}>
                  <Text style={st.savings}>{r.offer.savings}</Text>
                  <Text style={ui.body}>{STATUS_LINE[r.status] ?? STATUS_LINE.call_to_confirm}</Text>
                  <Button label="See deal" accessibilityLabel={`See deal: ${s.name}, ${r.offer.savings}`} onPress={() => router.push(dealHref(r) as never)} />
                </View>
              ))}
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
  store: { gap: 8 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 18, gap: 10, borderWidth: 1.5, borderColor: colors.borderStrong },
  cardTitle: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 29, color: colors.navy },
  deal: { gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.borderStrong },
  savings: { fontFamily: fonts.bold, fontSize: 19, color: colors.navy },
});

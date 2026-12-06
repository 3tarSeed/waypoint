import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MILE_CHOICES, useAppState } from '../state/AppState';
import { colors, fonts } from '../theme';
import { PinIcon } from './Icons';
import { Button, s as ui } from './ui';
import type { DealView } from '../state/stores';

export type { DealView } from '../state/stores';

function Choice({ label, selected, onPress, a11y }: { label: string; selected: boolean; onPress(): void; a11y?: string }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={[st.pill, selected && st.pillOn]}
    >
      <Text maxFontSizeMultiplier={1.6} style={[st.pillText, selected && { color: colors.ivory }]}>{label}</Text>
    </Pressable>
  );
}

/** Before the phone's own prompt: what the location is for, in plain words. */
function LocationExplainer({ onContinue, onCancel }: { onContinue(): void; onCancel(): void }) {
  return (
    <View style={st.notice}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={st.noticeTitle}>Use your location?</Text>
      <Text style={ui.body}>Waypoint uses your location only to find deals near you, while you use the app. It isn&apos;t saved or shared.</Text>
      <Text style={ui.body}>Your phone will ask you to allow it next.</Text>
      <View style={st.row}>
        <Button label="Continue" onPress={onContinue} />
        <Button label="Not now" variant="secondary" onPress={onCancel} />
      </View>
    </View>
  );
}

/**
 * Where results come from (the ZIP code or the phone's location), how far they reach, and, when a screen offers a
 * map, whether they show as a list or a map.
 */
export function PlaceBar({ view, onView }: { view?: DealView; onView?(v: DealView): void }) {
  const { zip, setZip, miles, setMiles, nearMe, locationStatus, turnOnMyLocation, useZipInstead } = useAppState();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(zip);
  const [explaining, setExplaining] = useState(false);
  // No ZIP code saved yet (Search opened before the first-time setup on Today): ask for one right here.
  const noZip = !nearMe && !/^\d{5}$/.test(zip);
  const where = noZip ? 'Enter your ZIP code to see deals.' : `Showing deals near ${zip}.`;

  return (
    <View style={st.wrap}>
      {noZip && !editing && locationStatus !== 'unavailable' && locationStatus !== 'denied' && locationStatus !== 'phone_off' && (
        <Text style={ui.body}>Enter your ZIP code, or use your location, to see deals.</Text>
      )}
      {editing || noZip ? (
        <View style={st.row}>
          <TextInput
            accessibilityLabel="ZIP code"
            value={draft}
            onChangeText={(t) => setDraft(t.replace(/\D/g, '').slice(0, 5))}
            keyboardType="number-pad"
            maxLength={5}
            style={st.zipInput}
          />
          <Button label="Done" disabled={draft.length !== 5} onPress={() => { setZip(draft); setEditing(false); }} style={{ flexGrow: 0 }} />
        </View>
      ) : (
        <View style={st.row}>
          <View style={st.label}>
            <PinIcon />
            <Text maxFontSizeMultiplier={2} style={st.labelText}>
              {nearMe ? `Near you (${zip})` : `Near ${zip}`}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Change ZIP" onPress={() => { setDraft(nearMe ? '' : zip); setEditing(true); }} style={st.linkBtn}>
            <Text style={st.linkText}>Change</Text>
          </Pressable>
        </View>
      )}

      {!editing && !explaining && (
        nearMe
          ? <Button label="Use my ZIP code instead" variant="secondary" onPress={useZipInstead} />
          : <Button label={locationStatus === 'asking' ? 'Finding you…' : 'Use my location'} variant="secondary" disabled={locationStatus === 'asking'} onPress={() => setExplaining(true)} />
      )}
      {explaining && (
        <LocationExplainer
          onCancel={() => setExplaining(false)}
          onContinue={() => { setExplaining(false); turnOnMyLocation(); }}
        />
      )}
      {!nearMe && locationStatus === 'denied' && (
        <Text style={ui.body}>{`Location is off for Waypoint. To use it, allow location for Waypoint in your phone's Settings. ${where}`}</Text>
      )}
      {!nearMe && locationStatus === 'phone_off' && (
        <Text style={ui.body}>{`Location is turned off on this phone. To use it, turn on Location in your phone's Settings. ${where}`}</Text>
      )}
      {!nearMe && locationStatus === 'unavailable' && (
        <Text style={ui.body}>{`We couldn't find your location just now. ${where}`}</Text>
      )}

      <Text maxFontSizeMultiplier={2} style={st.groupLabel}>Within</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Distance" style={st.pills}>
        {MILE_CHOICES.map((m) => (
          <Choice key={m} label={`${m} mi`} a11y={`${m} miles`} selected={miles === m} onPress={() => setMiles(m)} />
        ))}
      </View>

      {view && onView && (
        <>
          <Text maxFontSizeMultiplier={2} style={st.groupLabel}>Show</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel="Show deals as" style={st.pills}>
            <Choice label="List" selected={view === 'list'} onPress={() => onView('list')} />
            <Choice label="Cards" selected={view === 'cards'} onPress={() => onView('cards')} />
            <Choice label="Map" selected={view === 'map'} onPress={() => onView('map')} />
          </View>
        </>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  labelText: { fontFamily: fonts.bold, fontSize: 19, color: colors.navy, flexShrink: 1 },
  zipInput: { flexGrow: 1, minHeight: 52, borderWidth: 1.5, borderColor: colors.navy, borderRadius: 12, backgroundColor: colors.card, paddingHorizontal: 14, fontFamily: fonts.bold, fontSize: 20, color: colors.navy },
  linkBtn: { minHeight: 48, minWidth: 48, justifyContent: 'center', paddingHorizontal: 4 },
  linkText: { fontFamily: fonts.bold, fontSize: 18, color: colors.green, textDecorationLine: 'underline' },
  groupLabel: { fontFamily: fonts.bold, fontSize: 16, color: colors.muted },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pill: { minHeight: 48, paddingHorizontal: 18, borderRadius: 24, borderWidth: 1.5, borderColor: colors.borderStrong, backgroundColor: colors.card, justifyContent: 'center', flexGrow: 1 },
  pillOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  pillText: { fontFamily: fonts.bold, fontSize: 17, color: colors.navy, textAlign: 'center' },
  notice: { backgroundColor: colors.sand, borderRadius: 16, padding: 18, gap: 10 },
  noticeTitle: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 29, color: colors.navy },
});

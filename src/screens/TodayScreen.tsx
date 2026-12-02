import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { DealCard } from '../components/DealCard';
import { PinIcon } from '../components/Icons';
import { Button, SampleBanner, SectionHeading, Wordmark, s as ui } from '../components/ui';
import { todaySections } from '../domain/today';
import type { AgeBracket, Category, Membership } from '../domain/types';
import { useAppState } from '../state/AppState';
import { useListings } from '../state/ListingsSource';
import { colors, fonts } from '../theme';

const FILTERS: { label: string; value: Category }[] = [
  { label: 'Nearby', value: 'local' },
  { label: 'Gas', value: 'gas' },
  { label: 'Travel', value: 'travel' },
];
const BRACKETS: { label: string; value: AgeBracket }[] = [
  { label: '50–54', value: '50-54' },
  { label: '55–59', value: '55-59' },
  { label: '60–64', value: '60-64' },
  { label: '65+', value: '65+' },
];
const DEMO_MEMBERSHIPS: Membership[] = ['AARP', 'AAA'];

function Pill({ label, selected, onPress }: { label: string; selected: boolean; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[st.pill, selected && st.pillOn]}>
      <Text style={[st.pillText, selected && { color: colors.ivory }]}>{label}</Text>
    </Pressable>
  );
}

function ZipBar() {
  const { zip, setZip } = useAppState();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(zip);
  if (editing) {
    return (
      <View style={st.zipRow}>
        <TextInput
          accessibilityLabel="ZIP code"
          value={draft}
          onChangeText={(t) => setDraft(t.replace(/\D/g, '').slice(0, 5))}
          keyboardType="number-pad"
          maxLength={5}
          style={st.zipInput}
        />
        <Button
          label="Done"
          disabled={draft.length !== 5}
          onPress={() => {
            setZip(draft);
            setEditing(false);
          }}
          style={{ flexGrow: 0 }}
        />
      </View>
    );
  }
  return (
    <View style={st.zipRow}>
      <View style={st.zipLabel}>
        <PinIcon />
        <Text style={st.zipText}>{`Near ${zip}`}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Change ZIP" onPress={() => { setDraft(zip); setEditing(true); }} style={st.linkBtn}>
        <Text style={st.linkText}>Change</Text>
      </Pressable>
    </View>
  );
}

function DemoProfile() {
  const { bracket, setBracket, held, toggleMembership } = useAppState();
  const [open, setOpen] = useState(false);
  const summary = `${BRACKETS.find((b) => b.value === bracket)!.label} · ${held.length ? held.join(', ') : 'no memberships'}`;
  return (
    <View style={st.demo}>
      <View style={st.zipRow}>
        <Text style={st.demoText}>{`Demo profile (prototype only): ${summary}`}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Change demo profile" onPress={() => setOpen(!open)} style={st.linkBtn}>
          <Text style={st.linkText}>{open ? 'Close' : 'Change'}</Text>
        </Pressable>
      </View>
      {open && (
        <View style={{ gap: 10 }}>
          <View style={st.pills}>
            {BRACKETS.map((b) => (
              <Pill key={b.value} label={b.label} selected={bracket === b.value} onPress={() => setBracket(b.value)} />
            ))}
          </View>
          <View style={st.pills}>
            {DEMO_MEMBERSHIPS.map((m) => {
              const on = held.includes(m);
              return (
                <Pressable key={m} accessibilityRole="switch" accessibilityLabel={`${m} member`} accessibilityState={{ checked: on }} onPress={() => toggleMembership(m)} style={[st.pill, on && st.pillOn]}>
                  <Text style={[st.pillText, on && { color: colors.ivory }]}>{`${m} member${on ? ' ✓' : ''}`}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

/** A quiet invitation for business owners, at the end of the list where shoppers have finished looking. */
function ForBusinesses() {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel="Own a business? List your senior discount, free"
      onPress={() => router.push('/business')} style={st.business}
    >
      <Text maxFontSizeMultiplier={2} style={st.businessTitle}>Own a business?</Text>
      <Text maxFontSizeMultiplier={2} style={st.linkText}>List your senior discount, free</Text>
    </Pressable>
  );
}

export function TodayScreen() {
  const { zip, bracket, held, reports, now } = useAppState();
  const { listings, refresh } = useListings();
  const [category, setCategory] = useState<Category>('local');
  const t = todaySections({ zip, bracket, held, reports, now, category, listings });
  const noneNearby = t.reportedWorking.length === 0 && t.callToConfirm.length === 0;
  const showEmpty = category === 'local' && !t.hasConfirmedNearby;
  const emptyText = !noneNearby
    ? 'The nearby deals below come from the companies themselves. Ask before you pay, then tell us whether it worked.'
    : t.nationwide.length > 0
      ? 'Nothing nearby is listed for today yet. Nationwide offers are below.'
      : 'Nothing nearby is listed for today yet.';

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.ivory }}>
      <ScrollView testID="today-scroll" contentContainerStyle={st.content} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} />}>
        <Wordmark />
        <SampleBanner text="Sample data: these businesses and offers are fictional." />
        <ZipBar />
        <View style={st.pills}>
          {FILTERS.map((f) => (
            <Pill key={f.value} label={f.label} selected={category === f.value} onPress={() => setCategory(f.value)} />
          ))}
        </View>
        <DemoProfile />

        {showEmpty && (
          <View style={st.notice}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={st.noticeTitle}>
              We haven't confirmed any nearby deals yet.
            </Text>
            <Text style={ui.body}>{emptyText}</Text>
          </View>
        )}

        {t.reportedWorking.length > 0 && <SectionHeading>Reported working nearby</SectionHeading>}
        {t.reportedWorking.map((r) => <DealCard key={`${r.offer.id}-${r.store!.id}`} row={r} />)}

        {t.callToConfirm.length > 0 && <SectionHeading>Not confirmed here yet</SectionHeading>}
        {t.callToConfirm.map((r) => <DealCard key={`${r.offer.id}-${r.store!.id}`} row={r} />)}

        {t.nationwide.length > 0 && <SectionHeading>Nationwide offers</SectionHeading>}
        {t.nationwide.map((r) => <DealCard key={`${r.offer.id}-online`} row={r} />)}

        {showEmpty && (
          <Button label="Add a deal you know about" variant="secondary" accessibilityHint="Coming in a later version" onPress={() => {}} />
        )}

        <ForBusinesses />
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  business: { marginTop: 18, paddingVertical: 16, borderTopWidth: 1, borderTopColor: colors.border, gap: 4, minHeight: 44 },
  businessTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.navy },
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  zipRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  zipLabel: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  zipText: { fontFamily: fonts.bold, fontSize: 19, color: colors.navy, flexShrink: 1 },
  zipInput: { flexGrow: 1, minHeight: 52, borderWidth: 1.5, borderColor: colors.navy, borderRadius: 12, backgroundColor: colors.card, paddingHorizontal: 14, fontFamily: fonts.bold, fontSize: 20, color: colors.navy },
  linkBtn: { minHeight: 48, minWidth: 48, justifyContent: 'center', paddingHorizontal: 4 },
  linkText: { fontFamily: fonts.bold, fontSize: 18, color: colors.green, textDecorationLine: 'underline' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pill: { minHeight: 48, paddingHorizontal: 18, borderRadius: 24, borderWidth: 1.5, borderColor: colors.borderStrong, backgroundColor: colors.card, justifyContent: 'center', flexGrow: 1 },
  pillOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  pillText: { fontFamily: fonts.bold, fontSize: 17, color: colors.navy, textAlign: 'center' },
  demo: { gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong },
  demoText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.muted, flexShrink: 1 },
  notice: { backgroundColor: colors.sand, borderRadius: 16, padding: 18, gap: 8 },
  noticeTitle: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 29, color: colors.navy },
});

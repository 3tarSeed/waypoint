import React, { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { NEARBY_MILES } from '../../shared/listings/visibility';
import { DealCard } from '../components/DealCard';
import { PinIcon } from '../components/Icons';
import { Button, SectionHeading, Wordmark, s as ui } from '../components/ui';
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
const MEMBERSHIPS: Membership[] = ['AARP', 'AAA'];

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
        <Text style={st.zipText}>{`Within ${NEARBY_MILES} miles of ${zip}`}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Change ZIP" onPress={() => { setDraft(zip); setEditing(true); }} style={st.linkBtn}>
        <Text style={st.linkText}>Change</Text>
      </Pressable>
    </View>
  );
}

function AgePills() {
  const { bracket, setBracket } = useAppState();
  return (
    <View accessibilityRole="radiogroup" style={st.pills}>
      {BRACKETS.map((b) => (
        <Pill key={b.value} label={b.label} selected={bracket === b.value} onPress={() => setBracket(b.value)} />
      ))}
    </View>
  );
}

function MembershipToggles() {
  const { held, toggleMembership } = useAppState();
  return (
    <View style={st.pills}>
      {MEMBERSHIPS.map((m) => {
        const on = held.includes(m);
        return (
          <Pressable key={m} accessibilityRole="switch" accessibilityLabel={`${m} member`} accessibilityState={{ checked: on }} onPress={() => toggleMembership(m)} style={[st.pill, on && st.pillOn]}>
            <Text style={[st.pillText, on && { color: colors.ivory }]}>{`${m} member${on ? ' ✓' : ''}`}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The shopper's own details, kept on this phone: age range and memberships decide which deals they qualify for. */
function YourDetails() {
  const { bracket, held } = useAppState();
  const [open, setOpen] = useState(false);
  const summary = `${BRACKETS.find((b) => b.value === bracket)!.label} · ${held.length ? held.join(', ') : 'no memberships'}`;
  return (
    <View style={st.demo}>
      <View style={st.zipRow}>
        <Text style={st.demoText}>{`Your details: ${summary}`}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Change your details" onPress={() => setOpen(!open)} style={st.linkBtn}>
          <Text style={st.linkText}>{open ? 'Close' : 'Change'}</Text>
        </Pressable>
      </View>
      {open && (
        <View style={{ gap: 10 }}>
          <AgePills />
          <MembershipToggles />
        </View>
      )}
    </View>
  );
}

/** First visit: a ZIP and an age range are all we need. Nothing leaves the phone. */
function Welcome() {
  const { zip, setZip, setBracket } = useAppState();
  const [draft, setDraft] = useState(zip);
  const [age, setAge] = useState<AgeBracket | null>(null);
  const ok = draft.length === 5 && age !== null;
  return (
    <View style={{ gap: 14 }}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={st.noticeTitle}>Find discounts you can use today</Text>
      <Text style={ui.body}>Two quick questions so we only show deals you qualify for. Your answers stay on this phone.</Text>
      <Text style={st.question}>Your ZIP code</Text>
      <TextInput
        accessibilityLabel="Your ZIP code" value={draft} keyboardType="number-pad" maxLength={5}
        onChangeText={(t) => setDraft(t.replace(/\D/g, '').slice(0, 5))} style={st.zipInput}
      />
      <Text style={st.question}>Your age</Text>
      <View accessibilityRole="radiogroup" style={st.pills}>
        {BRACKETS.map((b) => <Pill key={b.value} label={b.label} selected={age === b.value} onPress={() => setAge(b.value)} />)}
      </View>
      <Text style={st.question}>Memberships (optional)</Text>
      <MembershipToggles />
      <Button label="Show my deals" disabled={!ok} onPress={() => { if (age) setBracket(age); setZip(draft); }} />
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
  const { ready, needsSetup } = useAppState();
  if (!ready) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.ivory, justifyContent: 'center' }}>
        <ActivityIndicator accessibilityLabel="Loading" color={colors.navy} />
      </SafeAreaView>
    );
  }
  if (needsSetup) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.ivory }}>
        <ScrollView contentContainerStyle={st.content} keyboardShouldPersistTaps="handled">
          <Wordmark />
          <Welcome />
        </ScrollView>
      </SafeAreaView>
    );
  }
  return <Deals />;
}

/** Says when the shopper's area isn't ready: a ZIP that doesn't exist, stores still loading, or a failed load. */
function AreaNotice() {
  const { zip, areaStatus, retryArea } = useAppState();
  if (areaStatus === 'ready') return null;
  if (areaStatus === 'loading') {
    return (
      <View style={st.zipLabel}>
        <ActivityIndicator color={colors.navy} />
        <Text style={ui.body}>Finding stores near you…</Text>
      </View>
    );
  }
  return (
    <View style={st.notice}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={st.noticeTitle}>
        {areaStatus === 'unknown' ? `We couldn't find ZIP code ${zip}.` : "We couldn't load stores near you."}
      </Text>
      <Text style={ui.body}>
        {areaStatus === 'unknown' ? 'Check the number and tap Change above. Nationwide offers are still shown below.' : 'Check your internet connection and try again. Nationwide offers are still shown below.'}
      </Text>
      {areaStatus === 'error' && <Button label="Try again" variant="secondary" onPress={retryArea} />}
    </View>
  );
}

function Deals() {
  const { zip, bracket, held, reports, now, catalog, areaStatus, retryArea } = useAppState();
  const { listings, refresh: refreshListings } = useListings();
  const refresh = () => { refreshListings(); retryArea(); };
  const [category, setCategory] = useState<Category>('local');
  const t = todaySections({ catalog, zip, bracket, held, reports, now, category, listings });
  const noneNearby = t.reportedWorking.length === 0 && t.callToConfirm.length === 0;
  const showEmpty = category === 'local' && !t.hasConfirmedNearby && areaStatus === 'ready';
  const emptyText = !noneNearby
    ? 'The nearby deals below come from the companies themselves. Ask before you pay, then tell us whether it worked.'
    : t.nationwide.length > 0
      ? 'Nothing nearby is listed for today yet. Nationwide offers are below.'
      : 'Nothing nearby is listed for today yet. Know a local business with a discount for older customers? They can list it free at gooddealahead.com.';

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.ivory }}>
      <ScrollView testID="today-scroll" contentContainerStyle={st.content} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} />}>
        <Wordmark />
        <ZipBar />
        <View style={st.pills}>
          {FILTERS.map((f) => (
            <Pill key={f.value} label={f.label} selected={category === f.value} onPress={() => setCategory(f.value)} />
          ))}
        </View>
        <YourDetails />
        <AreaNotice />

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
  question: { fontFamily: fonts.bold, fontSize: 18, color: colors.navy },
  demoText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.muted, flexShrink: 1 },
  notice: { backgroundColor: colors.sand, borderRadius: 16, padding: 18, gap: 8 },
  noticeTitle: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 29, color: colors.navy },
});

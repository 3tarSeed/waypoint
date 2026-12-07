import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, SectionHeading, Wordmark, s as ui } from '../components/ui';
import { AGING_AGENCIES, ELDERCARE_LOCATOR } from '../data/agingAgencies';
import { STATE_NAMES, stateForZip } from '../domain/zipState';
import { housingLine, kindLine, type BenefitsSource, type StateBenefit } from '../state/benefits';
import { useAppState } from '../state/AppState';
import { clipScroll, colors, fonts, readableWidth } from '../theme';

const SERVICES = ['Rides', 'In-home help', 'Respite care', 'Meal delivery'] as const;

type Load = { status: 'loading' } | { status: 'ready'; rows: StateBenefit[] } | { status: 'error' };

/**
 * The Help tab. Help at home points people to the agencies that run rides, in-home help, respite care and meals
 * (Waypoint never books, takes payment or sends anyone). State benefits lists reviewed programs for the state.
 */
export function HelpScreen({ benefits }: { benefits: BenefitsSource }) {
  const { zip } = useAppState();
  const fromZip = stateForZip(zip ?? '');
  const [picked, setPicked] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const state = picked ?? fromZip;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.ivory }}>
      <ScrollView style={clipScroll} contentContainerStyle={[st.content, readableWidth]}>
        <Wordmark />
        <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={st.h1}>
          {state ? `Help in ${STATE_NAMES[state]}` : 'Help near you'}
        </Text>
        {!state && !choosing && (
          <Text style={ui.body}>Enter your ZIP code on the Today tab, or choose your state.</Text>
        )}
        <Button
          label={state ? 'Choose a different state' : 'Choose your state'}
          accessibilityLabel={state ? 'Choose a different state' : 'Choose your state'}
          variant="secondary"
          onPress={() => setChoosing((c) => !c)}
        />
        {choosing && (
          <View style={st.picker}>
            {Object.entries(STATE_NAMES).sort((a, b) => a[1].localeCompare(b[1])).map(([code, name]) => (
              <Pressable
                key={code}
                accessibilityRole="button"
                accessibilityLabel={name}
                onPress={() => { setPicked(code); setChoosing(false); }}
                style={({ pressed }) => [st.pick, code === state && st.pickOn, pressed && { backgroundColor: colors.sand }]}
              >
                <Text maxFontSizeMultiplier={2} style={st.pickText}>{name}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {state && !choosing && (
          <>
            <HelpAtHome state={state} />
            <Benefits state={state} source={benefits} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function HelpAtHome({ state }: { state: string }) {
  const agency = AGING_AGENCIES[state];
  return (
    <View style={{ gap: 12 }}>
      <SectionHeading>Help at home</SectionHeading>
      <View style={st.chips}>
        {SERVICES.map((s) => <Text key={s} maxFontSizeMultiplier={2} style={st.chip}>{s}</Text>)}
      </View>
      <Text maxFontSizeMultiplier={2} style={st.notice}>No local providers verified yet.</Text>
      <Text style={ui.body}>These offices can connect you with rides, help at home, respite care and meals where you live.</Text>
      {agency && (
        <View style={st.card}>
          <Text maxFontSizeMultiplier={2} style={st.cardTitle}>{agency.name}</Text>
          <Text maxFontSizeMultiplier={2} style={st.meta}>{`Your state’s office on aging`}</Text>
          <View style={st.buttons}>
            {agency.phone && (
              <Button label={`Call ${agency.phoneLabel}`} accessibilityLabel={`Call ${agency.phoneLabel}`} onPress={() => Linking.openURL(`tel:${agency.phone}`)} />
            )}
            <Button
              label="Visit website"
              variant={agency.phone ? 'secondary' : 'primary'}
              accessibilityLabel={`Visit ${agency.name} website`}
              onPress={() => Linking.openURL(agency.url)}
            />
          </View>
        </View>
      )}
      <View style={st.card}>
        <Text maxFontSizeMultiplier={2} style={st.cardTitle}>{ELDERCARE_LOCATOR.name}</Text>
        <Text maxFontSizeMultiplier={2} style={st.meta}>{ELDERCARE_LOCATOR.about}</Text>
        <View style={st.buttons}>
          <Button
            label={`Call ${ELDERCARE_LOCATOR.phoneLabel}`}
            accessibilityLabel={`Call ${ELDERCARE_LOCATOR.phoneLabel}`}
            onPress={() => Linking.openURL(`tel:${ELDERCARE_LOCATOR.phone}`)}
          />
          <Button
            label="Visit website"
            variant="secondary"
            accessibilityLabel="Visit Eldercare Locator website"
            onPress={() => Linking.openURL(ELDERCARE_LOCATOR.url)}
          />
        </View>
      </View>
      <Text maxFontSizeMultiplier={2} style={st.note}>
        Waypoint only points you to providers. It doesn’t book rides, take payments or send caregivers.
      </Text>
    </View>
  );
}

function Benefits({ state, source }: { state: string; source: BenefitsSource }) {
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  // Each state, source or retry is a new request; until its answer arrives the section shows loading.
  const request = useMemo(() => ({ source, state, attempt }), [source, state, attempt]);
  const [answer, setAnswer] = useState<{ request: typeof request; load: Load } | null>(null);
  const load: Load = answer?.request === request ? answer.load : { status: 'loading' };
  useEffect(() => {
    let live = true;
    request.source.forState(request.state).then(
      (rows) => live && setAnswer({ request, load: { status: 'ready', rows } }),
      () => live && setAnswer({ request, load: { status: 'error' } }),
    );
    return () => { live = false; };
  }, [request]);

  return (
    <View style={{ gap: 12 }}>
      <SectionHeading>State benefits</SectionHeading>
      {load.status === 'loading' && <ActivityIndicator color={colors.green} accessibilityLabel="Loading state benefits" />}
      {load.status === 'error' && (
        <View style={{ gap: 10 }}>
          <Text style={ui.body}>Couldn’t load state benefits.</Text>
          <Button label="Try again" onPress={retry} />
        </View>
      )}
      {load.status === 'ready' && load.rows.length === 0 && (
        <View style={{ gap: 6 }}>
          <Text maxFontSizeMultiplier={2} style={st.notice}>{`We’re still checking state benefits for ${STATE_NAMES[state]}.`}</Text>
          <Text style={ui.body}>Your state’s office on aging, above, can tell you what’s available.</Text>
        </View>
      )}
      {load.status === 'ready' && load.rows.length > 0 && (
        <>
          {load.rows.map((b) => <BenefitCard key={b.id} b={b} />)}
          <Text maxFontSizeMultiplier={2} style={st.note}>
            This list doesn’t decide who qualifies. Rules and amounts change each year: check with the agency before you apply.
          </Text>
        </>
      )}
    </View>
  );
}

function BenefitCard({ b }: { b: StateBenefit }) {
  const kind = kindLine(b.type);
  const home = housingLine(b.housing);
  const who = [b.minAge ? `Ages ${b.minAge}+` : null, home, b.jurisdiction].filter(Boolean).join(' · ');
  return (
    <View testID={`benefit-${b.id}`} style={st.card}>
      <Text maxFontSizeMultiplier={2} style={st.kicker}>{b.category}</Text>
      <Text maxFontSizeMultiplier={2} style={st.cardTitle}>{b.program}</Text>
      {!!who && <Text maxFontSizeMultiplier={2} style={st.meta}>{who}</Text>}
      <Text maxFontSizeMultiplier={2} style={st.bodyDark}>{b.benefit}</Text>
      {kind && <Text maxFontSizeMultiplier={2} style={st.warn}>{kind}</Text>}
      {!!b.restrictions && <Text maxFontSizeMultiplier={2} style={st.meta}>{b.restrictions}</Text>}
      <Button
        label="Visit the agency page"
        variant="secondary"
        accessibilityLabel={`Visit the agency page for ${b.program}`}
        onPress={() => Linking.openURL(b.sourceUrl)}
      />
    </View>
  );
}

const st = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  h1: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 34, color: colors.navy },
  picker: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  pick: { minHeight: 52, justifyContent: 'center', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  pickOn: { backgroundColor: colors.sand },
  pickText: { fontFamily: fonts.body, fontSize: 18, color: colors.navy },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { fontFamily: fonts.bold, fontSize: 16, color: colors.navy, backgroundColor: colors.sand, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  notice: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.navy },
  card: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 16, gap: 8 },
  kicker: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  cardTitle: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 26, color: colors.navy },
  meta: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.muted },
  bodyDark: { fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: colors.navy },
  warn: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.navy },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  note: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.muted },
});

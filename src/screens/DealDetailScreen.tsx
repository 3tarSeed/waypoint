import React from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { CheckIcon, InfoIcon, PhoneIcon, WarningIcon } from '../components/Icons';
import { ReportPanel } from '../components/ReportPanel';
import { BusinessDetail } from './BusinessDetail';
import { Button, s as ui } from '../components/ui';
import { brandIn, offerIn, storeIn } from '../domain/catalog';
import { eligibility, whoFor } from '../domain/eligibility';
import { disputeFor, storeStatus, workedCount } from '../domain/evidence';
import { isUsableToday, offerAppliesAtStore } from '../domain/schedule';
import { useAppState } from '../state/AppState';
import { HeartButton } from '../components/Heart';
import { clipScroll, colors, fonts, readableWidth } from '../theme';

const phone = (p: string) => p.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3');
const people = (n: number) => (n === 1 ? '1 person' : `${n} people`);
const day = (ms: number) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' });
function disputeText(d: { users: Set<string>; from: number; to: number }) {
  const span = day(d.from) === day(d.to) ? `on ${day(d.to)}` : `between ${day(d.from)} and ${day(d.to)}`;
  return `${people(d.users.size)} said this store didn't honor it ${span}.`;
}

function BackLink() {
  const router = useRouter();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={st.back}>
      <Text style={st.backText}>‹ Back</Text>
    </Pressable>
  );
}

export function DealDetailScreen({ offerId, storeId }: { offerId: string; storeId: string }) {
  const { catalog } = useAppState();
  if (storeId === 'area' || storeId === 'store') return <BusinessDetail listingId={offerId} kind={storeId} />;
  if (storeId === 'online' && !offerIn(catalog, offerId)) return <BusinessDetail listingId={offerId} kind="online" />;
  return <CatalogDetail offerId={offerId} storeId={storeId} />;
}

function CatalogDetail({ offerId, storeId }: { offerId: string; storeId: string }) {
  const { bracket, held, reports, now, catalog, areaStatus, isFavorite, toggleFavorite } = useAppState();
  const offer = offerIn(catalog, offerId);
  const online = storeId === 'online';
  const store = online ? null : storeIn(catalog, storeId);
  const valid = offer && (online ? offer.nationwide : store && !offer.nationwide && offerAppliesAtStore(offer, store));

  // A store page opened before the nearby stores have arrived: wait rather than call it gone.
  if (!valid && !online && areaStatus === 'loading') {
    return (
      <SafeAreaView style={[st.safe, { justifyContent: 'center' }]}>
        <ActivityIndicator accessibilityLabel="Loading" color={colors.navy} />
      </SafeAreaView>
    );
  }

  if (!offer || !valid) {
    return (
      <SafeAreaView style={st.safe}>
        <View style={st.content}>
          <BackLink />
          <Text style={st.h1}>This deal is no longer available</Text>
          <Text style={ui.body}>It may have ended or moved. Go back to Today to see what&apos;s available near you.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const brand = brandIn(catalog, offer.brandId)!;
  const elig = eligibility(offer, bracket, held);
  const status = store ? storeStatus(offer.id, store.id, reports, now) : null;
  const unconfirmed = !!store && status !== 'reported_working';
  // A company-wide deal that local owners may not all honor (e.g. franchised restaurants).
  const varies = !store && offer.participation === 'unknown' && !!offer.askScript;
  const travel = offer.category === 'travel';
  const usable = isUsableToday(offer, now, store?.state ?? 'MD');
  const call = () => store && Linking.openURL(`tel:${store.phone}`);

  return (
    <SafeAreaView edges={['top']} style={st.safe}>
      <ScrollView style={clipScroll} contentContainerStyle={[st.content, readableWidth]}>
        <BackLink />

        {status === 'disputed' && (
          <View style={st.warn}>
            <View style={st.row}>
              <WarningIcon />
              <Text style={[st.evTitle, { color: colors.warning }]}>Recent problems at this store</Text>
            </View>
            <Text style={ui.body}>{disputeText(disputeFor(offer.id, store!.id, reports, now)!)}</Text>
          </View>
        )}

        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4 }}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={2.5} style={[st.h1, { flex: 1 }]}>{offer.savings}</Text>
            <HeartButton
              on={isFavorite(offer.id, store?.id ?? null)}
              name={brand.name}
              onPress={() => toggleFavorite({ offerId: offer.id, storeId: store?.id ?? null, savings: offer.savings, business: brand.name, place: store ? store.city : offer.placeLabel ?? 'Nationwide' })}
            />
          </View>
          <Text maxFontSizeMultiplier={2} style={st.brand}>{brand.name}</Text>
          <Text style={ui.body}>{store ? `${store.city}, ${store.state}` : travel ? 'Nationwide · online or by phone' : `Nationwide · ${offer.when}`}</Text>
        </View>

        {unconfirmed && (
          <View style={st.ask}>
            <Text style={st.askTitle}>Not confirmed at this store yet. Ask before you pay.</Text>
            <Text style={st.label}>What to ask</Text>
            <Text style={st.script}>{`“${offer.askScript}”`}</Text>
          </View>
        )}
        {varies && (
          <View style={st.ask}>
            <Text style={st.askTitle}>Can differ by location. Ask before you pay.</Text>
            <Text style={st.label}>What to ask</Text>
            <Text style={st.script}>{`“${offer.askScript}”`}</Text>
          </View>
        )}
        {online && (
          <Button label={travel ? 'View booking options' : 'See the company\u2019s page'} onPress={() => Linking.openURL(offer.sourceUrl)} />
        )}

        <View style={[st.chip, elig.kind === 'qualifies' ? st.chipGood : st.chipCheck]}>
          {elig.kind === 'qualifies' ? <CheckIcon color={colors.greenDark} size={18} /> : <InfoIcon color={colors.navy} size={18} />}
          {/* One line of text, so with very large type it wraps like a sentence instead of splitting into two blocks. */}
          <Text style={[st.chipText, st.chipLine, { color: elig.kind === 'qualifies' ? colors.greenDark : colors.navy }]}>
            {elig.label}
            <Text style={{ color: colors.muted }}>{` · ${whoFor(offer)}`}</Text>
          </Text>
        </View>

        <View style={st.card}>
          <Text style={st.label}>How to get it</Text>
          {offer.claimSteps.map((step, i) => (
            <View key={step} style={st.step}>
              <View testID="step-num" style={st.num}><Text style={st.numText}>{i + 1}</Text></View>
              <Text style={st.stepText}>{step}</Text>
            </View>
          ))}
        </View>

        <View style={st.card}>
          {status === 'reported_working' && (
            <View style={{ gap: 4 }}>
              <View style={st.row}>
                <CheckIcon />
                <Text style={[st.evTitle, { color: colors.green }]}>Reported working at this location</Text>
              </View>
              <Text style={ui.body}>{`${people(workedCount(offer.id, store!.id, reports, now))} said it worked here this month.`}</Text>
            </View>
          )}
          {status === 'call_to_confirm' && (
            <View style={{ gap: 4 }}>
              <Text style={st.evTitle}>Not yet reported at this store</Text>
              <Text style={ui.body}>Stores sometimes differ from the company&apos;s policy. Be the first to tell us how it went.</Text>
            </View>
          )}
          <View style={{ gap: 4 }}>
            <Text style={st.evTitle}>Listed by the company</Text>
            <Text style={ui.body}>{`Checked ${day(Date.parse(`${offer.sourceCheckedAt}T17:00:00Z`))}.`}</Text>
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={ui.body}><Text style={st.dt}>When  </Text>{offer.when}</Text>
          {!usable && <Text style={[ui.body, { fontFamily: fonts.bold, color: colors.navy }]}>Not available today</Text>}
          <Text style={ui.body}><Text style={st.dt}>Limits  </Text>{offer.limits}</Text>
          {store && <Text style={ui.body}><Text style={st.dt}>Where  </Text>{`${store.address}, ${store.city}, ${store.state}`}</Text>}
        </View>

        {store && (
          <View style={st.wrapRow}>
            <Button label="Directions" variant="secondary" onPress={() => Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(`${store.address}, ${store.city}, ${store.state} ${store.zip}`)}`)} />
            {store.phone.replace(/\D/g, '').length >= 10 && (
              <Button label={`Call ${phone(store.phone).replace(' ', '\u00A0').replace('-', '\u2011')}`} accessibilityLabel={`Call ${phone(store.phone)}`} variant="secondary" icon={<PhoneIcon color={colors.navy} />} onPress={call} />
            )}
          </View>
        )}

        {store && <ReportPanel offerId={offer.id} storeId={store.id} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ivory },
  content: { padding: 20, gap: 16, paddingBottom: 48 },
  back: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' },
  backText: { fontFamily: fonts.bold, fontSize: 19, color: colors.navy },
  h1: { fontFamily: fonts.bold, fontSize: 32, lineHeight: 38, color: colors.navy },
  brand: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, color: colors.navy },
  label: { fontFamily: fonts.bold, fontSize: 15, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.muted },
  ask: { gap: 8, backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 16 },
  askTitle: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 25, color: colors.navy },
  script: { fontFamily: fonts.body, fontSize: 19, lineHeight: 27, color: colors.navy, backgroundColor: colors.sand, borderRadius: 12, padding: 14 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14 },
  chipGood: { backgroundColor: colors.greenTint },
  chipCheck: { backgroundColor: colors.sand },
  chipText: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 23 },
  chipLine: { flexShrink: 1 },
  card: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 18, gap: 14 },
  step: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  num: { minWidth: 30, minHeight: 30, paddingHorizontal: 6, borderRadius: 999, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: fonts.bold, fontSize: 16, color: colors.ivory },
  stepText: { fontFamily: fonts.body, fontSize: 18, lineHeight: 25, color: colors.navy, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  evTitle: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.navy, flexShrink: 1 },
  dt: { fontFamily: fonts.bold, color: colors.navy },
  warn: { backgroundColor: colors.warningTint, borderRadius: 16, padding: 16, gap: 6 },
});

import React from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { HeartButton } from '../components/Heart';
import { CheckIcon, InfoIcon, PhoneIcon } from '../components/Icons';
import { ReportPanel } from '../components/ReportPanel';
import { Button, s as ui } from '../components/ui';
import { photoUrl } from '../../shared/listings/photos';
import { SUPABASE_URL } from '../../shared/listings/supabaseConfig';
import { businessOffer } from '../domain/businessRows';
import { eligibility } from '../domain/eligibility';
import { storeStatus } from '../domain/evidence';
import { useAppState } from '../state/AppState';
import { useListings } from '../state/ListingsSource';
import { clipScroll, colors, fonts, readableWidth } from '../theme';

const nb = (phone: string) => phone.replace(' ', ' ').replace('-', '‑');

/** Detail for a business's own listing. Comes-to-you businesses never show their street address. */
export function BusinessDetail({ listingId, kind }: { listingId: string; kind: 'area' | 'store' | 'online' }) {
  const router = useRouter();
  const { bracket, held, reports, now, isFavorite, toggleFavorite } = useAppState();
  const { listings } = useListings();
  const l = listings.find((x) => x.id === listingId);

  if (!l) {
    return (
      <SafeAreaView style={st.safe}>
        <View style={st.content}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={st.back}>
            <Text style={st.backText}>‹ Back</Text>
          </Pressable>
          <Text maxFontSizeMultiplier={2.5} style={st.h1}>This deal is no longer available</Text>
          <Text style={ui.body}>The business may have paused it. Go back to Today to see what&apos;s available near you.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const offer = businessOffer(l);
  const elig = eligibility(offer, bracket, held);
  const status = storeStatus(offer.id, kind, reports, now);
  const phone = l.phone.trim();
  // Same key and place wording as the heart on the Today card, so saving here or there is the same favorite.
  const storeId = kind === 'online' ? null : kind;
  const place = kind === 'area' ? 'Serves your area' : kind === 'online' ? 'Online' : l.city;

  return (
    <SafeAreaView edges={['top']} style={st.safe}>
      <ScrollView style={clipScroll} contentContainerStyle={[st.content, readableWidth]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={st.back}>
          <Text style={st.backText}>‹ Back</Text>
        </Pressable>
        {l.photos.map((p, i) => (
          <Image key={p} accessibilityLabel={`Photo ${i + 1} of ${l.photos.length} from ${l.name}`}
            source={{ uri: photoUrl(SUPABASE_URL, p) }} style={st.photo} resizeMode="cover" />
        ))}
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4 }}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={2.5} style={[st.h1, { flex: 1 }]}>{l.savings}</Text>
            <HeartButton
              on={isFavorite(offer.id, storeId)}
              name={l.name}
              onPress={() => toggleFavorite({ offerId: offer.id, storeId, savings: l.savings, business: l.name, place })}
            />
          </View>
          <Text maxFontSizeMultiplier={2} style={st.brand}>{l.name}</Text>
          <Text style={ui.body}>{kind === 'area' ? 'Serves your area' : kind === 'online' ? 'Online' : `${l.street}, ${l.city}, ${l.state}`}</Text>
          <Text style={ui.body}>{l.product}</Text>
        </View>

        {status !== 'reported_working' && (
          <View style={st.ask}>
            <Text style={st.askTitle}>Not confirmed yet. Ask before you pay.</Text>
            <Text style={st.label}>What to ask</Text>
            <Text style={st.script}>{`“${offer.askScript}”`}</Text>
          </View>
        )}

        <View style={[st.chip, elig.kind === 'qualifies' ? { backgroundColor: colors.greenTint } : { backgroundColor: colors.sand }]}>
          {elig.kind === 'qualifies' ? <CheckIcon color={colors.greenDark} size={18} /> : <InfoIcon color={colors.navy} size={18} />}
          <Text style={st.chipText}>{`${elig.label} · Ages ${l.minAge}+`}</Text>
        </View>

        <View style={st.card}>
          <Text style={st.label}>How to get it</Text>
          <Text style={st.stepText}>{l.howToClaim}</Text>
          <Text style={ui.body}><Text style={st.dt}>When  </Text>{l.when}</Text>
        </View>

        <View style={st.card}>
          {status === 'reported_working' && (
            <View style={st.row}>
              <CheckIcon />
              <Text style={[st.evTitle, { color: colors.green }]}>Reported working</Text>
            </View>
          )}
          <Text style={st.evTitle}>Listed by the business</Text>
          <Text style={ui.body}>The business added this deal itself. It passed our automatic checks; nothing else has been confirmed yet.</Text>
        </View>

        <View style={st.wrapRow}>
          <Button
            label={`Call ${nb(phone)}`}
            accessibilityLabel={`Call ${phone}`}
            variant="secondary"
            icon={<PhoneIcon color={colors.navy} />}
            onPress={() => Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`)}
          />
          {kind === 'store' && (
            <Button label="Directions" variant="secondary" onPress={() => Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(`${l.street}, ${l.city}, ${l.state}`)}`)} />
          )}
        </View>

        <ReportPanel offerId={offer.id} storeId={kind} />
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 14, backgroundColor: colors.border },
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
  chip: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14 },
  chipText: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 23, color: colors.navy, flexShrink: 1 },
  card: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 18, gap: 10 },
  stepText: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 25, color: colors.navy },
  dt: { fontFamily: fonts.bold, color: colors.navy },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  evTitle: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.navy, flexShrink: 1 },
});

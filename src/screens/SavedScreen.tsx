import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { HeartButton } from '../components/Heart';
import { Wordmark, s as ui } from '../components/ui';
import { useAppState } from '../state/AppState';
import { clipScroll, colors, fonts, readableWidth } from '../theme';

/** The Saved tab: deals the shopper saved with the heart, newest first. Kept on this phone only. */
export function SavedScreen() {
  const { favorites, toggleFavorite } = useAppState();
  const router = useRouter();
  const list = [...favorites].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.ivory }}>
      <ScrollView style={clipScroll} contentContainerStyle={[st.content, readableWidth]}>
        <Wordmark />
        <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={st.h1}>Saved deals</Text>
        {list.length === 0 && <Text style={ui.body}>Tap the heart on any deal to save it here.</Text>}
        {list.length > 0 && (
          <View style={st.group}>
            {list.map((f, i) => (
              <Pressable
                key={f.key}
                testID={`saved-${f.key}`}
                accessibilityRole="link"
                onPress={() => router.push(`/deal/${f.offerId}/${f.storeId ?? 'online'}` as never)}
                style={({ pressed }) => [st.row, i < list.length - 1 && st.divider, pressed && { backgroundColor: colors.sand }]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text maxFontSizeMultiplier={2} style={st.savings}>{f.savings}</Text>
                  <Text maxFontSizeMultiplier={2} style={st.meta}>{`${f.business} · ${f.place}`}</Text>
                </View>
                <HeartButton on name={f.business} onPress={() => toggleFavorite(f)} />
              </Pressable>
            ))}
          </View>
        )}
        {list.length > 0 && <Text style={st.note}>Offers can change. Ask before you pay.</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  h1: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 34, color: colors.navy },
  group: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingLeft: 16, paddingRight: 6, minHeight: 64 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  savings: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.navy },
  meta: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.muted },
  note: { fontFamily: fonts.body, fontSize: 16, color: colors.muted },
});

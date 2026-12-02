import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { MAX_PHOTOS } from '../../../shared/listings/types';
import type { PhotoStore } from '../../../shared/listings/photos';
import { Button, s as ui } from '../../components/ui';
import { colors, fonts } from '../../theme';

export const PHOTO_FAILED = "Couldn't add the photo. Check your connection and try again.";

/** Optional photos on a listing: add (pick, shrink, upload) or remove, up to MAX_PHOTOS. Changes take effect when the listing is saved. */
export function PhotosField({ ownerId, photos, onChange, store, pick, url, disabled }: {
  ownerId: string; photos: string[]; onChange(next: string[]): void; store: PhotoStore;
  pick(): Promise<ArrayBuffer | null>; url(path: string): string; disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async () => {
    setError(null);
    setBusy(true);
    try {
      const jpeg = await pick();
      if (!jpeg) return;
      const path = await store.upload(ownerId, jpeg);
      onChange([...photos, path]);
    } catch {
      setError(PHOTO_FAILED);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={st.wrap}>
      <Text maxFontSizeMultiplier={2.2} style={st.label}>Photos (optional, up to {MAX_PHOTOS})</Text>
      <Text maxFontSizeMultiplier={1.6} style={st.hint}>
        For example your storefront, your products or your team. Photos show on your deal as soon as you save.
      </Text>
      {photos.map((p, i) => (
        <View key={p} style={st.photoRow}>
          <Image accessibilityLabel={`Photo ${i + 1}`} source={{ uri: url(p) }} style={st.thumb} />
          <Button label="Remove" variant="secondary" accessibilityLabel={`Remove photo ${i + 1}`} disabled={disabled || busy}
            onPress={() => onChange(photos.filter((x) => x !== p))} />
        </View>
      ))}
      {photos.length < MAX_PHOTOS ? (
        <Button label={busy ? 'Adding photo…' : 'Add a photo'} accessibilityLabel="Add a photo" variant="secondary" disabled={disabled || busy} onPress={add} />
      ) : (
        <Text style={ui.body}>You have added {MAX_PHOTOS} photos, the most allowed.</Text>
      )}
      {error && <Text accessibilityRole="alert" style={st.error}>{error}</Text>}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { gap: 8, marginTop: 14 },
  label: { fontFamily: fonts.bold, fontSize: 17, color: colors.navy, marginTop: 6 },
  hint: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.muted },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 96, height: 96, borderRadius: 10, backgroundColor: colors.border },
  error: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.warning },
});

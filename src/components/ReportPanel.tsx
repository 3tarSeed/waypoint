import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ReportReason } from '../domain/types';
import { useAppState } from '../state/AppState';
import { colors, fonts } from '../theme';
import { Button } from './ui';

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'no_discount', label: "They said there's no discount" },
  { value: 'wrong_days', label: 'Wrong days or hours' },
  { value: 'store_closed', label: 'Store closed' },
  { value: 'other', label: 'Other' },
];
const UNDO_MS = 5000;

export function ReportPanel({ offerId, storeId }: { offerId: string; storeId: string }) {
  const { addReport, undoReport } = useAppState();
  const [mode, setMode] = useState<'ask' | 'reason' | 'done'>('ask');
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [done, setDone] = useState<{ key: string; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const finish = (key: string, text: string) => {
    setDone({ key, text });
    setMode('done');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone((d) => (d ? { ...d, key: '' } : d)), UNDO_MS);
  };

  if (mode === 'done' && done) {
    return (
      <View style={st.box} accessibilityLiveRegion="polite">
        <Text style={st.title}>{done.text}</Text>
        {done.key !== '' && (
          <Button
            label="Undo"
            variant="secondary"
            onPress={() => {
              undoReport(done.key);
              setDone(null);
              setReason(null);
              setMode('ask');
            }}
          />
        )}
      </View>
    );
  }

  if (mode === 'reason') {
    return (
      <View style={st.box}>
        <Text accessibilityRole="header" style={st.title}>What happened?</Text>
        <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
          {REASONS.map((r) => {
            const on = reason === r.value;
            return (
              <Pressable key={r.value} accessibilityRole="radio" accessibilityLabel={r.label} accessibilityState={{ checked: on }} onPress={() => setReason(r.value)} style={[st.option, on && st.optionOn]}>
                <View style={[st.dot, on && st.dotOn]} />
                <Text style={st.optionText}>{r.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={st.row}>
          <Button label="Send report" disabled={!reason} accessibilityState={{ disabled: !reason }} onPress={() => reason && finish(addReport({ offerId, storeId, outcome: 'didnt', reason }), 'Thanks for letting us know.')} />
          <Button label="Cancel" variant="secondary" onPress={() => { setReason(null); setMode('ask'); }} />
        </View>
      </View>
    );
  }

  return (
    <View style={st.box}>
      <Text accessibilityRole="header" style={st.title}>Did it work for you?</Text>
      <View style={st.row}>
        <Button label="It worked" onPress={() => finish(addReport({ offerId, storeId, outcome: 'worked' }), 'Thanks. This helps others nearby.')} />
        <Button label="It didn't work" variant="secondary" onPress={() => setMode('reason')} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  box: { gap: 12, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.brass },
  title: { fontFamily: fonts.serif, fontSize: 21, lineHeight: 28, color: colors.navy },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5, borderColor: colors.borderStrong, backgroundColor: colors.card },
  optionOn: { borderColor: colors.navy },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.muted },
  dotOn: { borderColor: colors.navy, backgroundColor: colors.navy },
  optionText: { fontFamily: fonts.body, fontSize: 18, lineHeight: 24, color: colors.navy, flexShrink: 1 },
});

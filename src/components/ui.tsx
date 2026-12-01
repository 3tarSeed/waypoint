import React from 'react';
import { Pressable, StyleSheet, Text, View, type PressableProps } from 'react-native';
import { colors, fonts } from '../theme';
import { CompassLogo } from './Icons';

export function Wordmark() {
  return (
    <View style={s.wordmark} accessibilityRole="header">
      <CompassLogo />
      <Text maxFontSizeMultiplier={2} style={s.wordmarkText}>Waypoint</Text>
    </View>
  );
}

export function SectionHeading({ children }: { children: string }) {
  return (
    <View style={s.section}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={s.sectionText}>
        {children}
      </Text>
      <View style={s.rule} />
    </View>
  );
}

type BtnProps = PressableProps & { label: string; variant?: 'primary' | 'secondary'; icon?: React.ReactNode };

export function Button({ label, variant = 'primary', icon, style, ...rest }: BtnProps) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      style={(state) => [s.btn, primary ? s.btnPrimary : s.btnSecondary, rest.disabled && s.btnDisabled, typeof style === 'function' ? style(state) : style]}
      {...rest}
    >
      {icon}
      <Text maxFontSizeMultiplier={2} style={[s.btnText, { color: primary ? "#FFFFFF" : colors.navy }]}>{label}</Text>
    </Pressable>
  );
}

export function SampleBanner({ text }: { text: string }) {
  return (
    <View style={s.sample} accessibilityRole="text">
      <Text style={s.sampleText}>{text}</Text>
    </View>
  );
}

export const s = StyleSheet.create({
  sample: { backgroundColor: '#EAF0F4', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  sampleText: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21, color: colors.navy },
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wordmarkText: { fontFamily: fonts.serif, fontSize: 26, color: colors.navy },
  section: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  sectionText: { fontFamily: fonts.serif, fontSize: 21, color: colors.navy, flexShrink: 1 },
  rule: { flex: 1, minWidth: 24, height: 1, backgroundColor: colors.brass, opacity: 0.55 },
  btn: { maxWidth: '100%', minHeight: 52, borderRadius: 26, paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, flexGrow: 1 },
  btnPrimary: { backgroundColor: colors.green },
  btnSecondary: { backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.navy },
  btnDisabled: { opacity: 0.45 },
  btnText: { fontFamily: fonts.bold, fontSize: 18, textAlign: 'center', flexShrink: 1 },
  body: { fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: colors.muted },
});

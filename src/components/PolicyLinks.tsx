import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';

export const PRIVACY_URL = 'https://gooddealahead.com/privacy';
export const TERMS_URL = 'https://gooddealahead.com/terms';

/** The privacy policy and terms, reachable from inside the app (app stores expect this). Opens in the browser. */
export function PolicyLinks() {
  return (
    <View style={st.row}>
      <Pressable accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)} style={st.hit}>
        <Text maxFontSizeMultiplier={2} style={st.text}>Privacy policy</Text>
      </Pressable>
      <Pressable accessibilityRole="link" onPress={() => Linking.openURL(TERMS_URL)} style={st.hit}>
        <Text maxFontSizeMultiplier={2} style={st.text}>Terms of service</Text>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, marginTop: 8 },
  hit: { minHeight: 48, justifyContent: 'center' },
  text: { fontFamily: fonts.body, fontSize: 17, color: colors.green, textDecorationLine: 'underline' },
});

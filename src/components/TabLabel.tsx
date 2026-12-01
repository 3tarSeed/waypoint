import React from 'react';
import { Text } from 'react-native';
import { fonts } from '../theme';

/** Tab label that follows the phone's text size (the default tab label stays small). */
export function TabLabel({ label, color }: { label: string; color: string }) {
  return <Text maxFontSizeMultiplier={2} style={{ fontFamily: fonts.bold, fontSize: 15, color, textAlign: 'center' }}>{label}</Text>;
}

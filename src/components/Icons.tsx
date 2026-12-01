import React from 'react';
import { useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { scaledIcon } from '../layout';
import { colors } from '../theme';

type P = { color?: string; size?: number };
function useBase(size: number) {
  const s = scaledIcon(size, useWindowDimensions().fontScale);
  return { width: s, height: s, viewBox: '0 0 24 24', fill: 'none' as const };
}

export const CheckIcon = ({ color = colors.green, size = 20 }: P) => (
  <Svg {...useBase(size)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const InfoIcon = ({ color = colors.muted, size = 20 }: P) => (
  <Svg {...useBase(size)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2} />
    <Path d="M12 11v5M12 7.5v.01" stroke={color} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

export const WarningIcon = ({ color = colors.warning, size = 20 }: P) => (
  <Svg {...useBase(size)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Path d="M12 3.5L2.5 20h19L12 3.5z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
    <Path d="M12 10v4.5M12 17.5v.01" stroke={color} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

export const PinIcon = ({ color = colors.navy, size = 20 }: P) => (
  <Svg {...useBase(size)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
    <Circle cx={12} cy={9.5} r={2.5} stroke={color} strokeWidth={2} />
  </Svg>
);

export const PhoneIcon = ({ color = '#FFFFFF', size = 20 }: P) => (
  <Svg {...useBase(size)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
  </Svg>
);

export const CompassLogo = ({ size = 34 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 34 34" fill="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Circle cx={17} cy={17} r={15} stroke={colors.brass} strokeWidth={1.6} />
    <Circle cx={17} cy={17} r={11.5} stroke={colors.brass} strokeWidth={0.8} />
    <Path d="M17 5.5 L20 17 L17 28.5 L14 17 Z" fill={colors.brass} />
    <Path d="M17 5.5 L20 17 L14 17 Z" fill={colors.navy} />
    <Circle cx={17} cy={17} r={1.6} fill={colors.ivory} />
  </Svg>
);

// Tests run without a native map: each part is a plain View that keeps its props, so pins can be found and pressed.
import React from 'react';
import { Pressable, View } from 'react-native';

type P = Record<string, unknown> & { children?: React.ReactNode };
const MapView = ({ children, ...props }: P) => <View {...props}>{children}</View>;
export const Marker = ({ children, onPress, accessibilityLabel, testID }: P) => (
  <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel as string} testID={testID as string} onPress={onPress as () => void}>
    {children}
  </Pressable>
);
export const Circle = (props: P) => <View testID="distance-ring" {...props} />;
export default MapView;

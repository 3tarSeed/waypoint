import React from 'react';
import { useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tabBarHeight } from '../../src/layout';
import { TabLabel } from '../../src/components/TabLabel';
import { colors } from '../../src/theme';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.green,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border, height: tabBarHeight(fontScale, insets.bottom) },
        tabBarIcon: () => null,
        tabBarIconStyle: { display: 'none' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarLabel: ({ color }) => <TabLabel label="Today" color={String(color)} /> }} />
      <Tabs.Screen name="search" options={{ title: 'Search', tabBarLabel: ({ color }) => <TabLabel label="Search" color={String(color)} /> }} />
      <Tabs.Screen name="saved" options={{ title: 'Saved', tabBarLabel: ({ color }) => <TabLabel label="Saved" color={String(color)} /> }} />
      <Tabs.Screen name="help" options={{ title: 'Help', tabBarLabel: ({ color }) => <TabLabel label="Help" color={String(color)} /> }} />
    </Tabs>
  );
}

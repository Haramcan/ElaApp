import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React from 'react';

import { font, useTheme } from '../../lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const icon = (outline: IconName, filled: IconName) =>
  function TabIcon({ color, focused }: { color: unknown; focused: boolean }) {
    return <Ionicons name={focused ? filled : outline} size={22} color={color as string} />;
  };

export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.hairline, borderTopWidth: 1, elevation: 0, height: 62 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + 6 },
        tabBarLabelStyle: { fontFamily: font.sansMedium, fontSize: 11, letterSpacing: 0.2 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Erinnerungen', tabBarIcon: icon('heart-outline', 'heart') }} />
      <Tabs.Screen name="map" options={{ title: 'Karte', tabBarIcon: icon('map-outline', 'map') }} />
      <Tabs.Screen name="plans" options={{ title: 'Pläne', tabBarIcon: icon('compass-outline', 'compass') }} />
      <Tabs.Screen name="more" options={{ title: 'Mehr', tabBarIcon: icon('ellipsis-horizontal-circle-outline', 'ellipsis-horizontal-circle') }} />
    </Tabs>
  );
}

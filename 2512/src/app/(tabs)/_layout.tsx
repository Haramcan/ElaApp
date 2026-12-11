import { Tabs } from 'expo-router';
import React from 'react';

import { TabBar } from '../../components/TabBar';
import { useTheme } from '../../lib/theme';

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" options={{ title: 'Erinnerungen' }} />
      <Tabs.Screen name="map" options={{ title: 'Karte' }} />
      <Tabs.Screen name="plans" options={{ title: 'Pläne' }} />
      <Tabs.Screen name="more" options={{ title: 'Mehr' }} />
    </Tabs>
  );
}

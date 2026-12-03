import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { ColorValue, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassBar, hasLiquidGlass } from '../../components/GlassBar';
import { Icon } from '../../components/ui';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';

const BAR_RADIUS = 30;

export default function TabsLayout() {
  const { state } = useStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  if (!state.onboarded) return <Redirect href="/onboarding" />;

  const tabIcon = (on: string, off: string) =>
    function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
      return <Icon name={focused ? on : off} color={color} size={24} />;
    };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        // floating glass capsule (iOS 26 style)
        tabBarStyle: {
          position: 'absolute',
          left: 14,
          right: 14,
          bottom: Math.max(insets.bottom - 4, 12),
          height: 72,
          paddingTop: 6,
          paddingBottom: 6,
          borderRadius: BAR_RADIUS,
          borderTopWidth: hasLiquidGlass() ? 0 : 1,
          borderWidth: hasLiquidGlass() ? 0 : 1,
          borderColor: colors.glassBorder,
          borderTopColor: colors.glassBorder,
          backgroundColor: 'transparent',
          elevation: 0,
          ...(Platform.OS === 'android'
            ? null
            : { shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 24, shadowOffset: { width: 0, height: 8 } }),
        },
        tabBarBackground: () => <GlassBar radius={BAR_RADIUS} />,
        tabBarLabelStyle: { fontSize: 10.5, lineHeight: 14, fontWeight: '600', letterSpacing: 0.1 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Heute', tabBarIcon: tabIcon('home-variant', 'home-variant-outline') }} />
      <Tabs.Screen name="nutrition" options={{ title: 'Ernährung', tabBarIcon: tabIcon('food-apple', 'food-apple-outline') }} />
      <Tabs.Screen name="training" options={{ title: 'Training', tabBarIcon: tabIcon('dumbbell', 'dumbbell') }} />
      <Tabs.Screen name="progress" options={{ title: 'Fortschritt', tabBarIcon: tabIcon('chart-line', 'chart-line-variant') }} />
      <Tabs.Screen name="more" options={{ title: 'Mehr', tabBarIcon: tabIcon('dots-horizontal-circle', 'dots-horizontal-circle-outline') }} />
    </Tabs>
  );
}

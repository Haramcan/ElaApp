import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { font, useTheme } from '../lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const ICONS: Record<string, [IconName, IconName]> = {
  index: ['heart-outline', 'heart'],
  map: ['map-outline', 'map'],
  plans: ['compass-outline', 'compass'],
  more: ['albums-outline', 'albums'],
};

/** floating, rounded tab bar; a soft pill glides to the active tab */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors, isDark } = useTheme();
  const [w, setW] = useState(0);
  const n = state.routes.length;
  const itemW = w / n;
  const x = useSharedValue(0);
  useEffect(() => {
    x.set(withSpring(state.index * itemW, { damping: 18, stiffness: 180, mass: 0.8 }));
  }, [state.index, itemW, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 10) + 4, backgroundColor: colors.bg }}>
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width - 12)}
        style={{ flexDirection: 'row', padding: 6, borderRadius: 26, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.hairline, shadowColor: '#3C281E', shadowOpacity: isDark ? 0.4 : 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}
      >
        {w ? <Animated.View style={[{ position: 'absolute', left: 6, top: 6, bottom: 6, width: itemW, borderRadius: 20, backgroundColor: colors.cardAlt }, pill]} /> : null}
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key];
          const label = typeof options.title === 'string' ? options.title : route.name;
          const [outline, filled] = ICONS[route.name] ?? ['ellipse-outline', 'ellipse'];
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) {
                  if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {});
                  navigateToTab(route.key);
                }
              }}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, gap: 2 }}
            >
              <Ionicons name={focused ? filled : outline} size={21} color={focused ? colors.primary : colors.faint} />
              <Text numberOfLines={1} style={{ fontFamily: focused ? font.sansSemi : font.sansMedium, fontSize: 10.5, letterSpacing: 0.2, color: focused ? colors.text : colors.faint }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

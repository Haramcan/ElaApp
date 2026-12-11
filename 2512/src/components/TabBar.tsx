import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useStore } from '../lib/store';
import { font, mix, useTheme } from '../lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const ICONS: Record<string, [IconName, IconName]> = {
  index: ['heart-outline', 'heart'],
  map: ['map-outline', 'map'],
  plans: ['compass-outline', 'compass'],
  more: ['albums-outline', 'albums'],
};
const tap = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {});
};
const newMemory = () => {
  tap();
  router.push('/edit');
};

interface Item {
  key: string;
  name: string;
  label: string;
  focused: boolean;
  go: () => void;
}

/** the main menu – five looks to choose from in "Aussehen" */
export function TabBar(props: BottomTabBarProps) {
  const { state, descriptors, emitter, navigateToTab } = props;
  const { data } = useStore();
  const style = data.settings.nav ?? 'leiste';
  const labels = data.settings.navLabels !== false;
  const items: Item[] = state.routes.map((route, index) => {
    const focused = index === state.index;
    const { options } = descriptors[route.key];
    return {
      key: route.key,
      name: route.name,
      label: typeof options.title === 'string' ? options.title : route.name,
      focused,
      go: () => {
        const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
        if (!focused && !event.defaultPrevented) {
          tap();
          navigateToTab(route.key);
        }
      },
    };
  });
  const bottom = Math.max(props.insets.bottom, 10);
  if (style === 'mulde') return <Notch items={items} bottom={bottom} labels={labels} />;
  if (style === 'dock') return <Dock items={items} bottom={bottom} />;
  if (style === 'rad') return <Wheel items={items} bottom={bottom} />;
  if (style === 'reiter') return <Ribbons items={items} bottom={bottom} />;
  return <Pill items={items} bottom={bottom} labels={labels} />;
}

function Icon({ item, size = 21, color }: { item: Item; size?: number; color: string }) {
  const [outline, filled] = ICONS[item.name] ?? ['ellipse-outline', 'ellipse'];
  return <Ionicons name={item.focused ? filled : outline} size={size} color={color} />;
}

// ---------------------------------------------------------------- 1. floating bar with gliding pill

function Pill({ items, bottom, labels }: { items: Item[]; bottom: number; labels: boolean }) {
  const { colors, isDark } = useTheme();
  const [w, setW] = useState(0);
  const itemW = w / items.length;
  const index = items.findIndex((i) => i.focused);
  const x = useSharedValue(0);
  useEffect(() => {
    x.set(withSpring(index * itemW, { damping: 18, stiffness: 180, mass: 0.8 }));
  }, [index, itemW, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: bottom + 4, backgroundColor: colors.bg }}>
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width - 12)}
        style={{ flexDirection: 'row', padding: 6, borderRadius: 26, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.hairline, shadowColor: '#3C281E', shadowOpacity: isDark ? 0.4 : 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}
      >
        {w ? <Animated.View style={[{ position: 'absolute', left: 6, top: 6, bottom: 6, width: itemW, borderRadius: 20, backgroundColor: colors.cardAlt }, pill]} /> : null}
        {items.map((it) => (
          <Pressable key={it.key} onPress={it.go} accessibilityRole="tab" accessibilityState={{ selected: it.focused }} accessibilityLabel={it.label} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: labels ? 8 : 12, gap: 2 }}>
            <Icon item={it} color={it.focused ? colors.primary : colors.faint} />
            {labels ? <Text numberOfLines={1} style={{ fontFamily: it.focused ? font.sansSemi : font.sansMedium, fontSize: 10.5, color: it.focused ? colors.text : colors.faint }}>{it.label}</Text> : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- 2. bar with a hollow and a heart button in the middle

function Notch({ items, bottom, labels }: { items: Item[]; bottom: number; labels: boolean }) {
  const { colors, isDark } = useTheme();
  const [w, setW] = useState(0);
  const h = 64 + bottom;
  const c = w / 2;
  const d = `M0 22 H${c - 58} C${c - 36} 22 ${c - 34} 0 ${c} 0 C${c + 34} 0 ${c + 36} 22 ${c + 58} 22 H${w} V${h + 22} H0Z`;
  const left = items.slice(0, 2);
  const right = items.slice(2);
  const cell = (it: Item) => (
    <Pressable key={it.key} onPress={it.go} accessibilityRole="tab" accessibilityState={{ selected: it.focused }} accessibilityLabel={it.label} style={{ flex: 1, alignItems: 'center', gap: 2, paddingTop: 10 }}>
      <Icon item={it} color={it.focused ? colors.primary : colors.faint} size={22} />
      {labels ? <Text numberOfLines={1} style={{ fontFamily: it.focused ? font.sansSemi : font.sansMedium, fontSize: 10.5, color: it.focused ? colors.text : colors.faint }}>{it.label}</Text> : null}
    </Pressable>
  );
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: h + 22, backgroundColor: 'transparent' }}>
      {w ? (
        <Svg width={w} height={h + 22} style={{ position: 'absolute', left: 0, top: 0, shadowColor: '#3C281E', shadowOpacity: isDark ? 0.4 : 0.08, shadowRadius: 10 }}>
          <Path d={d} fill={colors.card} />
        </Svg>
      ) : null}
      <View style={{ flexDirection: 'row', marginTop: 22, paddingBottom: bottom }}>
        {left.map(cell)}
        <View style={{ width: 84 }} />
        {right.map(cell)}
      </View>
      <Pressable onPress={newMemory} accessibilityLabel="Neue Erinnerung" style={({ pressed }) => ({ position: 'absolute', left: c - 31, top: -10, width: 62, height: 62, borderRadius: 31, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', shadowColor: colors.primary, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
        <Ionicons name="add" size={30} color="#fff" />
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------- 3. floating dock with a plus in the middle

function Dock({ items, bottom }: { items: Item[]; bottom: number }) {
  const { colors, isDark } = useTheme();
  const cell = (it: Item) => (
    <Pressable key={it.key} onPress={it.go} accessibilityRole="tab" accessibilityState={{ selected: it.focused }} accessibilityLabel={it.label} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: it.focused ? colors.primary : 'transparent' }}>
      <Icon item={it} color={it.focused ? colors.onPrimary : colors.muted} size={21} />
    </Pressable>
  );
  return (
    <View style={{ paddingHorizontal: 22, paddingTop: 6, paddingBottom: bottom + 6, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', height: 70, borderRadius: 35, backgroundColor: isDark ? mix(colors.card, '#ffffff', 0.92) : colors.card, borderWidth: 1, borderColor: isDark ? mix(colors.primary, colors.bg, 0.35) : colors.hairline, shadowColor: '#000', shadowOpacity: isDark ? 0.5 : 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>
        {items.slice(0, 2).map(cell)}
        <Pressable onPress={newMemory} accessibilityLabel="Neue Erinnerung" style={({ pressed }) => ({ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: mix(colors.primary, '#ffffff', 0.8), transform: [{ scale: pressed ? 0.94 : 1 }] })}>
          <Ionicons name="add" size={28} color={colors.onPrimary} />
        </Pressable>
        {items.slice(2).map(cell)}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- 4. one heart button – the menu fans out in a half circle

const FAN = [-168, -129, -90, -51, -12];

function FanButton({ p, i, angle, icon, label, active, onPress }: { p: SharedValue<number>; i: number; angle: number; icon: React.ReactNode; label: string; active?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const R = 138;
  const st = useAnimatedStyle(() => {
    const v = interpolate(p.get(), [i * 0.06, 0.6 + i * 0.06], [0, 1], 'clamp');
    const a = (angle * Math.PI) / 180;
    return { opacity: v, transform: [{ translateX: Math.cos(a) * R * v }, { translateY: Math.sin(a) * R * v }, { scale: 0.4 + 0.6 * v }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: -29, top: -29, alignItems: 'center' }, st]}>
      <Pressable onPress={onPress} accessibilityLabel={label} style={({ pressed }) => ({ width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? colors.text : colors.primary, shadowColor: colors.primary, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 6, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
        {icon}
      </Pressable>
      <Text style={{ marginTop: 5, color: colors.text, fontFamily: font.sansSemi, fontSize: 11.5 }}>{label}</Text>
    </Animated.View>
  );
}

function Wheel({ items, bottom }: { items: Item[]; bottom: number }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(open ? 1 : 0, { duration: open ? 420 : 240 }));
  }, [open, p]);
  const veil = useAnimatedStyle(() => ({ opacity: p.get() * 0.9 }));
  const fab = useAnimatedStyle(() => ({ transform: [{ rotate: `${p.get() * 135}deg` }] }));
  const close = () => setOpen(false);
  const entries = [
    { ...items[0], angle: FAN[0] },
    { ...items[1], angle: FAN[1] },
    null,
    { ...items[2], angle: FAN[3] },
    { ...items[3], angle: FAN[4] },
  ];
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      <Animated.View pointerEvents={open ? 'auto' : 'none'} style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: colors.bg }, { opacity: 0 }, veil]}>
        <Pressable style={{ flex: 1 }} onPress={close} accessibilityLabel="Menü schließen" />
      </Animated.View>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: '50%', bottom: bottom + 18 + 33 }}>
        {open ? (
          <>
            {entries.map((e, i) =>
              e ? (
                <FanButton key={e.key} p={p} i={i} angle={e.angle} label={e.label} active={e.focused} icon={<Icon item={e} color="#fff" size={22} />} onPress={() => { close(); e.go(); }} />
              ) : (
                <FanButton key="new" p={p} i={i} angle={FAN[2]} label="Neu" icon={<Ionicons name="camera-outline" size={22} color="#fff" />} onPress={() => { close(); newMemory(); }} />
              ),
            )}
          </>
        ) : null}
      </View>
      <Pressable
        onPress={() => { tap(); setOpen((o) => !o); }}
        accessibilityLabel={open ? 'Menü schließen' : 'Menü öffnen'}
        style={({ pressed }) => ({ position: 'absolute', left: '50%', marginLeft: -33, bottom: bottom + 18, width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center', backgroundColor: open ? colors.text : colors.primary, borderWidth: 5, borderColor: mix(colors.bg, '#ffffff', 0.4), shadowColor: colors.primary, shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8, transform: [{ scale: pressed ? 0.94 : 1 }] })}
      >
        <Animated.View style={fab}>{open ? <Ionicons name="add" size={30} color={colors.bg} /> : <Ionicons name="heart" size={28} color="#fff" />}</Animated.View>
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------- 5. bookmark ribbons on the right edge, like an album

function Ribbons({ items, bottom }: { items: Item[]; bottom: number }) {
  const { colors } = useTheme();
  const tones = [colors.primary, mix(colors.primary, '#E9B48F', 0.45), mix(colors.primary, '#8FAE8A', 0.35), mix(colors.primary, '#8F93C8', 0.4)];
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', right: 0, bottom: bottom + 120, gap: 10, alignItems: 'flex-end' }}>
      {items.map((it, i) => (
        <Pressable key={it.key} onPress={it.go} accessibilityRole="tab" accessibilityState={{ selected: it.focused }} accessibilityLabel={it.label} style={({ pressed }) => ({ width: it.focused ? 52 : 40, height: 56, borderTopLeftRadius: 14, borderBottomLeftRadius: 14, backgroundColor: tones[i % tones.length], opacity: it.focused ? 1 : pressed ? 1 : 0.82, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 6, shadowOffset: { width: -2, height: 3 }, elevation: 4 })}>
          <Icon item={it} color="#fff" size={18} />
        </Pressable>
      ))}
      <Pressable onPress={newMemory} accessibilityLabel="Neue Erinnerung" style={{ width: 40, height: 44, borderTopLeftRadius: 14, borderBottomLeftRadius: 14, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center', marginTop: 6 }}>
        <Ionicons name="add" size={20} color={colors.bg} />
      </Pressable>
    </View>
  );
}

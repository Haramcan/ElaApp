import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Text, useWindowDimensions, View } from 'react-native';

import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import { Icon } from './ui';

export interface CelebrateOptions {
  title: string;
  /** MaterialCommunityIcons name */
  icon?: string;
  subtitle?: string;
}

const CelebrationContext = createContext<(o: CelebrateOptions) => void>(() => {});

/** Shows a short confetti burst with a message (only if enabled in the settings) */
export function useCelebrate() {
  return useContext(CelebrationContext);
}

const PIECES = 28;
const DURATION = 2400;
const native = Platform.OS !== 'web';

interface Piece {
  x: number;
  drift: number;
  delay: number;
  size: number;
  color: string;
  rotate: number;
  round: boolean;
}

function makePieces(width: number, palette: string[]): Piece[] {
  return Array.from({ length: PIECES }, (_, i) => ({
    x: Math.random() * width,
    drift: (Math.random() - 0.5) * 120,
    delay: Math.random() * 350,
    size: 6 + Math.random() * 7,
    color: palette[i % palette.length],
    rotate: 180 + Math.random() * 540,
    round: Math.random() < 0.35,
  }));
}

export function CelebrationProvider({ children }: { children: React.ReactNode }) {
  const { state } = useStore();
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const [current, setCurrent] = useState<(CelebrateOptions & { key: number; pieces: Piece[] }) | null>(null);
  const [progress] = useState(() => new Animated.Value(0));
  const [badge] = useState(() => new Animated.Value(0));
  const enabled = state.settings.celebrations;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const celebrate = useCallback(
    (o: CelebrateOptions) => {
      if (!enabled) return;
      if (timer.current) clearTimeout(timer.current);
      const palette = [colors.primary, colors.water, colors.carbs, colors.warning, '#f472b6', '#a78bfa'];
      setCurrent({ ...o, key: Date.now(), pieces: makePieces(width, palette) });
      progress.setValue(0);
      badge.setValue(0);
      Animated.parallel([
        Animated.timing(progress, { toValue: 1, duration: DURATION, easing: Easing.out(Easing.quad), useNativeDriver: native }),
        Animated.sequence([
          Animated.spring(badge, { toValue: 1, friction: 5, tension: 120, useNativeDriver: native }),
          Animated.delay(DURATION - 900),
          Animated.timing(badge, { toValue: 0, duration: 250, useNativeDriver: native }),
        ]),
      ]).start();
      timer.current = setTimeout(() => setCurrent(null), DURATION + 100);
    },
    [enabled, colors, width, progress, badge],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <CelebrationContext.Provider value={celebrate}>
      {children}
      {current ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} testID="celebration">
          {current.pieces.map((p, i) => {
            const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [-40 - p.delay / 4, height * (0.75 + (i % 5) * 0.06)] });
            const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] });
            const rotate = progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.rotate}deg`] });
            const opacity = progress.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] });
            return (
              <Animated.View
                key={`${current.key}-${i}`}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: p.x,
                  width: p.size,
                  height: p.round ? p.size : p.size * 1.6,
                  borderRadius: p.round ? p.size / 2 : 2,
                  backgroundColor: p.color,
                  opacity,
                  transform: [{ translateY }, { translateX }, { rotate }],
                }}
              />
            );
          })}
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View
              accessibilityLiveRegion="polite"
              accessibilityRole="alert"
              style={{
                alignItems: 'center',
                backgroundColor: colors.card,
                paddingVertical: 18,
                paddingHorizontal: 26,
                borderRadius: 22,
                maxWidth: 320,
                shadowColor: '#000',
                shadowOpacity: 0.25,
                shadowRadius: 16,
                shadowOffset: { width: 0, height: 6 },
                elevation: 10,
                opacity: badge,
                transform: [{ scale: badge.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
              }}
            >
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
                <Icon name={current.icon ?? 'party-popper'} size={34} color={colors.primary} />
              </View>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', textAlign: 'center', marginTop: 4 }}>{current.title}</Text>
              {current.subtitle ? (
                <Text style={{ color: colors.textSecondary, fontSize: 14, textAlign: 'center', marginTop: 2 }}>{current.subtitle}</Text>
              ) : null}
            </Animated.View>
          </View>
        </View>
      ) : null}
    </CelebrationContext.Provider>
  );
}

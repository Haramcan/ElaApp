import Ionicons from '@expo/vector-icons/Ionicons';
import * as Location from 'expo-location';
import React, { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { bearing, distanceM, formatDistance, warmth } from '../lib/hunt';
import { font, radius, useTheme } from '../lib/theme';
import type { HuntNav } from '../lib/types';
import { ensurePermission, openAppSettings } from '../lib/permissions';

/** öffnet die Koordinaten in Apple/Google Maps */
export function openInMaps(nav: HuntNav) {
  const q = `${nav.lat},${nav.lng}`;
  const url = Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${q}&dirflg=w` : Platform.OS === 'android' ? `google.navigation:q=${q}&mode=w` : `https://www.google.com/maps/dir/?api=1&destination=${q}&travelmode=walking`;
  Linking.openURL(url).catch(() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${q}`));
}

/** Kompass + Entfernung + heiß/kalt bis zum Versteck */
export function HuntNavigator({ nav, onArrive }: { nav: HuntNav; onArrive?: () => void }) {
  const { colors } = useTheme();
  const [pos, setPos] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [error, setError] = useState('');
  const arrived = useRef(false);
  const rot = useSharedValue(0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    let posSub: Location.LocationSubscription | null = null;
    let headSub: Location.LocationSubscription | null = null;
    let alive = true;
    (async () => {
      try {
        const ok = await ensurePermission('standort');
        if (!ok) {
          if (alive) setError('Ohne Standort geht der Kompass nicht. Bitte in den Einstellungen erlauben.');
          return;
        }
        posSub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 2, timeInterval: 1500 }, (l) => {
          if (alive) setPos({ lat: l.coords.latitude, lng: l.coords.longitude, acc: l.coords.accuracy ?? 0 });
        });
        if (Platform.OS !== 'web') {
          headSub = await Location.watchHeadingAsync((h) => {
            if (alive) setHeading(h.trueHeading >= 0 ? h.trueHeading : h.magHeading);
          });
        }
      } catch {
        if (alive) setError('Standort gerade nicht verfügbar.');
      }
    })();
    return () => {
      alive = false;
      posSub?.remove();
      headSub?.remove();
    };
  }, []);

  const dist = pos ? distanceM(pos, nav) : null;
  const dir = pos ? bearing(pos, nav) : 0;
  const w = dist != null ? warmth(dist, nav.radius) : null;
  const there = dist != null && dist <= nav.radius;

  useEffect(() => {
    // Pfeil zeigt relativ zur Blickrichtung; ohne Kompass nach Norden ausgerichtet
    const target = heading != null ? dir - heading : dir;
    const cur = rot.get();
    const delta = ((((target - cur) % 360) + 540) % 360) - 180; // kürzester Weg
    rot.set(withSpring(cur + delta, { damping: 18, stiffness: 120 }));
  }, [dir, heading, rot]);

  useEffect(() => {
    pulse.set(there ? withRepeat(withSequence(withTiming(1, { duration: 500 }), withTiming(0, { duration: 500 })), -1) : withTiming(0));
    if (there && !arrived.current) {
      arrived.current = true;
      onArrive?.();
    }
  }, [there, pulse, onArrive]);

  const arrow = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.get()}deg` }] }));
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.get() * 0.08 }] }));

  return (
    <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, alignItems: 'center', gap: 10 }}>
      <Text style={{ color: colors.muted, fontFamily: font.sansSemi, fontSize: 11, letterSpacing: 2 }}>{nav.label ? nav.label.toUpperCase() : 'ZUM VERSTECK'}</Text>
      <Animated.View style={[{ width: 150, height: 150, borderRadius: 75, borderWidth: 3, borderColor: w?.color ?? colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }, ring]}>
        {there ? (
          <Text style={{ fontSize: 56 }}>🎯</Text>
        ) : (
          <Animated.View style={arrow}>
            <Ionicons name="navigate" size={70} color={w?.color ?? colors.faint} style={{ transform: [{ rotate: '-45deg' }] }} />
          </Animated.View>
        )}
      </Animated.View>
      {error ? (
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Text style={{ color: colors.danger, fontFamily: font.sans, fontSize: 13, textAlign: 'center' }}>{error}</Text>
          <Pressable onPress={openAppSettings} hitSlop={6}>
            <Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 13.5 }}>Standort in den Einstellungen erlauben</Text>
          </Pressable>
        </View>
      ) : dist == null ? (
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 14 }}>Suche deinen Standort …</Text>
      ) : (
        <>
          <Text style={{ color: w!.color, fontFamily: font.handBold, fontSize: 30 }}>{w!.label}</Text>
          {!there ? <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 22 }}>noch {formatDistance(dist)}</Text> : <Text style={{ color: colors.text, fontFamily: font.sans, fontSize: 14, textAlign: 'center' }}>Schau dich genau um – hier ist etwas versteckt.</Text>}
          {heading == null && !there ? <Text style={{ color: colors.faint, fontFamily: font.sans, fontSize: 11.5, textAlign: 'center' }}>Ohne Kompass zeigt der Pfeil Richtung Norden-oben.</Text> : null}
          {pos && pos.acc > 500 ? (
            <Pressable onPress={openAppSettings} style={{ alignItems: 'center', gap: 2 }}>
              <Text style={{ color: colors.danger, fontFamily: font.sansMedium, fontSize: 12.5, textAlign: 'center' }}>Standort sehr ungenau (±{formatDistance(pos.acc)})</Text>
              <Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 12.5, textAlign: 'center' }}>
                {Platform.OS === 'ios' ? '„Genauer Standort“ einschalten: Einstellungen → 2512 → Standort' : '„Genauen Standort verwenden“ in den App-Einstellungen einschalten'}
              </Text>
            </Pressable>
          ) : pos && pos.acc > 30 ? (
            <Text style={{ color: colors.faint, fontFamily: font.sans, fontSize: 11.5 }}>GPS ungenau (±{Math.round(pos.acc)} m) – kurz ins Freie gehen</Text>
          ) : null}
        </>
      )}
      <Pressable onPress={() => openInMaps(nav)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: colors.border, opacity: pressed ? 0.7 : 1, marginTop: 4 })}>
        <Ionicons name="map-outline" size={16} color={colors.text} />
        <Text style={{ color: colors.text, fontFamily: font.sansMedium, fontSize: 13.5 }}>In Karten-App öffnen</Text>
      </Pressable>
    </View>
  );
}

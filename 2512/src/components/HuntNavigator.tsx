import Ionicons from '@expo/vector-icons/Ionicons';
import * as Location from 'expo-location';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { bearing, distanceM, formatDistance, warmth } from '../lib/hunt';
import { font, radius, useTheme } from '../lib/theme';
import type { HuntNav } from '../lib/types';
import { ensurePermission, openAppSettings } from '../lib/permissions';
import { CompassDial, CompassNeedle, CompassRose, CrossMark } from './TreasureArt';

const SIZE = 214;

/** öffnet die Koordinaten in Apple/Google Maps */
export function openInMaps(nav: HuntNav) {
  const q = `${nav.lat},${nav.lng}`;
  const url = Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${q}&dirflg=w` : Platform.OS === 'android' ? `google.navigation:q=${q}&mode=w` : `https://www.google.com/maps/dir/?api=1&destination=${q}&travelmode=walking`;
  Linking.openURL(url).catch(() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${q}`));
}

/** GPS schwankt: ein Teil der Ungenauigkeit zählt mit, und einmal angekommen springt es nicht gleich wieder zurück */
function isThere(m: number, acc: number, radiusM: number, before: boolean): boolean {
  const slack = acc <= 60 ? Math.min(acc * 0.6, 15) : 0;
  return m <= (before ? radiusM * 1.5 + 15 : radiusM) + slack;
}

type Pos = { lat: number; lng: number; acc: number; dist: number; there: boolean };

/** Kompass + Entfernung + heiß/kalt bis zum Versteck */
export function HuntNavigator({ nav, onArrive }: { nav: HuntNav; onArrive?: () => void }) {
  const { colors } = useTheme();
  const [pos, setPos] = useState<Pos | null>(null);
  const [compass, setCompass] = useState(false);
  const [error, setError] = useState<'' | 'verboten' | 'fehlt'>('');
  const [attempt, setAttempt] = useState(0);
  const arrived = useRef(false);
  const arrive = useRef(onArrive);
  useEffect(() => {
    arrive.current = onArrive;
  }, [onArrive]);
  const dial = useSharedValue(0); // Zifferblatt: dreht sich gegen die Blickrichtung
  const needle = useSharedValue(0); // Nadel: Richtung auf dem Zifferblatt
  const pulse = useSharedValue(0);
  const { lat, lng, radius: radiusM } = nav;

  useEffect(() => {
    const subs: Location.LocationSubscription[] = [];
    let alive = true;
    // kommt eine Anmeldung erst nach dem Verlassen durch, sofort wieder abmelden
    const keep = (s: Location.LocationSubscription) => (alive ? void subs.push(s) : s.remove());
    (async () => {
      try {
        // nach der Rückkehr aus den Einstellungen nur still nachsehen, nicht nochmal fragen
        const ok = attempt ? (await Location.getForegroundPermissionsAsync()).granted : await ensurePermission('standort');
        if (!alive) return;
        if (!ok) return setError('verboten');
        setError('');
        keep(
          await Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 2, timeInterval: 1500 }, (l) => {
            if (!alive) return;
            const here = { lat: l.coords.latitude, lng: l.coords.longitude };
            const acc = l.coords.accuracy ?? 0;
            const dist = distanceM(here, { lat, lng });
            setPos((p) => ({ ...here, acc, dist, there: isThere(dist, acc, radiusM, !!p?.there) }));
          }),
        );
        if (alive && Platform.OS !== 'web') {
          let last = 0;
          keep(
            await Location.watchHeadingAsync((h) => {
              if (!alive) return;
              const deg = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
              const delta = ((((deg - last) % 360) + 540) % 360) - 180; // kürzester Weg
              setCompass(true);
              if (Math.abs(delta) < 0.7) return;
              last += delta;
              dial.set(withTiming(-last, { duration: 220, easing: Easing.out(Easing.quad) }));
            }),
          );
        }
      } catch {
        if (alive) setError('fehlt');
      }
    })();
    return () => {
      alive = false;
      subs.forEach((s) => s.remove());
    };
  }, [lat, lng, radiusM, attempt, dial]);

  // Standort in den Einstellungen erlaubt? Beim Zurückkommen gleich weitermachen
  useEffect(() => {
    if (!error) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setAttempt((n) => n + 1);
    });
    return () => sub.remove();
  }, [error]);

  const dist = pos ? pos.dist : null;
  const dir = pos ? bearing(pos, nav) : null;
  const there = !!pos?.there;
  const w = dist != null ? warmth(there ? Math.min(dist, nav.radius) : Math.max(dist, nav.radius + 1), nav.radius) : null;

  useEffect(() => {
    if (dir == null) return;
    const cur = needle.get();
    const delta = ((((dir - cur) % 360) + 540) % 360) - 180;
    needle.set(withSpring(cur + delta, { damping: 18, stiffness: 120 }));
  }, [dir, needle]);

  useEffect(() => {
    pulse.set(there ? withRepeat(withSequence(withTiming(1, { duration: 500 }), withTiming(0, { duration: 500 })), -1) : withTiming(0));
    if (there && !arrived.current) {
      arrived.current = true;
      arrive.current?.();
    }
  }, [there, pulse]);

  const dialStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${dial.get()}deg` }] }));
  const needleStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${dial.get() + needle.get()}deg` }] }));
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.get() * 0.05 }] }));

  return (
    <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, alignItems: 'center', gap: 10 }}>
      <Text style={{ color: colors.muted, fontFamily: font.sansSemi, fontSize: 11, letterSpacing: 2, textAlign: 'center' }}>{nav.label ? nav.label.toUpperCase() : 'ZUM VERSTECK'}</Text>
      <Animated.View style={[{ marginVertical: 4 }, ring]}>
        <CompassDial size={SIZE}>
          {there ? (
            <CrossMark size={SIZE} />
          ) : (
            <>
              <Animated.View style={[StyleSheet.absoluteFill, dialStyle]}>
                <CompassRose size={SIZE} />
              </Animated.View>
              {dir != null ? (
                <Animated.View style={[StyleSheet.absoluteFill, needleStyle]}>
                  <CompassNeedle size={SIZE} color={w?.color ?? colors.primary} />
                </Animated.View>
              ) : null}
            </>
          )}
        </CompassDial>
      </Animated.View>
      {error ? (
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Text style={{ color: colors.danger, fontFamily: font.sans, fontSize: 13, textAlign: 'center' }}>{error === 'verboten' ? 'Ohne Standort geht der Kompass nicht. Bitte in den Einstellungen erlauben.' : 'Standort gerade nicht verfügbar. Ist GPS eingeschaltet?'}</Text>
          <Pressable onPress={error === 'verboten' ? openAppSettings : () => setAttempt((n) => n + 1)} hitSlop={6}>
            <Text style={{ color: colors.primary, fontFamily: font.sansMedium, fontSize: 13.5 }}>{error === 'verboten' ? 'Standort in den Einstellungen erlauben' : 'Nochmal versuchen'}</Text>
          </Pressable>
        </View>
      ) : dist == null ? (
        <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 14 }}>Suche deinen Standort …</Text>
      ) : (
        <>
          <Text style={{ color: w!.color, fontFamily: font.handBold, fontSize: 30 }}>{w!.label}</Text>
          {!there ? <Text style={{ color: colors.text, fontFamily: font.serif, fontSize: 22 }}>noch {formatDistance(dist)}</Text> : <Text style={{ color: colors.text, fontFamily: font.sans, fontSize: 14, textAlign: 'center' }}>Schau dich genau um – hier ist etwas versteckt.</Text>}
          {!compass && !there ? <Text style={{ color: colors.faint, fontFamily: font.sans, fontSize: 11.5, textAlign: 'center' }}>Kein Kompass gefunden – die Nadel gilt, wenn du nach Norden schaust.</Text> : null}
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

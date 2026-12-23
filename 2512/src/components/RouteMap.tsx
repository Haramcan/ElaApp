import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';

import { formatMetres, formatSpan, project } from '../lib/route';
import { thumbUri } from '../lib/thumbs';
import { font, useTheme } from '../lib/theme';
import type { Route, RouteStop } from '../lib/types';
import { INK, Parchment, RED, SEPIA } from './TreasureArt';

const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

/** Punkte zu einer weichen Linie verbinden */
function smooth(pts: { x: number; y: number }[]): string {
  if (!pts.length) return '';
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const e = pts[pts.length - 1];
  return pts.length > 1 ? `${d} L${e.x.toFixed(1)} ${e.y.toFixed(1)}` : d;
}

const tree = (x: number, y: number) => `M${x} ${y} v-10 M${x} ${y - 24} l-7 11 h14 Z M${x} ${y - 17} l-8 11 h16 Z`;

/** euer echter Weg, gezeichnet wie auf einer alten Schatzkarte – funktioniert ohne Internet */
export function RouteSketch({ route, width, label, live }: { route: Pick<Route, 'points' | 'stops'>; width: number; label?: string; live?: boolean }) {
  const p = useMemo(() => project(route, width), [route, width]);
  const height = p?.height ?? 190;
  const line = p?.line ?? [];
  const end = line[line.length - 1];
  // Bäumchen nur dort, wo kein Weg und kein Schild ist
  const free = useMemo(() => {
    const busy = [...(p?.line ?? []), ...(p?.stops ?? [])];
    return [[34, 58], [width - 40, 62], [width - 74, height - 26], [36, height - 24], [width * 0.5, 48], [width * 0.36, height - 28]].filter(([x, y]) => busy.every((b) => Math.hypot(b.x - x, b.y - (y - 12)) > 34));
  }, [p, width, height]);
  return (
    <Parchment seed={43} style={{ width, paddingBottom: label ? 16 : 0 }}>
      <View style={{ height }}>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <G stroke={SEPIA} strokeOpacity={0.45} strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round">
            {free.map(([x, y]) => (
              <Path key={`${x}-${y}`} d={tree(x, y)} />
            ))}
          </G>
          {line.length > 1 ? (
            <>
              <Path d={smooth(line)} fill="none" stroke="#fff6e0" strokeOpacity={0.75} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
              <Path d={smooth(line)} fill="none" stroke={RED} strokeWidth={3} strokeDasharray="7 6" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : null}
          {line.length ? (
            <G>
              <Circle cx={line[0].x} cy={line[0].y} r={6.5} fill="#fffaf0" stroke={INK} strokeWidth={2} />
              <Circle cx={line[0].x} cy={line[0].y} r={2.4} fill={INK} />
            </G>
          ) : null}
          {(p?.stops ?? []).map((s) => (
            <G key={s.i}>
              {Math.hypot(s.x - s.ax, s.y - s.ay) > 5 ? <Line x1={s.ax} y1={s.ay} x2={s.x} y2={s.y} stroke={INK} strokeOpacity={0.55} strokeWidth={1.3} /> : null}
              {route.stops[s.i].final ? (
                <>
                  <Circle cx={s.x} cy={s.y} r={17} fill="#f1ddb4" stroke={RED} strokeWidth={1.6} />
                  <Path d={`M${s.x - 8} ${s.y - 8} L${s.x + 8} ${s.y + 8} M${s.x + 8} ${s.y - 8} L${s.x - 8} ${s.y + 8}`} stroke={RED} strokeWidth={5} strokeLinecap="round" />
                </>
              ) : (
                <>
                  <Circle cx={s.x} cy={s.y} r={14} fill={RED} stroke="#7a2019" strokeWidth={1.4} />
                  <Circle cx={s.x} cy={s.y} r={11} fill="none" stroke="#fff5e2" strokeOpacity={0.45} strokeWidth={0.9} />
                </>
              )}
            </G>
          ))}
          {live && end ? (
            <G>
              <Circle cx={end.x} cy={end.y} r={11} fill="#2f6fd0" fillOpacity={0.2} />
              <Circle cx={end.x} cy={end.y} r={5.5} fill="#2f6fd0" stroke="#fff" strokeWidth={2} />
            </G>
          ) : null}
        </Svg>
        {(p?.stops ?? []).map((s) =>
          route.stops[s.i].final ? null : (
            <View key={s.i} pointerEvents="none" style={{ position: 'absolute', left: s.x - 14, top: s.y - 14, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff5e2', fontFamily: font.serifSemi, fontSize: 14 }}>{s.i + 1}</Text>
            </View>
          ),
        )}
        {!p ? (
          <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', padding: 40 }]}>
            <Text style={{ color: INK, fontFamily: font.hand, fontSize: 21, textAlign: 'center' }}>{live ? 'Suche GPS … der Weg zeichnet sich beim Laufen von selbst.' : 'Kein GPS-Weg aufgezeichnet'}</Text>
          </View>
        ) : null}
      </View>
      {label ? <Text style={{ color: INK, fontFamily: font.handBold, fontSize: 22, textAlign: 'center', paddingHorizontal: 20 }}>{label}</Text> : null}
    </Parchment>
  );
}

/** Zeit, Strecke, Stationen nebeneinander */
export function RouteStats({ items }: { items: { value: string; label: string }[] }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.hairline, paddingVertical: 14 }}>
      {items.map((x, i) => (
        <View key={x.label} style={{ flex: 1, alignItems: 'center', gap: 2, borderLeftWidth: i ? 1 : 0, borderColor: colors.hairline, paddingHorizontal: 4 }}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.text, fontFamily: font.serif, fontSize: 22, fontVariant: ['tabular-nums'] }}>{x.value}</Text>
          <Text numberOfLines={1} style={{ color: colors.muted, fontFamily: font.sans, fontSize: 12 }}>{x.label}</Text>
        </View>
      ))}
    </View>
  );
}

export const routeStats = (r: Route) => {
  const n = r.stops.filter((s) => !s.final).length;
  return [
    { value: formatSpan(r.duration), label: 'unterwegs' },
    { value: formatMetres(r.distance), label: 'gelaufen' },
    { value: String(n), label: n === 1 ? 'Station' : 'Stationen' },
  ];
};

/** Verlauf: wann wo, wie lange von Station zu Station */
export function RouteTimeline({ startedAt, stops, photos }: { startedAt: number; stops: RouteStop[]; photos?: string[] }) {
  const { colors } = useTheme();
  const rows = [{ key: 'start', name: 'Los geht’s', at: startedAt, leg: '', stop: undefined as RouteStop | undefined }, ...stops.map((s, i) => {
    const prev = stops[i - 1] ?? { t: 0, d: 0 };
    const m = s.d - prev.d;
    return { key: String(i), name: s.name, at: startedAt + s.t * 1000, leg: `${formatSpan(s.t - prev.t)}${m >= 20 ? ` · ${formatMetres(m)}` : ''}`, stop: s };
  })];
  return (
    <View>
      {rows.map((r, i) => (
        <View key={r.key} style={{ flexDirection: 'row', gap: 14 }}>
          <View style={{ width: 28, alignItems: 'center' }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: r.stop ? RED : colors.cardAlt }}>
              {!r.stop ? <Ionicons name="flag" size={13} color={colors.text} /> : r.stop.final ? <Ionicons name="close" size={20} color="#fff5e2" /> : <Text style={{ color: '#fff5e2', fontFamily: font.serifSemi, fontSize: 14 }}>{i}</Text>}
            </View>
            {i < rows.length - 1 ? <View style={{ flex: 1, minHeight: 22, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: colors.border }} /> : null}
          </View>
          <View style={{ flex: 1, paddingBottom: i < rows.length - 1 ? 18 : 0, gap: 1 }}>
            <Text style={{ color: colors.text, fontFamily: font.serifMedium, fontSize: 17, lineHeight: 26 }}>{r.name}</Text>
            <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13.5 }}>
              {hhmm(r.at)} Uhr{r.leg ? ` · nach ${r.leg}` : ''}
            </Text>
          </View>
          {r.stop?.photo && (!photos || photos.includes(r.stop.photo)) ? <Image source={{ uri: thumbUri(r.stop.photo) }} style={{ width: 46, height: 46, borderRadius: 8, backgroundColor: colors.cardAlt }} contentFit="cover" /> : null}
        </View>
      ))}
    </View>
  );
}


import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CURRENCIES, currencyInfo, getRates, money } from '../lib/currency';
import { euro } from '../lib/ideas';
import { font, radius, useTheme } from '../lib/theme';
import { IconButton, Txt } from './ui';

type Rates = Awaited<ReturnType<typeof getRates>>;

/** loads today's exchange rates once */
export function useRates(): Rates {
  const [rates, setRates] = useState<Rates>(null);
  useEffect(() => {
    let alive = true;
    void getRates().then((r) => alive && setRates(r));
    return () => {
      alive = false;
    };
  }, []);
  return rates;
}

const parse = (t: string) => {
  const n = Number(t.replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) && t.trim() ? n : undefined;
};
const show = (n: number, digits: number) => n.toLocaleString('de-DE', { maximumFractionDigits: digits });

/** local currency of the trip + a two-way converter */
export function TripCurrency({ currency, rates, onChange }: { currency?: string; rates: Rates; onChange: (code: string | undefined) => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [pick, setPick] = useState(false);
  const [local, setLocal] = useState('');
  const [eur, setEur] = useState('');
  const info = currencyInfo(currency);
  const rate = currency && rates ? rates.rates[currency] : undefined;
  const bigUnit = rate && rate > 50;

  const input = { flex: 1, minWidth: 0, fontFamily: font.sans, color: colors.text, backgroundColor: colors.bg, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 10, fontSize: 15 } as const;

  return (
    <View style={{ gap: 10 }}>
      <Pressable onPress={() => setPick(true)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.bg, opacity: pressed ? 0.75 : 1 })}>
        <Ionicons name="cash-outline" size={18} color={colors.primary} />
        <Text style={{ flex: 1, color: colors.text, fontFamily: font.sansMedium, fontSize: 15 }}>{info ? `Währung vor Ort: ${info.label} (${info.symbol})` : 'Währung vor Ort wählen'}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.muted} />
      </Pressable>
      {info ? (
        rate ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TextInput value={local} onChangeText={(t) => { setLocal(t); const n = parse(t); setEur(n != null ? show(n / rate, 2) : ''); }} placeholder={`Betrag in ${info.symbol}`} keyboardType="decimal-pad" placeholderTextColor={colors.muted} style={input} />
              <Ionicons name="swap-horizontal" size={18} color={colors.muted} />
              <TextInput value={eur} onChangeText={(t) => { setEur(t); const n = parse(t); setLocal(n != null ? show(n * rate, bigUnit ? 0 : 2) : ''); }} placeholder="Betrag in €" keyboardType="decimal-pad" placeholderTextColor={colors.muted} style={input} />
            </View>
            <Txt variant="small">
              {bigUnit ? `100 € = ${money(100 * rate, currency!)} · ${money(1000, currency!)} = ${euro(Math.round((1000 / rate) * 100) / 100)}` : `1 € = ${money(rate, currency!)} · ${money(1, currency!)} = ${euro(Math.round((1 / rate) * 100) / 100)}`} · Kurs vom {rates!.date.split('-').reverse().join('.')}
            </Txt>
          </>
        ) : (
          <Txt variant="small">Wechselkurs wird geladen … (braucht einmal Internet)</Txt>
        )
      ) : null}

      <Modal visible={pick} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPick(false)}>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, paddingTop: insets.top > 30 ? 16 : insets.top + 8 }}>
            <Txt variant="h2" style={{ flex: 1 }}>Währung vor Ort</Txt>
            <IconButton icon="close" onPress={() => setPick(false)} label="Schließen" />
          </View>
          <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 30, gap: 6 }}>
            {currency ? (
              <Pressable onPress={() => { onChange(undefined); setPick(false); }} style={{ padding: 14, borderRadius: radius.md, backgroundColor: colors.card }}>
                <Text style={{ color: colors.muted, fontFamily: font.sansMedium, fontSize: 15 }}>Keine (nur Euro)</Text>
              </Pressable>
            ) : null}
            {CURRENCIES.map((c) => (
              <Pressable key={c.code} onPress={() => { onChange(c.code); setLocal(''); setEur(''); setPick(false); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: c.code === currency ? colors.cardAlt : colors.card }}>
                <Text style={{ width: 44, color: colors.text, fontFamily: font.sansSemi, fontSize: 15 }}>{c.symbol}</Text>
                <Text style={{ flex: 1, color: colors.text, fontFamily: font.sans, fontSize: 15 }}>{c.label}</Text>
                <Text style={{ color: colors.muted, fontFamily: font.sans, fontSize: 13 }}>{c.code}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

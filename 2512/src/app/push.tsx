import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Txt } from '../components/ui';
import { useCloud } from '../lib/cloudSync';
import { cue } from '../lib/feedback';
import { activeSub, parseSub, pushKey, sendPush, setupUrl } from '../lib/push';
import { usePeople, useStore } from '../lib/store';
import { font, radius, useTheme } from '../lib/theme';

const IOS_STEPS = ['Unten auf „Seite öffnen“ tippen. Sie muss in Safari aufgehen.', 'In Safari auf Teilen ⬆️ und dann „Zum Home-Bildschirm“ tippen.', 'Das neue Symbol „2512 Post“ öffnen und die Mitteilungen erlauben.', 'Dort auf „Mit 2512 verbinden“ tippen – fertig.'];
const ANDROID_STEPS = ['Unten auf „Seite öffnen“ tippen. Sie geht in Chrome auf.', 'Dort „Mitteilungen einschalten“ und erlauben.', 'Auf „Mit 2512 verbinden“ tippen – fertig.'];

/** Mitteilungen, die auch bei geschlossener App ankommen – über die kleine Seite "2512 Post" */
export default function PushScreen() {
  const { data, setPush, updateSettings } = useStore();
  const people = usePeople();
  const { colors } = useTheme();
  const { config } = useCloud();
  const insets = useSafeAreaInsets();
  const { sub: incoming } = useLocalSearchParams<{ sub?: string }>();
  const [code, setCode] = useState('');
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState(false);
  const me = data.settings.me;
  const partner = me === 'a' ? 'b' : 'a';
  const mine = activeSub(data, me);
  const theirs = activeSub(data, partner);

  const take = (text: string) => {
    if (!me || !config) return;
    const s = parseSub(text, Date.now());
    if (!s) return Alert.alert('Das hat nicht geklappt', 'Der Code ist nicht vollständig. Tippe auf der Seite nochmal auf „Mit 2512 verbinden“.');
    if (s.k !== pushKey()) return Alert.alert('Falsches Symbol', 'Dieses „2512 Post“ gehört zu einer früheren Verbindung. Lösche das Symbol und öffne die Seite von hier aus neu.');
    setPush(me, s);
    updateSettings({ pushSeen: undefined });
    setCode('');
    setManual(false);
    cue('chime', 'success');
  };
  // kommt über den Link von der Seite zurück
  useEffect(() => {
    if (!incoming || !me || !config) return;
    const t = setTimeout(() => {
      take(incoming);
      router.setParams({ sub: undefined });
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming, me, config]);

  const test = async () => {
    if (!mine || !me) return;
    setBusy(true);
    const r = await sendPush(mine, 'Es klappt 💌', 'So kommen Herzen und Briefe jetzt an.', '/');
    setBusy(false);
    if (r === 'gone') setPush(me, { ...mine, gone: true });
    if (r === 'ok') cue('pop', 'success');
    else Alert.alert('Nicht angekommen', r === 'gone' ? 'Die Anmeldung ist abgelaufen. Bitte einmal neu einrichten.' : r === 'later' ? 'Gerade keine Verbindung. Versuch es gleich nochmal.' : 'Der Mitteilungs-Dienst hat abgelehnt. Bitte einmal neu einrichten.');
  };

  const url = config ? setupUrl() : null;
  const ios = Platform.OS === 'ios';
  if (!config || !me)
    return (
      <View style={{ flex: 1, padding: 20, gap: 14 }}>
        <Txt>{config ? 'Wähle zuerst in den Einstellungen aus, wer du bist.' : 'Dafür muss zuerst der Online-Abgleich verbunden sein.'}</Txt>
        <Button title={config ? 'Einstellungen' : 'Online-Abgleich'} onPress={() => router.push(config ? '/settings' : '/sync')} />
      </View>
    );
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Card style={{ gap: 12 }}>
        <Status ok={!!mine} text={mine ? 'Dieses Handy ist angemeldet' : data.push?.[me] ? 'Dieses Handy muss neu verbunden werden' : 'Dieses Handy ist noch nicht angemeldet'} />
        <Status ok={!!theirs} text={theirs ? `${people[partner]} ist angemeldet` : `${people[partner]} muss das auch einmal einrichten`} />
        {mine ? <Button title="Test an mich schicken" icon="paper-plane-outline" loading={busy} onPress={() => void test()} /> : null}
        {mine ? <Txt variant="small">Nach dem Tippen das Handy sperren. Die Mitteilung kommt nach ein paar Sekunden.</Txt> : null}
      </Card>

      <Card style={{ gap: 14 }}>
        <Txt variant="h2">{mine ? 'Neu einrichten' : 'So geht’s'}</Txt>
        {(ios ? IOS_STEPS : ANDROID_STEPS).map((s, i) => (
          <View key={s} style={{ flexDirection: 'row', gap: 12 }}>
            <Text style={{ width: 20, color: colors.primary, fontFamily: font.sansSemi, fontSize: 16 }}>{i + 1}.</Text>
            <Text style={{ flex: 1, color: colors.text, fontFamily: font.sans, fontSize: 15.5, lineHeight: 22 }}>{s}</Text>
          </View>
        ))}
        <Button title="Seite öffnen" icon="open-outline" variant={mine ? 'secondary' : 'primary'} onPress={() => url && void Linking.openURL(url)} />
        {manual ? (
          <>
            <TextInput value={code} onChangeText={setCode} placeholder="Code von „2512 Post“ einfügen" placeholderTextColor={colors.faint} autoCapitalize="none" autoCorrect={false} style={{ backgroundColor: colors.cardAlt, color: colors.text, borderRadius: radius.md, padding: 14, fontFamily: font.sans, fontSize: 15 }} />
            <Button title="Verbinden" disabled={!code.trim()} onPress={() => take(code)} />
          </>
        ) : (
          <Button title="2512 geht nicht auf? Code einfügen" variant="ghost" onPress={() => setManual(true)} />
        )}
      </Card>

      {ios ? (
        <Card style={{ gap: 8 }}>
          <Txt variant="h2">Da steht nur „Mitteilung“?</Txt>
          <Txt>Dann versteckt das iPhone den Text, solange es gesperrt ist. Ändern: Einstellungen → Mitteilungen → Vorschauen zeigen → „Immer“.</Txt>
        </Card>
      ) : null}
    </ScrollView>
  );
}

function Status({ ok, text }: { ok: boolean; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Ionicons name={ok ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={ok ? colors.primary : colors.faint} />
      <Text style={{ flex: 1, color: colors.text, fontFamily: font.sansMedium, fontSize: 15.5 }}>{text}</Text>
    </View>
  );
}

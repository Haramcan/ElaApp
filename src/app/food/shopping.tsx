import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Platform, Pressable, Share, View } from 'react-native';

import { useToast } from '../../components/Toast';
import { Button, Card, Divider, EmptyState, Icon, IconButton, Input, Row, Screen, Txt } from '../../components/ui';
import { confirm } from '../../lib/platform';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';

export default function Shopping() {
  const { state, actions } = useStore();
  const { colors } = useTheme();
  const toast = useToast();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const open = state.shopping.filter((x) => !x.checked);
  const done = state.shopping.filter((x) => x.checked);

  const add = () => {
    if (!name.trim()) return;
    actions.addShopping([{ name, amount: amount.trim() || undefined }]);
    setName('');
    setAmount('');
  };

  const share = async () => {
    const text = ['🛒 Einkaufsliste', ...open.map((x) => `• ${x.name}${x.amount ? ` (${x.amount})` : ''}`)].join('\n');
    try {
      if (Platform.OS === 'web') {
        await Clipboard.setStringAsync(text);
        toast({ message: 'Liste kopiert', icon: 'content-copy' });
      } else await Share.share({ message: text });
    } catch {
      // ignore
    }
  };

  const Item = ({ id, label, sub, checked }: { id: string; label: string; sub?: string; checked: boolean }) => (
    <Row gap={10} style={{ paddingVertical: 10 }}>
      <Pressable onPress={() => actions.toggleShopping(id)} accessibilityRole="checkbox" accessibilityState={{ checked }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }} testID={`shop-${label}`}>
        <Icon name={checked ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'} color={checked ? colors.success : colors.muted} />
        <View style={{ flex: 1 }}>
          <Txt style={checked ? { textDecorationLine: 'line-through', color: colors.muted } : undefined}>{label}</Txt>
          {sub ? <Txt variant="caption">{sub}</Txt> : null}
        </View>
      </Pressable>
      <IconButton icon="close" size={16} color={colors.muted} label={`${label} entfernen`} onPress={() => actions.removeShopping(id)} />
    </Row>
  );

  return (
    <Screen edges={['bottom']}>
      <Card style={{ gap: 8 }}>
        <Row gap={8} align="flex-end">
          <View style={{ flex: 2 }}>
            <Input label="Artikel" value={name} onChangeText={setName} placeholder="z. B. Skyr" onSubmitEditing={add} returnKeyType="done" testID="shop-name" />
          </View>
          <View style={{ flex: 1 }}>
            <Input label="Menge" value={amount} onChangeText={setAmount} placeholder="500 g" onSubmitEditing={add} />
          </View>
        </Row>
        <Button title="Hinzufügen" icon="plus" small onPress={add} disabled={!name.trim()} testID="shop-add" />
        <Txt variant="caption">Tipp: Zutaten aus Rezepten und dem Essensplan kannst du dort mit einem Tipp hierher übernehmen.</Txt>
      </Card>

      {state.shopping.length === 0 ? <EmptyState icon="cart-outline" title="Einkaufsliste ist leer" /> : null}

      {open.length > 0 ? (
        <Card padded={false} style={{ paddingHorizontal: 14 }}>
          {open.map((x, i) => (
            <View key={x.id}>
              {i > 0 ? <Divider /> : null}
              <Item id={x.id} label={x.name} sub={[x.amount, x.from ? `für ${x.from}` : null].filter(Boolean).join(' · ')} checked={false} />
            </View>
          ))}
        </Card>
      ) : null}

      {done.length > 0 ? (
        <>
          <Txt variant="label">Erledigt ({done.length})</Txt>
          <Card padded={false} style={{ paddingHorizontal: 14 }}>
            {done.map((x, i) => (
              <View key={x.id}>
                {i > 0 ? <Divider /> : null}
                <Item id={x.id} label={x.name} sub={x.amount} checked />
              </View>
            ))}
          </Card>
          <Button title="Erledigte entfernen" icon="broom" variant="secondary" small onPress={() => actions.clearShopping(true)} />
        </>
      ) : null}

      {open.length > 0 ? <Button title="Liste teilen" icon="share-variant" variant="soft" onPress={() => void share()} /> : null}
      {state.shopping.length > 0 ? (
        <Button
          title="Alles löschen"
          icon="delete-sweep"
          variant="ghost"
          onPress={async () => {
            if (await confirm('Einkaufsliste leeren?', 'Alle Einträge werden gelöscht.', 'Leeren', true)) actions.clearShopping(false);
          }}
        />
      ) : null}
    </Screen>
  );
}

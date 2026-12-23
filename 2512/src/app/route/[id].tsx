import { useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { View } from 'react-native';

import { HtmlView } from '../../components/HtmlView';
import { Txt } from '../../components/ui';
import { buildRouteHtml } from '../../lib/mapHtml';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';

/** der aufgezeichnete Weg auf der echten Karte */
export default function RouteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useStore();
  const { colors, isDark } = useTheme();
  const route = data.memories.find((m) => m.id === id)?.route;
  const html = useMemo(() => (route ? buildRouteHtml(route, { accent: colors.primary, dark: isDark }) : ''), [route, colors.primary, isDark]);
  if (!route) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Txt>Diesen Weg gibt es nicht mehr.</Txt>
      </View>
    );
  }
  return <HtmlView html={html} />;
}

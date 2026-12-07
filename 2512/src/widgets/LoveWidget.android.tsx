import { Box, Column, Image, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { LoveWidgetProps } from './types';

const LoveWidget = (props: LoveWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const dark = environment.colorScheme === 'dark';
  if (!props.photo) {
    return (
      <Column verticalArrangement={{ spacedBy: 2 }} modifiers={[fillMaxSize(), background(props.accent || '#E0456B'), cornerRadius(22), paddingAll(14)]}>
        <Text color="#ffffff" style={{ fontSize: 13, fontWeight: 'bold' }}>♥ 2512</Text>
        <Text color="#ffffff" style={{ fontSize: 34, fontWeight: 'bold' }}>{props.days}</Text>
        <Text color="#ffffff" style={{ fontSize: 13 }}>{props.label}</Text>
        <Text color="#ffffffcc" style={{ fontSize: 11 }}>{props.caption}</Text>
      </Column>
    );
  }
  return (
    <Box contentAlignment="bottomStart" modifiers={[fillMaxSize(), cornerRadius(22), background(dark ? '#1d191c' : '#000000')]}>
      <Image source={{ uri: props.photo }} contentScale="crop" modifiers={[fillMaxSize()]} />
      <Column verticalArrangement={{ spacedBy: 0 }} modifiers={[fillMaxWidth(), background('#00000088'), paddingAll(10)]}>
        <Text color="#ffffff" style={{ fontSize: 22, fontWeight: 'bold' }}>♥ {props.days} {props.label}</Text>
        <Text color="#ffffffdd" style={{ fontSize: 11 }}>{props.caption}</Text>
      </Column>
    </Box>
  );
};

export default createWidget<LoveWidgetProps>('LoveWidget', LoveWidget);

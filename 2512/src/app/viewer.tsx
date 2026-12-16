import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Text, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '../components/ui';
import { VideoPage } from '../components/VideoPage';
import { ZoomImage } from '../components/ZoomImage';
import { isVideo } from '../lib/types';
import { formatShort } from '../lib/date';
import { photoUri } from '../lib/storage';
import { useStore } from '../lib/store';
import { font } from '../lib/theme';

export default function Viewer() {
  const { id, index } = useLocalSearchParams<{ id: string; index?: string }>();
  const { data } = useStore();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const memory = data.memories.find((m) => m.id === id);
  const start = Math.min(Number(index ?? 0) || 0, Math.max(0, (memory?.photos.length ?? 1) - 1));
  const [page, setPage] = useState(start);
  const [zoomed, setZoomed] = useState(false);
  if (!memory) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000' }}>
      <FlatList
        data={memory.photos}
        horizontal
        pagingEnabled
        scrollEnabled={!zoomed}
        initialScrollIndex={start}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        showsHorizontalScrollIndicator={false}
        keyExtractor={(p, i) => `${p}-${i}`}
        onMomentumScrollEnd={(e) => { setPage(Math.round(e.nativeEvent.contentOffset.x / width)); setZoomed(false); }}
        renderItem={({ item, index: i }) => isVideo(item) ? <VideoPage uri={photoUri(item)} width={width} height={height} active={i === page} /> : <ZoomImage key={`${item}-${i === page ? 'on' : 'off'}`} uri={photoUri(item)} width={width} height={height} onZoomChange={setZoomed} />}
      />
      <View style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="close" color="#fff" onPress={() => router.back()} style={{ backgroundColor: 'rgba(255,255,255,0.15)' }} label="Schließen" />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ color: '#fff', fontFamily: font.sansSemi }} numberOfLines={1}>{memory.title}</Text>
          <Text style={{ fontFamily: font.sans, color: 'rgba(255,255,255,0.7)', fontSize: 12.5 }}>{formatShort(memory.date)} · {page + 1}/{memory.photos.length}</Text>
        </View>
        <View style={{ width: 42 }} />
      </View>
    </GestureHandlerRootView>
  );
}

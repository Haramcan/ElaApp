import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect } from 'react';

import { duckMusic } from '../lib/music';

/** full-screen video page for the viewer – plays while it is the visible page */
export function VideoPage({ uri, width, height, active }: { uri: string; width: number; height: number; active: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
  });
  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);
  // background music steps back while a video plays
  useEffect(() => {
    const sub = player.addListener('playingChange', (e) => duckMusic(e.isPlaying));
    return () => {
      sub.remove();
      duckMusic(false);
    };
  }, [player]);
  return <VideoView player={player} style={{ width, height }} contentFit="contain" nativeControls />;
}

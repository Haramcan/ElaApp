import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect } from 'react';

/** full-screen video page for the viewer – plays while it is the visible page */
export function VideoPage({ uri, width, height, active }: { uri: string; width: number; height: number; active: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
  });
  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);
  return <VideoView player={player} style={{ width, height }} contentFit="contain" nativeControls />;
}

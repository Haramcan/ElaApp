import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useRef } from 'react';

import { muteForStory } from '../lib/music';
import { freshPreview } from '../lib/songSearch';
import { audioUri } from '../lib/storage';
import type { StoryMusic } from '../lib/types';

/** spielt das Lied einer Story (Schleife), solange es eingeblendet ist – pro Lied einen eigenen `key` geben */
export function StorySound({ music, paused, muted }: { music: StoryMusic; paused: boolean; muted: boolean }) {
  const player = useAudioPlayer(music.file ? audioUri(music.file) : (music.url ?? null));
  const status = useAudioPlayerStatus(player);
  const start = music.start ?? 0;
  const ready = status.isLoaded;

  useEffect(() => {
    muteForStory(true);
    return () => muteForStory(false);
  }, []);
  useEffect(() => {
    if (ready && start) void player.seekTo(start);
  }, [player, ready, start]);
  useEffect(() => {
    if (paused || muted) player.pause();
    else player.play();
  }, [player, paused, muted, ready]);
  useEffect(() => {
    if (!status.didJustFinish) return;
    void player.seekTo(start).then(() => player.play());
  }, [player, status.didJustFinish, start]);

  // Adresse veraltet: einmal neu nachschlagen
  const retried = useRef(false);
  useEffect(() => {
    if (ready || music.file || retried.current) return;
    let on = true;
    const t = setTimeout(async () => {
      retried.current = true;
      const url = await freshPreview(music);
      if (on && url && url !== music.url) player.replace(url);
    }, status.error ? 0 : 5000);
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [player, ready, status.error, music]);
  return null;
}

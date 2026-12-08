import { useMemo } from 'react';

import { useStore } from '../../lib/store';
import { isVideo } from '../../lib/types';

/** the photo shown in the opening animation: chosen one → first favourite photo → none (painted landscape) */
export function useIntroPhoto(): string | undefined {
  const { data } = useStore();
  return useMemo(() => {
    if (data.settings.introPhoto) return data.settings.introPhoto;
    const fav = data.memories.find((m) => m.favorite && m.photos.some((p) => !isVideo(p)));
    return fav ? (fav.photos[fav.cover] && !isVideo(fav.photos[fav.cover]) ? fav.photos[fav.cover] : fav.photos.find((p) => !isVideo(p))) : undefined;
    // only decided once per start
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}


import { Directory, File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

import LoveWidget from '../widgets/LoveWidget';
import type { LoveWidgetProps } from '../widgets/types';
import { dateKey, daysBetween, formatShort } from './date';
import { mediaDir } from './storage';
import { isVideo, type AppData } from './types';

/** same photo all day, a new random one each day */
function photoOfTheDay(data: AppData, today: string) {
  const all = data.memories.filter((m) => m.date <= today).flatMap((m) => m.photos.filter((p) => !isVideo(p)).map((p) => ({ p, m })));
  if (!all.length) return null;
  let h = 0;
  for (const ch of today) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return all[h % all.length];
}

let lastSig = '';

export async function updateWidget(data: AppData, accent: string) {
  if (Platform.OS !== 'android') return;
  try {
    const today = dateKey();
    const pick = photoOfTheDay(data, today);
    const since = data.settings.togetherSince;
    const days = since ? daysBetween(since, today) : null;
    const memCount = data.memories.filter((m) => m.date <= today).length;
    const sig = JSON.stringify([today, pick?.p, days, accent, memCount, pick?.m.title]);
    if (sig === lastSig) return;

    let photo = '';
    if (pick) {
      const { widgetsDirectory } = await import('expo-widgets');
      if (widgetsDirectory) {
        const dir = new Directory(widgetsDirectory);
        if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
        for (const f of dir.list()) if (f instanceof File && f.name.startsWith('photo-')) f.delete();
        const src = new File(mediaDir('photos'), pick.p);
        const ctx = ImageManipulator.manipulate(src.uri);
        ctx.resize({ width: 700 });
        const img = await ctx.renderAsync();
        const res = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
        const dest = new File(dir, `photo-${today}.jpg`);
        await new File(res.uri).copy(dest);
        photo = dest.uri;
      }
    }
    const props: LoveWidgetProps = {
      days: days != null && days >= 0 ? days.toLocaleString('de-DE') : String(memCount),
      label: days != null && days >= 0 ? 'Tage zusammen' : 'Erinnerungen',
      caption: pick ? `${pick.m.title} · ${formatShort(pick.m.date)}` : 'Leg eure erste Erinnerung an',
      photo,
      accent,
    };
    LoveWidget.updateSnapshot(props);
    lastSig = sig;
  } catch (e) {
    console.warn('Widget-Update fehlgeschlagen', e);
  }
}

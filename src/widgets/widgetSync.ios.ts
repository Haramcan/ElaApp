import { addUserInteractionListener } from 'expo-widgets';

import FitWidget from './FitWidget.ios';

/** Reads water added with the widget button while the app was closed; resets it afterwards */
export async function takePendingWidgetWater(): Promise<{ ml: number; date: string } | null> {
  try {
    const entries = await FitWidget.getTimeline();
    const last = entries[entries.length - 1]?.props;
    const pending = last?.water?.pendingMl ?? 0;
    if (!last || pending <= 0) return null;
    FitWidget.updateSnapshot({ ...last, water: { ...last.water, pendingMl: 0 } });
    return { ml: pending, date: last.water.date };
  } catch {
    return null;
  }
}

/** Called when the widget button is tapped while the app is running */
export function onWidgetWaterTap(cb: () => void): () => void {
  try {
    const sub = addUserInteractionListener((e) => {
      if (e.target === 'add-water') cb();
    });
    return () => sub.remove();
  } catch {
    return () => {};
  }
}

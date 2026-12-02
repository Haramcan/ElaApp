// Web / Android: widgets can't add water by themselves (no readable widget state) – nothing to pick up.
export async function takePendingWidgetWater(): Promise<{ ml: number; date: string } | null> {
  return null;
}

export function onWidgetWaterTap(_cb: () => void): () => void {
  return () => {};
}

import { Image } from 'expo-image';
import React, { useCallback, useState } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const MAX = 5;

/**
 * Photo with pinch-to-zoom, double-tap zoom and panning while zoomed.
 * Give it a new `key` when it leaves the screen to reset the zoom.
 */
export function ZoomImage({ uri, width, height, onZoomChange }: { uri: string; width: number; height: number; onZoomChange: (zoomed: boolean) => void }) {
  const [zoomed, setZoomed] = useState(false);
  const changed = useCallback((v: boolean) => { setZoomed(v); onZoomChange(v); }, [onZoomChange]);
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);

  const clampT = (v: number, s: number, size: number) => {
    'worklet';
    const max = ((s - 1) * size) / 2;
    return Math.min(max, Math.max(-max, v));
  };

  const setAll = (s: number, x: number, y: number, animate: boolean) => {
    'worklet';
    scale.set(animate ? withTiming(s) : s);
    tx.set(animate ? withTiming(x) : x);
    ty.set(animate ? withTiming(y) : y);
    savedScale.set(s);
    savedTx.set(x);
    savedTy.set(y);
  };

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      scale.set(Math.min(MAX, Math.max(0.8, savedScale.get() * e.scale)));
    })
    .onEnd(() => {
      const s = scale.get();
      if (s < 1.05) {
        setAll(1, 0, 0, true);
        scheduleOnRN(changed, false);
      } else {
        setAll(s, clampT(tx.get(), s, width), clampT(ty.get(), s, height), true);
        scheduleOnRN(changed, true);
      }
    });

  // only pan while zoomed – otherwise the swipe belongs to the photo pager
  const pan = Gesture.Pan()
    .enabled(zoomed)
    .averageTouches(true)
    .onUpdate((e) => {
      const s = scale.get();
      tx.set(clampT(savedTx.get() + e.translationX, s, width));
      ty.set(clampT(savedTy.get() + e.translationY, s, height));
    })
    .onEnd(() => {
      savedTx.set(tx.get());
      savedTy.set(ty.get());
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((e) => {
      if (savedScale.get() > 1) {
        setAll(1, 0, 0, true);
        scheduleOnRN(changed, false);
      } else {
        const s = 2.5;
        setAll(s, clampT((width / 2 - e.x) * (s - 1), s, width), clampT((height / 2 - e.y) * (s - 1), s, height), true);
        scheduleOnRN(changed, true);
      }
    });

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: tx.get() }, { translateY: ty.get() }, { scale: scale.get() }] }));

  return (
    <GestureDetector gesture={Gesture.Exclusive(doubleTap, Gesture.Simultaneous(pinch, pan))}>
      <Animated.View style={{ width, height, overflow: 'hidden' }}>
        <Animated.View style={[{ width, height }, style]}>
          <Image source={{ uri }} style={{ width, height }} contentFit="contain" />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

import makeQr from 'qrcode-generator';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

/** Renders text as a QR code (always dark on white so every camera can read it) */
export function QrCode({ value, size = 240, testID }: { value: string; size?: number; testID?: string }) {
  const { path, count } = useMemo(() => {
    const qr = makeQr(0, 'M');
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
      }
    }
    return { path: d, count: n };
  }, [value]);
  const margin = 2;
  const total = count + margin * 2;
  return (
    <View testID={testID} accessibilityRole="image" accessibilityLabel="QR-Code" style={{ width: size, height: size, backgroundColor: '#ffffff', borderRadius: 12, overflow: 'hidden' }}>
      <Svg width={size} height={size} viewBox={`${-margin} ${-margin} ${total} ${total}`}>
        <Rect x={-margin} y={-margin} width={total} height={total} fill="#ffffff" />
        <Path d={path} fill="#000000" />
      </Svg>
    </View>
  );
}

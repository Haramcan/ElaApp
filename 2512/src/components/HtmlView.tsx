import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';

/** renders a full HTML page; messages from the page arrive in onMessage (native: WebView, web: iframe) */
export function HtmlView({ html, onMessage }: { html: string; onMessage?: (data: string) => void }) {
  useEffect(() => {
    if (Platform.OS !== 'web' || !onMessage) return;
    const w = globalThis as any;
    const h = (e: { data: unknown }) => typeof e.data === 'string' && onMessage(e.data);
    w.addEventListener?.('message', h);
    return () => w.removeEventListener?.('message', h);
  }, [onMessage]);

  if (Platform.OS === 'web') {
    return <View style={{ flex: 1 }}>{React.createElement('iframe', { srcDoc: html, style: { border: 0, width: '100%', height: '100%' } })}</View>;
  }
  return (
    <WebView
      originWhitelist={['*']}
      source={{ html, baseUrl: 'https://app2512.local/' }}
      onMessage={(e) => onMessage?.(e.nativeEvent.data)}
      javaScriptEnabled
      domStorageEnabled
      allowFileAccess
      style={{ flex: 1, backgroundColor: 'transparent' }}
    />
  );
}

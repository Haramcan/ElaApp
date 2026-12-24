import React, { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';

export interface HtmlViewHandle {
  /** runs a script inside the page */
  run: (js: string) => void;
}

/** renders a full HTML page; messages from the page arrive in onMessage (native: WebView, web: iframe) */
export function HtmlView({ html, onMessage, onDead, ref }: { html: string; onMessage?: (data: string) => void; /** the page was killed by the system (native only) */ onDead?: () => void; ref?: Ref<HtmlViewHandle> }) {
  const web = useRef<WebView<object>>(null);
  const frame = useRef<{ contentWindow?: { eval?: (js: string) => void } } | null>(null);

  useImperativeHandle(ref, () => ({
    run: (js: string) => {
      if (Platform.OS === 'web') {
        try {
          frame.current?.contentWindow?.eval?.(js);
        } catch {
          // page not ready
        }
      } else web.current?.injectJavaScript(`${js};true;`);
    },
  }));

  useEffect(() => {
    if (Platform.OS !== 'web' || !onMessage) return;
    const w = globalThis as any;
    const h = (e: { data: unknown }) => typeof e.data === 'string' && onMessage(e.data);
    w.addEventListener?.('message', h);
    return () => w.removeEventListener?.('message', h);
  }, [onMessage]);

  if (Platform.OS === 'web') {
    return <View style={{ flex: 1 }}>{React.createElement('iframe', { ref: frame, srcDoc: html, style: { border: 0, width: '100%', height: '100%' } })}</View>;
  }
  return (
    <WebView
      ref={web}
      originWhitelist={['*']}
      source={{ html, baseUrl: 'https://app2512.local/' }}
      onMessage={(e) => onMessage?.(e.nativeEvent.data)}
      onContentProcessDidTerminate={onDead}
      onRenderProcessGone={onDead}
      javaScriptEnabled
      domStorageEnabled
      allowFileAccess
      style={{ flex: 1, backgroundColor: 'transparent' }}
    />
  );
}

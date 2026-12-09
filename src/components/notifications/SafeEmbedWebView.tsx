import { createElement, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import { Button, useC } from '@/components/ui';
import { allowWebViewNavigation, buildScreenDocument } from '@/lib/appNotificationRouting';
import { useT } from '@/lib/i18n';
import { safeExternalUrl } from '@/lib/safeUrls';
import { Fonts, Type } from '@/lib/theme';

/** Neutral base so relative embed URLs do not inherit the XOS origin cookie jar. */
const EMBED_BASE_URL = 'https://embed.xpressdjs.com';

/**
 * Sandboxed WebView for staff-authored body + embed HTML.
 * - JS enabled so iframe booking widgets (e.g. HighLevel) work
 * - No RN↔JS bridges / onMessage handlers
 * - Navigation limited to allowedOrigins; other https links open externally
 * - Android hardware back steps through WebView history before leaving the screen
 * - On web, react-native-webview is unavailable — use a sandboxed iframe instead
 * Full-bleed embed (no card chrome). Loading spinner + browser fallback only.
 */
export function SafeEmbedWebView({
  bodyHtml,
  embedHtml,
  allowedOrigins,
  background,
  ink,
  ink2,
  bookingUrl,
}: {
  bodyHtml: string;
  embedHtml: string | null;
  allowedOrigins: string[];
  background: string;
  ink: string;
  ink2: string;
  /** Used for the "Open in browser" fallback when the embed fails. */
  bookingUrl?: string | null;
}) {
  const c = useC();
  const { t } = useT();
  const origins = useMemo(() => allowedOrigins.filter(Boolean), [allowedOrigins]);
  const html = useMemo(
    () => buildScreenDocument({ bodyHtml, embedHtml, background, ink, ink2 }),
    [bodyHtml, embedHtml, background, ink, ink2],
  );
  const opened = useRef(new Set<string>());
  const webRef = useRef<WebView>(null);
  const canGoBackRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoading(true);
    setFailed(false);
    canGoBackRef.current = false;
  }, [html]);

  // Web iframe has no reliable load/error for srcDoc; clear the spinner shortly.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const timer = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(timer);
  }, [html]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBackRef.current) return false;
      webRef.current?.goBack();
      return true;
    });
    return () => sub.remove();
  }, []);

  const openBooking = () => {
    const url = safeExternalUrl(bookingUrl);
    if (!url) return;
    Linking.openURL(url).catch(() => {});
  };

  if (failed) {
    return (
      <View style={[styles.fallback, { backgroundColor: background }]}>
        <Text style={[Type.title, { color: c.ink, textAlign: 'center' }]}>{t('notif.embedFailedTitle')}</Text>
        <Text style={[Type.body, { color: c.ink2, textAlign: 'center' }]}>{t('notif.embedFailedBody')}</Text>
        {bookingUrl ? (
          <Button label={t('notif.openBrowser')} onPress={openBooking} style={{ alignSelf: 'stretch', marginTop: 8 }} />
        ) : null}
      </View>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: background }]}>
      {Platform.OS === 'web' ? (
        <View style={styles.fill}>
          {createElement('iframe', {
            title: 'notification-embed',
            srcDoc: html,
            sandbox: 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox',
            style: {
              border: '0',
              width: '100%',
              height: '100%',
              background,
            },
          })}
        </View>
      ) : (
        <WebView
          ref={webRef}
          originWhitelist={['https://*', 'about:*']}
          source={{ html, baseUrl: EMBED_BASE_URL }}
          style={styles.fill}
          javaScriptEnabled
          domStorageEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          setSupportMultipleWindows={false}
          nestedScrollEnabled
          incognito
          allowFileAccess={false}
          allowFileAccessFromFileURLs={false}
          allowUniversalAccessFromFileURLs={false}
          mixedContentMode="never"
          javaScriptCanOpenWindowsAutomatically={false}
          allowsLinkPreview={false}
          onLoadStart={() => {
            setLoading(true);
            setFailed(false);
          }}
          onLoadEnd={() => setLoading(false)}
          onError={() => {
            setLoading(false);
            setFailed(true);
          }}
          onHttpError={() => {
            setLoading(false);
            setFailed(true);
          }}
          onShouldStartLoadWithRequest={(req): boolean => {
            const decision = allowWebViewNavigation(req.url, origins);
            if (decision === 'allow') return true;
            if (decision === 'external') {
              openExternalOnce(req.url, opened.current);
              return false;
            }
            return false;
          }}
          onNavigationStateChange={(nav: WebViewNavigation): void => {
            canGoBackRef.current = nav.canGoBack;
            const decision = allowWebViewNavigation(nav.url, origins);
            if (decision === 'external') openExternalOnce(nav.url, opened.current);
          }}
        />
      )}
      {loading ? (
        <View style={[styles.loading, { backgroundColor: background }]} pointerEvents="none">
          <ActivityIndicator color={c.accent} size="large" />
          <Text style={[Type.footnote, { color: c.ink3, marginTop: 10, fontFamily: Fonts.medium }]}>
            {t('notif.embedLoading')}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function openExternalOnce(url: string, seen: Set<string>) {
  const safe = safeExternalUrl(url);
  if (!safe || seen.has(safe)) return;
  seen.add(safe);
  Linking.openURL(safe).catch(() => {});
  setTimeout(() => seen.delete(safe), 1500);
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  loading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
});

import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Stack, useRouter, useSegments, type ErrorBoundaryProps } from 'expo-router';
import { Alert, LogBox, Pressable, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, DMSerifDisplay_400Regular, DMSerifDisplay_400Regular_Italic } from '@expo-google-fonts/dm-serif-display';
import {
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
  Montserrat_800ExtraBold,
} from '@expo-google-fonts/montserrat';

import { adoptIncomingUrl } from '@/lib/authCallback';
import { subscribeAuthUrls } from '@/lib/authLinkQueue';
import { AuthProvider, useAuth } from '@/lib/auth';
import { resetNavigationAction, rootAuthDestination } from '@/lib/recoveryGate';
import { finishAuthAdopt, startAuthAdopt, type LinkConfirmation } from '@/lib/recoveryLink';
import { LocaleProvider, useT } from '@/lib/i18n';
import { deviceLocale, startupErrorCopy, startupErrorDetails } from '@/lib/startupError';
import { BrandSplash } from '@/components/BrandSplash';
import { patchTextFonts } from '@/lib/fontPatch';

// Hold the native (solid-color) splash until BrandSplash paints its first frame.
// Call at module scope so Expo cannot auto-hide before JS mounts.
SplashScreen.preventAutoHideAsync().catch(() => {});

// Instant hide — BrandSplash is already under the native layer; a fade would flash.
try {
  SplashScreen.setOptions({ duration: 0, fade: false });
} catch {
  // Expo Go / web stubs may reject setOptions; hide timing still works.
}

// The Timeline's nested drag lists (react-native-reorderable-list's
// NestedReorderableList with scrollable=false inside ScrollViewContainer) are the
// library's intended pattern; RN's generic "VirtualizedLists nested in a
// ScrollView" warning is a false positive here (no windowing to break), so quiet
// just that one message. Dev-only — LogBox never renders in production anyway.
LogBox.ignoreLogs(['VirtualizedLists should never be nested inside plain ScrollViews']);

// Route every <Text> through Montserrat. Guarded so a failure here can never
// take down module evaluation (which would white-screen with no error).
let patchError: unknown = null;
try {
  patchTextFonts();
} catch (e) {
  patchError = e;
}

let nativeSplashHidden = false;
function hideNativeSplash() {
  if (nativeSplashHidden) return;
  nativeSplashHidden = true;
  SplashScreen.hideAsync().catch(() => {});
}

function ErrorScreen({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const copy = startupErrorCopy(deviceLocale());
  const details = startupErrorDetails(error, __DEV__);
  return (
    <View style={{ flex: 1, backgroundColor: '#160f2b', padding: 24, paddingTop: 72 }}>
      <Text accessibilityRole="header" style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 10 }}>
        {copy.title}
      </Text>
      <Text style={{ color: '#e9e4f5', fontSize: 16, lineHeight: 23, marginBottom: 16 }}>{copy.body}</Text>
      <ScrollView style={{ flex: 1, marginBottom: 12 }}>
        {details ? (
          <Text selectable style={{ color: '#f6b8b8', fontSize: 13, lineHeight: 19 }}>
            {details}
          </Text>
        ) : null}
      </ScrollView>
      {onRetry ? (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          style={{ backgroundColor: '#4b328e', borderRadius: 12, paddingVertical: 14, alignItems: 'center' }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>{copy.retry}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// Animated brand splash (the [X] strokes meeting). Keeps the `label` for
// stuck-stage diagnosis: a labeled purple screen means we reached JS but a
// stage hung; a blank white screen means module evaluation threw before React.
// Hide the native splash only after BrandSplash lays out its first frame so
// there is no flash between the solid native fill and the animated gradient.
function Splash({ label }: { label: string }) {
  return (
    <View style={{ flex: 1 }} onLayout={hideNativeSplash}>
      <BrandSplash label={label} />
    </View>
  );
}

// expo-router's per-route boundary (catches errors inside screens).
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <ErrorScreen error={error} onRetry={retry} />;
}

// Top-level class boundary — catches render errors in the ROOT PROVIDERS
// (GestureHandler / Keyboard / Auth), which sit above expo-router's boundary.
class RootBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state: { error: unknown } = { error: null };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  render() {
    if (this.state.error) return <ErrorScreen error={this.state.error} onRetry={() => this.setState({ error: null })} />;
    return this.props.children;
  }
}

const adoptedUrls = new Set<string>();

let queuedReset = false;
const resetQueue = new Set<() => void>();

function queueResetScreen() {
  queuedReset = true;
  resetQueue.forEach((notify) => notify());
}

function clearQueuedReset() {
  queuedReset = false;
}

function subscribeResetQueue(notify: () => void) {
  resetQueue.add(notify);
  return () => {
    resetQueue.delete(notify);
  };
}

function IncomingLinks() {
  const { markPasswordReset } = useAuth();
  const { t } = useT();
  const markReset = useRef(markPasswordReset);
  markReset.current = markPasswordReset;
  const confirmLink = useCallback(
    (info: LinkConfirmation) =>
      new Promise<boolean>((resolve) => {
        const body = info.replacesSession ? t('authLink.replaceBody') : t('authLink.unrequestedBody');
        Alert.alert(
          t('authLink.confirmTitle'),
          body,
          [
            { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(false) },
            { text: t('authLink.continue'), onPress: () => resolve(true) },
          ],
          { cancelable: true, onDismiss: () => resolve(false) },
        );
      }),
    [t],
  );
  const confirmRef = useRef(confirmLink);
  confirmRef.current = confirmLink;
  useEffect(() => {
    const handle = async (url: string) => {
      if (adoptedUrls.has(url)) return;
      adoptedUrls.add(url);
      startAuthAdopt();
      try {
        const result = await adoptIncomingUrl(url, (info) => confirmRef.current(info));
        if (result.status === 'recovery' && result.userId) markReset.current(result.userId);
        if (result.status === 'expired') queueResetScreen();
      } finally {
        finishAuthAdopt();
      }
    };
    return subscribeAuthUrls((url) => {
      handle(url).catch(() => {});
    });
  }, []);
  return null;
}

function RecoveryRedirect() {
  const { session, loading, pendingPasswordReset } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const [queued, setQueued] = useState(queuedReset);
  useEffect(() => subscribeResetQueue(() => setQueued(queuedReset)), []);
  const destination = rootAuthDestination({
    loading,
    hasSession: !!session,
    pendingPasswordReset,
  });
  useEffect(() => {
    const action = resetNavigationAction({
      destination,
      currentPath: segments.join('/'),
      queued,
    });
    if (action !== 'replace') return;
    clearQueuedReset();
    setQueued(false);
    router.replace('/auth/reset');
  }, [destination, queued, segments, router]);
  return null;
}

function RootNavigator() {
  const { session, loading, pendingPasswordReset } = useAuth();
  const destination = rootAuthDestination({
    loading,
    hasSession: !!session,
    pendingPasswordReset,
  });
  if (destination === 'splash') return <Splash label="Connecting…" />;
  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
        <Stack.Protected guard={destination === 'home'}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={destination === 'signed-out'}>
          <Stack.Screen name="login" />
          <Stack.Screen name="signup" />
          <Stack.Screen name="auth/forgot-password" />
        </Stack.Protected>
        <Stack.Screen name="auth/reset" />
        <Stack.Screen name="auth/confirm" />
        <Stack.Screen name="auth/set-password" />
        <Stack.Screen name="j/[token]" />
      </Stack>
      <RecoveryRedirect />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    DMSerifDisplay_400Regular,
    DMSerifDisplay_400Regular_Italic,
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Montserrat_800ExtraBold,
  });
  // Never let a slow/stuck font load white-screen the app: proceed after a short
  // wait even if useFonts neither resolves nor errors (release-build failure mode).
  const [fontTimedOut, setFontTimedOut] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setFontTimedOut(true), 2500);
    return () => clearTimeout(t);
  }, []);
  // Hold the splash long enough for the [X] reveal to play in full, even when
  // fonts + auth resolve almost instantly on a warm start.
  const [minSplash, setMinSplash] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setMinSplash(false), 2000);
    return () => clearTimeout(t);
  }, []);
  // BrandSplash does not need custom fonts (native-driver transforms + system text),
  // so show it immediately while fonts load — no blank purple or second native splash.
  if ((!fontsLoaded && !fontError && !fontTimedOut) || minSplash) return <Splash label="Loading…" />;

  return (
    <RootBoundary>
      {patchError ? (
        <ErrorScreen error={patchError} />
      ) : (
        <GestureHandlerRootView style={{ flex: 1 }}>
          <KeyboardProvider>
            <AuthProvider>
              <LocaleProvider>
                <StatusBar style="auto" />
                <IncomingLinks />
                <RootNavigator />
              </LocaleProvider>
            </AuthProvider>
          </KeyboardProvider>
        </GestureHandlerRootView>
      )}
    </RootBoundary>
  );
}

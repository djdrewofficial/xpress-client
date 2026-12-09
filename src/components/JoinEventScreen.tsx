import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DeleteAccountSheet } from '@/components/AccountSheets';
import { LegalSheet } from '@/components/onboarding/LegalSheet';
import { Button, ContentColumn, useC } from '@/components/ui';
import { useDeleteAccount } from '@/components/useDeleteAccount';
import { useAuth } from '@/lib/auth';
import {
  clipboardOfferPending,
  httpsJoinToken,
  markClipboardOffered,
  redeemEventLink,
  tokenFromJoinUrl,
} from '@/lib/eventLinks';
import { formatJoinEntry, redeemJoinCode } from '@/lib/joinCode';
import { joinFailureKey } from '@/lib/joinFailure';
import type { LegalDoc } from '@/lib/legalCopy';
import { rememberMembership } from '@/lib/membership';
import { useT, type TranslationKey } from '@/lib/i18n';
import { Fonts, Radius, Type } from '@/lib/theme';

/** Whether the clipboard may hold a link, checked without reading it: reading
    shows the iOS paste prompt and the Android "pasted" toast. */
async function clipboardMayHoldLink(): Promise<boolean> {
  try {
    return Platform.OS === 'ios' ? await Clipboard.hasUrlAsync() : await Clipboard.hasStringAsync();
  } catch {
    return false;
  }
}

export function JoinEventScreen({
  initialError,
  loadFailed = false,
  onRetry,
  onJoined,
}: {
  initialError?: TranslationKey | null;
  /** The event list could not be loaded (offline, timeout), so "no events" is not known. */
  loadFailed?: boolean;
  onRetry?: () => Promise<void> | void;
  onJoined: (eventId: string, role: string) => Promise<void>;
}) {
  const c = useC();
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const { session, signOut, reloadProfile } = useAuth();
  const deletion = useDeleteAccount();
  const [value, setValue] = useState('');
  const [error, setError] = useState<TranslationKey | null>(initialError ?? null);
  const [legal, setLegal] = useState<LegalDoc | null>(null);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (initialError) setError(initialError);
  }, [initialError]);
  const [busy, setBusy] = useState(false);
  const [offer, setOffer] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!(await clipboardOfferPending())) return;
      const mayHold = await clipboardMayHoldLink();
      if (cancelled) return;
      if (mayHold) setOffer(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function dismissOffer() {
    setOffer(false);
    await markClipboardOffered();
  }

  async function pasteFromClipboard() {
    setOffer(false);
    await markClipboardOffered();
    const text = await Clipboard.getStringAsync().catch(() => '');
    const token = httpsJoinToken(text);
    if (!token) {
      setError('joinEvent.emptyClipboard');
      return;
    }
    const next = `https://xos.xpressdjs.com/j/${token}`;
    setValue(next);
    await submit(next);
  }

  async function retry() {
    if (!onRetry || retrying) return;
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  }

  async function submit(raw?: string) {
    if (busy) return;
    const entry = (raw ?? value).trim();
    const linkToken = tokenFromJoinUrl(entry);
    const compact = entry.replace(/[^A-Za-z0-9]/g, '');
    if (!linkToken && compact.length < 8) {
      setError('joinEvent.badCode');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = linkToken ? await redeemEventLink(linkToken) : await redeemJoinCode(entry);
      if (!result.ok) {
        setError(joinFailureKey(result.status, linkToken ? 'link' : 'code'));
        return;
      }
      if (session?.user.id) await rememberMembership(session.user.id, result.data.eventId, result.data.role);
      await onJoined(result.data.eventId, result.data.role);
      await reloadProfile();
    } finally {
      setBusy(false);
    }
  }

  const locked = busy || deletion.deleting;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            paddingTop: insets.top + 24,
            paddingBottom: insets.bottom + 24,
            paddingHorizontal: 20,
          }}>
          <ContentColumn fill style={{ flex: 1 }}>
            <View style={{ flex: 1, gap: 16 }}>
              <Text style={[Type.largeTitle, { color: c.ink }]}>{t('joinEvent.title')}</Text>
              {loadFailed ? (
                <View style={[styles.offer, { backgroundColor: c.surface, borderColor: c.line }]} accessibilityLiveRegion="polite">
                  <Text style={[Type.callout, { color: c.ink }]}>{t('joinEvent.loadFailed')}</Text>
                  <Button
                    label={retrying ? t('joinEvent.retrying') : t('joinEvent.retry')}
                    variant="secondary"
                    onPress={retry}
                    disabled={retrying || locked}
                  />
                </View>
              ) : null}
              <Text style={[Type.body, { color: c.ink2 }]}>{t('joinEvent.help')}</Text>
              {offer ? (
                <View style={[styles.offer, { backgroundColor: c.surface, borderColor: c.line }]}>
                  <Text style={[Type.callout, { color: c.ink }]}>{t('joinEvent.clipboard')}</Text>
                  <View style={{ flexDirection: 'row', gap: 16 }}>
                    <Pressable onPress={pasteFromClipboard} hitSlop={8} accessibilityRole="button">
                      <Text style={[Type.subhead, { color: c.accent }]}>{t('joinEvent.use')}</Text>
                    </Pressable>
                    <Pressable onPress={dismissOffer} hitSlop={8} accessibilityRole="button">
                      <Text style={[Type.subhead, { color: c.ink3 }]}>{t('joinEvent.notNow')}</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
              <TextInput
                value={value}
                onChangeText={(next) => {
                  setValue(formatJoinEntry(next));
                  setError(null);
                }}
                placeholder={t('joinEvent.ph')}
                placeholderTextColor={c.ink3}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                style={[styles.input, { color: c.ink, borderColor: c.line, backgroundColor: c.surface }]}
                accessibilityLabel={t('joinEvent.title')}
              />
              {error ? <Text style={[Type.footnote, { color: c.redInk }]}>{t(error)}</Text> : null}
              <Button label={busy ? t('joinEvent.joining') : t('joinEvent.submit')} onPress={() => submit()} disabled={locked} />
              <View style={{ flex: 1 }} />
              <Button label={t('event.signOut')} variant="ghost" onPress={() => signOut()} disabled={locked} />
              <Button label={t('event.delete')} variant="ghost" onPress={deletion.start} disabled={locked} />
              <View style={styles.legalRow}>
                {(['privacy', 'terms', 'deletion'] as const).map((doc) => (
                  <Pressable key={doc} onPress={() => setLegal(doc)} hitSlop={8} accessibilityRole="link">
                    <Text style={[Type.footnote, { color: c.ink3, textDecorationLine: 'underline' }]}>{t(`legal.${doc}Title`)}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </ContentColumn>
        </ScrollView>
      </KeyboardAvoidingView>
      <DeleteAccountSheet {...deletion.sheet} />
      <LegalSheet visible={legal != null} doc={legal} onClose={() => setLegal(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  offer: { borderWidth: 1, borderRadius: Radius.lg, padding: 14, gap: 10 },
  legalRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 },
  input: {
    minHeight: 56,
    borderWidth: 1.5,
    borderRadius: Radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 12,
    textAlign: 'center',
    fontFamily: Fonts.body,
    fontSize: 18,
  },
});

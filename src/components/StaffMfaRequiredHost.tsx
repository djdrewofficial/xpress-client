import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, CodeInput, useC } from '@/components/ui';
import { retryAfterStaffMfa } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { resetStaffMfaGate, subscribeStaffMfaRequired } from '@/lib/staffMfaRequired';
import {
  beginStaffPhoneChallenge,
  loadStaffMfaCapability,
  sendStaffEmailMfaCode,
  type StaffMfaCapability,
  type StaffMfaFactor,
  type StaffMfaVerifyResult,
  verifyStaffEmailMfaCode,
  verifyStaffPhone,
  verifyStaffTotp,
} from '@/lib/staffMfaVerify';
import { Fonts, Radius, Space, Type } from '@/lib/theme';

/**
 * Global prompt when XOS returns `code: "mfa_required"` on a staff
 * `/api/mobile/*` call. Verifies the *app* Bearer session in-place (TOTP / SMS
 * → aal2, or email via POST /api/mobile/mfa/email → staff_mfa_sessions).
 * Does not open the browser two-factor page (that would verify a different session).
 */
export function StaffMfaRequiredHost({
  forceVisible = false,
  forceCapability,
}: {
  forceVisible?: boolean;
  /** Dev stills / tests — skip the live factor probe. */
  forceCapability?: StaffMfaCapability | null;
} = {}) {
  const c = useC();
  const { t, locale } = useT();
  const [required, setRequired] = useState(false);
  const [capability, setCapability] = useState<StaffMfaCapability | null>(forceCapability ?? null);
  const [loadingCaps, setLoadingCaps] = useState(false);
  const [factor, setFactor] = useState<StaffMfaFactor | null>(null);
  const [code, setCode] = useState('');
  const [phoneChallengeId, setPhoneChallengeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (forceVisible) return subscribeStaffMfaRequired(setRequired);
    // This host lives in the signed-in layout, so mount/unmount bracket one
    // signed-in person. A gate (or blocked call) left from the last login must
    // not show for whoever signs in next, couples included.
    resetStaffMfaGate();
    const unsubscribe = subscribeStaffMfaRequired(setRequired);
    return () => {
      unsubscribe();
      resetStaffMfaGate();
    };
  }, [forceVisible]);

  const failureText = useCallback(
    (result: Extract<StaffMfaVerifyResult, { ok: false }>) =>
      locale === 'en' && result.detail ? result.detail : t(result.error),
    [locale, t],
  );

  const visible = forceVisible || required;

  const resetForm = useCallback(() => {
    setCode('');
    setError(null);
    setInfo(null);
    setPhoneChallengeId(null);
    setBusy(false);
  }, []);

  useEffect(() => {
    if (!visible) {
      resetForm();
      if (!forceCapability) setCapability(null);
      return;
    }
    if (forceCapability) {
      setCapability(forceCapability);
      setFactor(forceCapability.factor);
      return;
    }
    let cancelled = false;
    setLoadingCaps(true);
    loadStaffMfaCapability()
      .then((caps) => {
        if (cancelled) return;
        setCapability(caps);
        setFactor(caps.factor);
      })
      .catch(() => {
        if (cancelled) return;
        setCapability({
          factor: null,
          totpFactorId: null,
          phoneFactorId: null,
          emailEnrolled: false,
          emailHint: null,
        });
        setFactor(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingCaps(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, forceCapability, resetForm]);

  useEffect(() => {
    if (!visible || !factor || factor === 'totp' || forceCapability) return;
    let cancelled = false;
    (async () => {
      setBusy(true);
      setError(null);
      if (factor === 'phone' && capability?.phoneFactorId) {
        const started = await beginStaffPhoneChallenge(capability.phoneFactorId);
        if (cancelled) return;
        setBusy(false);
        if (!started.ok) {
          setError(failureText(started));
          return;
        }
        setPhoneChallengeId(started.challengeId ?? null);
        setInfo(t('staffMfa.sentPhone'));
        return;
      }
      if (factor === 'email') {
        const sent = await sendStaffEmailMfaCode();
        if (cancelled) return;
        setBusy(false);
        if (!sent.ok) {
          setError(failureText(sent));
          return;
        }
        setInfo(t('staffMfa.sentEmail', { email: capability?.emailHint ?? t('staffMfa.yourEmail') }));
        return;
      }
      setBusy(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, factor, capability?.phoneFactorId, capability?.emailHint, forceCapability, t, failureText]);

  if (!visible) return null;

  const onDismiss = () => {
    if (busy) return;
    resetStaffMfaGate();
    resetForm();
  };

  const afterVerified = async () => {
    const result = await retryAfterStaffMfa();
    resetForm();
    if (result === 'still_required') {
      setError(t('staffMfa.stillRequired'));
      return;
    }
    // The screen that hit the gate already showed its call as failed.
    Alert.alert(t('staffMfa.verifiedTitle'), t('staffMfa.verifiedRetry'));
  };

  const onVerify = async () => {
    if (!factor || busy) return;
    setBusy(true);
    setError(null);
    let result;
    if (factor === 'totp') {
      result = await verifyStaffTotp(code, capability?.totpFactorId);
    } else if (factor === 'phone') {
      if (!capability?.phoneFactorId || !phoneChallengeId) {
        setBusy(false);
        setError(t('staffMfa.resendFirst'));
        return;
      }
      result = await verifyStaffPhone(code, capability.phoneFactorId, phoneChallengeId);
    } else {
      result = await verifyStaffEmailMfaCode(code);
    }
    if (!result.ok) {
      setBusy(false);
      setError(failureText(result));
      return;
    }
    await afterVerified();
    setBusy(false);
  };

  const onResend = async () => {
    if (!factor || factor === 'totp' || busy) return;
    setBusy(true);
    setError(null);
    if (factor === 'phone' && capability?.phoneFactorId) {
      const started = await beginStaffPhoneChallenge(capability.phoneFactorId);
      setBusy(false);
      if (!started.ok) {
        setError(failureText(started));
        return;
      }
      setPhoneChallengeId(started.challengeId ?? null);
      setCode('');
      setInfo(t('staffMfa.sentPhone'));
      return;
    }
    if (factor === 'email') {
      const sent = await sendStaffEmailMfaCode();
      setBusy(false);
      if (!sent.ok) {
        setError(failureText(sent));
        return;
      }
      setCode('');
      setInfo(t('staffMfa.sentEmail', { email: capability?.emailHint ?? t('staffMfa.yourEmail') }));
    }
  };

  const noFactor = !loadingCaps && capability && !capability.factor;
  const bodyKey =
    factor === 'totp'
      ? 'staffMfa.bodyTotp'
      : factor === 'phone'
        ? 'staffMfa.bodyPhone'
        : factor === 'email'
          ? 'staffMfa.bodyEmail'
          : 'staffMfa.bodyOffice';

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onDismiss}>
      <View style={styles.backdrop} accessibilityViewIsModal>
        <View
          style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}
          accessibilityRole="summary">
          <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>
            {t('staffMfa.title')}
          </Text>
          <Text style={[styles.body, { color: c.ink2 }]}>{t(bodyKey)}</Text>

          {loadingCaps ? (
            <ActivityIndicator color={c.accent} />
          ) : noFactor ? (
            <Text style={[styles.body, { color: c.ink2 }]}>{t('staffMfa.officeHelp')}</Text>
          ) : (
            <>
              {info ? <Text style={[Type.footnote, { color: c.ink3 }]}>{info}</Text> : null}
              <CodeInput value={code} onChange={setCode} error={error} autoFocus />
              <Button
                label={busy ? t('staffMfa.verifying') : t('staffMfa.verify')}
                onPress={() => {
                  void onVerify();
                }}
                disabled={busy || code.replace(/\D/g, '').length < 6}
              />
              {factor === 'email' || factor === 'phone' ? (
                <Pressable onPress={() => void onResend()} disabled={busy} hitSlop={10} style={styles.retry}>
                  <Text style={[Type.label, { color: c.accent }]}>{t('staffMfa.resend')}</Text>
                </Pressable>
              ) : null}
            </>
          )}

          <Pressable onPress={onDismiss} accessibilityRole="button" hitSlop={10} style={styles.retry}>
            <Text style={[Type.label, { color: c.ink3 }]}>{t('staffMfa.dismiss')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 12, 30, 0.55)',
    justifyContent: 'center',
    paddingHorizontal: Space.lg,
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Space.xl,
    gap: Space.md,
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: 22,
    lineHeight: 28,
  },
  body: {
    ...Type.body,
    marginBottom: Space.sm,
  },
  retry: {
    alignSelf: 'center',
    paddingVertical: Space.sm,
  },
});

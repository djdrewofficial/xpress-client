import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon, useC } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { safeExternalUrl } from '@/lib/safeUrls';
import { getSocialPromptState, saveSocialHandles, type SocialPromptState } from '@/lib/social';
import { Brand, Fonts, Radius, Space } from '@/lib/theme';

const cleanHandle = (s: string) => s.trim().replace(/^@+/, '');

function openSafe(url: string | null | undefined) {
  const safe = safeExternalUrl(url);
  if (safe) Linking.openURL(safe).catch(() => {});
}

export function SocialPrompt() {
  const c = useC();
  const { t } = useT();
  const { session } = useAuth();
  const [state, setState] = useState<SocialPromptState | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [ig, setIg] = useState('');
  const [tt, setTt] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    getSocialPromptState().then((s) => {
      if (cancelled || !s?.should_show) return;
      setIg(cleanHandle(s.instagram ?? ''));
      setTt(cleanHandle(s.tiktok ?? ''));
      setState(s);
    });
    return () => { cancelled = true; };
  }, [session]);

  if (!state) return null;

  const hasFollow = !!(state.company_instagram || state.company_tiktok);

  const resolve = async (skip: boolean) => {
    setBusy(true);
    try {
      await saveSocialHandles(skip ? null : cleanHandle(ig) || null, skip ? null : cleanHandle(tt) || null);
    } catch {
      Alert.alert(t('common.couldntSave'), t('social.saveFailedBody'));
      return; // leave the prompt open so they can retry / dismiss
    } finally {
      setBusy(false); // never leave the spinner (and the un-dismissable modal) stuck
    }
    if (hasFollow) setStep(2);
    else setState(null);
  };

  const dismiss = () => {
    if (busy) return;
    if (step === 1) {
      void resolve(true);
      return;
    }
    setState(null);
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: c.bg, borderColor: c.border }]}>
          {step === 1 ? (
            <>
              <Icon name="camera" size={40} color={c.accent} />
              <Text style={[styles.title, { color: c.text }]}>{t('social.connectTitle')}</Text>
              <Text style={[styles.sub, { color: c.textSecondary }]}>{t('social.optional')}</Text>

              <View style={styles.fields}>
                <Field label="Instagram" value={ig} onChange={setIg} placeholder={t('social.handlePlaceholder')} c={c} />
                <Field label="TikTok" value={tt} onChange={setTt} placeholder={t('social.handlePlaceholder')} c={c} />
              </View>

              <Pressable onPress={() => resolve(false)} disabled={busy} style={[styles.primary, { backgroundColor: Brand.purple, opacity: busy ? 0.7 : 1 }]}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryTxt}>{t('social.save')}</Text>}
              </Pressable>
              <Pressable onPress={() => resolve(true)} disabled={busy} hitSlop={10} style={styles.skip}>
                <Text style={{ color: c.textTertiary, fontSize: 14, fontWeight: '600' }}>{t('social.skip')}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Icon name="sparkles" size={40} color={c.accent} />
              <Text style={[styles.title, { color: c.text }]}>{t('social.followTitle')}</Text>
              <Text style={[styles.sub, { color: c.textSecondary }]}>{t('social.followBody')}</Text>

              <View style={styles.fields}>
                {state.company_instagram ? (
                  <Pressable onPress={() => openSafe(state.company_instagram)} style={[styles.followBtn, { backgroundColor: '#E1306C' }]}>
                    <Icon name="camera" size={18} color="#fff" />
                    <Text style={styles.followTxt}>{t('social.followInstagram')}</Text>
                  </Pressable>
                ) : null}
                {state.company_tiktok ? (
                  <Pressable onPress={() => openSafe(state.company_tiktok)} style={[styles.followBtn, { backgroundColor: '#111' }]}>
                    <Icon name="music" size={18} color="#fff" />
                    <Text style={styles.followTxt}>{t('social.followTiktok')}</Text>
                  </Pressable>
                ) : null}
              </View>

              <Pressable onPress={() => setState(null)} style={[styles.primary, { backgroundColor: Brand.purple }]}>
                <Text style={styles.primaryTxt}>{t('common.done')}</Text>
              </Pressable>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  c,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  c: ReturnType<typeof useC>;
}) {
  return (
    <View style={{ gap: 5 }}>
      <Text style={[styles.fieldLab, { color: c.textTertiary }]}>{label.toUpperCase()}</Text>
      <View style={[styles.inputWrap, { backgroundColor: c.cardAlt, borderColor: c.border }]}>
        <Text style={{ color: c.textTertiary, fontSize: 16, fontWeight: '600' }}>@</Text>
        <TextInput
          style={[styles.input, { color: c.text }]}
          value={value}
          onChangeText={(t) => onChange(t.replace(/^@+/, ''))}
          placeholder={placeholder}
          placeholderTextColor={c.textTertiary}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000000bb', alignItems: 'center', justifyContent: 'center', padding: Space.lg },
  card: { width: '100%', maxWidth: 420, borderRadius: Radius.xl, borderWidth: 1, padding: Space.xl, alignItems: 'center' },
  title: { fontSize: 25, fontFamily: Fonts.display, marginTop: Space.sm },
  sub: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 4 },
  fields: { width: '100%', gap: Space.md, marginTop: Space.lg },
  fieldLab: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Space.md, height: 50 },
  input: { letterSpacing: 0, flex: 1, fontSize: 16, height: '100%' },
  primary: { width: '100%', borderRadius: Radius.pill, paddingVertical: 15, alignItems: 'center', marginTop: Space.lg },
  primaryTxt: { color: '#fff', fontWeight: '800', fontSize: 16 },
  skip: { marginTop: Space.md, padding: 8 },
  followBtn: { width: '100%', borderRadius: Radius.md, paddingVertical: 15, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 },
  followTxt: { color: '#fff', fontWeight: '800', fontSize: 15 },
});

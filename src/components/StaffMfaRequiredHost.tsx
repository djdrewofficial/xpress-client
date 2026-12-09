import { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, useC } from '@/components/ui';
import { apiBase } from '@/lib/api';
import { useT } from '@/lib/i18n';
import {
  clearStaffMfaRequired,
  staffMfaWebUrl,
  subscribeStaffMfaRequired,
} from '@/lib/staffMfaRequired';
import { Fonts, Radius, Space, Type } from '@/lib/theme';

/**
 * Global prompt when XOS returns `code: "mfa_required"` on a staff
 * `/api/mobile/*` call. Opens XOS `/2fa` in the browser; does not sign out.
 * Couples never receive that code from XOS, so no accountType gate is needed.
 */
export function StaffMfaRequiredHost({ forceVisible = false }: { forceVisible?: boolean } = {}) {
  const c = useC();
  const { t } = useT();
  const [required, setRequired] = useState(false);

  useEffect(() => subscribeStaffMfaRequired(setRequired), []);

  const visible = forceVisible || required;
  if (!visible) return null;

  const openXos = () => {
    const url = staffMfaWebUrl(apiBase());
    if (url) Linking.openURL(url).catch(() => {});
  };

  const onRetry = () => {
    clearStaffMfaRequired();
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onRetry}>
      <View style={styles.backdrop} accessibilityViewIsModal>
        <View
          style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}
          accessibilityRole="summary">
          <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>
            {t('staffMfa.title')}
          </Text>
          <Text style={[styles.body, { color: c.ink2 }]}>{t('staffMfa.body')}</Text>
          <Button label={t('staffMfa.openXos')} onPress={openXos} arrow />
          <Pressable
            onPress={onRetry}
            accessibilityRole="button"
            hitSlop={10}
            style={styles.retry}>
            <Text style={[Type.label, { color: c.accent }]}>{t('staffMfa.retry')}</Text>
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

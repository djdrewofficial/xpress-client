import { useLayoutEffect } from 'react';
import { Text, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { StaffMfaRequiredHost } from '@/components/StaffMfaRequiredHost';
import { ThemeSchemeOverride, useC } from '@/components/ui';
import { useDevLocale } from '@/lib/devLocale';
import { useT } from '@/lib/i18n';
import { Fonts, Type } from '@/lib/theme';

/**
 * Dev-only still of the staff MFA required prompt. Not linked from the app.
 * Open /dev/mfa-required?frame=light|dark|light-es|dark-es
 */
export default function MfaRequiredPreview() {
  useDevLocale();
  const params = useLocalSearchParams<{ frame?: string }>();
  const frame = typeof params.frame === 'string' ? params.frame : 'light';
  const spanish = frame.endsWith('-es');
  const dark = frame.startsWith('dark');
  const { setLocale } = useT();

  useLayoutEffect(() => {
    setLocale(spanish ? 'es' : 'en');
  }, [spanish, setLocale]);

  if (!__DEV__) return <Redirect href="/login" />;

  return (
    <SafeAreaProvider>
      <ThemeSchemeOverride scheme={dark ? 'dark' : 'light'}>
        <Preview />
      </ThemeSchemeOverride>
    </SafeAreaProvider>
  );
}

function Preview() {
  const c = useC();
  const { t } = useT();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, padding: 24, paddingTop: 64, gap: 8 }}>
      <Text style={[Type.overline, { color: c.red }]}>{t('staff.eyebrow', { company: 'Xpress' })}</Text>
      <Text style={{ fontFamily: Fonts.display, fontSize: 32, color: c.ink, lineHeight: 36 }}>
        {t('staff.title')}
      </Text>
      <Text style={[Type.body, { color: c.ink2 }]}>{t('staff.upcomingBody')}</Text>
      <StaffMfaRequiredHost forceVisible />
    </View>
  );
}

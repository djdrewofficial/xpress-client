import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { ProviderLogo, type SongProvider } from '@/components/ProviderLogo';
import { Button, Sheet, useC } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { safeListenOnUrl, type ListenService } from '@/lib/listenOn';
import { Fonts, Radius, Type } from '@/lib/theme';

export type ListenOnTrack = {
  title: string;
  artist?: string | null;
  externalUrl?: string | null;
};

/**
 * Bottom sheet: Listen / Preview on Spotify, Apple Music, or YouTube.
 * Used from playlist song menus and when inline preview is unavailable.
 */
export function ListenOnSheet({
  visible,
  track,
  onClose,
  reason = 'choose',
}: {
  visible: boolean;
  track: ListenOnTrack | null;
  onClose: () => void;
  /** `no_preview` when Play found no clip; `choose` when the user opened Listen on… */
  reason?: 'choose' | 'no_preview';
}) {
  const c = useC();
  const { t } = useT();
  if (!track) return null;

  return (
    <Sheet visible={visible} onClose={onClose} title={track.title}>
      <View style={{ gap: 10 }}>
        {track.artist ? (
          <Text style={[Type.footnote, { color: c.ink2, textAlign: 'center' }]}>{track.artist}</Text>
        ) : null}
        <Text style={[Type.footnote, { color: c.ink2, textAlign: 'center', marginBottom: 2 }]}>
          {reason === 'no_preview' ? t('listen.noPreview') : t('listen.subtitle')}
        </Text>
        <ListenOnButtons
          title={track.title}
          artist={track.artist}
          externalUrl={track.externalUrl}
          onOpened={onClose}
        />
        <Button label={t('common.close')} variant="ghost" onPress={onClose} />
      </View>
    </Sheet>
  );
}

/** Three service rows — used inside ListenOnSheet and the song action menu. */
export function ListenOnButtons({
  title,
  artist,
  externalUrl,
  onOpened,
}: {
  title: string;
  artist?: string | null;
  externalUrl?: string | null;
  onOpened?: () => void;
}) {
  const c = useC();
  const { t } = useT();

  const open = (service: ListenService) => {
    const url = safeListenOnUrl(service, title, artist, externalUrl);
    if (url) Linking.openURL(url).catch(() => {});
    onOpened?.();
  };

  const rows: { service: ListenService; provider: SongProvider; label: string }[] = [
    { service: 'spotify', provider: 'spotify', label: t('listen.spotify') },
    { service: 'apple', provider: 'apple', label: t('listen.apple') },
    { service: 'youtube', provider: 'youtube', label: t('listen.youtube') },
  ];

  return (
    <View style={{ gap: 8 }}>
      {rows.map((row) => (
        <Pressable
          key={row.service}
          onPress={() => open(row.service)}
          style={({ pressed }) => [
            styles.row,
            {
              backgroundColor: pressed ? c.surface2 : c.surface,
              borderColor: c.line,
              opacity: pressed ? 0.92 : 1,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={t('listen.onA11y', { title, service: row.label })}>
          <ProviderLogo provider={row.provider} size={22} />
          <Text style={[styles.label, { color: c.ink }]}>{row.label}</Text>
          <Text style={[Type.footnote, { color: c.ink3 }]}>{t('listen.open')}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 52,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  label: { flex: 1, fontFamily: Fonts.semibold, fontSize: 15, lineHeight: 20 },
});

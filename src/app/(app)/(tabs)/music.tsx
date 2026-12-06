import { useCallback, useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { PlaylistsHome } from '@/components/music/PlaylistsHome';
import { ContentColumn } from '@/components/ui';
import { useAddMusic } from '@/components/music/AddMusicSheet';
import { EventSwitcher } from '@/components/EventSwitcher';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { useEvent } from '@/lib/events';
import {
  defaultPlaylistForMustPlay,
  loadPlaylists,
  type EventPlaylist,
} from '@/lib/playlists';

export default function MusicScreen() {
  const router = useRouter();
  const { t } = useT();
  const { profile } = useAuth();
  const { eventId, events, loading: eventLoading } = useEvent();
  const [playlists, setPlaylists] = useState<EventPlaylist[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [switcher, setSwitcher] = useState(false);

  const load = useCallback(async () => {
    if (!eventId) {
      setPlaylists([]);
      setLoadError(false);
      return;
    }
    try {
      const playlistRows = await loadPlaylists(eventId);
      setPlaylists(playlistRows);
    } catch {
      setPlaylists([]);
      setLoadError(true);
    }
  }, [eventId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const sections = useMemo(
    () => (playlists ?? []).map((p) => ({ id: p.sectionId, title: p.title })),
    [playlists],
  );

  const music = useAddMusic({
    eventId: eventId ?? '',
    sections,
    onAdded: () => {
      load();
    },
    onReload: () => {
      load();
    },
  });

  const targetPlaylist = defaultPlaylistForMustPlay(playlists ?? []);
  const isStaff = profile?.accountType === 'staff';
  const canSwitch = isStaff || events.length > 1;

  const requireTarget = (run: (sectionId: string) => void) => {
    if (eventLoading || playlists === null) return;
    const sectionId = targetPlaylist?.sectionId;
    if (!sectionId) {
      Alert.alert(t('playlists.noPlaylistsAlert'), t('playlists.noPlaylistsBody'));
      return;
    }
    run(sectionId);
  };

  const openPlaylist = (playlist: EventPlaylist) => {
    if (!eventId) return;
    router.push({
      pathname: '/playlist/[sectionId]',
      params: { sectionId: playlist.sectionId, eventId },
    });
  };

  const loading = eventLoading || playlists === null;

  return (
    <View style={{ flex: 1 }}>
      <ContentColumn fill>
        <PlaylistsHome
          playlists={playlists ?? []}
          loading={loading}
          error={loadError}
          onRetry={() => {
            void load();
          }}
          onOpenPlaylist={openPlaylist}
          onAddMusic={() =>
            requireTarget((sectionId) => music.open({ sectionId, segment: 'search' }))
          }
          onImport={() =>
            requireTarget((sectionId) => music.open({ sectionId, segment: 'import' }))
          }
          onSearch={() =>
            requireTarget((sectionId) => music.open({ sectionId, segment: 'search' }))
          }
          onSwitchEvent={canSwitch ? () => (isStaff ? router.push('/events') : setSwitcher(true)) : undefined}
        />
      </ContentColumn>
      {music.sheet}
      {events.length > 1 ? <EventSwitcher visible={switcher} onClose={() => setSwitcher(false)} /> : null}
    </View>
  );
}

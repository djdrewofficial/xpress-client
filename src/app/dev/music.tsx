import { Redirect, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { AddMusicSheet, resultKey } from '@/components/music/AddMusicSheet';
import { PlaylistsHome } from '@/components/music/PlaylistsHome';
import { TabBar, ThemeSchemeOverride } from '@/components/ui';
import { useDevLocale } from '@/lib/devLocale';
import type { EventPlaylist } from '@/lib/playlists';
import type { Track } from '@/lib/musicSearch';
import type { SpotifyTrack } from '@/lib/spotify';

/**
 * Dev-only preview of the Music playlists home, add sheet, and import preview.
 * Sample titles only — not linked from the app. /dev/music?sheet=add|import&scheme=dark
 */
const PLAYLISTS: EventPlaylist[] = [
  {
    sectionId: 'prelude',
    title: 'Ceremony Prelude (Guest Arrival)',
    songLimit: null,
    songs: [
      {
        id: 'p1',
        title: 'Sample Prelude',
        artist: 'Sample Artist',
        note: null,
        externalUrl: null,
        requestedBy: null,
        mustPlay: false,
        doNotPlay: false,
        sortOrder: 0,
        likeCount: 0,
        likedByMe: false,
      },
    ],
  },
  {
    sectionId: 'dance',
    title: 'Dance Floor Suggestions',
    songLimit: 50,
    songs: [
      {
        id: 'd1',
        title: 'Sample Entrance Anthem',
        artist: 'Sample Artist',
        note: null,
        externalUrl: null,
        requestedBy: null,
        mustPlay: true,
        doNotPlay: false,
        sortOrder: 0,
        likeCount: 2,
        likedByMe: true,
      },
      {
        id: 'd2',
        title: 'Macarena',
        artist: 'Los del Rio',
        note: null,
        externalUrl: null,
        requestedBy: null,
        mustPlay: false,
        doNotPlay: false,
        sortOrder: 1,
        likeCount: 0,
        likedByMe: false,
      },
      {
        id: 'd3',
        title: 'Chicken Dance',
        artist: 'The Emeralds',
        note: null,
        externalUrl: null,
        requestedBy: null,
        mustPlay: false,
        doNotPlay: false,
        sortOrder: 2,
        likeCount: 0,
        likedByMe: false,
      },
    ],
  },
];

const SECTIONS = PLAYLISTS.map((p) => ({ id: p.sectionId, title: p.title }));

const RESULTS: Track[] = [
  { provider: 'spotify', providerId: 'sample-1', title: 'Sample Entrance Anthem', artist: 'Sample Artist' },
  { provider: 'apple', providerId: 'sample-2', title: 'Sample Song Title', artist: 'Sample Artist' },
  { provider: 'apple', providerId: 'sample-3', title: 'Sample Slow Dance', artist: 'Sample Duo' },
  { provider: 'spotify', providerId: 'sample-4', title: 'Sample Party Starter', artist: 'Sample Crew' },
  { provider: 'youtube', providerId: 'sample-5', title: 'Sample Live Version', artist: 'Pasted YouTube link' },
];

const PLAYLIST: SpotifyTrack[] = [
  track('a1', 'Sample Song One', 'Sample Artist'),
  track('a2', 'Sample Song Two', 'Sample Band'),
  track('a3', 'Macarena', 'Los del Rio'),
  track('a4', 'Sample Song Four', 'Sample Duo'),
];

function track(id: string, title: string, artist: string): SpotifyTrack {
  return {
    provider: 'spotify',
    providerId: id,
    isrc: null,
    title,
    artist,
    album: null,
    artworkUrl: null,
    durationMs: null,
    previewUrl: null,
    externalUrl: null,
  };
}

export default function DevMusicPreview() {
  useDevLocale();
  const params = useLocalSearchParams<{ sheet?: string; scheme?: string }>();
  if (!__DEV__) return <Redirect href="/login" />;
  const scheme = params.scheme === 'dark' ? 'dark' : 'light';
  const sheet = params.sheet === 'add' || params.sheet === 'import' || params.sheet === 'sources' ? params.sheet : null;

  return (
    <ThemeSchemeOverride scheme={scheme}>
      <View style={{ flex: 1, alignItems: 'center', backgroundColor: scheme === 'dark' ? '#120c1e' : '#f6f2ff' }}>
        <View style={{ width: 402, maxWidth: '100%', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          <PlaylistsHome
            playlists={PLAYLISTS}
            bottomPad={24}
            onOpenPlaylist={() => {}}
            onAddMusic={() => {}}
            onImport={() => {}}
            onSearch={() => {}}
          />
          {sheet ? null : <TabBar active="music" />}
          <AddMusicSheet
            visible={sheet != null}
            onClose={() => {}}
            initialSegment={sheet === 'import' || sheet === 'sources' ? 'import' : 'search'}
            eventId="sample-event"
            sections={SECTIONS}
            sectionId="dance"
            existingTitles={new Set(['Sample Song Two'])}
            fixtures={{
              initialQuery: 'sample',
              searchResults: RESULTS,
              doNotPlayTitles: [],
              seedAddedKeys: sheet === 'add'
                ? [
                    resultKey('spotify', 'sample-1', 'Sample Entrance Anthem', 'Sample Artist'),
                    resultKey('apple', 'sample-2', 'Sample Song Title', 'Sample Artist'),
                  ]
                : [],
              playlist: {
                name: 'Sample Dinner Vibes',
                url: 'https://open.spotify.example/playlist/sample',
                tracks: PLAYLIST,
              },
              startOnPreview: sheet === 'import',
            }}
          />
        </View>
      </View>
    </ThemeSchemeOverride>
  );
}

import { Redirect, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { PlaylistDetail } from '@/components/music/PlaylistDetail';
import { PlaylistsHome } from '@/components/music/PlaylistsHome';
import { SongArtPlay } from '@/components/music/SongArtPlay';
import { TabBar, ThemeSchemeOverride, TrackRow, useC } from '@/components/ui';
import { useDevLocale } from '@/lib/devLocale';
import type { EventPlaylist } from '@/lib/playlists';
import { Fonts, Radius, Type } from '@/lib/theme';
import { Text } from 'react-native';

/**
 * Dev-only preview of the Music playlist list and a playlist detail screen.
 * /dev/playlists?view=home|detail|empty|preview-loading&scheme=dark
 *
 * detail → Ceremony Prelude with sample songs
 * empty  → Ceremony Prelude with 0 songs
 * preview-loading → static row showing the loading spinner on artwork play
 */
const PRELUDE_SONGS: EventPlaylist['songs'] = [
  {
    id: 'p1',
    title: "Can't Help Falling in Love",
    artist: 'Elvis Presley',
    note: null,
    externalUrl: null,
    requestedBy: null,
    mustPlay: true,
    doNotPlay: false,
    sortOrder: 0,
    likeCount: 1,
    likedByMe: false,
    artworkUrl: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/8c/0f/3a/8c0f3a6e-2b3f-3c6e-8c0f-3a6e2b3f3c6e/cover.jpg/200x200bb.jpg',
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview125/v4/00/00/00/00000000-0000-0000-0000-000000000000/mzaf.m4a',
  },
  {
    id: 'p2',
    title: 'A Thousand Years',
    artist: 'Christina Perri',
    note: 'Soft during seating',
    externalUrl: null,
    requestedBy: null,
    mustPlay: false,
    doNotPlay: false,
    sortOrder: 1,
    likeCount: 0,
    likedByMe: false,
    artworkUrl: null,
    previewUrl: null,
  },
  {
    id: 'p3',
    title: 'Canon in D',
    artist: 'Pachelbel',
    note: null,
    externalUrl: null,
    requestedBy: null,
    mustPlay: false,
    doNotPlay: false,
    sortOrder: 2,
    likeCount: 0,
    likedByMe: false,
    artworkUrl: null,
    previewUrl: null,
  },
];

const PRELUDE_WITH_SONGS: EventPlaylist = {
  sectionId: 'prelude',
  title: 'Ceremony Prelude (Guest Arrival)',
  songLimit: 10,
  songs: PRELUDE_SONGS,
};

const PRELUDE_EMPTY: EventPlaylist = {
  sectionId: 'prelude',
  title: 'Ceremony Prelude (Guest Arrival)',
  songLimit: 10,
  songs: [],
};

const PLAYLISTS: EventPlaylist[] = [
  PRELUDE_WITH_SONGS,
  {
    sectionId: 'cocktail',
    title: 'Cocktail Vibes',
    songLimit: 20,
    songs: [
      {
        id: 'c1',
        title: 'Sample Cocktail Track',
        artist: 'Sample Band',
        note: 'Keep it light',
        externalUrl: null,
        requestedBy: null,
        mustPlay: true,
        doNotPlay: false,
        sortOrder: 0,
        likeCount: 1,
        likedByMe: false,
      },
      {
        id: 'c2',
        title: 'Sample Lounge Song',
        artist: 'Sample Duo',
        note: null,
        externalUrl: null,
        requestedBy: null,
        mustPlay: false,
        doNotPlay: false,
        sortOrder: 1,
        likeCount: 0,
        likedByMe: false,
      },
    ],
  },
  {
    sectionId: 'dinner',
    title: 'Dinner Music',
    songLimit: 15,
    songs: [],
  },
  {
    sectionId: 'dance',
    title: 'Dance Floor Suggestions',
    songLimit: 50,
    songs: [
      {
        id: 'd1',
        title: 'Sample Floor Filler',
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

function PreviewLoadingStill() {
  const c = useC();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: 48, paddingHorizontal: 20, gap: 14 }}>
      <Text style={[Type.overline, { color: c.red }]}>Preview state</Text>
      <Text style={{ fontFamily: Fonts.display, fontSize: 28, lineHeight: 34, color: c.ink }}>
        Ceremony Prelude (Guest Arrival)
      </Text>
      <TrackRow
        index={1}
        title="Can't Help Falling in Love"
        artist="Elvis Presley"
        mustPlay
        leading={
          <SongArtPlay
            title="Can't Help Falling in Love"
            artworkUrl={null}
            playing={false}
            loading
            onPress={() => {}}
          />
        }
      />
      <TrackRow
        index={2}
        title="A Thousand Years"
        artist="Christina Perri"
        leading={
          <SongArtPlay
            title="A Thousand Years"
            artworkUrl={null}
            playing
            loading={false}
            onPress={() => {}}
          />
        }
      />
      <Text style={[Type.footnote, { color: c.ink3 }]}>
        Top row: loading spinner. Bottom row: playing (pause bars).
      </Text>
    </View>
  );
}

export default function DevPlaylistsPreview() {
  useDevLocale();
  const params = useLocalSearchParams<{ view?: string; scheme?: string }>();
  if (!__DEV__) return <Redirect href="/login" />;
  const scheme = params.scheme === 'dark' ? 'dark' : 'light';
  const view = typeof params.view === 'string' ? params.view : 'home';

  const detailPlaylist =
    view === 'empty'
      ? PRELUDE_EMPTY
      : view === 'dance'
        ? (PLAYLISTS.find((p) => p.sectionId === 'dance') ?? PRELUDE_WITH_SONGS)
        : PRELUDE_WITH_SONGS;

  return (
    <ThemeSchemeOverride scheme={scheme}>
      <View style={{ flex: 1, alignItems: 'center', backgroundColor: scheme === 'dark' ? '#120c1e' : '#f6f2ff' }}>
        <View style={{ width: 402, maxWidth: '100%', flex: 1, minHeight: 0, overflow: 'hidden', borderRadius: Radius.md }}>
          {view === 'preview-loading' ? (
            <PreviewLoadingStill />
          ) : view === 'detail' || view === 'empty' || view === 'dance' ? (
            <PlaylistDetail
              playlist={detailPlaylist}
              canManage
              onBack={() => {}}
              onAdd={() => {}}
              onRemove={() => {}}
              onToggleMust={() => {}}
            />
          ) : (
            <>
              <PlaylistsHome
                playlists={PLAYLISTS}
                bottomPad={24}
                onOpenPlaylist={() => {}}
                onAddMusic={() => {}}
                onImport={() => {}}
                onSearch={() => {}}
              />
              <TabBar active="music" />
            </>
          )}
        </View>
      </View>
    </ThemeSchemeOverride>
  );
}

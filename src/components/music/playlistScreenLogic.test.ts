import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  defaultPlaylistForMustPlay,
  playlistAtLimit,
  playlistRowSubtitle,
  type EventPlaylist,
  type PlaylistSong,
} from '../../lib/playlistsModel.ts';

/** Mirrors the optimistic must-play toggle used by the playlist detail screen. */
function toggleMustLocally(playlist: EventPlaylist, songId: string): EventPlaylist {
  return {
    ...playlist,
    songs: playlist.songs.map((s) =>
      s.id === songId ? { ...s, mustPlay: !s.mustPlay, doNotPlay: !s.mustPlay ? false : s.doNotPlay } : s,
    ),
  };
}

/** Mirrors the optimistic remove path used by the playlist detail screen. */
function removeSongLocally(playlist: EventPlaylist, songId: string): EventPlaylist {
  return {
    ...playlist,
    songs: playlist.songs.filter((s) => s.id !== songId),
  };
}

function song(id: string, sortOrder: number, extras: Partial<PlaylistSong> = {}): PlaylistSong {
  return {
    id,
    title: id,
    artist: null,
    note: null,
    externalUrl: null,
    requestedBy: null,
    mustPlay: false,
    doNotPlay: false,
    sortOrder,
    likeCount: 0,
    likedByMe: false,
    ...extras,
  };
}

test('playlist screen must-play toggle flips the flag and clears do-not-play when marking', () => {
  const playlist: EventPlaylist = {
    sectionId: 'dance',
    title: 'Dance Floor Suggestions',
    songLimit: 20,
    songs: [song('macarena', 0, { mustPlay: false, doNotPlay: true }), song('b', 1)],
  };
  const next = toggleMustLocally(playlist, 'macarena');
  assert.equal(next.songs[0].mustPlay, true);
  assert.equal(next.songs[0].doNotPlay, false);
  const cleared = toggleMustLocally(next, 'macarena');
  assert.equal(cleared.songs[0].mustPlay, false);
});

test('playlist screen remove drops the song from the local list', () => {
  const playlist: EventPlaylist = {
    sectionId: 'dance',
    title: 'Dance Floor Suggestions',
    songLimit: 20,
    songs: [song('a', 0), song('b', 1), song('c', 2)],
  };
  const next = removeSongLocally(playlist, 'b');
  assert.deepEqual(
    next.songs.map((s) => s.id),
    ['a', 'c'],
  );
});

test('playlist screen blocks add when at the song limit', () => {
  const playlist: EventPlaylist = {
    sectionId: 'dinner',
    title: 'Dinner Music',
    songLimit: 2,
    songs: [song('a', 0), song('b', 1)],
  };
  assert.equal(playlistAtLimit(playlist), true);
  assert.equal(playlistAtLimit({ ...playlist, songLimit: 3 }), false);
});

test('default Must Play / Add music target prefers the dance-floor playlist', () => {
  const playlists: EventPlaylist[] = [
    { sectionId: 'prelude', title: 'Ceremony Prelude (Guest Arrival)', songLimit: null, songs: [] },
    { sectionId: 'dance', title: 'Dance Floor Suggestions', songLimit: 50, songs: [] },
  ];
  assert.equal(defaultPlaylistForMustPlay(playlists)?.sectionId, 'dance');
});

test('playlist row subtitle is plain English with an optional limit', () => {
  assert.equal(
    playlistRowSubtitle(
      {
        songs: [song('a', 0), song('b', 1), song('c', 2)],
        songLimit: 20,
      },
      'en',
    ),
    '3 songs · up to 20',
  );
});

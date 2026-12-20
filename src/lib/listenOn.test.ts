import assert from 'node:assert/strict';
import { test } from 'node:test';

import { detectListenService, listenOnUrl, listenSearchQuery } from './listenOn.ts';

test('listenSearchQuery joins title and artist', () => {
  assert.equal(listenSearchQuery('Levitating', 'Dua Lipa'), 'Levitating Dua Lipa');
  assert.equal(listenSearchQuery('Solo', null), 'Solo');
  assert.equal(listenSearchQuery('  Soft  ', '  '), 'Soft');
});

test('detectListenService recognizes Spotify, Apple Music, and YouTube hosts', () => {
  assert.equal(detectListenService('https://open.spotify.com/track/abc'), 'spotify');
  assert.equal(detectListenService('https://music.apple.com/us/song/x/1'), 'apple');
  assert.equal(detectListenService('https://itunes.apple.com/us/album/x'), 'apple');
  assert.equal(detectListenService('https://www.youtube.com/watch?v=1'), 'youtube');
  assert.equal(detectListenService('https://youtu.be/1'), 'youtube');
  assert.equal(detectListenService('https://music.youtube.com/watch?v=1'), 'youtube');
  assert.equal(detectListenService('https://example.com/t'), null);
  assert.equal(detectListenService(null), null);
});

test('listenOnUrl prefers a matching direct externalUrl', () => {
  const spotify = 'https://open.spotify.com/track/abc';
  assert.equal(listenOnUrl('spotify', 'Levitating', 'Dua Lipa', spotify), spotify);

  const apple = 'https://music.apple.com/us/song/levitating/123';
  assert.equal(listenOnUrl('apple', 'Levitating', 'Dua Lipa', apple), apple);

  const youtube = 'https://www.youtube.com/watch?v=xyz';
  assert.equal(listenOnUrl('youtube', 'Levitating', 'Dua Lipa', youtube), youtube);
});

test('listenOnUrl falls back to service search when externalUrl is missing or mismatched', () => {
  const q = encodeURIComponent('Levitating Dua Lipa');
  assert.equal(listenOnUrl('spotify', 'Levitating', 'Dua Lipa', null), `https://open.spotify.com/search/${q}`);
  assert.equal(
    listenOnUrl('apple', 'Levitating', 'Dua Lipa', null),
    `https://music.apple.com/us/search?term=${q}`,
  );
  assert.equal(
    listenOnUrl('youtube', 'Levitating', 'Dua Lipa', null),
    `https://www.youtube.com/results?search_query=${q}`,
  );

  // Spotify link should not be reused for Apple / YouTube — search instead.
  const spotify = 'https://open.spotify.com/track/abc';
  assert.equal(listenOnUrl('apple', 'Levitating', 'Dua Lipa', spotify), `https://music.apple.com/us/search?term=${q}`);
  assert.equal(
    listenOnUrl('youtube', 'Levitating', 'Dua Lipa', spotify),
    `https://www.youtube.com/results?search_query=${q}`,
  );
});

import { safeExternalUrl } from '@/lib/safeUrls';

export type ListenService = 'spotify' | 'apple' | 'youtube';

/** Title + artist for search fallbacks when there is no direct track URL. */
export function listenSearchQuery(title: string, artist?: string | null): string {
  return [title.trim(), (artist ?? '').trim()].filter(Boolean).join(' ').trim();
}

/** Which streaming service an external URL already points at, if any. */
export function detectListenService(url: string | null | undefined): ListenService | null {
  const raw = (url ?? '').trim().toLowerCase();
  if (!raw) return null;
  if (raw.includes('spotify.com') || raw.startsWith('spotify:')) return 'spotify';
  if (raw.includes('music.apple.com') || raw.includes('itunes.apple.com')) return 'apple';
  if (raw.includes('youtube.com') || raw.includes('youtu.be') || raw.includes('music.youtube.com')) {
    return 'youtube';
  }
  return null;
}

/**
 * Direct track URL when `externalUrl` is for that service, otherwise a search
 * URL on Spotify / Apple Music / YouTube (Vibo-style Listen on…).
 * Always returns an https URL string (caller should still run `safeExternalUrl`
 * before opening).
 */
export function listenOnUrl(
  service: ListenService,
  title: string,
  artist?: string | null,
  externalUrl?: string | null,
): string {
  if (detectListenService(externalUrl) === service) {
    const direct = safeExternalUrl(externalUrl);
    if (direct) return direct;
  }

  const q = encodeURIComponent(listenSearchQuery(title, artist) || title);
  switch (service) {
    case 'spotify':
      return `https://open.spotify.com/search/${q}`;
    case 'apple':
      return `https://music.apple.com/us/search?term=${q}`;
    case 'youtube':
      return `https://www.youtube.com/results?search_query=${q}`;
  }
}

/** Safe https URL to open for a service, or null if nothing usable. */
export function safeListenOnUrl(
  service: ListenService,
  title: string,
  artist?: string | null,
  externalUrl?: string | null,
): string | null {
  return safeExternalUrl(listenOnUrl(service, title, artist, externalUrl));
}

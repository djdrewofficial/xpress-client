/**
 * Process-wide cache of preview stream URLs keyed by title+artist.
 * Pure (no React Native) so unit tests can import it under node.
 */

const urlCache = new Map<string, string>();

/** In-flight resolves so preload + tap share one request. */
const inflight = new Map<string, Promise<string | null>>();

export function previewCacheKey(title: string, artist?: string | null): string {
  return `${title.trim().toLowerCase()}\0${(artist ?? '').trim().toLowerCase()}`;
}

export function rememberPreviewUrl(
  title: string,
  artist: string | null | undefined,
  url: string | null | undefined,
): void {
  if (!url) return;
  urlCache.set(previewCacheKey(title, artist), url);
}

export function cachedPreviewUrl(title: string, artist?: string | null): string | null {
  return urlCache.get(previewCacheKey(title, artist)) ?? null;
}

/** Clear cache (tests). */
export function clearPreviewUrlCache(): void {
  urlCache.clear();
  inflight.clear();
}

export function getPreviewResolveInflight(
  key: string,
): Promise<string | null> | undefined {
  return inflight.get(key);
}

export function setPreviewResolveInflight(key: string, work: Promise<string | null>): void {
  inflight.set(key, work);
}

export function clearPreviewResolveInflight(key: string): void {
  inflight.delete(key);
}

export type PreviewSeed = {
  title: string;
  artist?: string | null;
  previewUrl?: string | null;
};

/** Store known URLs from search/API rows (no network). */
export function rememberKnownPreviewUrls(seeds: PreviewSeed[], limit = 8): void {
  const slice = seeds.slice(0, Math.max(0, limit));
  for (const seed of slice) {
    if (seed.previewUrl) rememberPreviewUrl(seed.title, seed.artist, seed.previewUrl);
  }
}

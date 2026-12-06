import { resolvePreview } from '@/lib/musicSearch';
import {
  cachedPreviewUrl,
  clearPreviewResolveInflight,
  getPreviewResolveInflight,
  rememberKnownPreviewUrls,
  rememberPreviewUrl,
  setPreviewResolveInflight,
  previewCacheKey,
  type PreviewSeed,
} from '@/lib/songPreviewCache';

export {
  cachedPreviewUrl,
  clearPreviewUrlCache,
  previewCacheKey,
  rememberKnownPreviewUrls,
  rememberPreviewUrl,
  type PreviewSeed,
} from '@/lib/songPreviewCache';

/**
 * Resolve a streamable preview URL: prefer a known URL, then cache, then the
 * XOS iTunes lookup. Never downloads the audio file — only the URL string.
 */
export async function resolvePreviewUrlCached(
  title: string,
  artist?: string | null,
  known?: string | null,
): Promise<string | null> {
  if (known) {
    rememberPreviewUrl(title, artist, known);
    return known;
  }
  const key = previewCacheKey(title, artist);
  const hit = cachedPreviewUrl(title, artist);
  if (hit) return hit;

  const pending = getPreviewResolveInflight(key);
  if (pending) return pending;

  const work = (async () => {
    try {
      const url = await resolvePreview(title, artist ?? '');
      if (url) rememberPreviewUrl(title, artist, url);
      return url;
    } finally {
      clearPreviewResolveInflight(key);
    }
  })();
  setPreviewResolveInflight(key, work);
  return work;
}

/** Warm the URL cache for the first visible rows (search results / playlist). */
export function preloadPreviewUrls(seeds: PreviewSeed[], limit = 8): void {
  rememberKnownPreviewUrls(seeds, limit);
  const slice = seeds.slice(0, Math.max(0, limit));
  for (const seed of slice) {
    if (seed.previewUrl) continue;
    if (cachedPreviewUrl(seed.title, seed.artist)) continue;
    void resolvePreviewUrlCached(seed.title, seed.artist, seed.previewUrl);
  }
}

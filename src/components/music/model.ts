export type PasteKind = 'search' | 'playlist' | 'youtube' | 'link';

/** A section whose whole job is the do-not-play list. */
export function isDoNotPlaySectionTitle(title: string): boolean {
  return /do\s*n[o']?t\s*play|dont\s*play/i.test(title);
}

/** Classify a search-field value so a pasted link can use the existing resolvers. */
export function classifyMusicPaste(raw: string): PasteKind {
  const q = raw.trim();
  if (!/^(https?:\/\/|spotify:)/i.test(q)) return 'search';
  if (/youtu\.be\/|youtube\.com\/|music\.youtube\.com\//i.test(q)) return 'youtube';
  if (
    /spotify\.com\/playlist|spotify:playlist/i.test(q) ||
    /music\.apple\.com\/(?:[a-z]{2}\/)?playlist/i.test(q) ||
    /embed\.music\.apple\.com\/[^/]+\/playlist/i.test(q)
  ) {
    return 'playlist';
  }
  return 'link';
}

export function playlistProvider(url: string, tracks: { provider?: string | null }[]): 'apple' | 'spotify' {
  const fromTrack = tracks.find((t) => t.provider === 'apple' || t.provider === 'spotify')?.provider;
  if (fromTrack === 'apple' || fromTrack === 'spotify') return fromTrack;
  return /apple/i.test(url) ? 'apple' : 'spotify';
}
